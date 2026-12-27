import './styles/main.css';
import { preloadAllAssets } from './engine/assets';
import { audioEngine } from './engine/audio';
import { BattleEngine } from './engine/battleEngine';
import { HangarDioramaRenderer } from './engine/dioramaRenderer';
import { MechaForgeEngine } from './engine/gameEngine';
import { f7Bridge } from './native/f7Bridge';
import { AppController } from './ui/AppController';

async function runSequentialDualSplash(loadPromise: Promise<unknown>): Promise<void> {
  const splashGame = document.getElementById('splash-game')!;
  const splashF7 = document.getElementById('splash-f7')!;
  const f7Video = document.getElementById('f7-splash-video') as HTMLVideoElement;

  // 1) Hold Splash #1 ("Mecha Forge: Idle Robot Battle") until assets load AND at least 1.5s visible (tap skips once loaded)
  let skipGameSplash = false;
  splashGame.addEventListener('click', () => {
    skipGameSplash = true;
  });

  // Wait for 2 animation frames so Android WebView actually paints Splash #1 before counting hold time!
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

  const minTitleHold = new Promise<void>((resolve) => {
    const start = performance.now();
    const check = () => {
      if (skipGameSplash || performance.now() - start >= 1850) resolve();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });

  await Promise.all([loadPromise, minTitleHold]);

  // Transition seamlessly from Game Title Splash -> Official F7 Developer Brand Splash (#07060C)
  splashF7.classList.add('active');
  splashGame.classList.remove('active');

  // 2) Play Official F7 Developer Video Splash (tap to skip, error-safe, 4.8s safety timeout per F7 README)
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try {
        f7Video.pause();
      } catch {
        // ignore
      }
      resolve();
    };

    splashF7.addEventListener('click', finish, { once: true });
    f7Video.addEventListener('ended', finish, { once: true });
    f7Video.addEventListener('error', finish, { once: true });
    setTimeout(finish, 4800);

    const playAttempt = f7Video.play();
    if (playAttempt && typeof playAttempt.catch === 'function') {
      playAttempt.catch(() => {
        // Autoplay blocked fallback: show crisp F7 poster briefly then continue
        setTimeout(finish, 1500);
      });
    }
  });

  splashF7.classList.remove('active');
  setTimeout(() => {
    splashGame.remove();
    splashF7.remove();
  }, 420);
}

async function bootstrap(): Promise<void> {
  const engine = new MechaForgeEngine();
  const fillEl = document.getElementById('splash-load-fill')!;
  const textEl = document.getElementById('splash-load-text')!;

  const assetsPromise = preloadAllAssets((pct) => {
    fillEl.style.width = `${Math.max(12, pct)}%`;
    textEl.textContent =
      pct < 100 ? `LOADING HANGAR ASSETS... ${pct}%` : 'BAY 07 ONLINE — READY!';
  });

  // Keep system bars dark & ad-free during Dual Splash Screens
  void f7Bridge.initCore(engine.state.settings.theme, () => {
    engine.saveNow();
  });

  engine.setNativeCallbacks(
    () => {
      void f7Bridge.showInterstitial();
    },
    (kind) => {
      f7Bridge.haptic(kind, engine.state.settings.haptics);
    }
  );

  // Save reliably on background/close
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') engine.saveNow();
  });
  window.addEventListener('pagehide', () => engine.saveNow());
  window.addEventListener('blur', () => engine.saveNow());

  // Unlock mechanical Web Audio on first touch/click anywhere
  window.addEventListener(
    'pointerdown',
    () => {
      audioEngine.unlock();
    },
    { passive: true }
  );

  const [assets] = await Promise.all([assetsPromise, runSequentialDualSplash(assetsPromise)]);

  // Now that Dual Splash Screens finished, apply Light/Dark system bar chrome & attach SafeArea AdMob Banner!
  await f7Bridge.initPostSplash(engine.state.removeAdsOwned, engine.state.settings.theme);

  // Boot 60 FPS Animated Hangar & Live Battle Diorama + UI Controller
  const canvas = document.getElementById('hangar-canvas') as HTMLCanvasElement;
  const battle = new BattleEngine(engine);
  const renderer = new HangarDioramaRenderer(canvas, assets, engine, battle);
  const controller = new AppController(engine, battle, renderer);

  canvas.addEventListener('pointerdown', (e) => {
    renderer.handlePointerDown(e.clientX, e.clientY);
  });

  window.addEventListener('resize', () => renderer.resize());
  // Ensure accurate sizing once splash exits
  requestAnimationFrame(() => renderer.resize());

  let lastTs = performance.now();
  let hudAcc = 0;

  const frame = (ts: number) => {
    const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;

    engine.tick(dt);
    battle.update(dt, controller.viewMode === 'battle');
    renderer.render(dt);

    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      controller.updateHud();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Trigger Onboarding -> Offline Report / Daily Rewards
  controller.startPostSplashFlows();
}

void bootstrap();
