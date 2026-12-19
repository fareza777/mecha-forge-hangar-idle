import os
import glob
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw, ImageChops

ROOT = r"c:\Mecha Forge\public\assets"


def cel_finish(path: str, out_size: int, outline_px: int = 5):
    im = Image.open(path).convert("RGBA")
    rgb = im.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(1.26)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.18)
    alpha = im.getchannel("A")
    # Crisp alpha floor so no foggy semi-transparent edges remain
    alpha = alpha.point(lambda a: 0 if a < 22 else a)
    im = Image.merge("RGBA", (*rgb.split(), alpha))

    dilated = alpha.filter(ImageFilter.MaxFilter(outline_px * 2 + 1))
    outline = Image.new("RGBA", im.size, (16, 24, 38, 255))
    outline.putalpha(dilated)

    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(outline, (0, 0))
    out.alpha_composite(im, (0, 0))
    out.resize((out_size, out_size), Image.Resampling.LANCZOS).save(path, optimize=True)
    print(f"Cel-finished ({out_size}px): {os.path.basename(path)}")


def clean_intermediate_mecha_stages():
    """
    Re-composite class_1..5_stage_1..4 with ZERO GaussianBlur mask haze!
    Uses razor-sharp cel-edged anatomical regions so Heavy Vanguard/Strider/etc.
    have zero rectangular blue blur halos around shoulders or waist.
    """
    mecha_dir = os.path.join(ROOT, "mechas")
    skeleton = Image.open(os.path.join(mecha_dir, "stage_0.png")).convert("RGBA")
    STAGE_W, STAGE_H = skeleton.size
    class_names = ["scout", "strider", "vanguard", "siege", "titan", "dreadnought"]

    for idx in range(1, 6):
        cname = class_names[idx]
        full_path = os.path.join(mecha_dir, f"class_{idx}_{cname}.png")
        if not os.path.exists(full_path):
            continue
        aligned = Image.open(full_path).convert("RGBA")

        def compose_sharp(mask_fn):
            base = skeleton.copy()
            part = aligned.copy()
            m = Image.new("L", (STAGE_W, STAGE_H), 0)
            md = ImageDraw.Draw(m)
            mask_fn(md, STAGE_W, STAGE_H)
            # Crisp 1px anti-aliased edge, ZERO soft rectangular halo!
            part_a = ImageChops.multiply(part.getchannel("A"), m)
            part.putalpha(part_a)
            base.alpha_composite(part)
            return base

        # Stage 1: Legs & Pelvis
        s1 = compose_sharp(lambda d, w, h: d.rectangle([int(w * 0.22), int(h * 0.50), int(w * 0.78), h], fill=255))
        s1.save(os.path.join(mecha_dir, f"class_{idx}_stage_1.png"), optimize=True)

        # Stage 2: Legs + Torso Core
        def mask_s2(d, w, h):
            d.rectangle([int(w * 0.22), int(h * 0.50), int(w * 0.78), h], fill=255)
            d.rounded_rectangle([int(w * 0.30), int(h * 0.25), int(w * 0.70), int(h * 0.56)], radius=18, fill=255)

        s2 = compose_sharp(mask_s2)
        s2.save(os.path.join(mecha_dir, f"class_{idx}_stage_2.png"), optimize=True)

        # Stage 3: Legs + Torso + Lower Arms (keep shoulder tops intact except head center!)
        def mask_s3(d, w, h):
            d.rectangle([0, int(h * 0.26), w, h], fill=255)
            d.rectangle([0, int(h * 0.14), int(w * 0.36), int(h * 0.30)], fill=255)
            d.rectangle([int(w * 0.64), int(h * 0.14), w, int(h * 0.30)], fill=255)

        s3 = compose_sharp(mask_s3)
        s3.save(os.path.join(mecha_dir, f"class_{idx}_stage_3.png"), optimize=True)

        # Stage 4: Full armored body + full shoulders, ONLY helmet/head missing until Stage 5!
        def mask_s4(d, w, h):
            d.rectangle([0, 0, w, h], fill=255)
            d.ellipse([int(w * 0.37), 0, int(w * 0.63), int(h * 0.25)], fill=0)

        s4 = compose_sharp(mask_s4)
        s4.save(os.path.join(mecha_dir, f"class_{idx}_stage_4.png"), optimize=True)
        print(f"Cleaned razor-sharp intermediate stages for class_{idx}_{cname}")


def main():
    for name in ("enemy_drone.png", "enemy_walker.png", "enemy_gunship.png"):
        p = os.path.join(ROOT, "battle", name)
        if os.path.exists(p):
            cel_finish(p, 192, outline_px=5)

    for name in ("boss_krab.png", "boss_aegis.png", "boss_leviathan.png"):
        p = os.path.join(ROOT, "battle", name)
        if os.path.exists(p):
            cel_finish(p, 320, outline_px=6)

    for name in ("wpn_gatling.png", "wpn_railgun.png", "wpn_blade.png", "wpn_missiles.png", "wpn_repair.png", "wpn_shield.png"):
        p = os.path.join(ROOT, "weapons", name)
        if os.path.exists(p):
            cel_finish(p, 160, outline_px=5)

    for name in ("icon_skill_missile.png", "icon_skill_beam.png", "icon_skill_parry.png", "icon_battle.png"):
        p = os.path.join(ROOT, "ui", name)
        if os.path.exists(p):
            cel_finish(p, 128, outline_px=5)

    clean_intermediate_mecha_stages()
    print("ALL BATTLE ASSETS FINISHED & MECHA STAGES CLEANED!")


if __name__ == "__main__":
    main()
