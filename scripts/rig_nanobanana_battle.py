import os
import colorsys
from PIL import Image, ImageDraw, ImageEnhance, ImageChops

MECHA_DIR = r"c:\Mecha Forge\public\assets\mechas"
SPRITE_DIR = r"c:\Mecha Forge\public\assets\sprites"
OUT_RIG = r"c:\Mecha Forge\public\assets\rigs"
os.makedirs(OUT_RIG, exist_ok=True)

CLASS_FILES = [
    (0, "class_0_scout.png", False),
    (1, "class_1_strider.png", True),
    (2, "class_2_vanguard.png", False),
    (3, "class_3_siege.png", False),
    (4, "class_4_titan.png", True),
    (5, "class_5_dreadnought.png", True),
]


def regrade_rogue_palette(src: Image.Image, style: str) -> Image.Image:
    """
    Transform a hyper-detailed Nano Banana Mecha or Drone into a fierce, menacing
    Obsidian-Crimson / Shadow-Violet Rogue Enemy or Colossal Boss while keeping
    100% of the crisp anime ink linework and mechanical shading intact!
    """
    im = src.convert("RGBA")
    w, h = im.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sp = im.load()
    dp = out.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 10:
                continue
            rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
            hh, ss, vv = colorsys.rgb_to_hsv(rf, gf, bf)

            # Preserve crisp black anime ink lines
            if vv < 0.18:
                dp[x, y] = (r, g, b, a)
                continue

            if style == "crimson_obsidian":
                # Bright glowing cyan/blue visors -> glowing fierce crimson-orange!
                if 0.42 <= hh <= 0.68 and ss > 0.35 and vv > 0.45:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.02, min(1.0, ss * 1.25), min(1.0, vv * 1.15))
                # Colored armor accents -> deep glowing crimson
                elif ss > 0.28:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.98, min(1.0, ss * 1.15), max(0.22, vv * 0.92))
                # White/light armor plates -> dark gunmetal-obsidian steel
                else:
                    v2 = max(0.16, vv * 0.44)
                    nr, ng, nb = v2 * 0.94, v2 * 0.90, min(1.0, v2 * 1.06)
            elif style == "shadow_violet":
                if 0.42 <= hh <= 0.68 and ss > 0.35 and vv > 0.45:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.92, 0.95, min(1.0, vv * 1.15))
                elif ss > 0.25:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.78, min(1.0, ss * 1.15), max(0.25, vv * 0.88))
                else:
                    v2 = max(0.18, vv * 0.48)
                    nr, ng, nb = v2 * 0.96, v2 * 0.86, min(1.0, v2 * 1.14)
            else:  # molten_overlord (Obsidian + Blazing Solar Crimson/Gold Boss!)
                if 0.42 <= hh <= 0.65 and ss > 0.35 and vv > 0.5:
                    # Cyan cores -> fiery molten orange-red!
                    nr, ng, nb = colorsys.hsv_to_rgb(0.04, 1.0, 1.0)
                elif ss > 0.30:
                    # Keep golden/red armor blazing fiery crimson-gold!
                    th = 0.01 if hh < 0.06 or hh > 0.9 else 0.08
                    nr, ng, nb = colorsys.hsv_to_rgb(th, min(1.0, ss * 1.18), min(1.0, vv * 1.02))
                else:
                    # Dark carbon-obsidian inner armor
                    v2 = max(0.15, vv * 0.38)
                    nr, ng, nb = v2 * 1.02, v2 * 0.90, v2 * 0.96

            dp[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)

    rgb = ImageEnhance.Contrast(out.convert("RGB")).enhance(1.12)
    return Image.merge("RGBA", (*rgb.split(), out.getchannel("A")))


