import os
import glob
import math
import wave
import struct
import random
import shutil
from PIL import Image, ImageDraw

BRAIN_DIR = r"C:\Users\ASUS\.gemini\antigravity\brain\eecf9599-9564-441d-a402-e6147ce13148"
PROJECT = r"c:\Mecha Forge"
PLAYSTORE_DIR = os.path.join(PROJECT, "marketing", "playstore")
VIDEO_DIR = os.path.join(PROJECT, "marketing", "video")
REMOTION_PUB = os.path.join(PROJECT, "marketing", "remotion", "public")

for d in (
    PLAYSTORE_DIR,
    VIDEO_DIR,
    os.path.join(REMOTION_PUB, "assets"),
    os.path.join(REMOTION_PUB, "captures"),
    os.path.join(REMOTION_PUB, "audio"),
):
    os.makedirs(d, exist_ok=True)


def export_playstore_icon_and_android_mipmaps():
    icon_src = sorted(glob.glob(os.path.join(BRAIN_DIR, "mecha_forge_app_icon*.jpg")))[-1]
    im = Image.open(icon_src).convert("RGBA")

    # 1. Official Google Play 512x512 Hi-Res App Icon PNG (full-bleed, zero alpha corners per Play Store spec!)
    icon_512 = im.resize((512, 512), Image.Resampling.LANCZOS).convert("RGB")
    icon_512.save(os.path.join(PLAYSTORE_DIR, "app_icon_512x512.png"), optimize=True)
    icon_512.save(os.path.join(REMOTION_PUB, "assets", "app_icon_512x512.png"), optimize=True)
    icon_512.resize((64, 64), Image.Resampling.LANCZOS).save(
        os.path.join(PROJECT, "public", "assets", "ui", "favicon.png"), optimize=True
    )
    print("Exported Play Store 512x512 App Icon!")

    # 2. Update all Android mipmaps so the installed APK/AAB uses this exact premium icon too!
    res_dir = os.path.join(PROJECT, "android", "app", "src", "main", "res")
    densities = [
        ("mipmap-mdpi", 48, 108),
        ("mipmap-hdpi", 72, 162),
        ("mipmap-xhdpi", 96, 216),
        ("mipmap-xxhdpi", 144, 324),
        ("mipmap-xxxhdpi", 192, 432),
    ]
    for folder, sz, fg_sz in densities:
        out_dir = os.path.join(res_dir, folder)
        if not os.path.exists(out_dir):
            continue
        sq = im.resize((sz, sz), Image.Resampling.LANCZOS).convert("RGB")
        sq.save(os.path.join(out_dir, "ic_launcher.png"), optimize=True)

        # Round icon with clean circular mask
        mask = Image.new("L", (sz, sz), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, sz - 1, sz - 1], fill=255)
        rnd = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
        rnd.paste(im.resize((sz, sz), Image.Resampling.LANCZOS), (0, 0), mask)
        rnd.save(os.path.join(out_dir, "ic_launcher_round.png"), optimize=True)

        # Adaptive foreground (with safe inner padding)
        fg = Image.new("RGBA", (fg_sz, fg_sz), (15, 23, 42, 255))
        inner = int(fg_sz * 0.78)
        pad = (fg_sz - inner) // 2
        fg.paste(im.resize((inner, inner), Image.Resampling.LANCZOS), (pad, pad))
        fg.save(os.path.join(out_dir, "ic_launcher_foreground.png"), optimize=True)
    print("Synced premium App Icon across all 5 Android mipmap densities!")


