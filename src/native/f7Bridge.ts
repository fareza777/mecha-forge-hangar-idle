import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { ThemeMode } from '../types';

interface F7NativePlugin {
  initializeAds(options: { removeAds: boolean }): Promise<{ bannerHeightPx: number }>;
  showBanner(): Promise<{ bannerHeightPx: number }>;
  hideBanner(): Promise<void>;
  showInterstitial(): Promise<{ shown: boolean }>;
  showRewarded(options: { placement: string }): Promise<{ rewarded: boolean; reason?: string }>;
  purchaseRemoveAds(): Promise<{ purchased: boolean; message?: string }>;
  restorePurchases(): Promise<{ removeAdsOwned: boolean; message?: string }>;
  rateApp(): Promise<void>;
  setSystemBarsTheme(options: { dark: boolean; backgroundColor?: string }): Promise<void>;
  getSafeAreaInsets(): Promise<{ top: number; bottom: number; bannerHeightPx: number }>;
}

const F7Native = registerPlugin<F7NativePlugin>('F7Native');

export class F7NativeBridge {
  public readonly isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  private bannerHeightPx = 0;

  public async initCore(theme: ThemeMode, onPauseSave: () => void): Promise<void> {
    document.documentElement.setAttribute('data-theme', theme);
    if (this.isNativeAndroid) {
      App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) onPauseSave();
      });
      // Keep crisp dark system bars during Dual Splash Screens (#07060C)
      await this.setSplashSystemBars();
    }
  }

  public async setSplashSystemBars(): Promise<void> {
    if (!this.isNativeAndroid) return;
    try {
      await F7Native.setSystemBarsTheme({ dark: true, backgroundColor: '#07060C' });
    } catch {
      // ignore
    }
  }

  /** Called right AFTER Dual Splash Screens finish so splash is 100% pure & ad-free! */
  public async initPostSplash(removeAdsOwned: boolean, theme: ThemeMode): Promise<void> {
    this.applyThemeChrome(theme);

    if (this.isNativeAndroid) {
      try {
        const insets = await F7Native.getSafeAreaInsets();
        this.applyInsets(insets.top, insets.bottom, removeAdsOwned ? 0 : insets.bannerHeightPx);
      } catch {
        // fallback to CSS env(safe-area-inset-*)
      }

      try {
        const res = await F7Native.initializeAds({ removeAds: removeAdsOwned });
        this.bannerHeightPx = removeAdsOwned ? 0 : res.bannerHeightPx || 54;
        this.updateBannerSpacer(this.bannerHeightPx);
      } catch {
        this.updateBannerSpacer(0);
      }
    } else {
      this.updateBannerSpacer(0);
    }
  }

  public applyThemeChrome(theme: ThemeMode): void {
    document.documentElement.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    const barColor = isDark ? '#080D18' : '#CFD8E3';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', barColor);

    if (this.isNativeAndroid) {
      void F7Native.setSystemBarsTheme({ dark: isDark, backgroundColor: barColor }).catch(() => {});
      void StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: barColor }).catch(() => {});
    }
  }

  private applyInsets(topPx: number, bottomPx: number, bannerPx: number): void {
    const root = document.documentElement.style;
    if (topPx > 0) root.setProperty('--native-safe-top', `${topPx}px`);
    if (bottomPx > 0) root.setProperty('--native-safe-bottom', `${bottomPx}px`);
    this.updateBannerSpacer(bannerPx);
  }

  public updateBannerSpacer(heightPx: number): void {
    this.bannerHeightPx = Math.max(0, heightPx);
    document.documentElement.style.setProperty('--ad-banner-height', `${this.bannerHeightPx}px`);
  }

  public async setRemoveAdsState(owned: boolean): Promise<void> {
    if (owned) {
      this.updateBannerSpacer(0);
      if (this.isNativeAndroid) {
        try {
          await F7Native.hideBanner();
        } catch {
          // ignore
        }
      }
    }
  }

  public async showInterstitial(): Promise<boolean> {
    if (!this.isNativeAndroid) return false;
    try {
      const res = await F7Native.showInterstitial();
      return Boolean(res.shown);
    } catch {
      return false;
    }
  }

  public async showRewarded(placement: string): Promise<{ rewarded: boolean; simulated?: boolean }> {
    if (this.isNativeAndroid) {
      try {
        const res = await F7Native.showRewarded({ placement });
        return { rewarded: Boolean(res.rewarded) };
      } catch {
        return { rewarded: false };
      }
    }
    // Web/HTML5 preview graceful reward simulation (1.2s brief confirmation)
    await new Promise((r) => setTimeout(r, 900));
    return { rewarded: true, simulated: true };
  }

  public async purchaseRemoveAds(): Promise<{ purchased: boolean; message: string }> {
    if (this.isNativeAndroid) {
      try {
        const res = await F7Native.purchaseRemoveAds();
        if (res.purchased) {
          await this.setRemoveAdsState(true);
        }
        return {
          purchased: Boolean(res.purchased),
          message: res.message || (res.purchased ? 'Remove Ads activated!' : 'Purchase cancelled.'),
        };
      } catch {
        return { purchased: false, message: 'Google Play Billing unavailable on this device.' };
      }
    }
    return {
      purchased: false,
      message: 'In-App Purchase (USD 4.99) is available on Android via Google Play Billing.',
    };
  }

  public async restorePurchases(): Promise<{ removeAdsOwned: boolean; message: string }> {
    if (this.isNativeAndroid) {
      try {
        const res = await F7Native.restorePurchases();
        if (res.removeAdsOwned) {
          await this.setRemoveAdsState(true);
        }
        return {
          removeAdsOwned: Boolean(res.removeAdsOwned),
          message:
            res.message ||
            (res.removeAdsOwned ? 'Remove Ads purchase restored!' : 'No prior Remove Ads purchase found.'),
        };
      } catch {
        return { removeAdsOwned: false, message: 'Could not reach Google Play Billing to restore.' };
      }
    }
    return { removeAdsOwned: false, message: 'Restore Purchase connects to Google Play on Android.' };
  }

  public async rateApp(): Promise<void> {
    if (this.isNativeAndroid) {
      try {
        await F7Native.rateApp();
        return;
      } catch {
        // fallback below
      }
    }
    window.open('https://play.google.com/store/apps/details?id=com.f7developer.mechaforge', '_blank', 'noopener');
  }

  public async shareGame(launches: number, highestMechaName: string): Promise<void> {
    const text = `I've launched ${launches} giant mechas (up to ${highestMechaName}) in Mecha Forge: Idle Robot Battle by F7 Developer!`;
    const url = 'https://play.google.com/store/apps/details?id=com.f7developer.mechaforge';
    try {
      await Share.share({
        title: 'Mecha Forge: Idle Robot Battle',
        text,
        url,
        dialogTitle: 'Share Mecha Forge',
      });
    } catch {
      if (navigator.share) {
        await navigator.share({ title: 'Mecha Forge: Idle Robot Battle', text, url }).catch(() => {});
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
      }
    }
  }

  public haptic(kind: 'light' | 'medium' | 'heavy', enabled: boolean): void {
    if (!enabled || !this.isNativeAndroid) return;
    const style =
      kind === 'heavy' ? ImpactStyle.Heavy : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light;
    void Haptics.impact({ style }).catch(() => {});
  }
}

export const f7Bridge = new F7NativeBridge();
