import os
import json
import math
import glob
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops

BRAIN_DIR = r"C:\Users\ASUS\.gemini\antigravity\brain\eecf9599-9564-441d-a402-e6147ce13148"
OUT_ROOT = r"c:\Mecha Forge\public\assets"
RAW_COPY = r"c:\Mecha Forge\raw_assets"

os.makedirs(RAW_COPY, exist_ok=True)
for sub in ["bg", "sprites", "mechas", "ui", "brand"]:
    os.makedirs(os.path.join(OUT_ROOT, sub), exist_ok=True)


def find_brain_image(prefix: str) -> str:
    matches = sorted(glob.glob(os.path.join(BRAIN_DIR, f"{prefix}*.jpg")))
    if not matches:
        matches = sorted(glob.glob(os.path.join(BRAIN_DIR, f"{prefix}*.png")))
    if not matches:
        raise FileNotFoundError(f"Could not find generated image with prefix: {prefix}")
    return matches[-1]


def chroma_key_magenta(img: Image.Image, strict: float = 1.0, despill_only_inner: bool = False) -> Image.Image:
    """
    High-precision magenta (#FF00FF) chroma-keyer with soft anti-aliased edges and color despill.
    Handles JPEG compression fringe around magenta cleanly.
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    pix = rgba.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            # Magenta excess: high R and B compared to G
            rb_min = r if r < b else b
            rb_avg = (r + b) * 0.5
            rb_diff = abs(r - b)
            magenta_strength = rb_min - g
            # Pure magenta has r~255, g~0, b~255 -> magenta_strength ~ 255, rb_diff ~ 0
            if magenta_strength > (55 * strict) and rb_diff < 95 and rb_avg > 110:
                if magenta_strength > (120 * strict) and g < 85:
                    pix[x, y] = (0, 0, 0, 0)
                else:
                    # Smooth edge alpha feathering + despill
                    t = (magenta_strength - 55 * strict) / (65 * strict)
                    t = max(0.0, min(1.0, t))
                    new_a = int(a * (1.0 - t))
                    if new_a < 18:
                        pix[x, y] = (0, 0, 0, 0)
                    else:
                        # Despill magenta tint toward neutral slate/green channel
                        nr = min(r, g + 18)
                        nb = min(b, g + 18)
                        pix[x, y] = (nr, g, nb, new_a)
            elif magenta_strength > 24 and rb_diff < 55 and g < 130:
                # Subtle magenta spill on dark outlines/skeleton crevices -> neutralize cleanly
                cap = g + 14
                nr = min(r, cap)
                nb = min(b, cap)
                pix[x, y] = (nr, g, nb, a)

    # Remove tiny isolated 1-2px alpha speckles from JPEG noise
    alpha = rgba.getchannel("A")
    # MedianFilter(3) can soften sharp tips, so only zero out pixels whose 8-neighbors are mostly transparent
    a_pix = alpha.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if 0 < a_pix[x, y] < 90:
                neighbors = (
                    (a_pix[x - 1, y] > 120)
                    + (a_pix[x + 1, y] > 120)
                    + (a_pix[x, y - 1] > 120)
                    + (a_pix[x, y + 1] > 120)
                )
                if neighbors == 0:
                    pix[x, y] = (0, 0, 0, 0)

    return rgba


def get_solid_bbox(img: Image.Image, alpha_thresh: int = 35):
    alpha = img.getchannel("A")
    mask = alpha.point(lambda p: 255 if p >= alpha_thresh else 0)
    return mask.getbbox()


def find_column_splits(img: Image.Image, expected_cols: int):
    """Find clean vertical split boundaries for a horizontal sprite sheet."""
    w, h = img.size
    # Always split uniformly around expected columns, nudging into emptiest valley nearby
    alpha = img.getchannel("A")
    col_counts = [0] * w
    a_pix = alpha.load()
    for x in range(w):
        s = 0
        for y in range(h):
            if a_pix[x, y] > 40:
                s += 1
        col_counts[x] = s

    bounds = [0]
    for i in range(1, expected_cols):
        ideal = int(round(w * i / expected_cols))
        search_r = max(12, w // (expected_cols * 5))
        lo = max(1, ideal - search_r)
        hi = min(w - 1, ideal + search_r)
        best_x = min(range(lo, hi + 1), key=lambda x: (col_counts[x], abs(x - ideal)))
        bounds.append(best_x)
    bounds.append(w)
    return bounds


def find_row_splits(img: Image.Image, expected_rows: int):
    w, h = img.size
    alpha = img.getchannel("A")
    row_counts = [0] * h
    a_pix = alpha.load()
    for y in range(h):
        s = 0
        for x in range(w):
            if a_pix[x, y] > 40:
                s += 1
        row_counts[y] = s

    bounds = [0]
    for i in range(1, expected_rows):
        ideal = int(round(h * i / expected_rows))
        search_r = max(12, h // (expected_rows * 5))
        lo = max(1, ideal - search_r)
        hi = min(h - 1, ideal + search_r)
        best_y = min(range(lo, hi + 1), key=lambda y: (row_counts[y], abs(y - ideal)))
        bounds.append(best_y)
    bounds.append(h)
    return bounds


def fit_and_align(
    sprite: Image.Image,
    target_w: int,
    target_h: int,
    max_draw_w: int,
    max_draw_h: int,
    anchor: str = "bottom_center",
    pad_bottom: int = 12,
    pad_top: int = 8,
    pad_left: int = 16,
    scale_override: float = None,
) -> Image.Image:
    bbox = get_solid_bbox(sprite)
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    cropped = sprite.crop(bbox)
    cw, ch = cropped.size
    scale = scale_override if scale_override is not None else min(max_draw_w / cw, max_draw_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    if anchor == "bottom_center":
        ox = (target_w - nw) // 2
        oy = target_h - pad_bottom - nh
    elif anchor == "bottom_left":
        ox = pad_left
        oy = target_h - pad_bottom - nh
    elif anchor == "top_center":
        ox = (target_w - nw) // 2
        oy = pad_top
    else:  # center
        ox = (target_w - nw) // 2
        oy = (target_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def process_backgrounds(manifest: dict):
    print("1. Processing Hangar Sky & Interior...")
    sky_src = find_brain_image("hangar_sky")
    sky = Image.open(sky_src).convert("RGB")
    sky = sky.resize((720, 1280), Image.Resampling.LANCZOS)
    sky.save(os.path.join(OUT_ROOT, "bg", "hangar_sky.png"), optimize=True)
    sky.save(os.path.join(RAW_COPY, "hangar_sky.png"))

    int_src = find_brain_image("hangar_interior")
    interior_raw = Image.open(int_src).convert("RGBA")
    interior_raw.save(os.path.join(RAW_COPY, "hangar_interior_raw.png"))
    interior = chroma_key_magenta(interior_raw, strict=0.9)
    # Resize to crisp 720x1280
    interior = interior.resize((720, 1280), Image.Resampling.LANCZOS)

    # Locate the transparent skylight opening in the top 30% so roof doors fit cleanly!
    a_pix = interior.getchannel("A").load()
    min_x, min_y, max_x, max_y = 720, 1280, 0, 0
    for y in range(0, int(1280 * 0.30)):
        for x in range(0, 720):
            if a_pix[x, y] < 40:
                if x < min_x: min_x = x
                if x > max_x: max_x = x
                if y < min_y: min_y = y
                if y > max_y: max_y = y
    if max_x <= min_x:
        min_x, min_y, max_x, max_y = 120, 75, 600, 245

    manifest["skylight"] = {
        "x": round(min_x / 720, 4),
        "y": round(min_y / 1280, 4),
        "w": round((max_x - min_x) / 720, 4),
        "h": round((max_y - min_y) / 1280, 4),
    }
    interior.save(os.path.join(OUT_ROOT, "bg", "hangar_interior.png"), optimize=True)

    print("2. Processing Sliding Roof Blast Doors...")
    doors_src = find_brain_image("roof_doors_sheet")
    doors_raw = Image.open(doors_src)
    doors_raw.save(os.path.join(RAW_COPY, "roof_doors_sheet.png"))
    doors = chroma_key_magenta(doors_raw, strict=0.95)
    col_splits = find_column_splits(doors, 2)
    left_door = doors.crop((col_splits[0], 0, col_splits[1], doors.height))
    right_door = doors.crop((col_splits[1], 0, col_splits[2], doors.height))

    lb = get_solid_bbox(left_door)
    rb = get_solid_bbox(right_door)
    left_c = left_door.crop(lb).resize((260, 260), Image.Resampling.LANCZOS)
    right_c = right_door.crop(rb).resize((260, 260), Image.Resampling.LANCZOS)
    left_c.save(os.path.join(OUT_ROOT, "bg", "roof_door_left.png"), optimize=True)
    right_c.save(os.path.join(OUT_ROOT, "bg", "roof_door_right.png"), optimize=True)


def process_mechas(manifest: dict):
    print("3. Processing 6 Progressive Assembly Stages & 6 Distinct Mecha Classes...")
    stages_src = find_brain_image("mecha_stages_sheet")
    stages_raw = Image.open(stages_src)
    stages_raw.save(os.path.join(RAW_COPY, "mecha_stages_sheet.png"))
    stages_rgba = chroma_key_magenta(stages_raw, strict=0.88)

    cs = find_column_splits(stages_rgba, 3)
    rs = find_row_splits(stages_rgba, 2)

    stage_cells = []
    for r in range(2):
        for c in range(3):
            cell = stages_rgba.crop((cs[c], rs[r], cs[c + 1], rs[r + 1]))
            stage_cells.append(cell)

    # Measure Stage 5 (complete) height so all 6 stages share exact uniform scale & foot baseline!
    STAGE_W, STAGE_H = 440, 420
    PAD_BOT = 14
    b5 = get_solid_bbox(stage_cells[5])
    ref_h = b5[3] - b5[1]
    uniform_scale = 365.0 / ref_h

    aligned_stages = []
    for idx, cell in enumerate(stage_cells):
        aligned = fit_and_align(
            cell,
            STAGE_W,
            STAGE_H,
            STAGE_W - 24,
            STAGE_H - 24,
            anchor="bottom_center",
            pad_bottom=PAD_BOT,
            scale_override=uniform_scale,
        )
        aligned.save(os.path.join(OUT_ROOT, "mechas", f"stage_{idx}.png"), optimize=True)
        aligned_stages.append(aligned)

    # Also process the 6 Distinct Mecha Classes
    classes_src = find_brain_image("mecha_classes_sheet")
    classes_raw = Image.open(classes_src)
    classes_raw.save(os.path.join(RAW_COPY, "mecha_classes_sheet.png"))
    classes_rgba = chroma_key_magenta(classes_raw, strict=0.90)

    ccs = find_column_splits(classes_rgba, 3)
    crs = find_row_splits(classes_rgba, 2)
    class_names = ["scout", "strider", "vanguard", "siege", "titan", "dreadnought"]

    class_cells = []
    for r in range(2):
        for c in range(3):
            class_cells.append(classes_rgba.crop((ccs[c], crs[r], ccs[c + 1], crs[r + 1])))

    # Normalize each mecha class to identical 368px standing height & exact bottom_center foot anchor
    for idx, (cname, cell) in enumerate(zip(class_names, class_cells)):
        bbox = get_solid_bbox(cell)
        cw = bbox[2] - bbox[0]
        ch = bbox[3] - bbox[1]
        # Scale by height (372px) unless very wide wings (titan/dreadnought) exceed width
        scale = min(372.0 / ch, (STAGE_W - 12) / cw)
        # Dreadnought & Titan wings are slightly taller/wider so keep standing body commanding
        if idx >= 4:
            scale = min(388.0 / ch, (STAGE_W - 6) / cw)
        aligned = fit_and_align(
            cell,
            STAGE_W,
            STAGE_H,
            STAGE_W - 8,
            STAGE_H - 8,
            anchor="bottom_center",
            pad_bottom=PAD_BOT,
            scale_override=scale,
        )
        aligned.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_{cname}.png"), optimize=True)

        # Build class-authentic progressive stages 1..4 by compositing class armor onto skeleton stage_0!
        # Stage 0 = bare skeleton; Stage 5 = complete class mecha
        # For Scout (idx 0), use exact Nano Banana progressive stages 0..4 + class_0 complete!
        if idx == 0:
            for st in range(5):
                aligned_stages[st].save(
                    os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_{st}.png"), optimize=True
                )
            aligned.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_5.png"), optimize=True)
        else:
            skeleton = aligned_stages[0]
            # Stage 0: bare inner skeleton
            skeleton.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_0.png"), optimize=True)

            # Helper to mask regions of the completed class mecha onto the skeleton
            def compose_stage(mask_fn):
                base = skeleton.copy()
                part = aligned.copy()
                m = Image.new("L", (STAGE_W, STAGE_H), 0)
                md = ImageDraw.Draw(m)
                mask_fn(md, STAGE_W, STAGE_H)
                m = m.filter(ImageFilter.GaussianBlur(2.2))
                part_a = ImageChops.multiply(part.getchannel("A"), m)
                part.putalpha(part_a)
                base.alpha_composite(part)
                return base

            # Stage 1: Legs & Pelvis (bottom 50%, centered horizontally so wide wings don't leak in!)
            s1 = compose_stage(lambda d, w, h: d.rectangle([int(w * 0.24), int(h * 0.50), int(w * 0.76), h], fill=255))
            s1.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_1.png"), optimize=True)

            # Stage 2: Legs + Torso Core (center core band up to shoulders, excluding outer arms/head/wings)
            def mask_s2(d, w, h):
                d.rectangle([int(w * 0.24), int(h * 0.50), int(w * 0.76), h], fill=255)
                d.rectangle([int(w * 0.35), int(h * 0.25), int(w * 0.65), int(h * 0.54)], fill=255)
            s2 = compose_stage(mask_s2)
            s2.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_2.png"), optimize=True)

            # Stage 3: Legs + Torso + Arms (everything below neck/collar line, excluding head & outer wing tips)
            def mask_s3(d, w, h):
                d.rectangle([int(w * 0.23), int(h * 0.50), int(w * 0.77), h], fill=255)
                d.rectangle([int(w * 0.22), int(h * 0.25), int(w * 0.78), int(h * 0.62)], fill=255)
            s3 = compose_stage(mask_s3)
            s3.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_3.png"), optimize=True)

            # Stage 4: Full Body + Head/Visor (core silhouette, outer wings/cannons added at Stage 5)
            def mask_s4(d, w, h):
                d.rectangle([int(w * 0.22), int(h * 0.10), int(w * 0.78), h], fill=255)
            s4 = compose_stage(mask_s4)
            s4.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_4.png"), optimize=True)

            # Stage 5: Complete Mecha with full wings/cannons/boosters!
            aligned.save(os.path.join(OUT_ROOT, "mechas", f"class_{idx}_stage_5.png"), optimize=True)

        # Save square Codex portrait (upper bust zoom)
        p_box = get_solid_bbox(aligned)
        px0, py0, px1, py1 = p_box
        pw, ph = px1 - px0, py1 - py0
        # Crop upper 62% centered square
        crop_side = max(int(ph * 0.62), int(pw * 0.72))
        cx = (px0 + px1) // 2
        cy = py0 + int(crop_side * 0.48)
        portrait_bg = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
        sub = aligned.crop((
            max(0, cx - crop_side // 2),
            max(0, cy - crop_side // 2),
            min(STAGE_W, cx + crop_side // 2),
            min(STAGE_H, cy + crop_side // 2),
        ))
        sub = sub.resize((164, 164), Image.Resampling.LANCZOS)
        portrait_bg.paste(sub, (8, 8), sub)
        portrait_bg.save(os.path.join(OUT_ROOT, "mechas", f"portrait_{idx}_{cname}.png"), optimize=True)

    manifest["mecha"] = {
        "frameW": STAGE_W,
        "frameH": STAGE_H,
        "footAnchorY": STAGE_H - PAD_BOT,
        "classes": class_names,
    }


def process_animated_sheets(manifest: dict):
    print("4. Slicing & Pivot-Aligning Animated Sprite Sheets...")

    # A) Welding Arm (4 frames, bottom-left base locked!)
    wa_src = find_brain_image("welding_arm_sheet")
    wa_raw = Image.open(wa_src)
    wa_raw.save(os.path.join(RAW_COPY, "welding_arm_sheet.png"))
    wa = chroma_key_magenta(wa_raw, strict=0.88)
    wa_splits = find_column_splits(wa, 4)

    WA_W, WA_H = 220, 180
    wa_cells = [wa.crop((wa_splits[i], 0, wa_splits[i + 1], wa.height)) for i in range(4)]
    # Use consistent scale across all 4 frames based on frame 0 height so arm never changes size!
    b0 = get_solid_bbox(wa_cells[0])
    wa_scale = 148.0 / max(1, (b0[3] - b0[1]))
    wa_strip = Image.new("RGBA", (WA_W * 4, WA_H), (0, 0, 0, 0))
    for i, cell in enumerate(wa_cells):
        aligned = fit_and_align(
            cell,
            WA_W,
            WA_H,
            WA_W - 14,
            WA_H - 14,
            anchor="bottom_left",
            pad_bottom=10,
            pad_left=10,
            scale_override=wa_scale,
        )
        wa_strip.paste(aligned, (i * WA_W, 0), aligned)
    wa_strip.save(os.path.join(OUT_ROOT, "sprites", "welding_arm_sheet.png"), optimize=True)
    manifest["weldingArm"] = {"frames": 4, "frameW": WA_W, "frameH": WA_H}

    # B) Cargo Drone (4 frames, centered with smooth bob preserved)
    cd_src = find_brain_image("cargo_drone_sheet")
    cd_raw = Image.open(cd_src)
    cd_raw.save(os.path.join(RAW_COPY, "cargo_drone_sheet.png"))
    cd = chroma_key_magenta(cd_raw, strict=0.88)
    cd_splits = find_column_splits(cd, 4)

    CD_W, CD_H = 192, 148
    cd_cells = [cd.crop((cd_splits[i], 0, cd_splits[i + 1], cd.height)) for i in range(4)]
    cb0 = get_solid_bbox(cd_cells[0])
    cd_scale = min(168.0 / max(1, (cb0[2] - cb0[0])), 122.0 / max(1, (cb0[3] - cb0[1])))
    cd_strip = Image.new("RGBA", (CD_W * 4, CD_H), (0, 0, 0, 0))
    bob_offsets = [-4, 0, 4, 0]
    for i, cell in enumerate(cd_cells):
        aligned = fit_and_align(
            cell,
            CD_W,
            CD_H,
            CD_W - 12,
            CD_H - 12,
            anchor="center",
            scale_override=cd_scale,
        )
        cd_strip.paste(aligned, (i * CD_W, bob_offsets[i]), aligned)
    cd_strip.save(os.path.join(OUT_ROOT, "sprites", "cargo_drone_sheet.png"), optimize=True)
    manifest["cargoDrone"] = {"frames": 4, "frameW": CD_W, "frameH": CD_H}

    # C) Thruster Flame (4 frames, top-center nozzle locked!)
    tf_src = find_brain_image("thruster_flame_sheet")
    tf_raw = Image.open(tf_src)
    tf_raw.save(os.path.join(RAW_COPY, "thruster_flame_sheet.png"))
    tf = chroma_key_magenta(tf_raw, strict=0.86)
    tf_splits = find_column_splits(tf, 4)

    TF_W, TF_H = 160, 260
    tf_cells = [tf.crop((tf_splits[i], 0, tf_splits[i + 1], tf.height)) for i in range(4)]
    # Reference frame 2 (longest flame) so frame 0..3 grow & pulse naturally from identical nozzle width!
    tb2 = get_solid_bbox(tf_cells[2])
    tf_scale = min(136.0 / max(1, (tb2[2] - tb2[0])), 244.0 / max(1, (tb2[3] - tb2[1])))
    tf_strip = Image.new("RGBA", (TF_W * 4, TF_H), (0, 0, 0, 0))
    for i, cell in enumerate(tf_cells):
        aligned = fit_and_align(
            cell,
            TF_W,
            TF_H,
            TF_W - 8,
            TF_H - 8,
            anchor="top_center",
            pad_top=4,
            scale_override=tf_scale,
        )
        tf_strip.paste(aligned, (i * TF_W, 0), aligned)
    tf_strip.save(os.path.join(OUT_ROOT, "sprites", "thruster_flame_sheet.png"), optimize=True)
    manifest["thrusterFlame"] = {"frames": 4, "frameW": TF_W, "frameH": TF_H}

    # D) Supply Air-Drop Drone (derived directly from Nano Banana Cargo Drone -> Golden/Orange Supply variant + glowing lightning crate + flashing beacon!)
    AD_W, AD_H = 200, 176
    ad_strip = Image.new("RGBA", (AD_W * 4, AD_H), (0, 0, 0, 0))
    for i in range(4):
        base_d = cd_strip.crop((i * CD_W, 0, (i + 1) * CD_W, CD_H)).copy()
        # Warm golden-orange supply livery tint on teal/white areas
        px = base_d.load()
        for y in range(CD_H):
            for x in range(CD_W):
                r, g, b, a = px[x, y]
                if a > 20:
                    # Shift cyan/teal tones toward warm gold-amber
                    if b > r + 15 and g > r + 10:
                        px[x, y] = (min(255, int(b * 1.15 + 30)), min(255, int(g * 0.92 + 20)), max(0, int(r * 0.45)), a)
                    elif r > 180 and g > 180 and b > 180:
                        # Crisp white hull -> sunlit cream-gold
                        px[x, y] = (255, min(255, int(g * 0.96)), max(0, int(b * 0.78)), a)

        frame = Image.new("RGBA", (AD_W, AD_H), (0, 0, 0, 0))
        frame.paste(base_d, (4, 6), base_d)
        glow_layer = Image.new("RGBA", (AD_W, AD_H), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow_layer)
        crate_layer = Image.new("RGBA", (AD_W, AD_H), (0, 0, 0, 0))
        draw = ImageDraw.Draw(crate_layer)

        # Draw crisp cel-shaded glowing Supply Crate suspended under the drone!
        sway = [-3, 0, 3, 0][i]
        cx = AD_W // 2 + sway
        cy = 136
        # Soft blurred golden glow on separate RGBA layer
        glow_a = [80, 125, 165, 125][i]
        gdraw.rounded_rectangle([cx - 32, cy - 24, cx + 32, cy + 26], radius=14, fill=(255, 196, 36, glow_a))
        bx, by = AD_W // 2, 20 + bob_offsets[i]
        beacon_r = [9, 13, 17, 13][i]
        gdraw.ellipse([bx - beacon_r, by - beacon_r, bx + beacon_r, by + beacon_r], fill=(255, 215, 64, glow_a))
        glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(4.0))
        frame.alpha_composite(glow_layer)

        # Suspension cables
        draw.line([(AD_W // 2 - 22, 102), (cx - 20, cy - 18)], fill=(30, 41, 59, 255), width=3)
        draw.line([(AD_W // 2 + 22, 102), (cx + 20, cy - 18)], fill=(30, 41, 59, 255), width=3)
        # Crate outer body
        draw.rounded_rectangle([cx - 26, cy - 20, cx + 26, cy + 22], radius=6, fill=(245, 158, 11, 255), outline=(30, 41, 59, 255), width=4)
        # Crate sunlit highlight & inner panel
        draw.rounded_rectangle([cx - 20, cy - 14, cx + 20, cy + 16], radius=3, fill=(254, 240, 138, 255), outline=(180, 83, 9, 255), width=2)
        # Bold lightning emblem
        bolt = [(cx + 3, cy - 12), (cx - 8, cy + 2), (cx - 1, cy + 2), (cx - 4, cy + 12), (cx + 9, cy - 2), (cx + 2, cy - 2)]
        draw.polygon(bolt, fill=(234, 88, 12, 255), outline=(30, 41, 59, 255))
        # Flashing top amber beacon core
        draw.ellipse([bx - 5, by - 5, bx + 5, by + 5], fill=(255, 245, 157, 255), outline=(30, 41, 59, 255), width=2)
        frame.alpha_composite(crate_layer)

        ad_strip.paste(frame, (i * AD_W, 0), frame)

    ad_strip.save(os.path.join(OUT_ROOT, "sprites", "airdrop_drone_sheet.png"), optimize=True)
    manifest["airdropDrone"] = {"frames": 4, "frameW": AD_W, "frameH": AD_H}


def draw_cel_conveyor_parts(manifest: dict):
    print("5. Rendering 4x-Supersampled Cel-Shaded Conveyor Parts...")
    S = 4  # 4x supersampling for razor-sharp anti-aliased cel outlines
    CELL = 80
    W, H = CELL * S, CELL * S
    strip = Image.new("RGBA", (CELL * 4, CELL), (0, 0, 0, 0))
    OUTLINE = (30, 41, 59, 255)

    # Part 0: Orange-rimmed Steel Servo Gear
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = W // 2, H // 2
    for k in range(8):
        ang = k * math.pi / 4
        tx = cx + math.cos(ang) * 105
        ty = cy + math.sin(ang) * 105
        d.ellipse([tx - 28, ty - 28, tx + 28, ty + 28], fill=(148, 163, 184, 255), outline=OUTLINE, width=10)
    d.ellipse([cx - 96, cy - 96, cx + 96, cy + 96], fill=(203, 213, 225, 255), outline=OUTLINE, width=12)
    d.ellipse([cx - 64, cy - 64, cx + 64, cy + 64], fill=(249, 115, 22, 255), outline=OUTLINE, width=10)
    d.ellipse([cx - 30, cy - 30, cx + 30, cy + 30], fill=(71, 85, 105, 255), outline=OUTLINE, width=10)
    d.arc([cx - 82, cy - 82, cx + 82, cy + 82], 200, 310, fill=(255, 255, 255, 220), width=10)
    strip.paste(im.resize((CELL, CELL), Image.Resampling.LANCZOS), (0, 0))

    # Part 1: Glowing Cyan Reactor Cell Canister
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([58, 36, 262, 284], radius=26, fill=(71, 85, 105, 255), outline=OUTLINE, width=12)
    d.rounded_rectangle([84, 72, 236, 248], radius=16, fill=(6, 182, 212, 255), outline=OUTLINE, width=10)
    d.rounded_rectangle([106, 92, 166, 228], radius=10, fill=(165, 243, 252, 255))
    # Cage bars
    d.rectangle([54, 36, 266, 80], fill=(203, 213, 225, 255), outline=OUTLINE, width=10)
    d.rectangle([54, 240, 266, 284], fill=(203, 213, 225, 255), outline=OUTLINE, width=10)
    d.rectangle([74, 148, 246, 172], fill=(148, 163, 184, 255), outline=OUTLINE, width=8)
    strip.paste(im.resize((CELL, CELL), Image.Resampling.LANCZOS), (CELL, 0))

    # Part 2: Beveled Titanium Armor Plate
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    poly = [(64, 52), (256, 52), (284, 96), (284, 224), (256, 268), (64, 268), (36, 224), (36, 96)]
    d.polygon(poly, fill=(241, 245, 249, 255), outline=OUTLINE)
    d.line(poly + [poly[0]], fill=OUTLINE, width=12, joint="curve")
    inner = [(82, 80), (238, 80), (254, 108), (254, 212), (238, 240), (82, 240), (66, 212), (66, 108)]
    d.polygon(inner, fill=(203, 213, 225, 255), outline=OUTLINE)
    d.rectangle([104, 134, 216, 186], fill=(249, 115, 22, 255), outline=OUTLINE, width=8)
    for rx, ry in [(86, 98), (234, 98), (86, 222), (234, 222)]:
        d.ellipse([rx - 10, ry - 10, rx + 10, ry + 10], fill=(71, 85, 105, 255), outline=OUTLINE, width=4)
    strip.paste(im.resize((CELL, CELL), Image.Resampling.LANCZOS), (CELL * 2, 0))

    # Part 3: Industrial Yellow Hydraulic Piston
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([38, 126, 282, 194], radius=14, fill=(226, 232, 240, 255), outline=OUTLINE, width=12)
    d.rounded_rectangle([88, 92, 240, 228], radius=22, fill=(250, 204, 21, 255), outline=OUTLINE, width=12)
    d.rectangle([106, 108, 222, 140], fill=(254, 240, 138, 255))
    d.ellipse([24, 124, 92, 196], fill=(100, 116, 139, 255), outline=OUTLINE, width=12)
    d.ellipse([44, 144, 72, 176], fill=(30, 41, 59, 255))
    d.rounded_rectangle([244, 108, 294, 212], radius=12, fill=(100, 116, 139, 255), outline=OUTLINE, width=12)
    strip.paste(im.resize((CELL, CELL), Image.Resampling.LANCZOS), (CELL * 3, 0))

    strip.save(os.path.join(OUT_ROOT, "sprites", "conveyor_parts_sheet.png"), optimize=True)
    manifest["conveyorParts"] = {"frames": 4, "frameW": CELL, "frameH": CELL}


def draw_cel_engineer_bots(manifest: dict):
    print("6. Rendering 4x-Supersampled Cel-Shaded Specialist Engineer Bots...")
    S = 4
    CELL = 128
    W, H = CELL * S, CELL * S
    OUTLINE = (30, 41, 59, 255)
    bots = [
        ("sparky", (250, 204, 21, 255), (254, 240, 138, 255), (34, 211, 238, 255), (234, 88, 12, 255)),
        ("magneto", (20, 184, 166, 255), (153, 246, 228, 255), (74, 222, 128, 255), (56, 189, 248, 255)),
        ("vulcan", (239, 68, 68, 255), (254, 202, 202, 255), (251, 191, 36, 255), (249, 115, 22, 255)),
    ]
    strip = Image.new("RGBA", (CELL * 3, CELL), (0, 0, 0, 0))

    for idx, (name, primary, highlight, visor, accent) in enumerate(bots):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        cx, cy = W // 2, H // 2 - 12
        # Hover thruster plume underneath
        d.polygon([(cx - 42, cy + 126), (cx + 42, cy + 126), (cx, cy + 206)], fill=(56, 189, 248, 220))
        d.polygon([(cx - 22, cy + 126), (cx + 22, cy + 126), (cx, cy + 178)], fill=(224, 242, 254, 255))
        # Side mechanical tool pods
        d.rounded_rectangle([54, cy - 42, 128, cy + 64], radius=22, fill=(148, 163, 184, 255), outline=OUTLINE, width=14)
        d.rounded_rectangle([W - 128, cy - 42, W - 54, cy + 64], radius=22, fill=(148, 163, 184, 255), outline=OUTLINE, width=14)
        d.rounded_rectangle([68, cy - 22, 114, cy + 16], radius=10, fill=accent, outline=OUTLINE, width=8)
        d.rounded_rectangle([W - 114, cy - 22, W - 68, cy + 16], radius=10, fill=accent, outline=OUTLINE, width=8)
        # Antenna
        d.line([(cx, cy - 126), (cx, cy - 178)], fill=OUTLINE, width=14)
        d.ellipse([cx - 22, cy - 204, cx + 22, cy - 160], fill=visor, outline=OUTLINE, width=10)
        # Main armored drone body
        d.rounded_rectangle([118, cy - 130, W - 118, cy + 130], radius=76, fill=primary, outline=OUTLINE, width=16)
        # Sunlit top crescent highlight
        d.rounded_rectangle([146, cy - 110, W - 146, cy - 58], radius=32, fill=highlight)
        # Visor faceplate (non-humanoid LED display)
        d.rounded_rectangle([154, cy - 52, W - 154, cy + 48], radius=34, fill=(15, 23, 42, 255), outline=OUTLINE, width=12)
        # Glowing optic bars
        d.rounded_rectangle([184, cy - 22, 236, cy + 20], radius=14, fill=visor)
        d.rounded_rectangle([W - 236, cy - 22, W - 184, cy + 20], radius=14, fill=visor)
        # Lower chest vent
        d.rounded_rectangle([196, cy + 72, W - 196, cy + 106], radius=12, fill=(71, 85, 105, 255), outline=OUTLINE, width=8)

        resized = im.resize((CELL, CELL), Image.Resampling.LANCZOS)
        resized.save(os.path.join(OUT_ROOT, "sprites", f"bot_{name}.png"), optimize=True)
        strip.paste(resized, (idx * CELL, 0), resized)

    strip.save(os.path.join(OUT_ROOT, "sprites", "engineer_bots_sheet.png"), optimize=True)
    manifest["engineerBots"] = {"frames": 3, "frameW": CELL, "frameH": CELL, "names": ["sparky", "magneto", "vulcan"]}


def build_ui_icons_and_app_icon():
    print("7. Building Crisp Cel-Shaded UI Icons, Adaptive App Icon & Title Splash Key Art...")
    S = 4
    SZ = 96
    W, H = SZ * S, SZ * S
    OUTLINE = (30, 41, 59, 255)

    def save_icon(name, im):
        im.resize((SZ, SZ), Image.Resampling.LANCZOS).save(os.path.join(OUT_ROOT, "ui", f"icon_{name}.png"), optimize=True)

    # Alloy Bolt Coin
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    hex_pts = [(W/2 + 150*math.cos(math.radians(60*k - 30)), H/2 + 150*math.sin(math.radians(60*k - 30))) for k in range(6)]
    d.polygon(hex_pts, fill=(245, 158, 11, 255), outline=OUTLINE)
    d.line(hex_pts + [hex_pts[0]], fill=OUTLINE, width=16, joint="curve")
    inner_pts = [(W/2 + 112*math.cos(math.radians(60*k - 30)), H/2 + 112*math.sin(math.radians(60*k - 30))) for k in range(6)]
    d.polygon(inner_pts, fill=(253, 224, 71, 255), outline=(180, 83, 9, 255))
    d.ellipse([W/2 - 52, H/2 - 52, W/2 + 52, H/2 + 52], fill=(245, 158, 11, 255), outline=OUTLINE, width=12)
    save_icon("alloy", im)

    # Orbital Blueprint Holo-Chip
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([54, 54, W - 54, H - 54], radius=38, fill=(37, 99, 235, 255), outline=OUTLINE, width=16)
    d.rounded_rectangle([84, 84, W - 84, H - 84], radius=22, fill=(56, 189, 248, 255), outline=(255, 255, 255, 220), width=10)
    # Technical grid + compass circle
    d.line([(W//2, 92), (W//2, H - 92)], fill=(224, 242, 254, 210), width=8)
    d.line([(92, H//2), (W - 92, H//2)], fill=(224, 242, 254, 210), width=8)
    d.ellipse([W//2 - 64, H//2 - 64, W//2 + 64, H//2 + 64], outline=(255, 255, 255, 255), width=12)
    save_icon("blueprint", im)

    # Welder icon (real Nano Banana Welding Arm frame 2!)
    wa = Image.open(os.path.join(OUT_ROOT, "sprites", "welding_arm_sheet.png"))
    w_frame = wa.crop((440, 0, 660, 180))
    wb = get_solid_bbox(w_frame)
    w_ic = fit_and_align(w_frame.crop(wb), SZ, SZ, SZ - 8, SZ - 8, anchor="center")
    w_ic.save(os.path.join(OUT_ROOT, "ui", "icon_welder.png"), optimize=True)

    # Drone icon (real Nano Banana Cargo Drone frame 0!)
    cd = Image.open(os.path.join(OUT_ROOT, "sprites", "cargo_drone_sheet.png"))
    d_frame = cd.crop((0, 0, 192, 148))
    db = get_solid_bbox(d_frame)
    d_ic = fit_and_align(d_frame.crop(db), SZ, SZ, SZ - 6, SZ - 6, anchor="center")
    d_ic.save(os.path.join(OUT_ROOT, "ui", "icon_drone.png"), optimize=True)

    # Conveyor icon (real gear + belt track)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([36, 178, W - 36, 294], radius=56, fill=(100, 116, 139, 255), outline=OUTLINE, width=16)
    for gx in [98, W // 2, W - 98]:
        d.ellipse([gx - 34, 202, gx + 34, 270], fill=(226, 232, 240, 255), outline=OUTLINE, width=12)
    d.rounded_rectangle([118, 86, W - 118, 178], radius=16, fill=(249, 115, 22, 255), outline=OUTLINE, width=14)
    save_icon("conveyor", im)

    # Fusion Reactor icon
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([48, 48, W - 48, H - 48], fill=(14, 116, 144, 255), outline=OUTLINE, width=16)
    d.ellipse([86, 86, W - 86, H - 86], fill=(34, 211, 238, 255), outline=OUTLINE, width=12)
    d.ellipse([134, 134, W - 134, H - 134], fill=(224, 242, 254, 255))
    save_icon("reactor", im)

    # Alloy Foundry icon
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(70, 110), (W - 70, 110), (W - 44, 286), (44, 286)], fill=(71, 85, 105, 255), outline=OUTLINE)
    d.line([(70, 110), (W - 70, 110), (W - 44, 286), (44, 286), (70, 110)], fill=OUTLINE, width=16)
    d.ellipse([88, 72, W - 88, 152], fill=(249, 115, 22, 255), outline=OUTLINE, width=14)
    d.ellipse([128, 92, W - 128, 134], fill=(254, 240, 138, 255))
    save_icon("foundry", im)

    # Trophy icon
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.arc([48, 76, 148, 196], 90, 270, fill=(245, 158, 11, 255), width=20)
    d.arc([W - 148, 76, W - 48, 196], 270, 90, fill=(245, 158, 11, 255), width=20)
    d.rounded_rectangle([94, 58, W - 94, 218], radius=56, fill=(250, 204, 21, 255), outline=OUTLINE, width=16)
    d.rectangle([168, 214, W - 168, 278], fill=(245, 158, 11, 255), outline=OUTLINE, width=14)
    d.rounded_rectangle([108, 272, W - 108, 326], radius=16, fill=(71, 85, 105, 255), outline=OUTLINE, width=14)
    save_icon("trophy", im)

    # Supply Crate icon
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([54, 62, W - 54, H - 54], radius=34, fill=(245, 158, 11, 255), outline=OUTLINE, width=16)
    d.rounded_rectangle([92, 100, W - 92, H - 92], radius=16, fill=(254, 240, 138, 255), outline=(180, 83, 9, 255), width=10)
    bolt = [(W//2 + 12, 114), (W//2 - 42, H//2 + 8), (W//2 - 4, H//2 + 8), (W//2 - 18, H - 114), (W//2 + 46, H//2 - 12), (W//2 + 8, H//2 - 12)]
    d.polygon(bolt, fill=(234, 88, 12, 255), outline=OUTLINE)
    save_icon("crate", im)

    # Premium App Icon (512x512 store icon + 432x432 Android Adaptive Icon foreground padded into 66% safe zone)
    icon_src = find_brain_image("app_icon_mecha_forge")
    icon_raw = Image.open(icon_src).convert("RGBA")
    icon_raw.save(os.path.join(RAW_COPY, "app_icon_raw.png"))
    icon_512 = icon_raw.resize((512, 512), Image.Resampling.LANCZOS)
    icon_512.save(os.path.join(OUT_ROOT, "ui", "app_icon_512.png"), optimize=True)
    icon_512.resize((192, 192), Image.Resampling.LANCZOS).save(os.path.join(OUT_ROOT, "ui", "favicon.png"), optimize=True)

    # Adaptive Icon safe-zone version (scale raw to 72% centered on blurred sunlit hangar backdrop)
    bg_blur = icon_raw.resize((512, 512), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(18))
    bg_blur = ImageEnhance.Brightness(bg_blur).enhance(0.85)
    # Soft circular mask on foreground art so it blends seamlessly onto the sunlit backdrop
    fg_size = 376
    fg_art = icon_raw.resize((fg_size, fg_size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (fg_size, fg_size), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([8, 8, fg_size - 8, fg_size - 8], radius=72, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(10))
    adaptive = bg_blur.copy()
    offset = (512 - fg_size) // 2
    adaptive.paste(fg_art, (offset, offset), mask)
    adaptive.save(os.path.join(OUT_ROOT, "ui", "app_icon_adaptive.png"), optimize=True)

    # Title Splash Key Art (Composite Nano Banana Sky + Hangar + Dreadnought + Welding Arm + Cargo Drone!)
    sky = Image.open(os.path.join(OUT_ROOT, "bg", "hangar_sky.png")).convert("RGBA")
    interior = Image.open(os.path.join(OUT_ROOT, "bg", "hangar_interior.png")).convert("RGBA")
    splash = sky.copy()
    splash.alpha_composite(interior)
    # Place heroic Solar Dreadnought centerpiece grounded firmly on the launch pad pedestal
    hero = Image.open(os.path.join(OUT_ROOT, "mechas", "class_5_dreadnought.png")).convert("RGBA")
    hero = hero.resize((580, 554), Image.Resampling.LANCZOS)
    splash.alpha_composite(hero, ((720 - 580) // 2, 576))
    # Place welding arm grounded on lower-left catwalk & cargo drone hovering upper-right
    wa_f = wa.crop((440, 0, 660, 180)).resize((230, 188), Image.Resampling.LANCZOS)
    splash.alpha_composite(wa_f, (18, 745))
    cd_f = cd.crop((0, 0, 192, 148)).resize((185, 142), Image.Resampling.LANCZOS)
    splash.alpha_composite(cd_f, (495, 420))
    # Subtle warm sunlit vignette top & bottom for crisp title & loading bar readability
    grad = Image.new("RGBA", (720, 1280), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(0, 360):
        a = int(170 * (1.0 - y / 360.0))
        gd.line([(0, y), (720, y)], fill=(248, 250, 252, a))
    for y in range(960, 1280):
        a = int(190 * ((y - 960) / 320.0))
        gd.line([(0, y), (720, y)], fill=(15, 23, 42, a))
    splash.alpha_composite(grad)
    splash.convert("RGB").save(os.path.join(OUT_ROOT, "bg", "title_splash_art.png"), optimize=True)


def main():
    manifest = {"version": 1}
    process_backgrounds(manifest)
    process_mechas(manifest)
    process_animated_sheets(manifest)
    draw_cel_conveyor_parts(manifest)
    draw_cel_engineer_bots(manifest)
    build_ui_icons_and_app_icon()

    with open(os.path.join(OUT_ROOT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("DONE! Manifest written to public/assets/manifest.json")


if __name__ == "__main__":
    main()