def stage_remotion_assets():
    # Copy Nano Banana Feature Banner raw key art
    banner_src = sorted(glob.glob(os.path.join(BRAIN_DIR, "mecha_forge_feature_banner*.jpg")))[-1]
    Image.open(banner_src).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS).save(
        os.path.join(REMOTION_PUB, "assets", "banner_key_art.jpg"), quality=94
    )

    # Copy all needed transparent PNG game assets into Remotion public/assets
    copies = [
        ("public/assets/gui/title_logo_3d.png", "title_logo_3d.png"),
        ("public/assets/brand/f7_mark.svg", "f7_mark.svg"),
        ("public/assets/bg/hangar_interior.png", "hangar_interior.png"),
        ("public/assets/bg/hangar_sky.png", "hangar_sky.png"),
        ("public/assets/bg/roof_door_left.png", "roof_door_left.png"),
        ("public/assets/bg/roof_door_right.png", "roof_door_right.png"),
        ("public/assets/battle/arena_0_wasteland.png", "arena_0_wasteland.png"),
        ("public/assets/battle/arena_1_sunset.png", "arena_1_sunset.png"),
        ("public/assets/battle/arena_2_orbital.png", "arena_2_orbital.png"),
        ("public/assets/battle/boss_vanguard.png", "boss_vanguard.png"),
        ("public/assets/battle/boss_titan.png", "boss_titan.png"),
        ("public/assets/battle/boss_dreadnought.png", "boss_dreadnought.png"),
        ("public/assets/battle/rogue_scout.png", "rogue_scout.png"),
        ("public/assets/battle/rogue_drone_sheet.png", "rogue_drone_sheet.png"),
        ("public/assets/mechas/class_0_scout.png", "class_0_scout.png"),
        ("public/assets/mechas/class_1_strider.png", "class_1_strider.png"),
        ("public/assets/mechas/class_2_vanguard.png", "class_2_vanguard.png"),
        ("public/assets/mechas/class_3_siege.png", "class_3_siege.png"),
        ("public/assets/mechas/class_4_titan.png", "class_4_titan.png"),
        ("public/assets/mechas/class_5_dreadnought.png", "class_5_dreadnought.png"),
        ("public/assets/mechas/stage_0.png", "stage_0.png"),
        ("public/assets/mechas/stage_2.png", "stage_2.png"),
        ("public/assets/mechas/stage_4.png", "stage_4.png"),
        ("public/assets/sprites/welding_arm_sheet.png", "welding_arm_sheet.png"),
        ("public/assets/sprites/cargo_drone_sheet.png", "cargo_drone_sheet.png"),
        ("public/assets/sprites/thruster_flame_sheet.png", "thruster_flame_sheet.png"),
        ("public/assets/sprites/bot_sparky.png", "bot_sparky.png"),
        ("public/assets/sprites/bot_magneto.png", "bot_magneto.png"),
        ("public/assets/sprites/bot_vulcan.png", "bot_vulcan.png"),
        ("public/assets/weapons/wpn_gatling.png", "wpn_gatling.png"),
        ("public/assets/weapons/wpn_railgun.png", "wpn_railgun.png"),
        ("public/assets/weapons/wpn_blade.png", "wpn_blade.png"),
        ("public/assets/weapons/wpn_missiles.png", "wpn_missiles.png"),
        ("public/assets/weapons/wpn_shield.png", "wpn_shield.png"),
        ("public/assets/ui/icon_alloy.png", "icon_alloy.png"),
        ("public/assets/ui/icon_blueprint.png", "icon_blueprint.png"),
        ("public/assets/ui/icon_rocket.png", "icon_rocket.png"),
        ("public/assets/ui/icon_skill_missile.png", "icon_skill_missile.png"),
        ("public/assets/ui/icon_skill_beam.png", "icon_skill_beam.png"),
        ("public/assets/ui/icon_skill_parry.png", "icon_skill_parry.png"),
    ]
    for src_rel, dst_name in copies:
        src = os.path.join(PROJECT, src_rel)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(REMOTION_PUB, "assets", dst_name))
    print(f"Staged {len(copies)} crisp art assets into Remotion public/assets!")


