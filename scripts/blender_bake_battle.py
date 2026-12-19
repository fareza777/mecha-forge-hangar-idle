import os
import math
import bpy
from mathutils import Vector

OUT_BATTLE = r"c:\Mecha Forge\public\assets\battle"
OUT_WEAPONS = r"c:\Mecha Forge\public\assets\weapons"
OUT_UI = r"c:\Mecha Forge\public\assets\ui"
for d in (OUT_BATTLE, OUT_WEAPONS, OUT_UI):
    os.makedirs(d, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.15

    # Clean studio 3-point lighting for vibrant cel-industrial shading
    def add_light(name, kind, loc, rot, energy, color=(1, 1, 1), size=3.0):
        ldata = bpy.data.lights.new(name=name, type=kind)
        ldata.energy = energy
        ldata.color = color
        if kind == "AREA":
            ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = rot

    add_light("Key", "SUN", (4, -6, 7), (math.radians(48), math.radians(12), math.radians(32)), 4.2, (1.0, 0.97, 0.92))
    add_light("Fill", "AREA", (-5, -4, 3), (math.radians(65), 0, math.radians(-50)), 220, (0.72, 0.88, 1.0), 5.0)
    add_light("Rim", "AREA", (1, 5, 5), (math.radians(-45), 0, math.radians(180)), 280, (1.0, 0.72, 0.45), 4.0)

    # Orthographic camera looking slightly down-front-3/4
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 4.2
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj


def look_at(obj, target=Vector((0, 0, 0))):
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def make_mat(name, color, metallic=0.35, roughness=0.32, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit > 0:
        bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


def add_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.06):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, loc, r, h, mat, rot=(0, 0, 0), segs=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def add_sphere(name, loc, r, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=r, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    return obj


def add_cone(name, loc, r1, r2, h, mat, rot=(0, 0, 0), segs=16):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def render_to(scene, path, res=256):
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Rendered: {path}")


# ===========================================================
# 1. ENEMIES (facing LEFT so they face our Mechas on the left!)
# ===========================================================
def bake_enemy_drone():
    scene, cam = reset_scene()
    cam.location = (-2.6, -5.8, 1.8)
    cam.data.ortho_scale = 3.2
    look_at(cam, Vector((0, 0, 0)))

    m_red = make_mat("Crimson", (0.86, 0.16, 0.18), 0.35, 0.30)
    m_dark = make_mat("Charcoal", (0.14, 0.17, 0.22), 0.55, 0.36)
    m_steel = make_mat("Steel", (0.58, 0.64, 0.72), 0.65, 0.28)
    m_eye = make_mat("Eye", (1.0, 0.35, 0.08), 0.1, 0.1, emit=6.5)

    # Armored spherical chassis
    add_sphere("Core", (0, 0, 0.05), 0.72, m_dark, (1.15, 0.92, 0.85))
    add_box("TopCap", (0.1, 0, 0.52), (1.3, 0.9, 0.38), m_red, bevel=0.1)
    add_box("ChinGuard", (-0.15, 0, -0.42), (1.0, 0.75, 0.26), m_steel, bevel=0.07)
    # Glowing crimson visor facing -X (left)
    add_box("Visor", (-0.68, 0, 0.08), (0.34, 0.68, 0.28), m_eye, bevel=0.05)
    # Twin side thruster pods + rotors
    for sy in (-0.82, 0.82):
        add_cyl(f"Pod_{sy}", (0.15, sy, 0.1), 0.28, 0.95, m_red, (0, math.radians(90), 0))
        add_cyl(f"Noz_{sy}", (0.68, sy, 0.1), 0.22, 0.22, m_steel, (0, math.radians(90), 0))
        add_cyl(f"Gun_{sy}", (-0.52, sy * 0.75, -0.35), 0.11, 0.85, m_steel, (0, math.radians(90), 0))
    # Dorsal antenna fin
    add_box("Fin", (0.35, 0, 0.95), (0.55, 0.12, 0.55), m_red, (0, math.radians(-22), 0), bevel=0.03)
    render_to(scene, os.path.join(OUT_BATTLE, "enemy_drone.png"), 256)


def bake_enemy_walker():
    scene, cam = reset_scene()
    cam.location = (-2.8, -6.5, 2.0)
    cam.data.ortho_scale = 4.2
    look_at(cam, Vector((0, 0, 0.15)))

    m_olive = make_mat("GunmetalRed", (0.72, 0.18, 0.16), 0.4, 0.32)
    m_dark = make_mat("DarkFrame", (0.15, 0.18, 0.24), 0.6, 0.36)
    m_orange = make_mat("Hazard", (0.96, 0.55, 0.10), 0.25, 0.35)
    m_steel = make_mat("Steel", (0.56, 0.62, 0.70), 0.7, 0.28)
    m_glow = make_mat("Optic", (1.0, 0.22, 0.1), 0.1, 0.1, emit=7.0)

    # Boxy armored cockpit head-torso
    add_box("Body", (0, 0, 0.65), (1.35, 1.15, 1.05), m_olive, bevel=0.1)
    add_box("ArmorFront", (-0.55, 0, 0.68), (0.55, 0.95, 0.72), m_dark, bevel=0.07)
    add_box("OpticStrip", (-0.82, 0, 0.76), (0.16, 0.7, 0.2), m_glow, bevel=0.03)
    add_box("TopStripe", (0.05, 0, 1.24), (1.05, 0.68, 0.2), m_orange, bevel=0.04)
    # Dual side cannons pointing -X
    for sy in (-0.84, 0.84):
        add_box(f"Pod_{sy}", (-0.1, sy, 0.72), (0.85, 0.38, 0.42), m_dark, bevel=0.05)
        add_cyl(f"Barrel_{sy}", (-0.95, sy, 0.72), 0.12, 1.05, m_steel, (0, math.radians(90), 0))
    # Pelvis & Reverse-jointed heavy legs
    add_box("Pelvis", (0.05, 0, -0.02), (0.75, 0.82, 0.35), m_dark, bevel=0.05)
    for sy in (-0.56, 0.56):
        add_box(f"Thigh_{sy}", (0.28, sy, -0.45), (0.38, 0.34, 0.72), m_olive, (0, math.radians(-22), 0), bevel=0.05)
        add_box(f"Shin_{sy}", (-0.12, sy, -0.98), (0.34, 0.32, 0.78), m_steel, (0, math.radians(18), 0), bevel=0.05)
        add_box(f"Foot_{sy}", (-0.25, sy, -1.35), (0.82, 0.44, 0.24), m_dark, bevel=0.04)

    render_to(scene, os.path.join(OUT_BATTLE, "enemy_walker.png"), 256)


def bake_enemy_gunship():
    scene, cam = reset_scene()
    cam.location = (-2.6, -6.2, 2.2)
    cam.data.ortho_scale = 4.2
    look_at(cam, Vector((0, 0, 0.0)))

    m_purple = make_mat("StealthIndigo", (0.26, 0.22, 0.48), 0.45, 0.3)
    m_dark = make_mat("Dark", (0.12, 0.15, 0.21), 0.6, 0.35)
    m_amber = make_mat("Amber", (0.98, 0.62, 0.12), 0.25, 0.3)
    m_glow = make_mat("Core", (1.0, 0.2, 0.45), 0.1, 0.1, emit=7.0)

    # Sleek armored fuselage
    add_box("Hull", (0.05, 0, 0.05), (2.1, 0.95, 0.72), m_purple, bevel=0.14)
    add_box("Nose", (-1.02, 0, -0.04), (0.68, 0.7, 0.48), m_dark, (0, math.radians(12), 0), bevel=0.08)
    add_box("Cockpit", (-0.82, 0, 0.26), (0.72, 0.62, 0.28), m_glow, bevel=0.06)
    # Swept stub wings + twin turbine rings
    for sy in (-1.05, 1.05):
        add_box(f"Wing_{sy}", (0.15, sy * 0.7, 0.1), (0.95, 0.9, 0.18), m_amber, bevel=0.04)
        add_cyl(f"Turbine_{sy}", (0.2, sy * 1.15, 0.12), 0.42, 0.28, m_dark)
        add_cyl(f"TurbGlow_{sy}", (0.2, sy * 1.15, 0.08), 0.24, 0.32, m_glow)
    # Under-nose rotary blaster
    add_cyl("ChinGun", (-1.15, 0, -0.36), 0.14, 0.88, m_dark, (0, math.radians(90), 0))
    # Tail stabilizer
    add_box("Tail", (1.18, 0, 0.55), (0.55, 0.18, 0.72), m_amber, (0, math.radians(-20), 0), bevel=0.04)

    render_to(scene, os.path.join(OUT_BATTLE, "enemy_gunship.png"), 256)


# ===========================================================
# 2. COLOSSAL BOSS MECHAS (384x384 detailed 3D bosses facing LEFT)
# ===========================================================
def bake_boss_krab():
    scene, cam = reset_scene()
    cam.location = (-3.2, -7.8, 3.0)
    cam.data.ortho_scale = 5.8
    look_at(cam, Vector((0, 0, 0.1)))

    m_crimson = make_mat("BossCrimson", (0.82, 0.14, 0.16), 0.42, 0.28)
    m_iron = make_mat("BossIron", (0.18, 0.21, 0.27), 0.65, 0.34)
    m_gold = make_mat("BossGold", (0.98, 0.68, 0.12), 0.55, 0.26)
    m_core = make_mat("BossCore", (1.0, 0.38, 0.06), 0.1, 0.1, emit=8.5)

    # Massive armored spider-tank carapace
    add_box("Hull", (0.15, 0, 0.45), (2.5, 2.2, 1.15), m_crimson, bevel=0.18)
    add_sphere("ReactorDome", (0.25, 0, 1.15), 0.76, m_core, (1.1, 1.0, 0.75))
    add_cyl("DomeCage", (0.25, 0, 1.02), 0.88, 0.26, m_iron)
    add_box("BrowPlate", (-1.05, 0, 0.68), (0.62, 1.65, 0.48), m_gold, bevel=0.08)
    add_box("EyeBar", (-1.35, 0, 0.55), (0.18, 1.25, 0.24), m_core, bevel=0.03)
    # Giant twin siege pincer-cannons forward (-X)
    for sy in (-1.28, 1.28):
        add_box(f"ClawBase_{sy}", (-0.95, sy, 0.35), (1.45, 0.58, 0.62), m_iron, bevel=0.08)
        add_cyl(f"Cannon_{sy}", (-1.95, sy, 0.35), 0.22, 1.1, m_gold, (0, math.radians(90), 0))
    # 6 Heavy spider legs
    for i, lx in enumerate((-0.7, 0.25, 1.15)):
        for sy in (-1, 1):
            add_box(f"UpperLeg_{i}_{sy}", (lx, sy * 1.45, 0.15), (0.36, 0.95, 0.34), m_crimson, (sy * math.radians(24), 0, 0), bevel=0.05)
            add_box(f"LowerLeg_{i}_{sy}", (lx, sy * 1.95, -0.78), (0.32, 0.36, 1.38), m_iron, (sy * math.radians(-16), 0, 0), bevel=0.05)
            add_box(f"ClawFoot_{i}_{sy}", (lx, sy * 2.1, -1.48), (0.52, 0.52, 0.24), m_gold, bevel=0.04)

    render_to(scene, os.path.join(OUT_BATTLE, "boss_krab.png"), 384)


def bake_boss_aegis():
    scene, cam = reset_scene()
    cam.location = (-3.2, -8.2, 2.4)
    cam.data.ortho_scale = 6.0
    look_at(cam, Vector((0, 0, 0.25)))

    m_navy = make_mat("AegisNavy", (0.16, 0.26, 0.52), 0.5, 0.28)
    m_dark = make_mat("DarkSteel", (0.14, 0.17, 0.23), 0.65, 0.35)
    m_gold = make_mat("GoldTrim", (0.98, 0.72, 0.14), 0.6, 0.25)
    m_cyan = make_mat("PlasmaGlow", (0.12, 0.92, 1.0), 0.1, 0.1, emit=8.5)
    m_red = make_mat("RedCore", (1.0, 0.22, 0.16), 0.1, 0.1, emit=7.5)

    # Colossal fortress torso
    add_box("Torso", (0.15, 0, 0.85), (1.85, 2.1, 1.85), m_navy, bevel=0.14)
    add_box("ChestCore", (-0.75, 0, 0.95), (0.34, 0.9, 0.72), m_red, bevel=0.06)
    add_box("Head", (-0.05, 0, 2.02), (0.92, 0.92, 0.72), m_dark, bevel=0.08)
    add_box("Visor", (-0.52, 0, 2.04), (0.18, 0.68, 0.22), m_cyan, bevel=0.03)
    # Massive twin Aegis Shield Pauldrons
    for sy in (-1.52, 1.52):
        add_box(f"Shield_{sy}", (-0.1, sy, 1.08), (1.25, 0.62, 2.05), m_gold, bevel=0.1)
        add_box(f"ShieldIn_{sy}", (-0.18, sy * 1.05, 1.08), (0.85, 0.58, 1.55), m_navy, bevel=0.06)
        add_cyl(f"Mortar_{sy}", (-1.05, sy * 0.82, 1.92), 0.24, 1.45, m_dark, (0, math.radians(90), 0))
    # Heavy pillar legs
    for sy in (-0.68, 0.68):
        add_box(f"Leg_{sy}", (0.1, sy, -0.78), (0.95, 0.78, 1.65), m_dark, bevel=0.08)
        add_box(f"Knee_{sy}", (-0.38, sy, -0.58), (0.36, 0.62, 0.55), m_gold, bevel=0.05)
        add_box(f"Foot_{sy}", (-0.15, sy, -1.68), (1.42, 0.95, 0.38), m_navy, bevel=0.06)

    render_to(scene, os.path.join(OUT_BATTLE, "boss_aegis.png"), 384)


def bake_boss_leviathan():
    scene, cam = reset_scene()
    cam.location = (-3.0, -8.4, 2.2)
    cam.data.ortho_scale = 6.2
    look_at(cam, Vector((0, 0, 0.1)))

    m_obsidian = make_mat("Obsidian", (0.13, 0.14, 0.20), 0.65, 0.26)
    m_crimson = make_mat("SolarRed", (0.90, 0.14, 0.20), 0.45, 0.26)
    m_gold = make_mat("SolarGold", (1.0, 0.76, 0.16), 0.7, 0.22)
    m_plasma = make_mat("SolarCore", (1.0, 0.45, 0.08), 0.1, 0.1, emit=9.5)

    # Dreadnought central hull
    add_box("CoreBody", (0.1, 0, 0.2), (2.4, 1.55, 1.45), m_obsidian, bevel=0.16)
    add_box("Crown", (-0.55, 0, 1.05), (1.35, 1.25, 0.52), m_gold, bevel=0.08)
    # Triple reactor cores
    for cz in (-0.2, 0.32, 0.82):
        add_sphere(f"Core_{cz}", (-1.05, 0, cz), 0.26, m_plasma, (0.7, 1.25, 0.85))
    # Swept colossal solar wings (top & bottom)
    for sz in (-1, 1):
        for sy in (-1.2, 1.2):
            add_box(
                f"Wing_{sz}_{sy}",
                (0.55, sy * 1.15, sz * 1.18),
                (1.65, 1.75, 0.26),
                m_crimson,
                (sy * sz * math.radians(28), math.radians(-14), 0),
                bevel=0.05,
            )
            add_box(
                f"WingTip_{sz}_{sy}",
                (0.15, sy * 1.55, sz * 1.62),
                (1.85, 0.36, 0.2),
                m_gold,
                (sy * sz * math.radians(28), 0, 0),
                bevel=0.03,
            )
    # Twin orbital rail lances pointing -X
    for sy in (-0.98, 0.98):
        add_cyl(f"Lance_{sy}", (-1.55, sy, -0.08), 0.18, 2.25, m_gold, (0, math.radians(90), 0))
        add_cyl(f"LanceCore_{sy}", (-1.65, sy, -0.08), 0.09, 2.35, m_plasma, (0, math.radians(90), 0))

    render_to(scene, os.path.join(OUT_BATTLE, "boss_leviathan.png"), 384)


# ===========================================================
# 3. MODULAR WEAPONS (facing RIGHT so they mount cleanly onto Mechas!)
# ===========================================================
def bake_weapons():
    # A. Rotary Gatling
    scene, cam = reset_scene()
    cam.location = (0.4, -5.2, 1.2)
    cam.data.ortho_scale = 3.0
    look_at(cam, Vector((0.1, 0, 0)))
    m_dark = make_mat("Dark", (0.18, 0.22, 0.28), 0.6, 0.32)
    m_steel = make_mat("Steel", (0.68, 0.74, 0.82), 0.75, 0.24)
    m_orange = make_mat("Orange", (0.98, 0.52, 0.08), 0.3, 0.3)
    add_box("Receiver", (-0.55, 0, 0), (1.05, 0.58, 0.66), m_dark, bevel=0.07)
    add_box("AmmoDrum", (-0.45, 0, -0.42), (0.62, 0.54, 0.44), m_orange, bevel=0.06)
    for ang in range(0, 360, 60):
        rad = math.radians(ang)
        add_cyl(f"B_{ang}", (0.55, 0.14 * math.cos(rad), 0.14 * math.sin(rad)), 0.055, 1.55, m_steel, (0, math.radians(90), 0))
    add_cyl("Clamp1", (0.45, 0, 0), 0.24, 0.18, m_orange, (0, math.radians(90), 0))
    add_cyl("Clamp2", (1.05, 0, 0), 0.24, 0.16, m_dark, (0, math.radians(90), 0))
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_gatling.png"), 256)

    # B. Hyper Railgun
    scene, cam = reset_scene()
    cam.location = (0.4, -5.2, 1.2)
    cam.data.ortho_scale = 3.2
    look_at(cam, Vector((0.1, 0, 0)))
    m_blue = make_mat("Blue", (0.14, 0.46, 0.92), 0.5, 0.28)
    m_dark = make_mat("Dark", (0.15, 0.19, 0.26), 0.6, 0.32)
    m_cyan = make_mat("Cyan", (0.12, 0.92, 1.0), 0.1, 0.1, emit=8.5)
    add_box("Stock", (-0.75, 0, -0.02), (0.95, 0.44, 0.58), m_dark, bevel=0.06)
    add_box("TopRail", (0.42, 0, 0.22), (1.85, 0.30, 0.18), m_blue, bevel=0.04)
    add_box("BotRail", (0.42, 0, -0.22), (1.85, 0.30, 0.18), m_blue, bevel=0.04)
    add_box("PlasmaCore", (0.35, 0, 0), (1.65, 0.18, 0.18), m_cyan, bevel=0.03)
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_railgun.png"), 256)

    # C. Plasma Edge Blade
    scene, cam = reset_scene()
    cam.location = (0.3, -5.2, 1.2)
    cam.data.ortho_scale = 3.2
    look_at(cam, Vector((0.1, 0, 0)))
    m_dark = make_mat("Dark", (0.16, 0.19, 0.26), 0.65, 0.3)
    m_gold = make_mat("Gold", (0.98, 0.72, 0.12), 0.6, 0.24)
    m_blade = make_mat("PlasmaBlade", (1.0, 0.42, 0.08), 0.1, 0.1, emit=8.5)
    add_box("Hilt", (-0.85, 0, 0), (0.72, 0.36, 0.44), m_dark, bevel=0.05)
    add_box("Guard", (-0.42, 0, 0), (0.24, 0.5, 0.85), m_gold, bevel=0.04)
    add_box("BladeMain", (0.48, 0, 0.04), (1.65, 0.12, 0.42), m_blade, bevel=0.03)
    add_cone("BladeTip", (1.42, 0, 0.04), 0.22, 0.01, 0.45, m_blade, (0, math.radians(90), 0), segs=4)
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_blade.png"), 256)

    # D. Homing Missile Pod
    scene, cam = reset_scene()
    cam.location = (0.8, -5.0, 1.6)
    cam.data.ortho_scale = 2.8
    look_at(cam, Vector((0, 0, 0)))
    m_dark = make_mat("Dark", (0.18, 0.22, 0.29), 0.55, 0.34)
    m_red = make_mat("RedTip", (0.94, 0.20, 0.16), 0.3, 0.28)
    m_yellow = make_mat("WarnYellow", (0.98, 0.74, 0.10), 0.35, 0.3)
    add_box("PodBox", (-0.1, 0, 0), (1.15, 0.92, 1.05), m_dark, bevel=0.09)
    add_box("Band", (-0.1, 0, 0.48), (0.95, 0.96, 0.16), m_yellow, bevel=0.03)
    for dy in (-0.22, 0.22):
        for dz in (-0.22, 0.22):
            add_cyl(f"Tube_{dy}_{dz}", (0.45, dy, dz), 0.15, 0.35, m_dark, (0, math.radians(90), 0))
            add_cone(f"Tip_{dy}_{dz}", (0.72, dy, dz), 0.13, 0.02, 0.28, m_red, (0, math.radians(90), 0))
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_missiles.png"), 256)

    # E. Repair Nano-Drone
    scene, cam = reset_scene()
    cam.location = (0.6, -5.0, 1.5)
    cam.data.ortho_scale = 2.7
    look_at(cam, Vector((0, 0, 0)))
    m_white = make_mat("MedWhite", (0.92, 0.96, 1.0), 0.2, 0.25)
    m_green = make_mat("NanoGreen", (0.08, 0.85, 0.55), 0.15, 0.2, emit=4.5)
    m_dark = make_mat("Dark", (0.16, 0.22, 0.30), 0.5, 0.35)
    add_sphere("Body", (0, 0, 0), 0.65, m_white, (1.05, 0.95, 0.88))
    add_box("Belt", (0, 0, 0), (1.36, 0.26, 0.26), m_dark, bevel=0.04)
    add_sphere("Lens", (0.55, 0, 0), 0.28, m_green)
    # Green wrench/plus halo ring (neutral medical tech ring, no religious cross!)
    add_cyl("RingTop", (0, 0, 0.72), 0.46, 0.12, m_green)
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_repair.png"), 256)

    # F. Aegis Barrier Generator
    scene, cam = reset_scene()
    cam.location = (1.1, -5.0, 1.3)
    cam.data.ortho_scale = 2.9
    look_at(cam, Vector((0, 0, 0)))
    m_blue = make_mat("ShieldBlue", (0.14, 0.45, 0.94), 0.5, 0.25)
    m_cyan = make_mat("ShieldGlow", (0.16, 0.92, 1.0), 0.1, 0.1, emit=7.5)
    m_gold = make_mat("Gold", (0.98, 0.74, 0.14), 0.6, 0.25)
    add_cyl("HexPlate", (0, 0, 0), 0.92, 0.26, m_blue, (0, math.radians(90), 0), segs=6)
    add_cyl("GoldRim", (-0.05, 0, 0), 1.02, 0.14, m_gold, (0, math.radians(90), 0), segs=6)
    add_cyl("EnergyCore", (0.14, 0, 0), 0.52, 0.12, m_cyan, (0, math.radians(90), 0), segs=6)
    render_to(scene, os.path.join(OUT_WEAPONS, "wpn_shield.png"), 256)


# ===========================================================
# 4. BATTLE SKILL & MODE ICONS
# ===========================================================
def bake_skill_icons():
    # Skill 1: Missile Barrage
    scene, cam = reset_scene()
    cam.location = (0, -4.5, 0.8)
    cam.data.ortho_scale = 2.6
    look_at(cam, Vector((0, 0, 0)))
    m_red = make_mat("Red", (0.94, 0.2, 0.14), 0.35, 0.28)
    m_white = make_mat("White", (0.92, 0.95, 0.98), 0.3, 0.28)
    m_fire = make_mat("Fire", (1.0, 0.65, 0.08), 0.1, 0.1, emit=7.5)
    for dx, dz in ((-0.45, 0.25), (0.05, 0.0), (0.5, -0.25)):
        add_cyl(f"M_{dx}", (dx, 0, dz), 0.18, 0.95, m_white, (0, math.radians(45), 0))
        add_cone(f"T_{dx}", (dx + 0.42, 0, dz + 0.42), 0.18, 0.02, 0.38, m_red, (0, math.radians(45), 0))
        add_sphere(f"F_{dx}", (dx - 0.42, 0, dz - 0.42), 0.16, m_fire)
    render_to(scene, os.path.join(OUT_UI, "icon_skill_missile.png"), 256)

    # Skill 2: Plasma Beam
    scene, cam = reset_scene()
    cam.location = (0, -4.5, 0.6)
    cam.data.ortho_scale = 2.6
    look_at(cam, Vector((0, 0, 0)))
    m_cyan = make_mat("Cyan", (0.1, 0.88, 1.0), 0.1, 0.1, emit=8.0)
    m_blue = make_mat("Blue", (0.14, 0.38, 0.96), 0.4, 0.25)
    add_sphere("Orb", (-0.65, 0, 0), 0.42, m_cyan)
    add_cyl("BeamCore", (0.28, 0, 0), 0.22, 1.8, m_cyan, (0, math.radians(90), 0))
    add_cyl("Ring1", (-0.15, 0, 0), 0.45, 0.12, m_blue, (0, math.radians(90), 0))
    add_cyl("Ring2", (0.45, 0, 0), 0.38, 0.12, m_blue, (0, math.radians(90), 0))
    render_to(scene, os.path.join(OUT_UI, "icon_skill_beam.png"), 256)

    # Skill 3: Aegis Parry Shield
    scene, cam = reset_scene()
    cam.location = (0, -4.5, 0.7)
    cam.data.ortho_scale = 2.6
    look_at(cam, Vector((0, 0, 0)))
    m_gold = make_mat("Gold", (1.0, 0.75, 0.12), 0.6, 0.24)
    m_cyan = make_mat("Cyan", (0.12, 0.90, 1.0), 0.1, 0.1, emit=7.0)
    add_cyl("Rim", (0, 0, 0), 0.92, 0.24, m_gold, (math.radians(90), 0, 0), segs=6)
    add_cyl("Core", (0, -0.1, 0), 0.62, 0.22, m_cyan, (math.radians(90), 0, 0), segs=6)
    render_to(scene, os.path.join(OUT_UI, "icon_skill_parry.png"), 256)

    # Mode Icon: Battle Crossed Blades / Target
    scene, cam = reset_scene()
    cam.location = (0, -4.5, 0.6)
    cam.data.ortho_scale = 2.6
    look_at(cam, Vector((0, 0, 0)))
    m_orange = make_mat("Orange", (1.0, 0.48, 0.08), 0.3, 0.25, emit=2.5)
    m_steel = make_mat("Steel", (0.88, 0.92, 0.98), 0.7, 0.2)
    for ang in (-42, 42):
        add_box(f"Blade_{ang}", (0, 0, 0.12), (0.24, 0.14, 1.65), m_steel, (0, math.radians(ang), 0), bevel=0.03)
        add_box(f"Guard_{ang}", (0, 0, -0.35), (0.55, 0.2, 0.16), m_orange, (0, math.radians(ang), 0), bevel=0.03)
    render_to(scene, os.path.join(OUT_UI, "icon_battle.png"), 256)


def main():
    bake_enemy_drone()
    bake_enemy_walker()
    bake_enemy_gunship()
    bake_boss_krab()
    bake_boss_aegis()
    bake_boss_leviathan()
    bake_weapons()
    bake_skill_icons()
    print("ALL BATTLE & WEAPON 3D ASSETS BAKED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
