import os
import glob
from PIL import Image, ImageFilter, ImageEnhance

UI_DIR = r"c:\Mecha Forge\public\assets\ui"
SPRITE_DIR = r"c:\Mecha Forge\public\assets\sprites"

# Apply crisp cel-industrial dark charcoal outline (#1E293B) + subtle drop shadow & punchy saturation
# to all 3D Blender-baked icons and bots so they harmonize seamlessly with the 2D cel-shaded art!
TARGETS = [
    os.path.join(UI_DIR, "icon_alloy.png"),
    os.path.join(UI_DIR, "icon_blueprint.png"),
    os.path.join(UI_DIR, "icon_gift.png"),
    os.path.join(UI_DIR, "icon_trophy.png"),
    os.path.join(UI_DIR, "icon_shop.png"),
    os.path.join(UI_DIR, "icon_settings.png"),
    os.path.join(UI_DIR, "icon_conveyor.png"),
    os.path.join(UI_DIR, "icon_reactor.png"),
    os.path.join(UI_DIR, "icon_foundry.png"),
    os.path.join(UI_DIR, "icon_crate.png"),
    os.path.join(UI_DIR, "icon_rocket.png"),
    os.path.join(UI_DIR, "icon_fire.png"),
    os.path.join(UI_DIR, "icon_shield_noads.png"),
    os.path.join(SPRITE_DIR, "bot_sparky.png"),
    os.path.join(SPRITE_DIR, "bot_magneto.png"),
    os.path.join(SPRITE_DIR, "bot_vulcan.png"),
]

def cel_finish(path: str, outline_px: int = 5):
    im = Image.open(path).convert("RGBA")
    # Punch color & contrast slightly so 3D PBR renders look vibrant in bright Light Mode
    rgb = im.convert("RGB")
    rgb = ImageEnhance.Color(rgb).enhance(1.25)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.16)
    alpha = im.getchannel("A")
    im = Image.merge("RGBA", (*rgb.split(), alpha))

    # Build crisp dark slate cel outline by dilating alpha channel
    dilated = alpha.filter(ImageFilter.MaxFilter(outline_px * 2 + 1))
    outline = Image.new("RGBA", im.size, (22, 32, 50, 255))
    outline.putalpha(dilated)

    # Subtle bottom contact shadow
    shadow = Image.new("RGBA", im.size, (15, 23, 42, 90))
    sh_alpha = dilated.filter(ImageFilter.GaussianBlur(4))
    shadow.putalpha(sh_alpha)

    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(shadow, (0, 5))
    out.alpha_composite(outline, (0, 0))
    out.alpha_composite(im, (0, 0))
    out.resize((128, 128), Image.Resampling.LANCZOS).save(path, optimize=True)
    print(f"Cel-finished 3D icon: {os.path.basename(path)}")

def main():
    for p in TARGETS:
        if os.path.exists(p):
            cel_finish(p, outline_px=4)

if __name__ == "__main__":
    main()