def slice_mecha_rig(img: Image.Image, prefix: str, has_wings: bool):
    """
    Slice a 440x420 Nano Banana Mecha into 6 clean overlapping 2D skeletal parts
    so Canvas can animate every limb at 60 FPS with ZERO seams or gaps!
    All parts stay in the shared 440x420 coordinate frame for exact pivot rotation.
    """
    w, h = img.size  # 440x420
    alpha = img.getchannel("A")

    def extract(mask_fn):
        m = Image.new("L", (w, h), 0)
        d = ImageDraw.Draw(m)
        mask_fn(d)
        part = img.copy()
        part.putalpha(ImageChops.multiply(alpha, m))
        return part

    # 1. Head (neck pivot: 220, 102)
    head = extract(lambda d: d.ellipse([172, 10, 268, 114], fill=255))

    # 2. Left Leg & Right Leg (hip pivots: 184, 214 and 256, 214)
    # Overlap top of thigh slightly into pelvis (y=198) so hip rotation never opens a gap!
    leg_l = extract(lambda d: d.polygon([(70, 212), (220, 200), (220, 420), (50, 420)], fill=255))
    leg_r = extract(lambda d: d.polygon([(220, 200), (370, 212), (390, 420), (220, 420)], fill=255))

    # 3. Arms (shoulder pivots: 162, 124 and 278, 124)
    if has_wings:
        # For winged classes, keep epic wings attached to torso and isolate forearms cleanly!
        arm_l = extract(lambda d: d.rounded_rectangle([92, 134, 178, 258], radius=24, fill=255))
        arm_r = extract(lambda d: d.rounded_rectangle([262, 134, 348, 258], radius=24, fill=255))

        def mask_torso_winged(d):
            d.rectangle([0, 0, w, 240], fill=255)
            # Carve out forearms & head softly (leave small shoulder/neck overlap!)
            d.ellipse([180, 14, 260, 96], fill=0)
            d.rounded_rectangle([96, 152, 168, 258], radius=18, fill=0)
            d.rounded_rectangle([272, 152, 344, 258], radius=18, fill=0)
            # Also include center waist/pelvis flap down to y=246
            d.polygon([(164, 185), (276, 185), (264, 248), (176, 248)], fill=255)

        torso = extract(mask_torso_winged)
    else:
        # Full shoulder + arm articulation for Scout, Vanguard, Siege — cleanly angled outward away from hip skirts!
        arm_l = extract(lambda d: d.polygon([(35, 68), (170, 86), (160, 172), (150, 264), (35, 264)], fill=255))
        arm_r = extract(lambda d: d.polygon([(270, 86), (405, 68), (405, 264), (290, 264), (280, 172)], fill=255))

        def mask_torso_std(d):
            d.polygon([(156, 86), (284, 86), (288, 236), (152, 236)], fill=255)
            d.ellipse([156, 96, 284, 236], fill=255)

        torso = extract(mask_torso_std)

    # Save compact half-res (220x210) PNGs for blazing 60 FPS mobile GPU rendering!
    for name, part in (
        ("head", head),
        ("torso", torso),
        ("arm_l", arm_l),
        ("arm_r", arm_r),
        ("leg_l", leg_l),
        ("leg_r", leg_r),
    ):
        part.resize((220, 210), Image.Resampling.LANCZOS).save(
            os.path.join(OUT_RIG, f"{prefix}_{name}.png"), optimize=True
        )
    print(f"Rigged 6 articulated parts for {prefix}")


def main():
    # 1. Rig all 6 Player Mecha Classes (100% Nano Banana Art!)
    loaded = {}
    for cid, fname, has_wings in CLASS_FILES:
        im = Image.open(os.path.join(MECHA_DIR, fname)).convert("RGBA")
        loaded[cid] = (im, has_wings)
        slice_mecha_rig(im, f"hero_{cid}", has_wings)

    # 2. Create Fierce Crimson/Obsidian Nano Banana Rogue Enemy & Colossal Boss Rigs!
    # Enemy Mech 0: Rogue Spec-Ops Scout (Obsidian + Crimson)
    e0 = regrade_rogue_palette(loaded[0][0], "crimson_obsidian")
    slice_mecha_rig(e0, "enemy_scout", False)
    e0.save(os.path.join(OUT_RIG, "preview_enemy_scout.png"), optimize=True)

    # Enemy Mech 1: Rogue Heavy Siege Gunner (Obsidian + Crimson)
    e1 = regrade_rogue_palette(loaded[3][0], "crimson_obsidian")
    slice_mecha_rig(e1, "enemy_siege", False)

    # Colossal Boss 0: CRIMSON VANGUARD (Obsidian + Blood Crimson + Molten Core)
    b0 = regrade_rogue_palette(loaded[2][0], "crimson_obsidian")
    slice_mecha_rig(b0, "boss_vanguard", False)
    b0.save(os.path.join(OUT_RIG, "preview_boss_vanguard.png"), optimize=True)

    # Colossal Boss 1: SHADOW ORBITAL TITAN (Midnight Violet + Crimson Core)
    b1 = regrade_rogue_palette(loaded[4][0], "shadow_violet")
    slice_mecha_rig(b1, "boss_titan", True)

    # Colossal Boss 2: OVERLORD SOLAR DREADNOUGHT (Obsidian + Blazing Solar Crimson!)
    b2 = regrade_rogue_palette(loaded[5][0], "molten_overlord")
    slice_mecha_rig(b2, "boss_dreadnought", True)
    b2.save(os.path.join(OUT_RIG, "preview_boss_dreadnought.png"), optimize=True)

    # 3. Re-grade Nano Banana 4-frame Cargo Drone Sheet into Crimson Rogue Hunter Drone Sheet!
    drone_src = Image.open(os.path.join(SPRITE_DIR, "cargo_drone_sheet.png")).convert("RGBA")
    rogue_drone = regrade_rogue_palette(drone_src, "crimson_obsidian")
    rogue_drone.save(os.path.join(OUT_RIG, "rogue_drone_sheet.png"), optimize=True)
    print("Created 4-frame Nano Banana Rogue Hunter Drone Sheet!")

    print("ALL 100% NANO BANANA 6-BONE RIGS & CRIMSON ROGUE BOSSES GENERATED!")


if __name__ == "__main__":
    main()