def generate_mechanical_trailer_sfx():
    """
    Synthesize a punchy, studio-grade 30.0s PURE MECHANICAL & SCI-FI COMBAT SFX track
    (44.1kHz stereo WAV, ZERO musical instruments / ZERO instrumental BGM!).
    Synced frame-accurately to our 30s (900 frames @ 30fps) Remotion Promo Trailer!
    """
    sr = 44100
    dur = 30.0
    n = int(sr * dur)
    buf_l = [0.0] * n
    buf_r = [0.0] * n
    rng = random.Random(777)

    def add_sample(idx, vl, vr):
        if 0 <= idx < n:
            buf_l[idx] += vl
            buf_r[idx] += vr

    def add_sub_boom(t0, length=0.75, f_start=115.0, f_end=30.0, amp=0.55):
        i0 = int(t0 * sr)
        cnt = int(length * sr)
        phase = 0.0
        for i in range(cnt):
            p = i / cnt
            freq = f_start * ((f_end / f_start) ** p)
            phase += 2.0 * math.pi * freq / sr
            env = math.sin(min(1.0, p * 18) * math.pi * 0.5) * ((1.0 - p) ** 1.7)
            noise = (rng.random() * 2 - 1) * 0.25 * ((1.0 - p) ** 2.4)
            v = (math.sin(phase) + noise) * env * amp
            add_sample(i0 + i, v, v)

    def add_whoosh(t0, length=0.55, amp=0.35, pan=0.0):
        i0 = int(t0 * sr)
        cnt = int(length * sr)
        lp = 0.0
        for i in range(cnt):
            p = i / cnt
            env = math.sin(p * math.pi) ** 1.4
            alpha = 0.04 + 0.35 * math.sin(p * math.pi)
            raw = rng.random() * 2 - 1
            lp += alpha * (raw - lp)
            v = lp * env * amp
            add_sample(i0 + i, v * (1 - max(0, pan)), v * (1 + min(0, pan)))

    def add_weld_spark(t0, length=0.14, amp=0.22, pan=0.0):
        i0 = int(t0 * sr)
        cnt = int(length * sr)
        prev = 0.0
        for i in range(cnt):
            p = i / cnt
            env = (1.0 - p) ** 1.6
            raw = rng.random() * 2 - 1
            hp = raw - prev * 0.85
            prev = raw
            crackle = 1.0 if (i % 190) < 40 else 0.45
            v = hp * env * amp * crackle
            add_sample(i0 + i, v * (1 - max(0, pan)), v * (1 + min(0, pan)))

    def add_hydraulic_clank(t0, amp=0.42):
        add_sub_boom(t0, 0.22, 240.0, 58.0, amp * 0.7)
        add_weld_spark(t0 + 0.02, 0.16, amp * 0.45)

    def add_klaxon(t0, amp=0.26):
        for k in range(2):
            i0 = int((t0 + k * 0.36) * sr)
            cnt = int(0.24 * sr)
            phase = 0.0
            for i in range(cnt):
                p = i / cnt
                freq = 360.0 - 90.0 * p
                phase += 2.0 * math.pi * freq / sr
                env = math.sin(min(1.0, p * 12) * math.pi * 0.5) * (1.0 - p * 0.35)
                # Saw-like filtered industrial horn
                v = (math.sin(phase) + 0.35 * math.sin(phase * 2) + 0.15 * math.sin(phase * 3)) * 0.55 * env * amp
                add_sample(i0 + i, v, v)

    def add_thruster_roar(t0, length=2.4, amp=0.38):
        i0 = int(t0 * sr)
        cnt = int(length * sr)
        lp1 = 0.0
        lp2 = 0.0
        for i in range(cnt):
            p = i / cnt
            env = min(1.0, p * 5) * ((1.0 - p) ** 0.9)
            raw = rng.random() * 2 - 1
            lp1 += 0.09 * (raw - lp1)
            lp2 += 0.02 * (raw - lp2)
            v = (lp1 * 0.65 + lp2 * 1.1) * env * amp
            add_sample(i0 + i, v, v)

    def add_plasma_beam(t0, length=1.1, amp=0.48):
        i0 = int(t0 * sr)
        cnt = int(length * sr)
        phase = 0.0
        for i in range(cnt):
            p = i / cnt
            freq = 180.0 - 95.0 * p + 25.0 * math.sin(p * 45)
            phase += 2.0 * math.pi * freq / sr
            env = min(1.0, p * 14) * ((1.0 - p) ** 1.1)
            crackle = (rng.random() * 2 - 1) * 0.35
            v = (math.sin(phase) * 0.75 + crackle) * env * amp
            add_sample(i0 + i, v, v)

    def add_parry_clang(t0, amp=0.45):
        i0 = int(t0 * sr)
        cnt = int(0.42 * sr)
        for i in range(cnt):
            p = i / cnt
            env = (1.0 - p) ** 2.2
            t = i / sr
            v = (math.sin(2 * math.pi * 680 * t) + 0.6 * math.sin(2 * math.pi * 1360 * t) + 0.35 * math.sin(2 * math.pi * 2120 * t)) * 0.4 * env * amp
            add_sample(i0 + i, v, v)

    # Subtle clean industrial hangar ventilation hum underneath (pure air ambience, zero music)
    lp_amb = 0.0
    for i in range(n):
        raw = rng.random() * 2 - 1
        lp_amb += 0.012 * (raw - lp_amb)
        fade = min(1.0, i / (sr * 0.6)) * min(1.0, (n - i) / (sr * 0.8))
        v = lp_amb * 0.14 * fade
        buf_l[i] += v
        buf_r[i] += v

    # SCENE 1 (0.0s - 3.0s): EXPLOSIVE HOOK SLAM + FLYBY
    add_sub_boom(0.05, 0.7, 130, 32, 0.60)
    add_whoosh(0.55, 0.65, 0.42, -0.3)
    add_hydraulic_clank(1.25, 0.45)
    add_whoosh(2.2, 0.7, 0.45, 0.3)

    # SCENE 2 (3.0s - 8.5s): HANGAR ASSEMBLY MONTAGE (0% -> 100%)
    for k, wt in enumerate((3.2, 3.6, 4.1, 4.5, 5.0, 5.4, 6.0, 6.4, 7.0, 7.5)):
        add_weld_spark(wt, 0.16, 0.28, -0.35 if k % 2 == 0 else 0.35)
    for ct in (4.0, 5.3, 6.6, 7.9):
        add_hydraulic_clank(ct, 0.46)

    # SCENE 3 (8.5s - 13.0s): BLAST DOORS & IGNITE LAUNCH LIFTOFF!
    add_klaxon(8.6, 0.25)
    add_whoosh(9.2, 0.8, 0.36, 0.0)
    add_sub_boom(10.0, 0.85, 110, 28, 0.65)
    add_thruster_roar(10.05, 2.6, 0.46)

    # SCENE 4 (13.0s - 20.5s): LIVE BATTLE & COLOSSAL BOSS RAID!
    add_klaxon(13.15, 0.30)
    for gt in (14.1, 14.35, 14.6, 14.85, 15.1, 15.35, 15.6):
        add_weld_spark(gt, 0.07, 0.30, -0.2)
    add_whoosh(15.7, 0.55, 0.42, 0.25)
    add_whoosh(15.95, 0.55, 0.42, -0.25)
    add_parry_clang(16.75, 0.52)
    add_plasma_beam(17.45, 1.35, 0.52)
    add_sub_boom(18.75, 1.15, 120, 24, 0.72)
    add_sub_boom(19.05, 0.85, 95, 26, 0.50)

    # SCENE 5 (20.5s - 25.5s): ARMORY WEAPONS, 6 MECHA CLASSES & BOTS
    for t_cut in (20.6, 21.7, 22.8, 23.9, 24.8):
        add_whoosh(t_cut, 0.38, 0.34, 0.0)
        add_hydraulic_clank(t_cut + 0.14, 0.38)

    # SCENE 6 (25.5s - 30.0s): LOGO SLAM & GOOGLE PLAY CTA FINALE
    add_whoosh(25.35, 0.45, 0.40, 0.0)
    add_sub_boom(25.75, 0.95, 125, 28, 0.68)
    add_parry_clang(25.80, 0.32)
    add_hydraulic_clank(27.2, 0.35)

    # Soft-clip normalize to crisp -1 dBFS stereo 16-bit WAV
    out_wav = os.path.join(REMOTION_PUB, "audio", "trailer_sfx.wav")
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        frames = bytearray()
        for i in range(n):
            sl = max(-0.95, min(0.95, math.tanh(buf_l[i])))
            sr_v = max(-0.95, min(0.95, math.tanh(buf_r[i])))
            frames.extend(struct.pack("<hh", int(sl * 32767), int(sr_v * 32767)))
        wf.writeframes(frames)
    print(f"Synthesized 30.0s pure mechanical SFX trailer audio: {out_wav}")


def main():
    export_playstore_icon_and_android_mipmaps()
    stage_remotion_assets()
    generate_mechanical_trailer_sfx()
    print("ALL MARKETING BASE ASSETS & MECHANICAL AUDIO READY!")


if __name__ == "__main__":
    main()
