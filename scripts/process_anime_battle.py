import os
import glob
import colorsys
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw

TMP_FRAMES = r"c:\Mecha Forge\scratch_frames"
OUT_BATTLE = r"c:\Mecha Forge\public\assets\battle"
BRAIN_DIR = r"C:\Users\ASUS\.gemini\antigravity\brain\eecf9599-9564-441d-a402-e6147ce13148"
os.makedirs(OUT_BATTLE, exist_ok=True)


def pack_sheet(prefix: str, out_name: str, frame_size: int, count: int, outline_px: int = 3):
    """Pack rendered Blender Freestyle frames into a crisp pivot-aligned horizontal sprite sheet."""
    sheet = Image.new("RGBA", (frame_size * count, frame_size), (0, 0, 0, 0))
    for i in range(count):
        p = os.path.join(TMP_FRAMES, prefix, f"f_{i:02d}.png")
        im = Image.open(p).convert("RGBA")
        # Boost anime vibrancy slightly while preserving pure alpha
        rgb = im.convert("RGB")
        rgb = ImageEnhance.Color(rgb).enhance(1.18)
        rgb = ImageEnhance.Contrast(rgb).enhance(1.10)
        alpha = im.getchannel("A").point(lambda a: 0 if a < 18 else a)
        im = Image.merge("RGBA", (*rgb.split(), alpha))

        # Crisp outer anime silhouette border reinforcing Freestyle internal ink lines
        if outline_px > 0:
            dilated = alpha.filter(ImageFilter.MaxFilter(outline_px * 2 + 1))
            out_ink = Image.new("RGBA", im.size, (14, 20, 34, 255))
            out_ink.putalpha(dilated)
            comp = Image.new("RGBA", im.size, (0, 0, 0, 0))
            comp.alpha_composite(out_ink)
            comp.alpha_composite(im)
            im = comp

        im = im.resize((frame_size, frame_size), Image.Resampling.LANCZOS)
        sheet.alpha_composite(im, (i * frame_size, 0))

    out_path = os.path.join(OUT_BATTLE, out_name)
    sheet.save(out_path, optimize=True)
    print(f"Packed {count}-frame sheet: {out_name} ({sheet.size[0]}x{sheet.size[1]})")
    return sheet


def generate_class_hero_variants(base_sheet: Image.Image):
    """
    Generate 6 authentic class-colored 6-frame animated Hero Combat Sheets
    matching our 6 Hangar Mecha Classes:
      0: Scout MK-I (White + Safety Orange) — original
      1: Recon Strider (White + Electric Teal)
      2: Heavy Vanguard (Cobalt Blue + Gold)
      3: Siege Walker (Tactical Olive + Amber)
      4: Orbital Titan (Pearl Silver + Cyan)
      5: Solar Dreadnought (Obsidian Dark + Solar Gold)
    """
    base_sheet.save(os.path.join(OUT_BATTLE, "hero_combat_0.png"), optimize=True)

    # Palette transforms keyed on base orange accent & white armor regions
    configs = [
        # (id, accent_target_hue_0_1, accent_sat_mult, armor_tint_rgb, armor_dark_factor)
        (1, 0.50, 1.05, (0.94, 0.99, 1.00), 1.00),  # Strider: Teal accent
        (2, 0.13, 1.08, (0.42, 0.64, 0.98), 0.92),  # Vanguard: Cobalt armor + Gold accent
        (3, 0.10, 1.05, (0.58, 0.68, 0.50), 0.88),  # Siege: Olive armor + Amber accent
        (4, 0.54, 1.10, (0.90, 0.96, 1.00), 1.02),  # Titan: Pearl armor + Cyan accent
        (5, 0.12, 1.15, (0.28, 0.30, 0.38), 0.72),  # Dreadnought: Obsidian armor + Solar Gold
    ]

    w, h = base_sheet.size
    src_px = base_sheet.load()

    for cid, target_h, sat_m, armor_tint, dark_f in configs:
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dst_px = out.load()
        for y in range(h):
            for x in range(w):
                r, g, b, a = src_px[x, y]
                if a < 10:
                    continue
                rf, gf, bf = r / 255.0, g / 255.0, b / 255.0
                hh, ss, vv = colorsys.rgb_to_hsv(rf, gf, bf)
                # Detect warm orange accent pixels (hue 0.02..0.12, sat > 0.45)
                if 0.01 <= hh <= 0.12 and ss > 0.45 and vv > 0.35:
                    nr, ng, nb = colorsys.hsv_to_rgb(target_h, min(1.0, ss * sat_m), vv)
                    dst_px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
                # Detect bright neutral white/silver armor plates (low sat, high val)
                elif ss < 0.22 and vv > 0.45:
                    nr = min(255, int(r * armor_tint[0] * dark_f))
                    ng = min(255, int(g * armor_tint[1] * dark_f))
                    nb = min(255, int(b * armor_tint[2] * dark_f))
                    dst_px[x, y] = (nr, ng, nb, a)
                else:
                    dst_px[x, y] = (r, g, b, a)
        out.save(os.path.join(OUT_BATTLE, f"hero_combat_{cid}.png"), optimize=True)
        print(f"Generated 6-frame class combat sheet: hero_combat_{cid}.png")


