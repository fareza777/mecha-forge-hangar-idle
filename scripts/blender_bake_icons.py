import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

UI_DIR = r"c:\Mecha Forge\public\assets\ui"
SPRITE_DIR = r"c:\Mecha Forge\public\assets\sprites"
os.makedirs(UI_DIR, exist_ok=True)
os.makedirs(SPRITE_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_icon_studio(res=256, cam_loc=(0.0, -4.6, 2.3), cam_rot=(64, 0, 0), ortho_scale=2.95, ortho=True):
    clear_scene()
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    for pref in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'CYCLES'):
        if pref in engines:
            scene.render.engine = pref
            break
    if scene.render.engine == 'CYCLES':
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 24
        scene.cycles.use_denoising = True
    else:
        if hasattr(scene.eevee, 'taa_render_samples'):
            scene.eevee.taa_render_samples = 32
        if hasattr(scene.eevee, 'use_gtao'):
            scene.eevee.use_gtao = True

    scene.render.film_transparent = True
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = 0.18

    world = bpy.data.worlds.new("IconWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.76, 0.84, 0.94, 1.0)
        bg.inputs[1].default_value = 0.72

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.lens = 50
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = cam_loc
    cam_obj.rotation_euler = tuple(math.radians(a) for a in cam_rot)
    scene.camera = cam_obj

    def add_light(name, loc, rot, energy, size, color):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot)

    add_light("Key", (-3.5, -3.5, 4.8), (46, 0, -40), 360, 3.6, (1.0, 0.97, 0.92))
    add_light("Fill", (4.0, -2.5, 2.2), (65, 0, 52), 180, 4.0, (0.76, 0.90, 1.0))
    add_light("Rim", (0.0, 4.2, 3.8), (-42, 0, 180), 260, 3.2, (0.95, 0.98, 1.0))
    return scene


def mat_pbr(name, color, metallic=0.65, roughness=0.25, emission=None, emit_str=0.0, coat=0.5):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return m


def smooth_bevel(obj, width=0.03, segs=3):
    if width > 0:
        b = obj.modifiers.new("Bevel", 'BEVEL')
        b.width = width
        b.segments = segs
        b.limit_method = 'ANGLE'
    for p in obj.data.polygons:
        p.use_smooth = True


def add_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.04):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot)
    if mat:
        obj.data.materials.append(mat)
    smooth_bevel(obj, bevel)
    return obj


def add_cyl(name, r1, r2, depth, segs=24, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.03):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot)
    if mat:
        obj.data.materials.append(mat)
    smooth_bevel(obj, bevel)
    return obj


