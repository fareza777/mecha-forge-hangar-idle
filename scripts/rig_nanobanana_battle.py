import os
import math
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


def cylindrical_turn_right(part: Image.Image, cx: float, radius: float, yaw_deg: float = 34.0, shade_far: float = 0.78) -> Image.Image:
    """
    True 2.5D cylindrical projection turn: rotates a front-facing Mecha head or torso
    by +yaw_deg around the vertical Y-axis so the visor, chest core, and vents
    genuinely face RIGHT in heroic 3/4 anime side-combat perspective!
    """
    w, h = part.size
    src = part.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dst = out.load()
    yaw = math.radians(yaw_deg)

    for y in range(h):
        for x in range(w):
            dx = (x - cx) / radius
            if abs(dx) >= 0.995:
                continue
            # Output angle on cylinder surface (-pi/2 .. +pi/2)
            theta_out = math.asin(dx)
            # Corresponding source angle on front-facing cylinder before turning right
            theta_src = theta_out - yaw
            # Clamp wrap slightly so back-side silhouette stays solid and crisp
            if theta_src < -math.pi * 0.49 or theta_src > math.pi * 0.49:
                continue
            sx_f = cx + math.sin(theta_src) * radius
            sx0 = int(math.floor(sx_f))
            sx1 = min(w - 1, sx0 + 1)
            if sx0 < 0 or sx0 >= w:
                continue
            frac = sx_f - sx0
            r0, g0, b0, a0 = src[sx0, y]
            r1, g1, b1, a1 = src[sx1, y]
            a = int(a0 * (1 - frac) + a1 * frac)
            if a < 12:
                continue
            r = r0 * (1 - frac) + r1 * frac
            g = g0 * (1 - frac) + g1 * frac
            b = b0 * (1 - frac) + b1 * frac

            # Subtle 3D cylindrical depth shading: far-left back edge gets cool anime shadow
            shade = 1.0 if dx > -0.15 else (shade_far + (1.0 - shade_far) * ((dx + 1.0) / 0.85))
            dst[x, y] = (
                max(0, min(255, int(r * shade))),
                max(0, min(255, int(g * shade))),
                max(0, min(255, int(b * min(1.0, shade * 1.04)))),
                a,
            )
    return out


def shade_depth(part: Image.Image, factor: float = 0.80) -> Image.Image:
    """Apply subtle atmospheric shadow to far-side background limbs for true 3/4 depth."""
    im = part.convert("RGBA")
    rgb = ImageEnhance.Brightness(im.convert("RGB")).enhance(factor)
    return Image.merge("RGBA", (*rgb.split(), im.getchannel("A")))


def regrade_rogue_palette(src: Image.Image, style: str) -> Image.Image:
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

            if vv < 0.18:
                dp[x, y] = (r, g, b, a)
                continue

            if style == "crimson_obsidian":
                if 0.42 <= hh <= 0.68 and ss > 0.35 and vv > 0.45:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.02, min(1.0, ss * 1.25), min(1.0, vv * 1.15))
                elif ss > 0.28:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.98, min(1.0, ss * 1.15), max(0.22, vv * 0.92))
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
            else:
                if 0.42 <= hh <= 0.65 and ss > 0.35 and vv > 0.5:
                    nr, ng, nb = colorsys.hsv_to_rgb(0.04, 1.0, 1.0)
                elif ss > 0.30:
                    th = 0.01 if hh < 0.06 or hh > 0.9 else 0.08
                    nr, ng, nb = colorsys.hsv_to_rgb(th, min(1.0, ss * 1.18), min(1.0, vv * 1.02))
                else:
                    v2 = max(0.15, vv * 0.38)
                    nr, ng, nb = v2 * 1.02, v2 * 0.90, v2 * 0.96

            dp[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)

    rgb = ImageEnhance.Contrast(out.convert("RGB")).enhance(1.12)
    return Image.merge("RGBA", (*rgb.split(), out.getchannel("A")))