def process_nano_banana_arenas():
    """
    Process our Nano Banana anime masterpiece (battle_bg_wasteland_*.jpg) into
    3 distinct high-craft 2D anime battlegrounds:
      0: Sunlit Industrial Wasteland Highway (original Nano Banana!)
      1: Burning Golden-Hour Sunset Metropolis Highway (cinematic warm anime grade + glowing lights)
      2: Midnight Starry Orbital Defense Highway (deep starry indigo night + glowing cyan deck/lights)
    """
    matches = sorted(glob.glob(os.path.join(BRAIN_DIR, "battle_bg_wasteland*.jpg")))
    if not matches:
        raise FileNotFoundError("Nano Banana battle_bg_wasteland image not found!")
    src = Image.open(matches[-1]).convert("RGB")
    # Crisp 960x540 (16:9) for buttery scrolling parallax on mobile GPU!
    base = src.resize((960, 540), Image.Resampling.LANCZOS)
    base.save(os.path.join(OUT_BATTLE, "arena_0_wasteland.png"), optimize=True)
    print("Saved Nano Banana Arena 0: arena_0_wasteland.png")

    # Arena 1: Dramatic Golden Hour Burning Sunset
    w, h = base.size
    sunset = base.copy()
    sp = sunset.load()
    for y in range(h):
        yf = y / h
        # Sky top gets fiery orange-amber, road gets rich warm twilight slate
        sky_w = max(0.0, 1.0 - yf * 1.65)
        for x in range(w):
            r, g, b = sp[x, y]
            if yf < 0.64:
                nr = min(255, int(r * (1.18 + 0.16 * sky_w) + 32 * sky_w))
                ng = min(255, int(g * (0.86 - 0.08 * sky_w) + 8 * sky_w))
                nb = min(255, int(b * (0.52 - 0.12 * sky_w)))
            else:
                nr = min(255, int(r * 1.08 + 10))
                ng = min(255, int(g * 0.90))
                nb = min(255, int(b * 0.78))
            sp[x, y] = (nr, ng, nb)
    sunset = ImageEnhance.Contrast(sunset).enhance(1.12)
    sunset.save(os.path.join(OUT_BATTLE, "arena_1_sunset.png"), optimize=True)
    print("Saved Arena 1: arena_1_sunset.png")

    # Arena 2: Midnight Starry Orbital Defense (Deep Indigo Night + Stars + Cyan Energy Glow!)
    night = base.copy()
    npix = night.load()
    for y in range(h):
        yf = y / h
        for x in range(w):
            r, g, b = npix[x, y]
            # Convert bright daytime blue sky to deep midnight starry cosmos!
            if yf < 0.56 and b > r + 15 and b > 125:
                nr = int(r * 0.16)
                ng = int(g * 0.22)
                nb = int(b * 0.42)
            elif yf < 0.64:
                nr = int(r * 0.36)
                ng = int(g * 0.45)
                nb = min(255, int(b * 0.72 + 12))
            else:
                # Metallic cyber-blue battle highway
                nr = int(r * 0.52)
                ng = int(g * 0.62)
                nb = min(255, int(b * 0.85 + 16))
            npix[x, y] = (nr, ng, nb)

    # Add natural scattered stars ONLY on dark sky pixels (never over clouds or bridge!)
    import random
    rng = random.Random(42)
    nd = ImageDraw.Draw(night)
    placed = 0
    for _ in range(900):
        if placed >= 85:
            break
        sx = rng.randint(4, w - 5)
        sy = rng.randint(4, int(h * 0.44))
        pr, pg, pb = npix[sx, sy]
        # Only place stars in deep dark sky gaps between clouds
        if pr < 32 and pg < 48 and pb < 95:
            rr = 2 if placed % 9 == 0 else 1
            col = (224, 242, 254) if placed % 3 else (254, 240, 138)
            nd.ellipse([sx - rr, sy - rr, sx + rr, sy + rr], fill=col)
            placed += 1
    night = ImageEnhance.Contrast(night).enhance(1.16)
    night.save(os.path.join(OUT_BATTLE, "arena_2_orbital.png"), optimize=True)
    print("Saved natural starry Arena 2: arena_2_orbital.png")


def main():
    hero_sheet = pack_sheet("hero_combat", "hero_combat_0.png", frame_size=240, count=6, outline_px=2)
    generate_class_hero_variants(hero_sheet)

    pack_sheet("enemy_drone", "enemy_drone_sheet.png", frame_size=180, count=6, outline_px=2)
    pack_sheet("enemy_walker", "enemy_walker_sheet.png", frame_size=200, count=6, outline_px=2)
    pack_sheet("enemy_gunship", "enemy_gunship_sheet.png", frame_size=200, count=6, outline_px=2)

    pack_sheet("boss_krab", "boss_krab_sheet.png", frame_size=300, count=6, outline_px=3)
    pack_sheet("boss_aegis", "boss_aegis_sheet.png", frame_size=300, count=6, outline_px=3)
    pack_sheet("boss_leviathan", "boss_leviathan_sheet.png", frame_size=300, count=6, outline_px=3)

    pack_sheet("vfx_explosion", "vfx_explosion_sheet.png", frame_size=180, count=6, outline_px=2)
    pack_sheet("vfx_impact", "vfx_impact_sheet.png", frame_size=140, count=4, outline_px=2)

    process_nano_banana_arenas()
    print("ALL ANIME BATTLE SHEETS & NANO BANANA ARENAS READY!")


if __name__ == "__main__":
    main()
