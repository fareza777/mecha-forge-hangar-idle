import os
from PIL import Image

RES_DIR = r"c:\Mecha Forge\android\app\src\main\res"
ICON_FULL = r"c:\Mecha Forge\public\assets\ui\app_icon_512.png"
ICON_ADAPTIVE = r"c:\Mecha Forge\public\assets\ui\app_icon_adaptive.png"

DENSITIES = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}

def main():
    full_img = Image.open(ICON_FULL).convert("RGBA")
    adap_img = Image.open(ICON_ADAPTIVE).convert("RGBA")

    for folder, (legacy_sz, fg_sz) in DENSITIES.items():
        d = os.path.join(RES_DIR, folder)
        os.makedirs(d, exist_ok=True)
        # Legacy launcher icon & round icon
        full_img.resize((legacy_sz, legacy_sz), Image.Resampling.LANCZOS).save(
            os.path.join(d, "ic_launcher.png"), optimize=True
        )
        full_img.resize((legacy_sz, legacy_sz), Image.Resampling.LANCZOS).save(
            os.path.join(d, "ic_launcher_round.png"), optimize=True
        )
        # Adaptive icon foreground (padded cleanly into 66% safe zone)
        adap_img.resize((fg_sz, fg_sz), Image.Resampling.LANCZOS).save(
            os.path.join(d, "ic_launcher_foreground.png"), optimize=True
        )
    print("Installed crisp Android mipmap & adaptive icons across all 5 densities!")

if __name__ == "__main__":
    main()