def slice_mecha_rig_3quarter(img: Image.Image, prefix: str, has_wings: bool):
    """
    Slice a 440x420 Nano Banana Mecha into 6 clean 3/4-TURNED combat parts FACING RIGHT!
    (For enemies facing LEFT, the renderer cleanly mirrors scale(-1, 1) so both sides
    face EACH OTHER in genuine 3/4 side-combat perspective!)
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

    # 1. Head turned +36° to face RIGHT!
    head_raw = extract(lambda d: d.ellipse([172, 10, 268, 114], fill=255))
    head = cylindrical_turn_right(head_raw, cx=220, radius=54, yaw_deg=36.0, shade_far=0.76)

    # 2. Legs: Rear leg (left, far side -> shaded 0.80x) & Lead leg (right, foreground)
    leg_l_raw = extract(lambda d: d.polygon([(70, 212), (220, 200), (220, 420), (50, 420)], fill=255))
    leg_r_raw = extract(lambda d: d.polygon([(220, 200), (370, 212), (390, 420), (220, 420)], fill=255))
    leg_l = shade_depth(leg_l_raw, 0.80)
    leg_r = leg_r_raw

    # 3. Arms & Torso (Torso turned +32° to face RIGHT!)
    if has_wings:
        arm_l_raw = extract(lambda d: d.rounded_rectangle([92, 134, 174, 258], radius=24, fill=255))
        arm_r_raw = extract(lambda d: d.rounded_rectangle([266, 134, 348, 258], radius=24, fill=255))
        arm_l = shade_depth(arm_l_raw, 0.78)
        arm_r = arm_r_raw

        def mask_torso_winged(d):
            d.rectangle([0, 0, w, 240], fill=255)
            d.ellipse([180, 14, 260, 96], fill=0)
            d.rounded_rectangle([96, 152, 168, 258], radius=18, fill=0)
            d.rounded_rectangle([272, 152, 344, 258], radius=18, fill=0)
            d.polygon([(164, 185), (276, 185), (264, 248), (176, 248)], fill=255)

        torso_raw = extract(mask_torso_winged)
        # Keep wings crisp while turning central core +28° right!
        torso = cylindrical_turn_right(torso_raw, cx=220, radius=195, yaw_deg=24.0, shade_far=0.82)
    else:
        arm_l_raw = extract(lambda d: d.polygon([(35, 68), (170, 86), (160, 172), (150, 264), (35, 264)], fill=255))
        arm_r_raw = extract(lambda d: d.polygon([(270, 86), (405, 68), (405, 264), (290, 264), (280, 172)], fill=255))
        arm_l = shade_depth(arm_l_raw, 0.78)
        arm_r = arm_r_raw

        def mask_torso_std(d):
            d.polygon([(156, 86), (284, 86), (288, 236), (152, 236)], fill=255)
            d.ellipse([156, 96, 284, 236], fill=255)

        torso_raw = extract(mask_torso_std)
        torso = cylindrical_turn_right(torso_raw, cx=220, radius=82, yaw_deg=32.0, shade_far=0.76)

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
    print(f"Rigged 3/4-turned parts (facing RIGHT) for {prefix}")


def main():
    loaded = {}
    for cid, fname, has_wings in CLASS_FILES:
        im = Image.open(os.path.join(MECHA_DIR, fname)).convert("RGBA")
        loaded[cid] = (im, has_wings)
        slice_mecha_rig_3quarter(im, f"hero_{cid}", has_wings)

    e0 = regrade_rogue_palette(loaded[0][0], "crimson_obsidian")
    slice_mecha_rig_3quarter(e0, "enemy_scout", False)

    e1 = regrade_rogue_palette(loaded[3][0], "crimson_obsidian")
    slice_mecha_rig_3quarter(e1, "enemy_siege", False)

    b0 = regrade_rogue_palette(loaded[2][0], "crimson_obsidian")
    slice_mecha_rig_3quarter(b0, "boss_vanguard", False)

    b1 = regrade_rogue_palette(loaded[4][0], "shadow_violet")
    slice_mecha_rig_3quarter(b1, "boss_titan", True)

    b2 = regrade_rogue_palette(loaded[5][0], "molten_overlord")
    slice_mecha_rig_3quarter(b2, "boss_dreadnought", True)

    drone_src = Image.open(os.path.join(SPRITE_DIR, "cargo_drone_sheet.png")).convert("RGBA")
    rogue_drone = regrade_rogue_palette(drone_src, "crimson_obsidian")
    rogue_drone.save(os.path.join(OUT_RIG, "rogue_drone_sheet.png"), optimize=True)
    print("ALL 3/4 SIDE-FACING NANO BANANA MECHA RIGS COMPLETE!")


if __name__ == "__main__":
    main()
