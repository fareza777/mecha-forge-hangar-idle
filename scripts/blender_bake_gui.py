import os
import math
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = r"c:\Mecha Forge\public\assets\gui"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def pick_render_engine(scene):
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    # Prefer Cycles with denoiser or EEVEE depending on availability; EEVEE is blazing fast on Windows GPU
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


def setup_studio(ortho_scale=4.2, res_x=480, res_y=160):
    clear_scene()
    scene = bpy.context.scene
    pick_render_engine(scene)
    scene.render.film_transparent = True
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 15

    # Rich saturated studio color management (linear-to-sRGB calibrated so vivid enamel colors never wash out!)
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = -0.22

    # Subtle studio ambient world light
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.72, 0.78, 0.86, 1.0)
        bg.inputs[1].default_value = 0.65

    # Orthographic camera looking straight down -Z for pixel-perfect 9-slice alignment
    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("OrthoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, 0.0, 8.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam_obj

    # 3-Point Industrial Studio Lighting (Key top-left, cool fill bottom-right, crisp top rim)
    def add_area(name, loc, rot_deg, energy, size, color):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)

    add_area("KeyLight", (-3.5, 4.2, 6.2), (32, -26, 0), 320, 4.5, (1.0, 0.98, 0.94))
    add_area("FillLight", (4.0, -3.5, 4.8), (-28, 30, 0), 140, 5.0, (0.78, 0.89, 1.0))
    add_area("TopSpec", (0.0, 2.8, 5.0), (22, 0, 0), 120, 3.0, (1.0, 1.0, 1.0))
    return scene


def make_mat(name, color, metallic=0.72, roughness=0.28, emission=None, emission_strength=0.0, coat=0.25):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_chamfered_plate(name, w, h, depth, chamfer=0.14, bevel_w=0.035, z=0.0, mat=None):
    """Creates a crisp octagonal-chamfered industrial plate with smooth 3D beveled edges."""
    hw, hh = w * 0.5, h * 0.5
    c = min(chamfer, hw * 0.45, hh * 0.45)
    pts = [
        (-hw + c, -hh),
        (hw - c, -hh),
        (hw, -hh + c),
        (hw, hh - c),
        (hw - c, hh),
        (-hw + c, hh),
        (-hw, hh - c),
        (-hw, -hh + c),
    ]
    bm = bmesh.new()
    bottom_verts = [bm.verts.new((x, y, z - depth * 0.5)) for (x, y) in pts]
    top_verts = [bm.verts.new((x, y, z + depth * 0.5)) for (x, y) in pts]
    bm.faces.new(list(reversed(bottom_verts)))
    bm.faces.new(top_verts)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom_verts[i], bottom_verts[j], top_verts[j], top_verts[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    if bevel_w > 0:
        bev = obj.modifiers.new("Bevel", 'BEVEL')
        bev.width = bevel_w
        bev.segments = 3
        bev.limit_method = 'ANGLE'
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_bolt(name, x, y, z, radius=0.055, height=0.05, mat=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=radius, radius2=radius * 0.88, depth=height)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, y, z)
    if mat:
        obj.data.materials.append(mat)
    bev = obj.modifiers.new("Bevel", 'BEVEL')
    bev.width = radius * 0.14
    bev.segments = 2
    return obj


