import os
import glob
import colorsys
from PIL import Image, ImageEnhance

MECHA_DIR = r"c:\Mecha Forge\public\assets\mechas"
SPRITE_DIR = r"c:\Mecha Forge\public\assets\sprites"
OUT_BATTLE = r"c:\Mecha Forge\public\assets\battle"
OUT_RIGS = r"c:\Mecha Forge\public\assets\rigs"
os.makedirs(OUT_BATTLE, exist_ok=True)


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


def main():
    # Clean up old broken sliced limb pieces so bundle stays super lightweight & clean!
    if os.path.exists(OUT_RIGS):
        for p in glob.glob(os.path.join(OUT_RIGS, "*.png")):
            os.remove(p)

    # Generate 100% INTACT, UN-SLICED high-craft Nano Banana Crimson Rogue Enemies & Colossal Bosses!
    exports = [
        ("class_0_scout.png", "crimson_obsidian", "rogue_scout.png"),
        ("class_3_siege.png", "crimson_obsidian", "rogue_siege.png"),
        ("class_2_vanguard.png", "crimson_obsidian", "boss_vanguard.png"),
        ("class_4_titan.png", "shadow_violet", "boss_titan.png"),
        ("class_5_dreadnought.png", "molten_overlord", "boss_dreadnought.png"),
    ]
    for src_name, style, out_name in exports:
        im = Image.open(os.path.join(MECHA_DIR, src_name)).convert("RGBA")
        regraded = regrade_rogue_palette(im, style)
        regraded.save(os.path.join(OUT_BATTLE, out_name), optimize=True)
        print(f"Saved 100% intact Nano Banana combat sprite: {out_name}")

    # 4-frame intact Nano Banana Crimson Rogue Hunter Drone Sheet
    drone = Image.open(os.path.join(SPRITE_DIR, "cargo_drone_sheet.png")).convert("RGBA")
    regrade_rogue_palette(drone, "crimson_obsidian").save(
        os.path.join(OUT_BATTLE, "rogue_drone_sheet.png"), optimize=True
    )
    print("Saved 4-frame intact Nano Banana Rogue Drone sheet!")


if __name__ == "__main__":
    main()