def add_sphere(name, radius, loc=(0, 0, 0), scale=(1, 1, 1), mat=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=radius)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_torus(name, major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segs=32, minor_segs=14):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=segs,
        minor_segments=minor_segs,
        location=loc,
        rotation=tuple(math.radians(a) for a in rot),
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def render_path(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Baked 3D Asset: {os.path.basename(path)}")


def bake_icon_alloy():
    setup_icon_studio(ortho_scale=2.75)
    m_gold = mat_pbr("Gold", (0.98, 0.72, 0.10), metallic=0.86, roughness=0.20, coat=0.7)
    m_gold_hi = mat_pbr("GoldHi", (1.0, 0.88, 0.35), metallic=0.75, roughness=0.16, emission=(1.0, 0.78, 0.2), emit_str=0.2)
    m_dark = mat_pbr("DarkSteel", (0.14, 0.18, 0.26), metallic=0.85, roughness=0.28)
    m_cyan = mat_pbr("CoreCyan", (0.10, 0.85, 1.0), metallic=0.2, roughness=0.15, emission=(0.10, 0.88, 1.0), emit_str=2.2)

    # Hexagonal heavy industrial Alloy Bolt Coin tilted heroically
    add_cyl("HexOuter", 1.15, 1.15, 0.42, segs=6, rot=(74, 0, 15), mat=m_gold, bevel=0.06)
    add_cyl("HexInner", 0.86, 0.86, 0.46, segs=6, rot=(74, 0, 15), mat=m_dark, bevel=0.03)
    add_cyl("HexMid", 0.68, 0.68, 0.50, segs=6, rot=(74, 0, 15), mat=m_gold_hi, bevel=0.04)
    add_cyl("Core", 0.32, 0.32, 0.56, segs=24, rot=(74, 0, 15), mat=m_cyan, bevel=0.02)
    render_path(os.path.join(UI_DIR, "icon_alloy.png"))


def bake_icon_blueprint():
    setup_icon_studio(ortho_scale=2.85)
    m_case = mat_pbr("Case", (0.12, 0.38, 0.92), metallic=0.65, roughness=0.24, coat=0.7)
    m_steel = mat_pbr("Steel", (0.80, 0.86, 0.94), metallic=0.88, roughness=0.20)
    m_holo = mat_pbr("Holo", (0.16, 0.86, 1.0), metallic=0.1, roughness=0.12, emission=(0.18, 0.86, 1.0), emit_str=2.6)
    m_dark = mat_pbr("Dark", (0.08, 0.14, 0.26), metallic=0.8, roughness=0.3)

    add_box("ChipBase", (1.68, 0.34, 1.98), rot=(8, 0, -14), mat=m_case, bevel=0.08)
    add_box("Screen", (1.36, 0.38, 1.56), rot=(8, 0, -14), mat=m_dark, bevel=0.04)
    add_torus("HoloRing", 0.44, 0.06, loc=(0, -0.22, 0.08), rot=(98, 0, -14), mat=m_holo)
    add_box("CrossH", (0.98, 0.06, 0.08), loc=(0, -0.22, 0.08), rot=(8, 0, -14), mat=m_holo, bevel=0.01)
    add_box("CrossV", (0.08, 0.06, 0.98), loc=(0, -0.22, 0.08), rot=(8, 0, -14), mat=m_holo, bevel=0.01)
    add_box("TopBar", (1.10, 0.42, 0.26), loc=(0, 0.02, 0.96), rot=(8, 0, -14), mat=m_steel, bevel=0.04)
    render_path(os.path.join(UI_DIR, "icon_blueprint.png"))


def bake_icon_gift():
    setup_icon_studio(ortho_scale=2.9)
    m_box = mat_pbr("CrateRed", (0.96, 0.32, 0.12), metallic=0.35, roughness=0.24, coat=0.75)
    m_gold = mat_pbr("GoldStrap", (1.0, 0.78, 0.14), metallic=0.82, roughness=0.20, emission=(1.0, 0.68, 0.08), emit_str=0.25)
    m_dark = mat_pbr("Steel", (0.18, 0.24, 0.34), metallic=0.85, roughness=0.26)
    m_cyan = mat_pbr("Latch", (0.12, 0.88, 1.0), metallic=0.2, roughness=0.12, emission=(0.12, 0.88, 1.0), emit_str=2.6)

    add_box("Body", (1.58, 1.58, 1.28), loc=(0, 0, -0.14), rot=(0, 0, 26), mat=m_box, bevel=0.08)
    add_box("Lid", (1.74, 1.74, 0.38), loc=(0, 0, 0.56), rot=(0, 0, 26), mat=m_dark, bevel=0.06)
    add_box("Strap1", (1.82, 0.32, 1.62), loc=(0, 0, 0.02), rot=(0, 0, 26), mat=m_gold, bevel=0.04)
    add_box("Strap2", (0.32, 1.82, 1.62), loc=(0, 0, 0.02), rot=(0, 0, 26), mat=m_gold, bevel=0.04)
    add_torus("BowL", 0.32, 0.10, loc=(-0.22, 0.08, 0.96), rot=(72, 24, 26), mat=m_gold)
    add_torus("BowR", 0.32, 0.10, loc=(0.22, -0.08, 0.96), rot=(72, -24, 26), mat=m_gold)
    add_sphere("CenterGem", 0.18, loc=(0, 0, 0.86), mat=m_cyan)
    render_path(os.path.join(UI_DIR, "icon_gift.png"))


def bake_icon_trophy():
    setup_icon_studio(ortho_scale=2.95)
    m_gold = mat_pbr("Gold", (1.0, 0.76, 0.12), metallic=0.90, roughness=0.18, coat=0.75)
    m_base = mat_pbr("Base", (0.14, 0.18, 0.28), metallic=0.82, roughness=0.26)
    m_cyan = mat_pbr("Gem", (0.10, 0.88, 1.0), metallic=0.2, roughness=0.1, emission=(0.10, 0.88, 1.0), emit_str=2.5)

    add_cyl("Cup", 0.42, 0.76, 1.05, segs=24, loc=(0, 0, 0.45), mat=m_gold, bevel=0.04)
    add_torus("Rim", 0.76, 0.08, loc=(0, 0, 0.96), mat=m_gold)
    add_torus("HandleL", 0.36, 0.08, loc=(-0.78, 0, 0.56), rot=(90, 0, 0), mat=m_gold)
    add_torus("HandleR", 0.36, 0.08, loc=(0.78, 0, 0.56), rot=(90, 0, 0), mat=m_gold)
    add_cyl("Stem", 0.24, 0.18, 0.46, segs=16, loc=(0, 0, -0.26), mat=m_gold, bevel=0.03)
    add_box("Pedestal", (1.16, 0.86, 0.42), loc=(0, 0, -0.68), mat=m_base, bevel=0.06)
    add_cyl("Gem", 0.22, 0.22, 0.16, segs=6, loc=(0, -0.66, 0.46), rot=(90, 0, 0), mat=m_cyan, bevel=0.02)
    render_path(os.path.join(UI_DIR, "icon_trophy.png"))


def bake_icon_shop():
    setup_icon_studio(ortho_scale=2.8)
    m_bolt = mat_pbr("BoltGold", (1.0, 0.78, 0.08), metallic=0.55, roughness=0.16, emission=(1.0, 0.62, 0.05), emit_str=0.85, coat=0.9)
    m_ring = mat_pbr("RingSteel", (0.18, 0.24, 0.36), metallic=0.86, roughness=0.22)
    m_cyan = mat_pbr("Arc", (0.12, 0.84, 1.0), metallic=0.1, roughness=0.1, emission=(0.12, 0.88, 1.0), emit_str=2.8)

    add_torus("OuterRing", 0.96, 0.14, rot=(82, 0, 0), mat=m_ring)
    add_torus("InnerArc", 0.82, 0.05, rot=(82, 0, 0), mat=m_cyan)
    # 3D sculpted lightning prism
    add_box("TopSeg", (0.46, 0.26, 0.92), loc=(0.12, -0.10, 0.44), rot=(0, -24, 0), mat=m_bolt, bevel=0.04)
    add_box("MidBar", (0.78, 0.28, 0.28), loc=(0.0, -0.12, 0.04), rot=(0, 0, 0), mat=m_bolt, bevel=0.04)
    add_box("BotSeg", (0.42, 0.26, 0.96), loc=(-0.14, -0.10, -0.44), rot=(0, -24, 0), mat=m_bolt, bevel=0.04)
    render_path(os.path.join(UI_DIR, "icon_shop.png"))


def bake_icon_settings():
    setup_icon_studio(ortho_scale=2.75)
    m_steel = mat_pbr("BrushedSteel", (0.76, 0.82, 0.90), metallic=0.88, roughness=0.22, coat=0.5)
    m_orange = mat_pbr("HubOrange", (0.98, 0.42, 0.08), metallic=0.45, roughness=0.22, coat=0.8)
    m_dark = mat_pbr("Core", (0.14, 0.18, 0.26), metallic=0.85, roughness=0.28)

    add_torus("GearRing", 0.72, 0.24, rot=(80, 0, 0), mat=m_steel)
    for k in range(8):
        ang = math.radians(k * 45)
        tx = math.cos(ang) * 0.98
        tz = math.sin(ang) * 0.98
        add_box(f"Tooth_{k}", (0.30, 0.36, 0.34), loc=(tx, -tz * 0.16, tz), rot=(10, -k * 45, 0), mat=m_steel, bevel=0.04)
    add_cyl("Hub", 0.48, 0.48, 0.44, segs=24, rot=(80, 0, 0), mat=m_orange, bevel=0.04)
    add_cyl("Hole", 0.24, 0.24, 0.48, segs=18, rot=(80, 0, 0), mat=m_dark, bevel=0.02)
    render_path(os.path.join(UI_DIR, "icon_settings.png"))


def bake_icon_conveyor():
    setup_icon_studio(ortho_scale=2.9)
    m_track = mat_pbr("Track", (0.20, 0.25, 0.34), metallic=0.65, roughness=0.36)
    m_chrome = mat_pbr("Chrome", (0.84, 0.89, 0.96), metallic=0.92, roughness=0.18)
    m_orange = mat_pbr("Crate", (0.98, 0.46, 0.08), metallic=0.35, roughness=0.24, coat=0.7)
    m_yellow = mat_pbr("Trim", (1.0, 0.78, 0.12), metallic=0.5, roughness=0.25)

    add_box("BeltBody", (2.15, 0.88, 0.48), loc=(0, 0, -0.34), rot=(0, 0, -14), mat=m_track, bevel=0.18)
    add_box("BeltRail", (2.20, 0.92, 0.10), loc=(0, 0, -0.10), rot=(0, 0, -14), mat=m_yellow, bevel=0.02)
    for idx, rx in enumerate([-0.74, 0.0, 0.74]):
        add_cyl(f"Roller_{idx}", 0.20, 0.20, 0.96, segs=18, loc=(rx * 0.97, -rx * 0.24, -0.34), rot=(90, 0, -14), mat=m_chrome, bevel=0.02)
    add_box("AlloyBlock", (0.86, 0.72, 0.68), loc=(0.06, 0.0, 0.30), rot=(0, 0, -14), mat=m_orange, bevel=0.06)
    render_path(os.path.join(UI_DIR, "icon_conveyor.png"))


def bake_icon_reactor():
    setup_icon_studio(ortho_scale=2.8)
    m_steel = mat_pbr("Titanium", (0.68, 0.76, 0.86), metallic=0.90, roughness=0.20, coat=0.6)
    m_core = mat_pbr("Plasma", (0.14, 0.90, 1.0), metallic=0.05, roughness=0.08, emission=(0.14, 0.92, 1.0), emit_str=3.5)
    m_dark = mat_pbr("Dark", (0.14, 0.20, 0.30), metallic=0.85, roughness=0.26)

    add_sphere("Core", 0.56, mat=m_core)
    add_torus("Gyro1", 0.94, 0.11, rot=(78, 22, 0), mat=m_steel)
    add_torus("Gyro2", 0.94, 0.11, rot=(78, -22, 60), mat=m_dark)
    add_torus("Gyro3", 0.78, 0.08, rot=(20, 45, 0), mat=m_steel)
    render_path(os.path.join(UI_DIR, "icon_reactor.png"))


def bake_icon_foundry():
    setup_icon_studio(ortho_scale=2.9)
    m_iron = mat_pbr("CastIron", (0.24, 0.29, 0.38), metallic=0.85, roughness=0.30)
    m_molten = mat_pbr("Molten", (1.0, 0.44, 0.04), metallic=0.1, roughness=0.12, emission=(1.0, 0.52, 0.06), emit_str=3.0)
    m_gold = mat_pbr("HotRim", (1.0, 0.78, 0.16), metallic=0.7, roughness=0.22)

    add_cyl("Crucible", 0.58, 0.92, 1.15, segs=24, loc=(0, 0, -0.05), mat=m_iron, bevel=0.05)
    add_torus("CrucibleRim", 0.92, 0.10, loc=(0, 0, 0.52), mat=m_gold)
    add_sphere("LavaPool", 0.74, loc=(0, 0, 0.46), scale=(1.0, 1.0, 0.35), mat=m_molten)
    add_box("BasePlate", (1.56, 1.12, 0.28), loc=(0, 0, -0.74), mat=m_iron, bevel=0.05)
    render_path(os.path.join(UI_DIR, "icon_foundry.png"))


def bake_icon_crate():
    setup_icon_studio(ortho_scale=2.85)
    m_amber = mat_pbr("Amber", (0.98, 0.62, 0.08), metallic=0.45, roughness=0.24, coat=0.7)
    m_steel = mat_pbr("Steel", (0.22, 0.28, 0.38), metallic=0.85, roughness=0.25)
    m_glow = mat_pbr("Glow", (1.0, 0.90, 0.28), metallic=0.1, roughness=0.1, emission=(1.0, 0.85, 0.18), emit_str=2.2)

    add_box("Crate", (1.56, 1.56, 1.46), rot=(0, 0, 28), mat=m_amber, bevel=0.08)
    add_box("FrameTop", (1.72, 1.72, 0.24), loc=(0, 0, 0.68), rot=(0, 0, 28), mat=m_steel, bevel=0.04)
    add_box("FrameBot", (1.72, 1.72, 0.24), loc=(0, 0, -0.68), rot=(0, 0, 28), mat=m_steel, bevel=0.04)
    add_box("Badge", (0.64, 0.16, 0.64), loc=(-0.38, -0.74, 0.0), rot=(0, 0, 28), mat=m_glow, bevel=0.04)
    render_path(os.path.join(UI_DIR, "icon_crate.png"))


def bake_icon_rocket():
    setup_icon_studio(ortho_scale=3.0)
    m_white = mat_pbr("HullWhite", (0.94, 0.96, 0.99), metallic=0.45, roughness=0.22, coat=0.75)
    m_orange = mat_pbr("NoseOrange", (0.92, 0.24, 0.02), metallic=0.30, roughness=0.20, coat=0.8)
    m_cyan = mat_pbr("Window", (0.08, 0.80, 1.0), metallic=0.1, roughness=0.1, emission=(0.08, 0.85, 1.0), emit_str=2.2)
    m_flame = mat_pbr("Flame", (1.0, 0.48, 0.04), metallic=0.0, roughness=0.2, emission=(1.0, 0.54, 0.06), emit_str=2.6)
    m_steel = mat_pbr("Nozzle", (0.28, 0.34, 0.44), metallic=0.88, roughness=0.22)

    # Build straight upright around a parent empty, then tilt heroically 30 deg!
    root = bpy.data.objects.new("RocketRoot", None)
    bpy.context.scene.collection.objects.link(root)

    parts = [
        add_cyl("Body", 0.38, 0.36, 1.05, segs=24, loc=(0, 0, 0.05), mat=m_white, bevel=0.03),
        add_cyl("Nose", 0.36, 0.03, 0.56, segs=24, loc=(0, 0, 0.85), mat=m_orange, bevel=0.02),
        add_sphere("Porch", 0.20, loc=(0, -0.30, 0.22), mat=m_cyan),
        add_box("FinL", (0.42, 0.10, 0.48), loc=(-0.44, 0, -0.30), rot=(0, 18, 0), mat=m_orange, bevel=0.03),
        add_box("FinR", (0.42, 0.10, 0.48), loc=(0.44, 0, -0.30), rot=(0, -18, 0), mat=m_orange, bevel=0.03),
        add_cyl("Nozzle", 0.24, 0.30, 0.22, segs=18, loc=(0, 0, -0.56), mat=m_steel, bevel=0.02),
        add_cyl("Exhaust", 0.03, 0.28, 0.64, segs=18, loc=(0, 0, -0.96), mat=m_flame, bevel=0.02),
    ]
    for p in parts:
        p.parent = root
    root.rotation_euler = (0.0, math.radians(32), 0.0)
    render_path(os.path.join(UI_DIR, "icon_rocket.png"))


def bake_icon_fire():
    setup_icon_studio(ortho_scale=2.75)
    m_outer = mat_pbr("FlameRed", (0.98, 0.30, 0.06), metallic=0.15, roughness=0.18, emission=(0.98, 0.34, 0.05), emit_str=1.8, coat=0.7)
    m_inner = mat_pbr("FlameGold", (1.0, 0.86, 0.22), metallic=0.1, roughness=0.12, emission=(1.0, 0.88, 0.25), emit_str=2.8)
    m_ring = mat_pbr("BaseRing", (0.24, 0.30, 0.40), metallic=0.88, roughness=0.22)

    add_cyl("Base", 0.72, 0.64, 0.26, segs=18, loc=(0, 0, -0.78), mat=m_ring, bevel=0.04)
    add_sphere("FlameBody", 0.68, loc=(0, 0, -0.14), scale=(0.92, 0.85, 1.25), mat=m_outer)
    add_cyl("FlameTip", 0.46, 0.02, 0.92, segs=20, loc=(0, 0, 0.68), mat=m_outer, bevel=0.02)
    add_sphere("FlameCore", 0.42, loc=(0, -0.22, -0.18), scale=(0.82, 0.75, 1.15), mat=m_inner)
    render_path(os.path.join(UI_DIR, "icon_fire.png"))


def bake_icon_shield():
    setup_icon_studio(ortho_scale=2.8)
    m_blue = mat_pbr("ShieldBlue", (0.12, 0.42, 0.95), metallic=0.65, roughness=0.22, coat=0.8)
    m_gold = mat_pbr("GoldRim", (1.0, 0.78, 0.14), metallic=0.88, roughness=0.18, emission=(1.0, 0.74, 0.10), emit_str=0.3)
    m_white = mat_pbr("Star", (0.98, 0.99, 1.0), metallic=0.4, roughness=0.15, emission=(0.9, 0.96, 1.0), emit_str=1.2)

    add_cyl("ShieldRim", 1.02, 1.02, 0.28, segs=6, rot=(84, 0, 30), mat=m_gold, bevel=0.05)
    add_cyl("ShieldFace", 0.82, 0.82, 0.34, segs=6, rot=(84, 0, 30), mat=m_blue, bevel=0.04)
    add_box("Cross1", (0.76, 0.14, 0.24), loc=(0, -0.18, 0.04), rot=(6, 0, 0), mat=m_white, bevel=0.03)
    add_box("Cross2", (0.24, 0.14, 0.76), loc=(0, -0.18, 0.04), rot=(6, 0, 0), mat=m_white, bevel=0.03)
    render_path(os.path.join(UI_DIR, "icon_shield_noads.png"))


def bake_3d_engineer_bots():
    bots = [
        ("sparky", (0.98, 0.76, 0.10), (0.12, 0.88, 1.0), (0.98, 0.42, 0.08)),
        ("magneto", (0.08, 0.72, 0.66), (0.24, 0.96, 0.56), (0.18, 0.68, 0.98)),
        ("vulcan", (0.92, 0.24, 0.22), (1.0, 0.78, 0.14), (0.98, 0.50, 0.10)),
    ]
    for name, primary, visor, accent in bots:
        setup_icon_studio(res=256, ortho_scale=2.95)
        m_body = mat_pbr("Body", primary, metallic=0.52, roughness=0.22, coat=0.85)
        m_steel = mat_pbr("Steel", (0.58, 0.66, 0.76), metallic=0.86, roughness=0.24)
        m_visor_bg = mat_pbr("Glass", (0.04, 0.07, 0.14), metallic=0.25, roughness=0.08, coat=1.0)
        m_led = mat_pbr("LED", visor, metallic=0.1, roughness=0.1, emission=visor, emit_str=3.0)
        m_acc = mat_pbr("Acc", accent, metallic=0.4, roughness=0.22, coat=0.7)
        m_thruster = mat_pbr("Thruster", (0.16, 0.86, 1.0), metallic=0.0, roughness=0.15, emission=(0.16, 0.88, 1.0), emit_str=3.2)

        # Rounded armored chassis
        add_box("Chassis", (1.36, 1.12, 1.18), loc=(0, 0, 0.10), mat=m_body, bevel=0.28)
        # Visor bay
        add_box("VisorFrame", (1.02, 0.26, 0.54), loc=(0, -0.50, 0.16), mat=m_visor_bg, bevel=0.10)
        # Expressive LED optic bars (mechanical non-humanoid visor)
        add_box("EyeL", (0.26, 0.12, 0.24), loc=(-0.22, -0.60, 0.18), mat=m_led, bevel=0.05)
        add_box("EyeR", (0.26, 0.12, 0.24), loc=(0.22, -0.60, 0.18), mat=m_led, bevel=0.05)
        # Side articulated tool pods
        add_cyl("PodL", 0.22, 0.26, 0.66, segs=18, loc=(-0.92, 0, 0.06), mat=m_steel, bevel=0.04)
        add_cyl("PodR", 0.22, 0.26, 0.66, segs=18, loc=(0.92, 0, 0.06), mat=m_steel, bevel=0.04)
        add_box("PodAccL", (0.28, 0.34, 0.22), loc=(-0.92, -0.10, 0.18), mat=m_acc, bevel=0.04)
        add_box("PodAccR", (0.28, 0.34, 0.22), loc=(0.92, -0.10, 0.18), mat=m_acc, bevel=0.04)
        # Top antenna + beacon orb
        add_cyl("Ant", 0.05, 0.04, 0.42, segs=12, loc=(0, 0, 0.86), mat=m_steel, bevel=0.01)
        add_sphere("Orb", 0.14, loc=(0, 0, 1.12), mat=m_led)
        # Bottom thruster nozzle & plasma cone
        add_cyl("Nozzle", 0.34, 0.44, 0.24, segs=18, loc=(0, 0, -0.56), mat=m_steel, bevel=0.03)
        add_cyl("Flame", 0.03, 0.28, 0.56, segs=16, loc=(0, 0, -0.92), mat=m_thruster, bevel=0.01)

        render_path(os.path.join(SPRITE_DIR, f"bot_{name}.png"))


def bake_3d_conveyor_parts():
    """Renders 4 individual 3D-modeled conveyor parts (_cp0.._cp3.png) to be stitched by system Pillow."""
    # Part 0: 3D Servo Gear
    setup_icon_studio(res=160, ortho_scale=2.7)
    m_st = mat_pbr("St", (0.78, 0.84, 0.92), metallic=0.88, roughness=0.22)
    m_or = mat_pbr("Or", (0.98, 0.44, 0.08), metallic=0.45, roughness=0.22, coat=0.7)
    add_torus("G", 0.68, 0.22, rot=(74, 0, 0), mat=m_st)
    for k in range(8):
        a = math.radians(k * 45)
        add_box(f"T{k}", (0.26, 0.32, 0.30), loc=(math.cos(a) * 0.92, -math.sin(a) * 0.18, math.sin(a) * 0.92), rot=(14, -k * 45, 0), mat=m_st, bevel=0.03)
    add_cyl("H", 0.44, 0.44, 0.38, segs=20, rot=(74, 0, 0), mat=m_or, bevel=0.03)
    p0 = os.path.join(SPRITE_DIR, "_cp0.png")
    render_path(p0)

    # Part 1: 3D Cyan Reactor Canister
    setup_icon_studio(res=160, ortho_scale=2.7)
    m_cap = mat_pbr("Cap", (0.76, 0.82, 0.90), metallic=0.88, roughness=0.20)
    m_cy = mat_pbr("Cy", (0.12, 0.88, 1.0), metallic=0.1, roughness=0.1, emission=(0.12, 0.90, 1.0), emit_str=2.8)
    add_cyl("Cell", 0.56, 0.56, 1.30, segs=24, mat=m_cy, bevel=0.03)
    add_cyl("Top", 0.68, 0.68, 0.30, segs=18, loc=(0, 0, 0.70), mat=m_cap, bevel=0.04)
    add_cyl("Bot", 0.68, 0.68, 0.30, segs=18, loc=(0, 0, -0.70), mat=m_cap, bevel=0.04)
    add_torus("Band", 0.64, 0.08, loc=(0, 0, 0), mat=m_cap)
    p1 = os.path.join(SPRITE_DIR, "_cp1.png")
    render_path(p1)

    # Part 2: 3D Beveled Titanium Armor Crate
    setup_icon_studio(res=160, ortho_scale=2.7)
    m_wh = mat_pbr("Wh", (0.90, 0.93, 0.97), metallic=0.55, roughness=0.24, coat=0.7)
    m_or = mat_pbr("Or", (0.98, 0.44, 0.08), metallic=0.35, roughness=0.22)
    add_box("Plate", (1.42, 1.12, 1.18), rot=(0, 0, 22), mat=m_wh, bevel=0.12)
    add_box("Stripe", (1.48, 1.18, 0.32), rot=(0, 0, 22), mat=m_or, bevel=0.04)
    p2 = os.path.join(SPRITE_DIR, "_cp2.png")
    render_path(p2)

    # Part 3: 3D Yellow Hydraulic Piston
    setup_icon_studio(res=160, ortho_scale=2.7)
    m_yl = mat_pbr("Yl", (1.0, 0.78, 0.10), metallic=0.45, roughness=0.22, coat=0.8)
    m_ch = mat_pbr("Ch", (0.86, 0.90, 0.96), metallic=0.95, roughness=0.14)
    m_dk = mat_pbr("Dk", (0.22, 0.28, 0.38), metallic=0.85, roughness=0.26)
    add_cyl("Rod", 0.18, 0.18, 1.85, segs=18, rot=(0, 90, -14), mat=m_ch, bevel=0.02)
    add_cyl("Cyl", 0.42, 0.42, 1.02, segs=20, loc=(0.14, 0, 0), rot=(0, 90, -14), mat=m_yl, bevel=0.05)
    add_torus("End", 0.28, 0.10, loc=(-0.86, 0.20, 0), rot=(90, 0, -14), mat=m_dk)
    p3 = os.path.join(SPRITE_DIR, "_cp3.png")
    render_path(p3)


def main():
    bake_icon_alloy()
    bake_icon_blueprint()
    bake_icon_gift()
    bake_icon_trophy()
    bake_icon_shop()
    bake_icon_settings()
    bake_icon_conveyor()
    bake_icon_reactor()
    bake_icon_foundry()
    bake_icon_crate()
    bake_icon_rocket()
    bake_icon_fire()
    bake_icon_shield()
    bake_3d_engineer_bots()
    bake_3d_conveyor_parts()
    print("ALL 3D CUSTOM ICONS, ENGINEER BOTS & CONVEYOR PARTS BAKED!")


if __name__ == "__main__":
    main()
