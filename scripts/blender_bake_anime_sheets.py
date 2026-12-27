import os
import math
import bpy
from mathutils import Vector

TMP_FRAMES = r"c:\Mecha Forge\scratch_frames"
os.makedirs(TMP_FRAMES, exist_ok=True)


def setup_anime_scene(res=256, ortho_scale=4.2, line_thickness=2.2):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    # TRUE ANIME FREESTYLE INK LINEWORK (Silhouette + Internal Panel Creases + Material Seams!)
    scene.render.use_freestyle = True
    scene.render.line_thickness = line_thickness
    vl = bpy.context.view_layer
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(130)
    ls = fs.linesets.new("AnimeInk")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_material_boundary = True
    ls.select_contour = True
    ls.select_external_contour = True
    ls.linestyle.color = (0.04, 0.06, 0.11)
    ls.linestyle.thickness = line_thickness
    ls.linestyle.caps = "ROUND"

    # Crisp directional anime sunlight for clean cel-shading bands
    sun_data = bpy.data.lights.new("SunKey", type="SUN")
    sun_data.energy = 3.8
    sun_data.color = (1.0, 0.98, 0.94)
    sun_obj = bpy.data.objects.new("SunKey", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(46), math.radians(18), math.radians(-38))

    # Cool subtle sky fill light
    fill_data = bpy.data.lights.new("SkyFill", type="SUN")
    fill_data.energy = 0.85
    fill_data.color = (0.68, 0.84, 1.0)
    fill_obj = bpy.data.objects.new("SkyFill", fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.rotation_euler = (math.radians(125), math.radians(-20), math.radians(140))

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj


def look_at(obj, target=Vector((0, 0, 0))):
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def make_toon_mat(name, base_rgb, shadow_scale=0.52, highlight_boost=1.22, emit=0.0):
    """True 3-band Japanese Anime Cel-Shader (Dark Shade / Base / Highlight) using ShaderToRGB!"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if emit > 0:
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (*base_rgb, 1.0)
        em.inputs["Strength"].default_value = emit
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        return m

    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"

    # 3 crisp cel bands: cool-tinted dark shadow -> vibrant base -> bright anime highlight!
    r, g, b = base_rgb
    dark_col = (max(0.02, r * shadow_scale * 0.88), max(0.02, g * shadow_scale * 0.92), min(1.0, b * shadow_scale * 1.12), 1.0)
    mid_col = (r, g, b, 1.0)
    hi_col = (min(1.0, r * highlight_boost + 0.08), min(1.0, g * highlight_boost + 0.08), min(1.0, b * highlight_boost + 0.08), 1.0)

    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = dark_col
    els[1].position = 0.34
    els[1].color = mid_col
    e2 = ramp.color_ramp.elements.new(0.76)
    e2.color = hi_col

    em_out = nt.nodes.new("ShaderNodeEmission")
    em_out.inputs["Strength"].default_value = 1.0

    nt.links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em_out.inputs["Color"])
    nt.links.new(em_out.outputs["Emission"], out.inputs["Surface"])
    return m


def make_empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    if parent:
        obj.parent = parent
    return obj


def add_plate(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.04, parent=None, taper_top=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if taper_top != 1.0:
        for v in obj.data.vertices:
            if v.co.z > 0:
                v.co.x *= taper_top
                v.co.y *= taper_top
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_cyl(name, loc, r, h, mat, rot=(0, 0, 0), segs=16, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_cone(name, loc, r1, r2, h, mat, rot=(0, 0, 0), segs=12, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_sphere(name, loc, r, mat, scale=(1, 1, 1), parent=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def render_frame(scene, prefix, idx):
    out_dir = os.path.join(TMP_FRAMES, prefix)
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"f_{idx:02d}.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# =====================================================================
# 1. HERO ANIME BATTLE MECHA — 6-FRAME DYNAMIC COMBAT ACTION SHEET (RIGHT)
# =====================================================================
def bake_hero_combat_sheet():
    scene, cam = setup_anime_scene(res=320, ortho_scale=4.55, line_thickness=2.2)
    cam.location = (1.55, -7.2, 1.35)
    look_at(cam, Vector((0.28, 0, 0.25)))

    m_white = make_toon_mat("WhiteArmor", (0.92, 0.95, 0.98), 0.65, 1.08)
    m_accent = make_toon_mat("OrangeAccent", (0.96, 0.44, 0.08), 0.52, 1.2)
    m_frame = make_toon_mat("Gunmetal", (0.20, 0.25, 0.33), 0.48, 1.25)
    m_slate = make_toon_mat("MidArmor", (0.48, 0.55, 0.64), 0.55, 1.18)
    m_visor = make_toon_mat("CyanVisor", (0.12, 0.92, 1.0), emit=2.6)
    m_flame = make_toon_mat("JetFlame", (1.0, 0.68, 0.14), emit=3.8)
    m_flash = make_toon_mat("MuzzleFlash", (1.0, 0.92, 0.42), emit=4.5)

    root = make_empty("HeroRoot", (0, 0, 0))
    pelvis = make_empty("PelvisPiv", (0, 0, -0.05), root)
    add_plate("PelvisCore", (0, 0, 0), (0.58, 0.62, 0.34), m_white, bevel=0.04, parent=pelvis, taper_top=1.12)
    add_plate("FrontSkirtL", (0.28, -0.22, -0.14), (0.26, 0.26, 0.36), m_white, (0, math.radians(-16), 0), bevel=0.03, parent=pelvis)
    add_plate("FrontSkirtR", (0.28, 0.22, -0.14), (0.26, 0.26, 0.36), m_white, (0, math.radians(-16), 0), bevel=0.03, parent=pelvis)
    add_plate("CrotchV", (0.31, 0, -0.06), (0.18, 0.18, 0.34), m_accent, bevel=0.03, parent=pelvis)

    # Articulated Torso + Cockpit + Backpack Wings + Head
    torso = make_empty("TorsoPiv", (0, 0, 0.2), pelvis)
    add_plate("Waist", (0, 0, 0.16), (0.48, 0.52, 0.36), m_frame, bevel=0.03, parent=torso)
    add_plate("ChestMain", (0.04, 0, 0.66), (0.82, 0.92, 0.72), m_white, bevel=0.06, parent=torso, taper_top=1.18)
    add_plate("ChestArmor", (0.42, 0, 0.68), (0.28, 0.52, 0.54), m_accent, (0, math.radians(12), 0), bevel=0.04, parent=torso)
    add_plate("ChestVentL", (0.4, -0.34, 0.66), (0.2, 0.22, 0.28), m_frame, bevel=0.02, parent=torso)
    add_plate("ChestVentR", (0.4, 0.34, 0.66), (0.2, 0.22, 0.28), m_frame, bevel=0.02, parent=torso)
    add_plate("CoreGlow", (0.55, 0, 0.72), (0.08, 0.22, 0.16), m_visor, bevel=0.01, parent=torso)

    # Swept Anime Jetpack & Twin Boosters
    add_plate("JetPack", (-0.52, 0, 0.72), (0.48, 0.76, 0.68), m_frame, (0, math.radians(-10), 0), bevel=0.05, parent=torso)
    for sy in (-0.42, 0.42):
        add_plate(f"Wing_{sy}", (-0.86, sy * 1.35, 1.16), (0.95, 0.12, 0.36), m_white, (sy * 0.42, math.radians(-32), 0), bevel=0.02, parent=torso)
        add_plate(f"WingTip_{sy}", (-1.12, sy * 1.48, 1.36), (0.45, 0.14, 0.18), m_accent, (sy * 0.42, math.radians(-32), 0), bevel=0.02, parent=torso)
        add_cone(f"Nozzle_{sy}", (-0.75, sy * 0.65, 0.42), 0.16, 0.10, 0.28, m_slate, (0, math.radians(52), 0), parent=torso)
    jet_flames = []
    for sy in (-0.28, 0.28):
        jf = add_cone(f"Flame_{sy}", (-1.05, sy, 0.22), 0.15, 0.01, 0.72, m_flame, (0, math.radians(-128), 0), parent=torso)
        jet_flames.append(jf)

    # Anime Gundam Head with V-Fin Crest & Cyan Visor
    head = make_empty("HeadPiv", (0.04, 0, 1.12), torso)
    add_plate("Helmet", (0, 0, 0.18), (0.46, 0.44, 0.42), m_white, bevel=0.06, parent=head, taper_top=0.88)
    add_plate("Visor", (0.21, 0, 0.17), (0.14, 0.34, 0.13), m_visor, bevel=0.02, parent=head)
    add_plate("Chin", (0.19, 0, 0.03), (0.16, 0.22, 0.11), m_accent, bevel=0.02, parent=head)
    add_plate("Crest", (0.02, 0, 0.42), (0.34, 0.10, 0.14), m_accent, bevel=0.02, parent=head)
    # V-Fin antennas
    add_plate("VFinL", (0.26, -0.22, 0.38), (0.08, 0.44, 0.07), m_accent, (math.radians(-26), 0, math.radians(-18)), bevel=0.01, parent=head)
    add_plate("VFinR", (0.26, 0.22, 0.38), (0.08, 0.44, 0.07), m_accent, (math.radians(26), 0, math.radians(18)), bevel=0.01, parent=head)

    # Right Arm (Foreground — Aiming Heavy Arm Autocannon!)
    arm_r = make_empty("ArmR", (0.05, -0.62, 0.88), torso)
    add_plate("PauldronR", (0, -0.1, 0.12), (0.58, 0.46, 0.48), m_white, (0, math.radians(-8), 0), bevel=0.05, parent=arm_r, taper_top=0.82)
    add_plate("PauldTrimR", (0.12, -0.14, 0.26), (0.46, 0.36, 0.14), m_accent, bevel=0.03, parent=arm_r)
    add_plate("UpperArmR", (0.04, -0.06, -0.24), (0.26, 0.26, 0.46), m_frame, bevel=0.03, parent=arm_r)
    forearm_r = make_empty("ForearmR", (0.06, -0.06, -0.46), arm_r)
    add_plate("GauntletR", (0.26, 0, 0), (0.56, 0.28, 0.30), m_white, bevel=0.04, parent=forearm_r)
    # Heavy Oversized Anime Autocannon mounted on foreground arm!
    gun_piv = make_empty("GunPiv", (0.52, -0.04, 0.02), forearm_r)
    add_plate("GunBody", (0.22, 0, 0.02), (0.86, 0.28, 0.34), m_frame, bevel=0.04, parent=gun_piv)
    add_plate("GunShroud", (0.36, 0, 0.12), (0.68, 0.32, 0.16), m_accent, bevel=0.03, parent=gun_piv)
    add_cyl("GunBarrelTop", (0.88, 0, 0.08), 0.06, 0.72, m_slate, (0, math.radians(90), 0), parent=gun_piv)
    add_cyl("GunBarrelBot", (0.82, 0, -0.06), 0.05, 0.62, m_slate, (0, math.radians(90), 0), parent=gun_piv)
    muzzle = add_cone("MuzzleStar", (1.42, 0, 0.05), 0.28, 0.02, 0.62, m_flash, (0, math.radians(90), 0), segs=6, parent=gun_piv)

    # Left Arm (Background — Armored Shield Brace / Missile Pod)
    arm_l = make_empty("ArmL", (0.08, 0.62, 0.88), torso)
    add_plate("PauldronL", (0, 0.1, 0.12), (0.58, 0.46, 0.48), m_white, bevel=0.05, parent=arm_l, taper_top=0.82)
    add_plate("PodShoulder", (-0.06, 0.22, 0.42), (0.44, 0.36, 0.36), m_frame, bevel=0.04, parent=arm_l)
    add_plate("UpperArmL", (0.12, 0.06, -0.24), (0.26, 0.26, 0.46), m_frame, (0, math.radians(-22), 0), bevel=0.03, parent=arm_l)
    add_plate("ForearmL", (0.36, 0.06, -0.44), (0.54, 0.28, 0.28), m_slate, (0, math.radians(-10), 0), bevel=0.04, parent=arm_l)

    # Articulated Hero Legs (Thigh -> Knee -> Armored Shin -> Heavy Boot)
    def build_leg(side_name, sy):
        hip = make_empty(f"Hip_{side_name}", (0, sy, -0.14), pelvis)
        add_plate(f"Thigh_{side_name}", (0.04, 0, -0.34), (0.36, 0.34, 0.66), m_white, bevel=0.04, parent=hip, taper_top=1.15)
        knee = make_empty(f"Knee_{side_name}", (0.06, 0, -0.68), hip)
        add_plate(f"KneeGuard_{side_name}", (0.20, 0, 0.02), (0.22, 0.30, 0.28), m_accent, (0, math.radians(16), 0), bevel=0.03, parent=knee)
        add_plate(f"Shin_{side_name}", (-0.02, 0, -0.40), (0.42, 0.38, 0.78), m_white, bevel=0.05, parent=knee, taper_top=0.84)
        add_plate(f"ShinTrim_{side_name}", (-0.18, 0, -0.42), (0.18, 0.32, 0.56), m_slate, bevel=0.03, parent=knee)
        foot = make_empty(f"Foot_{side_name}", (0.04, 0, -0.82), knee)
        add_plate(f"Boot_{side_name}", (0.14, 0, -0.06), (0.72, 0.42, 0.24), m_frame, bevel=0.04, parent=foot, taper_top=0.82)
        add_plate(f"ToeCap_{side_name}", (0.38, 0, -0.08), (0.28, 0.36, 0.18), m_accent, bevel=0.03, parent=foot)
        return hip, knee, foot

    hip_r, knee_r, foot_r = build_leg("R", -0.34)
    hip_l, knee_l, foot_l = build_leg("L", 0.34)

    # 6 Dynamic Combat Action Frames:
    # 0: Combat Idle Boost Ready, 1: Forward Aim Lock, 2: Heavy Shot Fire (Muzzle Flash!),
    # 3: Deep Recoil Brace, 4: Follow-Up Burst Fire, 5: Aggressive Forward Dash Recovery
    poses = [
        # (pelvisZ, torsoPitch, torsoYaw, armRPitch, gunRecoilX, muzzleScale, flameScale, hipL, kneeL, hipR, kneeR)
        (0.02,  8, -8,  -4,  0.00, 0.001, 0.85, -24, 34,  18, 16),
        (0.06, 14, -4,  -8,  0.04, 0.001, 1.10, -30, 40,  24, 18),
        (-0.04, -6, -16, 12, -0.24, 1.25, 1.55, -18, 44,  10, 28),
        (-0.08, -10,-18, 16, -0.18, 0.45, 1.20, -14, 48,   8, 32),
        (-0.02, -3, -12,  8, -0.22, 1.10, 1.45, -20, 42,  14, 24),
        (0.08, 16, -2,  -10, 0.05, 0.001, 1.35, -34, 36,  28, 14),
    ]

    for idx, p in enumerate(poses):
        pz, tp, ty, arp, grx, ms, fs, hl, kl, hr, kr = p
        pelvis.location.z = -0.05 + pz
        torso.rotation_euler = (0, math.radians(tp), math.radians(ty))
        arm_r.rotation_euler = (0, math.radians(arp), 0)
        gun_piv.location.x = 0.52 + grx
        muzzle.scale = (ms, ms, ms)
        for jf in jet_flames:
            jf.scale = (fs, fs, fs)
        hip_l.rotation_euler = (0, math.radians(hl), 0)
        knee_l.rotation_euler = (0, math.radians(kl), 0)
        foot_l.rotation_euler = (0, math.radians(-(hl + kl)), 0)
        hip_r.rotation_euler = (0, math.radians(hr), 0)
        knee_r.rotation_euler = (0, math.radians(kr), 0)
        foot_r.rotation_euler = (0, math.radians(-(hr + kr)), 0)
        bpy.context.view_layer.update()
        render_frame(scene, "hero_combat", idx)
    print("Baked 6-frame Hero Combat Anime Sheet!")


# =====================================================================
# 2. ENEMY ROGUE INTERCEPTOR DRONE — 6-FRAME SMOOTH HOVER & FIRE (LEFT)
# =====================================================================
def bake_enemy_drone_sheet():
    scene, cam = setup_anime_scene(res=224, ortho_scale=3.4, line_thickness=2.0)
    cam.location = (-1.6, -6.2, 1.35)
    look_at(cam, Vector((0, 0, 0)))

    m_crimson = make_toon_mat("Crimson", (0.86, 0.14, 0.18), 0.48, 1.2)
    m_dark = make_toon_mat("Charcoal", (0.16, 0.19, 0.26), 0.45, 1.25)
    m_steel = make_toon_mat("Steel", (0.62, 0.68, 0.76), 0.55, 1.18)
    m_eye = make_toon_mat("RedOptic", (1.0, 0.25, 0.08), emit=3.8)
    m_jet = make_toon_mat("Jet", (1.0, 0.55, 0.12), emit=4.0)

    root = make_empty("DroneRoot")
    # Sleek angular sci-fi swept-wing interceptor chassis (NOT a blocky ball!)
    add_plate("MainFuselage", (0.05, 0, 0.04), (1.45, 0.64, 0.44), m_dark, bevel=0.06, parent=root, taper_top=0.72)
    add_plate("NoseCowl", (-0.58, 0, 0.10), (0.85, 0.58, 0.34), m_crimson, (0, math.radians(-16), 0), bevel=0.05, parent=root, taper_top=0.65)
    add_plate("OpticSlit", (-0.88, 0, 0.02), (0.28, 0.48, 0.14), m_eye, bevel=0.02, parent=root)
    add_plate("TailFin", (0.78, 0, 0.44), (0.62, 0.10, 0.54), m_crimson, (0, math.radians(-28), 0), bevel=0.02, parent=root)

    wings = []
    guns = []
    for sy in (-1, 1):
        w = make_empty(f"WingPiv_{sy}", (0.15, sy * 0.42, 0.06), root)
        add_plate(f"SweptWing_{sy}", (0.22, sy * 0.48, 0.08), (0.92, 0.92, 0.12), m_crimson, (sy * math.radians(18), math.radians(-14), sy * math.radians(-22)), bevel=0.02, parent=w)
        add_cyl(f"Turbine_{sy}", (0.25, sy * 0.62, 0.0), 0.24, 0.58, m_dark, (0, math.radians(90), 0), parent=w)
        add_cone(f"Thruster_{sy}", (0.72, sy * 0.62, 0.0), 0.18, 0.02, 0.52, m_jet, (0, math.radians(90), 0), parent=w)
        wings.append(w)
        g = add_cyl(f"Blaster_{sy}", (-0.55, sy * 0.42, -0.26), 0.08, 0.95, m_steel, (0, math.radians(90), 0), parent=root)
        guns.append(g)

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        root.location.z = math.sin(ang) * 0.18
        root.rotation_euler = (math.sin(ang) * 0.14, math.cos(ang) * 0.12, 0)
        recoil = 0.22 if idx in (2, 3) else 0.0
        for g in guns:
            g.location.x = -0.55 + recoil
        for i, w in enumerate(wings):
            w.rotation_euler.x = (1 if i == 1 else -1) * math.sin(ang) * 0.18
        bpy.context.view_layer.update()
        render_frame(scene, "enemy_drone", idx)
    print("Baked 6-frame Enemy Drone Sheet!")


# =====================================================================
# 3. ENEMY ASSAULT WALKER — 6-FRAME STOMPING STRIDE & FIRE (LEFT)
# =====================================================================
def bake_enemy_walker_sheet():
    scene, cam = setup_anime_scene(res=256, ortho_scale=4.2, line_thickness=2.2)
    cam.location = (-1.8, -7.0, 1.35)
    look_at(cam, Vector((0, 0, 0.1)))

    m_red = make_toon_mat("AssaultRed", (0.78, 0.16, 0.16), 0.48, 1.18)
    m_dark = make_toon_mat("DarkIron", (0.16, 0.19, 0.25), 0.46, 1.24)
    m_amber = make_toon_mat("HazardAmber", (0.98, 0.62, 0.10), 0.55, 1.18)
    m_steel = make_toon_mat("Steel", (0.60, 0.66, 0.74), 0.55, 1.18)
    m_eye = make_toon_mat("RedGlow", (1.0, 0.22, 0.08), emit=3.8)

    root = make_empty("WalkerRoot")
    body = make_empty("WalkerBody", (0, 0, 0.52), root)
    add_plate("HullMain", (0.05, 0, 0.18), (1.28, 1.05, 0.88), m_red, bevel=0.07, parent=body, taper_top=0.82)
    add_plate("FrontShield", (-0.58, 0, 0.14), (0.42, 0.88, 0.66), m_dark, (0, math.radians(-14), 0), bevel=0.05, parent=body)
    add_plate("Visor", (-0.80, 0, 0.22), (0.12, 0.68, 0.18), m_eye, bevel=0.02, parent=body)
    add_plate("TopTurret", (0.05, 0, 0.72), (0.86, 0.64, 0.26), m_amber, bevel=0.04, parent=body, taper_top=0.78)

    cannons = []
    for sy in (-0.72, 0.72):
        add_plate(f"Pod_{sy}", (-0.08, sy, 0.24), (0.76, 0.34, 0.40), m_dark, bevel=0.04, parent=body)
        c = add_cyl(f"Barrel_{sy}", (-0.88, sy, 0.24), 0.10, 1.05, m_steel, (0, math.radians(90), 0), parent=body)
        cannons.append(c)

    def make_rev_leg(name, sy):
        hip = make_empty(f"Hip_{name}", (0.04, sy, 0.0), body)
        add_plate(f"Thigh_{name}", (0.22, 0, -0.34), (0.34, 0.30, 0.68), m_red, (0, math.radians(-26), 0), bevel=0.04, parent=hip)
        knee = make_empty(f"Knee_{name}", (0.36, 0, -0.64), hip)
        add_plate(f"Shin_{name}", (-0.20, 0, -0.44), (0.30, 0.28, 0.86), m_steel, (0, math.radians(24), 0), bevel=0.04, parent=knee)
        foot = make_empty(f"Foot_{name}", (-0.36, 0, -0.84), knee)
        add_plate(f"Claw_{name}", (-0.10, 0, -0.06), (0.76, 0.42, 0.22), m_dark, bevel=0.04, parent=foot)
        return hip, knee, foot

    hl, kl, fl = make_rev_leg("L", -0.52)
    hr, kr, fr = make_rev_leg("R", 0.52)

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        body.location.z = 0.52 + abs(math.sin(ang)) * 0.14
        body.rotation_euler.y = math.sin(ang * 2) * 0.08
        s1 = math.sin(ang) * 26
        s2 = math.sin(ang + math.pi) * 26
        hl.rotation_euler.y = math.radians(s1)
        kl.rotation_euler.y = math.radians(-s1 * 0.65)
        hr.rotation_euler.y = math.radians(s2)
        kr.rotation_euler.y = math.radians(-s2 * 0.65)
        cannons[0].location.x = -0.88 + (0.24 if idx == 2 else 0.0)
        cannons[1].location.x = -0.88 + (0.24 if idx == 5 else 0.0)
        bpy.context.view_layer.update()
        render_frame(scene, "enemy_walker", idx)
    print("Baked 6-frame Enemy Walker Sheet!")


# =====================================================================
# 4. ENEMY HEAVY GUNSHIP — 6-FRAME SPINNING ROTORS & HOVER (LEFT)
# =====================================================================
def bake_enemy_gunship_sheet():
    scene, cam = setup_anime_scene(res=256, ortho_scale=4.0, line_thickness=2.1)
    cam.location = (-1.6, -6.6, 1.65)
    look_at(cam, Vector((0, 0, 0)))

    m_indigo = make_toon_mat("StealthIndigo", (0.28, 0.22, 0.54), 0.48, 1.22)
    m_dark = make_toon_mat("Dark", (0.14, 0.17, 0.24), 0.46, 1.24)
    m_amber = make_toon_mat("Amber", (0.98, 0.62, 0.12), 0.54, 1.18)
    m_glow = make_toon_mat("MagentaCore", (1.0, 0.22, 0.48), emit=3.8)

    root = make_empty("GunshipRoot")
    add_plate("Hull", (0.10, 0, 0.08), (2.05, 0.88, 0.64), m_indigo, bevel=0.09, parent=root, taper_top=0.78)
    add_plate("Nose", (-0.98, 0, -0.02), (0.72, 0.66, 0.42), m_dark, (0, math.radians(-16), 0), bevel=0.06, parent=root, taper_top=0.68)
    add_plate("Canopy", (-0.72, 0, 0.28), (0.72, 0.56, 0.24), m_glow, (0, math.radians(-18), 0), bevel=0.04, parent=root)
    add_plate("Tail", (1.18, 0, 0.52), (0.58, 0.14, 0.72), m_amber, (0, math.radians(-24), 0), bevel=0.03, parent=root)
    chin_gun = add_cyl("ChinGun", (-1.15, 0, -0.34), 0.12, 0.92, m_dark, (0, math.radians(90), 0), parent=root)

    rotors = []
    for sy in (-1, 1):
        add_plate(f"Wing_{sy}", (0.18, sy * 0.76, 0.10), (0.82, 0.92, 0.15), m_amber, (0, 0, sy * math.radians(-14)), bevel=0.03, parent=root)
        add_cyl(f"Ring_{sy}", (0.22, sy * 1.12, 0.14), 0.44, 0.22, m_dark, parent=root)
        rp = make_empty(f"RotorPiv_{sy}", (0.22, sy * 1.12, 0.18), root)
        add_plate(f"BladeA_{sy}", (0, 0, 0), (0.76, 0.10, 0.04), m_glow, bevel=0.01, parent=rp)
        add_plate(f"BladeB_{sy}", (0, 0, 0), (0.10, 0.76, 0.04), m_glow, bevel=0.01, parent=rp)
        rotors.append(rp)

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        root.location.z = math.sin(ang) * 0.16
        root.rotation_euler.y = math.cos(ang) * 0.08
        for r in rotors:
            r.rotation_euler.z = idx * math.radians(30)
        chin_gun.location.x = -1.15 + (0.2 if idx in (1, 4) else 0.0)
        bpy.context.view_layer.update()
        render_frame(scene, "enemy_gunship", idx)
    print("Baked 6-frame Enemy Gunship Sheet!")


# =====================================================================
# 5. COLOSSAL BOSS 1: IRON KRAB MK-IV — 6-FRAME ANIMATED SIEGE SPIDER
# =====================================================================
def bake_boss_krab_sheet():
    scene, cam = setup_anime_scene(res=384, ortho_scale=6.1, line_thickness=2.5)
    cam.location = (-2.6, -8.5, 2.5)
    look_at(cam, Vector((0, 0, 0.05)))

    m_crimson = make_toon_mat("BossCrimson", (0.84, 0.14, 0.16), 0.46, 1.2)
    m_iron = make_toon_mat("BossIron", (0.18, 0.22, 0.29), 0.46, 1.25)
    m_gold = make_toon_mat("BossGold", (0.98, 0.68, 0.12), 0.54, 1.18)
    m_core = make_toon_mat("ReactorCore", (1.0, 0.42, 0.08), emit=4.2)

    body = make_empty("KrabBody", (0, 0, 0.35))
    # Layered armored carapace with chamfered plating + radiator vents
    add_plate("CarapaceBase", (0.15, 0, 0.05), (2.45, 2.05, 0.85), m_iron, bevel=0.10, parent=body, taper_top=1.08)
    add_plate("CarapaceTop", (0.15, 0, 0.52), (2.15, 1.75, 0.56), m_crimson, bevel=0.10, parent=body, taper_top=0.78)
    add_sphere("ReactorDome", (0.25, 0, 0.92), 0.68, m_core, (1.1, 0.96, 0.68), parent=body)
    add_cyl("ReactorRing", (0.25, 0, 0.80), 0.82, 0.20, m_iron, parent=body)
    add_plate("BrowArmor", (-1.08, 0, 0.32), (0.62, 1.56, 0.52), m_gold, (0, math.radians(-18), 0), bevel=0.07, parent=body)
    add_plate("VisorSlit", (-1.38, 0, 0.24), (0.16, 1.22, 0.20), m_core, bevel=0.03, parent=body)
    # Twin dorsal missile chimneys
    for sy in (-0.65, 0.65):
        add_plate(f"Vent_{sy}", (1.05, sy, 0.82), (0.55, 0.42, 0.48), m_iron, (0, math.radians(-16), 0), bevel=0.05, parent=body)

    # Articulated Twin Heavy Siege Pincer-Cannons
    cannons = []
    for sy in (-1.28, 1.28):
        arm = make_empty(f"ClawArm_{sy}", (-0.72, sy, 0.06), body)
        add_plate(f"ClawHousing_{sy}", (-0.36, 0, 0), (1.18, 0.56, 0.58), m_iron, bevel=0.07, parent=arm)
        add_plate(f"ClawBladeTop_{sy}", (-0.98, 0, 0.24), (0.72, 0.24, 0.16), m_gold, (0, math.radians(12), 0), bevel=0.03, parent=arm)
        add_plate(f"ClawBladeBot_{sy}", (-0.98, 0, -0.24), (0.72, 0.24, 0.16), m_gold, (0, math.radians(-12), 0), bevel=0.03, parent=arm)
        bar = add_cyl(f"SiegeBarrel_{sy}", (-1.28, 0, 0), 0.20, 1.15, m_gold, (0, math.radians(90), 0), parent=arm)
        cannons.append((arm, bar))

    # 6 Articulated Hydraulic Spider Legs!
    legs = []
    for i, lx in enumerate((-0.65, 0.28, 1.15)):
        for sy in (-1, 1):
            hip = make_empty(f"LegHip_{i}_{sy}", (lx, sy * 1.02, -0.05), body)
            add_plate(f"Femur_{i}_{sy}", (0, sy * 0.46, 0.18), (0.34, 0.98, 0.30), m_crimson, (sy * math.radians(24), 0, 0), bevel=0.04, parent=hip)
            knee = make_empty(f"LegKnee_{i}_{sy}", (0, sy * 0.92, 0.28), hip)
            add_plate(f"Tibia_{i}_{sy}", (0, sy * 0.18, -0.78), (0.30, 0.34, 1.48), m_iron, (sy * math.radians(-16), 0, 0), bevel=0.04, parent=knee)
            add_plate(f"Foot_{i}_{sy}", (0, sy * 0.32, -1.52), (0.54, 0.52, 0.24), m_gold, bevel=0.04, parent=knee)
            legs.append((i, sy, hip, knee))

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        crouch = -0.20 if idx in (2, 3) else math.sin(ang) * 0.08
        body.location.z = 0.35 + crouch
        body.rotation_euler.y = math.radians(-6 if idx == 3 else 4 if idx == 2 else 0)
        for c_i, (arm, bar) in enumerate(cannons):
            rec = 0.36 if (idx == 3 or (idx == 4 and c_i == 1)) else 0.0
            bar.location.x = -1.28 + rec
        for (i, sy, hip, knee) in legs:
            phase = ang + (i * 1.1) + (0 if sy > 0 else math.pi)
            lift = math.sin(phase) * 14
            hip.rotation_euler.x = sy * math.radians(lift)
            knee.rotation_euler.x = -sy * math.radians(lift * 0.7)
        bpy.context.view_layer.update()
        render_frame(scene, "boss_krab", idx)
    print("Baked 6-frame Boss Iron Krab Mk-IV Sheet!")


# =====================================================================
# 6. COLOSSAL BOSS 2: AEGIS FORTRESS — 6-FRAME SHIELD & MORTAR BOSS
# =====================================================================
def bake_boss_aegis_sheet():
    scene, cam = setup_anime_scene(res=384, ortho_scale=6.4, line_thickness=2.5)
    cam.location = (-2.6, -8.8, 2.0)
    look_at(cam, Vector((0, 0, 0.25)))

    m_navy = make_toon_mat("AegisNavy", (0.16, 0.28, 0.58), 0.46, 1.2)
    m_dark = make_toon_mat("DarkSteel", (0.15, 0.18, 0.25), 0.46, 1.25)
    m_gold = make_toon_mat("GoldTrim", (0.98, 0.72, 0.14), 0.54, 1.18)
    m_cyan = make_toon_mat("CyanVisor", (0.12, 0.94, 1.0), emit=4.0)
    m_red = make_toon_mat("RedCore", (1.0, 0.22, 0.14), emit=4.2)

    body = make_empty("AegisBody", (0, 0, 0.45))
    add_plate("Torso", (0.12, 0, 0.42), (1.78, 1.98, 1.75), m_navy, bevel=0.10, parent=body, taper_top=1.12)
    add_plate("ChestCore", (-0.78, 0, 0.52), (0.32, 0.92, 0.72), m_red, bevel=0.05, parent=body)
    add_plate("Head", (-0.06, 0, 1.56), (0.90, 0.90, 0.68), m_dark, bevel=0.07, parent=body, taper_top=0.85)
    add_plate("Visor", (-0.52, 0, 1.58), (0.18, 0.68, 0.20), m_cyan, bevel=0.02, parent=body)

    shields = []
    mortars = []
    for sy in (-1.45, 1.45):
        sh = make_empty(f"ShieldPiv_{sy}", (-0.12, sy, 0.65), body)
        add_plate(f"ShieldOuter_{sy}", (0, 0, 0), (1.22, 0.54, 2.08), m_gold, bevel=0.08, parent=sh, taper_top=0.88)
        add_plate(f"ShieldInner_{sy}", (-0.08, sy * 0.04, 0), (0.86, 0.58, 1.58), m_navy, bevel=0.05, parent=sh)
        shields.append((sy, sh))
        m_bar = add_cyl(f"Mortar_{sy}", (-1.05, sy * 0.76, 1.50), 0.24, 1.48, m_dark, (0, math.radians(90), 0), parent=body)
        mortars.append(m_bar)

    for sy in (-0.68, 0.68):
        add_plate(f"Leg_{sy}", (0.10, sy, -1.12), (0.92, 0.76, 1.62), m_dark, bevel=0.07, parent=body)
        add_plate(f"Knee_{sy}", (-0.36, sy, -0.92), (0.36, 0.62, 0.56), m_gold, bevel=0.05, parent=body)
        add_plate(f"Foot_{sy}", (-0.14, sy, -2.02), (1.42, 0.94, 0.38), m_navy, bevel=0.05, parent=body)

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        body.location.z = 0.45 + math.sin(ang) * 0.12
        open_ang = 24 if idx in (2, 3, 4) else 4
        for sy, sh in shields:
            sh.rotation_euler.z = (1 if sy > 0 else -1) * math.radians(open_ang)
        for m_bar in mortars:
            m_bar.location.x = -1.05 + (0.42 if idx == 3 else 0.0)
        bpy.context.view_layer.update()
        render_frame(scene, "boss_aegis", idx)
    print("Baked 6-frame Boss Aegis Fortress Sheet!")


# =====================================================================
# 7. COLOSSAL BOSS 3: ORBITAL LEVIATHAN — 6-FRAME WINGED DREADNOUGHT
# =====================================================================
def bake_boss_leviathan_sheet():
    scene, cam = setup_anime_scene(res=384, ortho_scale=6.5, line_thickness=2.4)
    cam.location = (-2.4, -8.8, 1.8)
    look_at(cam, Vector((0, 0, 0.1)))

    m_obs = make_toon_mat("Obsidian", (0.14, 0.16, 0.24), 0.45, 1.25)
    m_crimson = make_toon_mat("SolarRed", (0.90, 0.14, 0.20), 0.46, 1.2)
    m_gold = make_toon_mat("SolarGold", (1.0, 0.76, 0.16), 0.54, 1.18)
    m_plasma = make_toon_mat("SolarCore", (1.0, 0.48, 0.08), emit=4.6)

    body = make_empty("LevBody", (0, 0, 0.15))
    add_plate("Hull", (0.12, 0, 0.05), (2.35, 1.45, 1.38), m_obs, bevel=0.11, parent=body, taper_top=0.84)
    add_plate("Crown", (-0.52, 0, 0.88), (1.35, 1.22, 0.48), m_gold, (0, math.radians(-14), 0), bevel=0.07, parent=body)
    for cz in (-0.32, 0.16, 0.64):
        add_sphere(f"Core_{cz}", (-1.04, 0, cz), 0.25, m_plasma, (0.7, 1.25, 0.85), parent=body)

    wings = []
    for sz in (-1, 1):
        for sy in (-1, 1):
            wp = make_empty(f"WingPiv_{sz}_{sy}", (0.35, sy * 0.75, sz * 0.55), body)
            add_plate(f"WingMain_{sz}_{sy}", (0.28, sy * 0.75, sz * 0.65), (1.58, 1.65, 0.22), m_crimson, (sy * sz * math.radians(26), math.radians(-14), 0), bevel=0.04, parent=wp)
            add_plate(f"WingGold_{sz}_{sy}", (-0.12, sy * 1.12, sz * 1.05), (1.82, 0.34, 0.18), m_gold, (sy * sz * math.radians(26), 0, 0), bevel=0.03, parent=wp)
            wings.append((sz, sy, wp))

    lances = []
    for sy in (-0.98, 0.98):
        l = add_cyl(f"Lance_{sy}", (-1.55, sy, -0.08), 0.18, 2.25, m_gold, (0, math.radians(90), 0), parent=body)
        lances.append(l)

    for idx in range(6):
        ang = idx * (math.pi * 2 / 6)
        body.location.z = 0.15 + math.sin(ang) * 0.22
        flap = math.sin(ang) * 16
        for (sz, sy, wp) in wings:
            wp.rotation_euler.x = sy * sz * math.radians(flap)
        for l in lances:
            l.location.x = -1.55 + (0.38 if idx == 3 else 0.0)
        bpy.context.view_layer.update()
        render_frame(scene, "boss_leviathan", idx)
    print("Baked 6-frame Boss Orbital Leviathan Sheet!")


# =====================================================================
# 8. ANIME CEL-SHADED EXPLOSION VFX — 6-FRAME BILLOWING FIREBALL SHEET
# =====================================================================
def bake_vfx_explosion_sheet():
    scene, cam = setup_anime_scene(res=192, ortho_scale=3.8, line_thickness=2.4)
    cam.location = (0, -6.0, 0)
    look_at(cam, Vector((0, 0, 0)))

    m_core = make_toon_mat("ExpCore", (1.0, 0.96, 0.72), emit=4.5)
    m_fire = make_toon_mat("ExpFire", (1.0, 0.44, 0.06), 0.55, 1.2)
    m_smoke = make_toon_mat("ExpSmoke", (0.32, 0.36, 0.44), 0.55, 1.2)

    puffs = [
        (0.0, 0.0, 0.0),
        (0.55, 0.0, 0.42),
        (-0.58, 0.0, 0.38),
        (0.48, 0.0, -0.45),
        (-0.52, 0.0, -0.38),
        (0.0, 0.0, 0.65),
        (0.0, 0.0, -0.62),
    ]

    for idx in range(6):
        # Clear previous meshes
        for obj in list(bpy.data.objects):
            if obj.type == "MESH":
                bpy.data.objects.remove(obj, do_unlink=True)

        t = idx / 5.0  # 0.0 -> 1.0
        spread = 0.25 + t * 1.45
        for pi, (px, py, pz) in enumerate(puffs):
            if idx == 0 and pi > 0:
                continue
            r = (0.55 + (0.45 if pi == 0 else 0.32) * math.sin(t * math.pi * 0.85 + 0.3)) * (1.0 - t * 0.35)
            mat = m_core if idx <= 1 else (m_fire if (idx <= 3 and pi % 2 == 0) else m_smoke)
            add_sphere(f"Puff_{pi}", (px * spread, py, pz * spread), max(0.12, r), mat)
        bpy.context.view_layer.update()
        render_frame(scene, "vfx_explosion", idx)
    print("Baked 6-frame Anime Cel-Shaded Explosion VFX Sheet!")


# =====================================================================
# 9. ANIME PLASMA HIT-IMPACT VFX — 4-FRAME STARBURST SHEET
# =====================================================================
def bake_vfx_impact_sheet():
    scene, cam = setup_anime_scene(res=160, ortho_scale=3.4, line_thickness=2.0)
    cam.location = (0, -6.0, 0)
    look_at(cam, Vector((0, 0, 0)))

    m_cyan = make_toon_mat("PlasmaCyan", (0.20, 0.92, 1.0), emit=4.2)
    m_white = make_toon_mat("PlasmaWhite", (1.0, 0.98, 0.82), emit=4.8)

    for idx in range(4):
        for obj in list(bpy.data.objects):
            if obj.type == "MESH":
                bpy.data.objects.remove(obj, do_unlink=True)
        t = idx / 3.0
        dist = 0.22 + t * 1.15
        if idx <= 1:
            add_sphere("Center", (0, 0, 0), 0.58 * (1 - t * 0.5), m_white)
        for k in range(8):
            ang = k * (math.pi * 2 / 8) + idx * 0.2
            cx = math.cos(ang) * dist
            cz = math.sin(ang) * dist
            add_cone(
                f"Spike_{k}",
                (cx, 0, cz),
                0.18 * (1 - t * 0.4),
                0.01,
                0.68 * (1 - t * 0.3),
                m_cyan if k % 2 == 0 else m_white,
                (0, math.pi * 0.5 - ang, 0),
                segs=4,
            )
        bpy.context.view_layer.update()
        render_frame(scene, "vfx_impact", idx)
    print("Baked 4-frame Anime Impact VFX Sheet!")


def main():
    bake_hero_combat_sheet()
    bake_enemy_drone_sheet()
    bake_enemy_walker_sheet()
    bake_enemy_gunship_sheet()
    bake_boss_krab_sheet()
    bake_boss_aegis_sheet()
    bake_boss_leviathan_sheet()
    bake_vfx_explosion_sheet()
    bake_vfx_impact_sheet()
    print("ALL 9 FREESTYLE ANIME 2D SPRITE SHEETS BAKED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