def render_to(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Baked GUI: {filename}")


def bake_panel_card(filename, outer_col, inner_col, trim_col, trim_emit=1.2, dark=False):
    setup_studio(ortho_scale=4.2, res_x=480, res_y=160)
    w, h = 4.08, 1.30
    mat_outline = make_mat("Outline", (0.06, 0.09, 0.15), metallic=0.82, roughness=0.35)
    mat_outer = make_mat("OuterSteel", outer_col, metallic=0.78 if dark else 0.55, roughness=0.26, coat=0.4)
    mat_inner = make_mat("InnerFace", inner_col, metallic=0.18 if not dark else 0.45, roughness=0.36, coat=0.25)
    mat_bolt = make_mat("Bolt", (0.28, 0.34, 0.44), metallic=0.90, roughness=0.22)
    mat_trim = make_mat("Trim", trim_col, metallic=0.3, roughness=0.2, emission=trim_col, emission_strength=trim_emit)

    # Dark heavy outer shadow rim (cel-industrial crisp edge)
    add_chamfered_plate("Rim", w + 0.08, h + 0.08, 0.12, chamfer=0.17, bevel_w=0.025, z=-0.06, mat=mat_outline)
    # Main brushed titanium outer frame
    add_chamfered_plate("Frame", w, h, 0.18, chamfer=0.16, bevel_w=0.04, z=0.0, mat=mat_outer)
    # Recessed inner readable faceplate
    add_chamfered_plate("Inner", w - 0.18, h - 0.18, 0.10, chamfer=0.11, bevel_w=0.025, z=0.075, mat=mat_inner)
    # Top glowing micro accent bar
    add_chamfered_plate("TopAccent", w * 0.32, 0.055, 0.04, chamfer=0.02, bevel_w=0.01, z=0.115, mat=mat_trim)
    add_chamfered_plate("LeftAccent", 0.055, h * 0.54, 0.04, chamfer=0.02, bevel_w=0.01, z=0.115, mat=mat_trim)
    # Move top accent to top-center & left accent to left inner edge
    bpy.data.objects["TopAccent"].location = (0.0, h * 0.5 - 0.05, 0.0)
    bpy.data.objects["LeftAccent"].location = (-w * 0.5 + 0.06, 0.0, 0.0)

    # 4 corner hex bolts
    bx, by = w * 0.5 - 0.16, h * 0.5 - 0.16
    for i, (x, y) in enumerate([(-bx, -by), (bx, -by), (bx, by), (-bx, by)]):
        add_bolt(f"Bolt_{i}", x, y, 0.125, radius=0.046, height=0.045, mat=mat_bolt)

    render_to(filename)


def bake_hud_pill(filename, outer_col, inner_col, accent_col, dark=False):
    setup_studio(ortho_scale=3.4, res_x=340, res_y=116)
    w, h = 3.24, 1.02
    mat_outline = make_mat("Outline", (0.05, 0.08, 0.14), metallic=0.85, roughness=0.32)
    mat_outer = make_mat("Outer", outer_col, metallic=0.72 if dark else 0.52, roughness=0.25, coat=0.45)
    mat_inner = make_mat("Inner", inner_col, metallic=0.15 if not dark else 0.42, roughness=0.34, coat=0.3)
    mat_acc = make_mat("Acc", accent_col, metallic=0.2, roughness=0.2, emission=accent_col, emission_strength=1.4)
    mat_bolt = make_mat("Bolt", (0.36, 0.42, 0.52), metallic=0.92, roughness=0.2)

    add_chamfered_plate("Rim", w + 0.08, h + 0.08, 0.12, chamfer=0.24, bevel_w=0.025, z=-0.06, mat=mat_outline)
    add_chamfered_plate("Frame", w, h, 0.18, chamfer=0.22, bevel_w=0.045, z=0.0, mat=mat_outer)
    add_chamfered_plate("Inner", w - 0.18, h - 0.18, 0.08, chamfer=0.16, bevel_w=0.025, z=0.08, mat=mat_inner)

    bar = add_chamfered_plate("Accent", w * 0.42, 0.05, 0.04, chamfer=0.015, bevel_w=0.01, z=0.115, mat=mat_acc)
    bar.location = (0.0, -h * 0.5 + 0.055, 0.0)

    bx, by = w * 0.5 - 0.20, h * 0.5 - 0.18
    for i, (x, y) in enumerate([(-bx, by), (bx, by), (-bx, -by), (bx, -by)]):
        add_bolt(f"B_{i}", x, y, 0.12, radius=0.04, height=0.04, mat=mat_bolt)

    render_to(filename)


def bake_button(filename, cap_col, rim_col, highlight_col, pressed=False, res_x=280, res_y=120, ortho=3.0, emit=0.25):
    setup_studio(ortho_scale=ortho, res_x=res_x, res_y=res_y)
    aspect = res_x / res_y
    w = ortho * 0.94
    h = (ortho / aspect) * 0.90

    mat_outline = make_mat("Outline", (0.04, 0.06, 0.11), metallic=0.85, roughness=0.30)
    mat_housing = make_mat("Housing", rim_col, metallic=0.82, roughness=0.26, coat=0.3)
    mat_cap = make_mat("Cap", cap_col, metallic=0.24, roughness=0.20, emission=cap_col, emission_strength=emit, coat=0.85)
    mat_gloss = make_mat("Gloss", highlight_col, metallic=0.1, roughness=0.12, emission=highlight_col, emission_strength=0.45, coat=1.0)
    mat_bolt = make_mat("Bolt", (0.72, 0.78, 0.86), metallic=0.92, roughness=0.18)

    # Thick dark metallic base collar
    add_chamfered_plate("Base", w + 0.07, h + 0.07, 0.16, chamfer=0.19, bevel_w=0.025, z=-0.09, mat=mat_outline)
    add_chamfered_plate("Collar", w, h, 0.22, chamfer=0.18, bevel_w=0.04, z=-0.02, mat=mat_housing)

    # Raised tactile glossy enamel button cap
    cap_z = 0.06 if pressed else 0.15
    cap_depth = 0.16 if pressed else 0.24
    add_chamfered_plate("Cap", w - 0.16, h - 0.16, cap_depth, chamfer=0.14, bevel_w=0.055, z=cap_z, mat=mat_cap)

    # Top crisp specular bevel highlight strip (arcade tactile sheen!)
    sheen = add_chamfered_plate("Sheen", w - 0.42, 0.075, 0.02, chamfer=0.025, bevel_w=0.008, z=cap_z + cap_depth * 0.5 + 0.005, mat=mat_gloss)
    sheen.location = (0.0, h * 0.5 - 0.20, 0.0)

    # Side micro-rivets on collar
    for i, sx in enumerate([-w * 0.5 + 0.06, w * 0.5 - 0.06]):
        add_bolt(f"Rivet_{i}", sx, 0.0, 0.10, radius=0.036, height=0.03, mat=mat_bolt)

    render_to(filename)


def bake_square_icon_btn(filename, outer_col, inner_col, dark=False):
    setup_studio(ortho_scale=1.6, res_x=128, res_y=128)
    s = 1.46
    mat_outline = make_mat("Outline", (0.05, 0.08, 0.14), metallic=0.85, roughness=0.3)
    mat_outer = make_mat("Outer", outer_col, metallic=0.72 if dark else 0.52, roughness=0.25, coat=0.45)
    mat_inner = make_mat("Inner", inner_col, metallic=0.15 if not dark else 0.45, roughness=0.30, coat=0.5)
    mat_bolt = make_mat("Bolt", (0.45, 0.52, 0.62), metallic=0.92, roughness=0.2)

    add_chamfered_plate("Rim", s + 0.06, s + 0.06, 0.12, chamfer=0.20, bevel_w=0.02, z=-0.05, mat=mat_outline)
    add_chamfered_plate("Frame", s, s, 0.20, chamfer=0.18, bevel_w=0.045, z=0.0, mat=mat_outer)
    add_chamfered_plate("Face", s - 0.18, s - 0.18, 0.14, chamfer=0.13, bevel_w=0.035, z=0.08, mat=mat_inner)
    b = s * 0.5 - 0.14
    for i, (x, y) in enumerate([(-b, b), (b, b), (-b, -b), (b, -b)]):
        add_bolt(f"B_{i}", x, y, 0.13, radius=0.034, height=0.03, mat=mat_bolt)
    render_to(filename)


def bake_tab(filename, outer_col, face_col, led_col, led_emit=2.5):
    setup_studio(ortho_scale=2.4, res_x=220, res_y=84)
    w, h = 2.28, 0.78
    mat_outline = make_mat("Outline", (0.05, 0.08, 0.14), metallic=0.85, roughness=0.3)
    mat_outer = make_mat("Outer", outer_col, metallic=0.68, roughness=0.26, coat=0.35)
    mat_face = make_mat("Face", face_col, metallic=0.22, roughness=0.30, coat=0.4)
    mat_led = make_mat("LED", led_col, metallic=0.1, roughness=0.15, emission=led_col, emission_strength=led_emit)

    add_chamfered_plate("Rim", w + 0.06, h + 0.06, 0.10, chamfer=0.14, bevel_w=0.02, z=-0.05, mat=mat_outline)
    add_chamfered_plate("Frame", w, h, 0.16, chamfer=0.12, bevel_w=0.035, z=0.0, mat=mat_outer)
    add_chamfered_plate("Face", w - 0.14, h - 0.14, 0.08, chamfer=0.09, bevel_w=0.02, z=0.07, mat=mat_face)
    led = add_chamfered_plate("LED", w * 0.56, 0.065, 0.04, chamfer=0.02, bevel_w=0.01, z=0.115, mat=mat_led)
    led.location = (0.0, h * 0.5 - 0.075, 0.0)
    render_to(filename)


def bake_modal_frame(filename, outer_col, inner_col, accent_col, dark=False):
    setup_studio(ortho_scale=4.6, res_x=520, res_y=520)
    s = 4.40
    mat_outline = make_mat("Outline", (0.04, 0.06, 0.11), metallic=0.85, roughness=0.32)
    mat_outer = make_mat("Outer", outer_col, metallic=0.72 if dark else 0.55, roughness=0.25, coat=0.4)
    mat_inner = make_mat("Inner", inner_col, metallic=0.12 if not dark else 0.35, roughness=0.38, coat=0.2)
    mat_acc = make_mat("Acc", accent_col, metallic=0.3, roughness=0.2, emission=accent_col, emission_strength=1.3)
    mat_bolt = make_mat("Bolt", (0.35, 0.42, 0.52), metallic=0.92, roughness=0.2)

    add_chamfered_plate("Rim", s + 0.10, s + 0.10, 0.14, chamfer=0.28, bevel_w=0.03, z=-0.07, mat=mat_outline)
    add_chamfered_plate("Outer", s, s, 0.22, chamfer=0.26, bevel_w=0.055, z=0.0, mat=mat_outer)
    add_chamfered_plate("Inner", s - 0.34, s - 0.34, 0.10, chamfer=0.18, bevel_w=0.03, z=0.09, mat=mat_inner)

    # Top & Bottom glowing industrial trim bars
    top_bar = add_chamfered_plate("TopBar", s * 0.52, 0.08, 0.05, chamfer=0.025, bevel_w=0.012, z=0.13, mat=mat_acc)
    top_bar.location = (0.0, s * 0.5 - 0.09, 0.0)
    bot_bar = add_chamfered_plate("BotBar", s * 0.36, 0.06, 0.05, chamfer=0.02, bevel_w=0.012, z=0.13, mat=mat_acc)
    bot_bar.location = (0.0, -s * 0.5 + 0.09, 0.0)

    # 8 heavy armor bolts (corners)
    b = s * 0.5 - 0.22
    for i, (x, y) in enumerate([(-b, b), (b, b), (-b, -b), (b, -b)]):
        add_bolt(f"Bolt_{i}", x, y, 0.145, radius=0.075, height=0.06, mat=mat_bolt)

    render_to(filename)


def bake_progress_bar_frame():
    setup_studio(ortho_scale=5.6, res_x=560, res_y=76)
    w, h = 5.44, 0.62
    mat_outline = make_mat("Outline", (0.05, 0.07, 0.12), metallic=0.88, roughness=0.28)
    mat_steel = make_mat("Steel", (0.68, 0.74, 0.82), metallic=0.80, roughness=0.22, coat=0.5)
    mat_well = make_mat("Well", (0.08, 0.12, 0.20), metallic=0.4, roughness=0.5)
    mat_bolt = make_mat("Bolt", (0.85, 0.90, 0.96), metallic=0.95, roughness=0.16)

    add_chamfered_plate("Rim", w + 0.08, h + 0.08, 0.10, chamfer=0.16, bevel_w=0.02, z=-0.06, mat=mat_outline)
    add_chamfered_plate("Outer", w, h, 0.16, chamfer=0.15, bevel_w=0.035, z=0.0, mat=mat_steel)
    add_chamfered_plate("Well", w - 0.22, h - 0.16, 0.08, chamfer=0.09, bevel_w=0.015, z=0.06, mat=mat_well)
    for i, sx in enumerate([-w * 0.5 + 0.09, w * 0.5 - 0.09]):
        add_bolt(f"Cap_{i}", sx, 0.0, 0.105, radius=0.045, height=0.035, mat=mat_bolt)
    render_to("bar_frame.png")


def bake_3d_title_emblem():
    """Renders a true 3D-extruded metallic & glowing orange 'MECHA FORGE' title logo in Blender 5.3!"""
    setup_studio(ortho_scale=9.6, res_x=1024, res_y=320)

    # Dark armor backing crest plate
    mat_plate = make_mat("CrestDark", (0.10, 0.14, 0.22), metallic=0.82, roughness=0.28, coat=0.4)
    mat_steel = make_mat("CrestRim", (0.76, 0.82, 0.90), metallic=0.88, roughness=0.20, coat=0.6)
    mat_orange = make_mat("LogoOrange", (0.98, 0.42, 0.06), metallic=0.35, roughness=0.18, emission=(0.98, 0.36, 0.04), emission_strength=0.55, coat=0.9)
    mat_chrome = make_mat("LogoChrome", (0.95, 0.97, 1.0), metallic=0.72, roughness=0.16, emission=(0.85, 0.94, 1.0), emission_strength=0.25, coat=0.9)
    mat_cyan = make_mat("LogoCyan", (0.06, 0.82, 0.98), metallic=0.2, roughness=0.15, emission=(0.08, 0.85, 1.0), emission_strength=2.4)
    mat_bolt = make_mat("Bolt", (0.84, 0.88, 0.94), metallic=0.95, roughness=0.16)

    # Sculpted hexagonal crest backing plate
    add_chamfered_plate("BackRim", 8.85, 2.38, 0.18, chamfer=0.45, bevel_w=0.06, z=-0.28, mat=mat_steel)
    add_chamfered_plate("BackPlate", 8.50, 2.04, 0.22, chamfer=0.38, bevel_w=0.05, z=-0.16, mat=mat_plate)

    # Glowing cyan energy rail along bottom of crest
    rail = add_chamfered_plate("CyanRail", 6.2, 0.12, 0.08, chamfer=0.04, bevel_w=0.015, z=-0.02, mat=mat_cyan)
    rail.location = (0.0, -0.84, 0.0)

    # 4 corner armor bolts
    for i, (bx, by) in enumerate([(-3.95, 0.78), (3.95, 0.78), (-3.95, -0.78), (3.95, -0.78)]):
        add_bolt(f"CrestBolt_{i}", bx, by, 0.02, radius=0.11, height=0.09, mat=mat_bolt)

    # Try Windows bold industrial font (Impact / Bahnschrift / Segoe UI Black / Arial Black)
    font_candidates = [
        r"C:\Windows\Fonts\impact.ttf",
        r"C:\Windows\Fonts\ariblk.ttf",
        r"C:\Windows\Fonts\seguibl.ttf",
        r"C:\Windows\Fonts\bahnschrift.ttf",
    ]
    loaded_font = None
    for fp in font_candidates:
        if os.path.exists(fp):
            try:
                loaded_font = bpy.data.fonts.load(fp)
                break
            except Exception:
                pass

    def add_3d_word(word, x, y, z, size, mat):
        cu = bpy.data.curves.new(name=f"Txt_{word}", type='FONT')
        cu.body = word
        if loaded_font:
            cu.font = loaded_font
        cu.size = size
        cu.align_x = 'CENTER'
        cu.align_y = 'CENTER'
        cu.extrude = 0.16
        cu.bevel_depth = 0.032
        cu.bevel_resolution = 3
        cu.space_character = 1.06
        obj = bpy.data.objects.new(f"Txt_{word}", cu)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = (x, y, z)
        obj.data.materials.append(mat)
        return obj

    # "MECHA" in gleaming beveled titanium-white chrome, "FORGE" in blazing vivid safety-orange!
    def add_3d_word_clean(word, x, y, z, size, mat):
        cu = bpy.data.curves.new(name=f"Txt_{word}", type='FONT')
        cu.body = word
        if loaded_font:
            cu.font = loaded_font
        cu.size = size
        cu.align_x = 'CENTER'
        cu.align_y = 'CENTER'
        cu.extrude = size * 0.11
        cu.bevel_depth = size * 0.015
        cu.bevel_resolution = 3
        cu.space_character = 1.05
        obj = bpy.data.objects.new(f"Txt_{word}", cu)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = (x, y, z)
        obj.data.materials.append(mat)
        return obj

    mat_orange_vivid = make_mat("LogoOrangeVivid", (0.92, 0.24, 0.01), metallic=0.22, roughness=0.20, emission=(0.85, 0.18, 0.01), emission_strength=0.18, coat=0.9)
    mat_sub_bg = make_mat("SubBg", (0.86, 0.20, 0.01), metallic=0.25, roughness=0.22, coat=0.85)
    add_3d_word_clean("MECHA", -1.68, 0.16, 0.18, 1.44, mat_chrome)
    add_3d_word_clean("FORGE", 1.72, 0.16, 0.18, 1.44, mat_orange_vivid)

    # Subtitle "HANGAR IDLE" embossed badge
    sub_plate = add_chamfered_plate("SubPlate", 3.65, 0.50, 0.14, chamfer=0.10, bevel_w=0.025, z=0.05, mat=mat_sub_bg)
    sub_plate.location = (0.0, -0.82, 0.0)
    add_3d_word_clean("HANGAR IDLE", 0.0, -0.82, 0.16, 0.36, mat_chrome)

    render_to("title_logo_3d.png")


def main():
    # Light & Dark 9-slice Panel Cards
    bake_panel_card("panel_card_light.png", (0.78, 0.83, 0.90), (0.97, 0.98, 1.00), (0.06, 0.65, 0.92), trim_emit=1.2, dark=False)
    bake_panel_card("panel_card_dark.png", (0.24, 0.31, 0.42), (0.11, 0.15, 0.24), (0.08, 0.82, 0.98), trim_emit=1.8, dark=True)
    bake_panel_card("panel_card_ready.png", (0.95, 0.62, 0.12), (1.00, 0.97, 0.90), (0.98, 0.45, 0.08), trim_emit=2.2, dark=False)

    # Light & Dark HUD Currency Capsules
    bake_hud_pill("hud_pill_light.png", (0.76, 0.82, 0.90), (0.97, 0.98, 1.00), (0.98, 0.45, 0.08), dark=False)
    bake_hud_pill("hud_pill_dark.png", (0.22, 0.29, 0.40), (0.09, 0.13, 0.22), (0.08, 0.80, 0.98), dark=True)

    # Tactile 3D Push Buttons (Rich saturated linear RGB -> punchy high-contrast enamel caps!)
    bake_button("btn_orange.png", (0.88, 0.22, 0.01), (0.28, 0.34, 0.44), (1.0, 0.72, 0.38), pressed=False, emit=0.08)
    bake_button("btn_orange_pressed.png", (0.68, 0.14, 0.01), (0.22, 0.28, 0.36), (0.95, 0.56, 0.24), pressed=True, emit=0.04)
    bake_button("btn_blue.png", (0.03, 0.22, 0.82), (0.28, 0.34, 0.44), (0.48, 0.78, 1.0), pressed=False, emit=0.08)
    bake_button("btn_green.png", (0.01, 0.46, 0.20), (0.28, 0.34, 0.44), (0.42, 0.92, 0.64), pressed=False, emit=0.08)
    bake_button("btn_steel.png", (0.76, 0.81, 0.88), (0.34, 0.40, 0.50), (1.0, 1.0, 1.0), pressed=False, emit=0.03)
    bake_button("btn_disabled.png", (0.42, 0.48, 0.56), (0.26, 0.31, 0.38), (0.62, 0.68, 0.75), pressed=True, emit=0.0)
    bake_button("btn_ignite.png", (0.84, 0.04, 0.02), (0.92, 0.58, 0.04), (1.0, 0.78, 0.30), pressed=False, res_x=420, res_y=132, ortho=4.2, emit=0.16)

    # Square HUD Icon Switch Bezels
    bake_square_icon_btn("btn_icon_sq_light.png", (0.76, 0.82, 0.90), (0.97, 0.98, 1.00), dark=False)
    bake_square_icon_btn("btn_icon_sq_dark.png", (0.24, 0.31, 0.42), (0.12, 0.16, 0.26), dark=True)

    # Industrial Dock Folder Tabs
    bake_tab("tab_active.png", (0.76, 0.82, 0.90), (0.98, 0.99, 1.00), (0.98, 0.45, 0.08), led_emit=2.8)
    bake_tab("tab_active_dark.png", (0.26, 0.34, 0.46), (0.14, 0.19, 0.30), (0.08, 0.82, 0.98), led_emit=3.0)
    bake_tab("tab_idle.png", (0.62, 0.68, 0.78), (0.82, 0.86, 0.92), (0.45, 0.52, 0.62), led_emit=0.15)
    bake_tab("tab_idle_dark.png", (0.16, 0.22, 0.32), (0.09, 0.13, 0.20), (0.22, 0.28, 0.38), led_emit=0.15)

    # Heavy Armored Modal Frames (Light & Dark)
    bake_modal_frame("modal_frame_light.png", (0.74, 0.80, 0.88), (0.96, 0.98, 1.00), (0.98, 0.45, 0.08), dark=False)
    bake_modal_frame("modal_frame_dark.png", (0.22, 0.29, 0.40), (0.09, 0.13, 0.22), (0.08, 0.80, 0.98), dark=True)

    # Machined Progress Bar Bezel + 3D Title Emblem
    bake_progress_bar_frame()
    bake_3d_title_emblem()
    print("ALL 21 BLENDER 5.3 3D GUI ASSETS BAKED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
