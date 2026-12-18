import os
import math
import bpy
import bmesh
from mathutils import Vector

GUI_DIR = r"c:\Mecha Forge\public\assets\gui"
UI_DIR = r"c:\Mecha Forge\public\assets\ui"
os.makedirs(GUI_DIR, exist_ok=True)
os.makedirs(UI_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_scene(res_x, res_y, ortho_scale, cam_loc=(0, 0, 8), cam_rot=(0, 0, 0), exposure=-0.18):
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
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = exposure

    world = bpy.data.worlds.new("W")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.74, 0.82, 0.92, 1.0)
        bg.inputs[1].default_value = 0.68

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = ortho_scale
    cam_o = bpy.data.objects.new("Cam", cam_d)
    scene.collection.objects.link(cam_o)
    cam_o.location = cam_loc
    cam_o.rotation_euler = tuple(math.radians(a) for a in cam_rot)
    scene.camera = cam_o

    def add_area(name, loc, rot, energy, size, col):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = col
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot)

    add_area("Key", (-3.5, 4.0, 6.0), (32, -26, 0), 340, 4.2, (1.0, 0.97, 0.92))
    add_area("Fill", (4.0, -3.5, 4.6), (-28, 30, 0), 150, 4.6, (0.76, 0.89, 1.0))
    add_area("Rim", (0.0, 3.2, 5.2), (24, 0, 0), 140, 3.4, (1.0, 1.0, 1.0))
    return scene


def mat_pbr(name, color, metallic=0.65, roughness=0.25, emission=None, emit=0.0, coat=0.5):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emit > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


def add_poly_plate(name, pts, depth, bevel_w=0.035, z=0.0, mat=None):
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, z - depth * 0.5)) for (x, y) in pts]
    top = [bm.verts.new((x, y, z + depth * 0.5)) for (x, y) in pts]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bot[i], bot[j], top[j], top[i]])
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
    if bevel > 0:
        b = obj.modifiers.new("Bevel", 'BEVEL')
        b.width = bevel
        b.segments = 3
        b.limit_method = 'ANGLE'
    for p in obj.data.polygons:
        p.use_smooth = True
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
    if bevel > 0:
        b = obj.modifiers.new("Bevel", 'BEVEL')
        b.width = bevel
        b.segments = 3
        b.limit_method = 'ANGLE'
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_torus(name, major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=32, minor_segments=14,
        location=loc, rotation=tuple(math.radians(a) for a in rot)
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"Baked v2: {os.path.basename(path)}")


def bake_cockpit_visor_hud(filename, outer_col, inner_col, accent_col, dark=False):
    """Sculpted trapezoidal mecha cockpit visor banner (NOT a plain box!)"""
    setup_scene(560, 148, ortho_scale=5.6)
    m_rim = mat_pbr("Rim", (0.05, 0.08, 0.14), metallic=0.86, roughness=0.3)
    m_out = mat_pbr("Out", outer_col, metallic=0.72 if dark else 0.56, roughness=0.24, coat=0.5)
    m_in = mat_pbr("In", inner_col, metallic=0.14 if not dark else 0.38, roughness=0.34, coat=0.25)
    m_acc = mat_pbr("Acc", accent_col, metallic=0.2, roughness=0.2, emission=accent_col, emit=1.6)

    # Sloped aerodynamic cockpit trapezoid silhouette
    outer_pts = [(-2.68, 0.62), (2.68, 0.62), (2.46, -0.46), (2.18, -0.64), (-2.18, -0.64), (-2.46, -0.46)]
    rim_pts = [(x * 1.022, y * 1.07) for (x, y) in outer_pts]
    in_pts = [(-2.50, 0.48), (2.50, 0.48), (2.30, -0.38), (2.06, -0.52), (-2.06, -0.52), (-2.30, -0.38)]

    add_poly_plate("Rim", rim_pts, 0.12, bevel_w=0.025, z=-0.06, mat=m_rim)
    add_poly_plate("Out", outer_pts, 0.18, bevel_w=0.04, z=0.0, mat=m_out)
    add_poly_plate("In", in_pts, 0.10, bevel_w=0.025, z=0.075, mat=m_in)
    # Angled side glowing wing chevrons
    add_box("WingL", (0.10, 0.68, 0.05), loc=(-2.42, 0.04, 0.12), rot=(0, 0, -14), mat=m_acc, bevel=0.015)
    add_box("WingR", (0.10, 0.68, 0.05), loc=(2.42, 0.04, 0.12), rot=(0, 0, 14), mat=m_acc, bevel=0.015)
    render_to(os.path.join(GUI_DIR, filename))


def bake_collector_tile(filename, header_col, body_col, frame_col, dark=False):
    """Sculpted 2-column portrait collector card with angled top header ribbon & notched bottom corners!"""
    setup_scene(300, 340, ortho_scale=3.4)
    m_rim = mat_pbr("Rim", (0.04, 0.07, 0.13), metallic=0.86, roughness=0.3)
    m_frm = mat_pbr("Frame", frame_col, metallic=0.72 if dark else 0.56, roughness=0.25, coat=0.5)
    m_body = mat_pbr("Body", body_col, metallic=0.14 if not dark else 0.36, roughness=0.34, coat=0.3)
    m_head = mat_pbr("Head", header_col, metallic=0.30, roughness=0.22, emission=header_col, emit=0.14, coat=0.8)

    w, h = 2.84, 3.24
    hw, hh = w * 0.5, h * 0.5
    pts = [
        (-hw + 0.24, hh), (hw - 0.24, hh), (hw, hh - 0.24),
        (hw, -hh + 0.34), (hw - 0.34, -hh), (-hw + 0.34, -hh),
        (-hw, -hh + 0.34), (-hw, hh - 0.24)
    ]
    rim_pts = [(x * 1.03, y * 1.025) for (x, y) in pts]
    in_pts = [(x * 0.90, y * 0.91) for (x, y) in pts]

    add_poly_plate("Rim", rim_pts, 0.12, bevel_w=0.025, z=-0.06, mat=m_rim)
    add_poly_plate("Frame", pts, 0.18, bevel_w=0.045, z=0.0, mat=m_frm)
    add_poly_plate("Body", in_pts, 0.10, bevel_w=0.025, z=0.075, mat=m_body)

    # Sculpted colored header crest band across top of collector card!
    head_pts = [(-hw + 0.28, hh - 0.08), (hw - 0.28, hh - 0.08), (hw - 0.12, hh - 0.26), (hw - 0.12, hh - 0.64), (-hw + 0.12, hh - 0.64), (-hw + 0.12, hh - 0.26)]
    add_poly_plate("Header", head_pts, 0.09, bevel_w=0.02, z=0.115, mat=m_head)
    render_to(os.path.join(GUI_DIR, filename))


def bake_extra_3d_icons():
    # 1. Speed / Turbo Wing Bolt Icon
    setup_scene(256, 256, ortho_scale=2.8, cam_loc=(0, -4.6, 2.2), cam_rot=(64, 0, 0), exposure=0.12)
    m_or = mat_pbr("Or", (0.96, 0.36, 0.04), metallic=0.35, roughness=0.20, coat=0.8)
    m_cy = mat_pbr("Cy", (0.10, 0.84, 1.0), metallic=0.15, roughness=0.14, emission=(0.10, 0.86, 1.0), emit=2.2)
    m_st = mat_pbr("St", (0.76, 0.82, 0.90), metallic=0.88, roughness=0.20)
    add_cyl("Dial", 0.96, 0.96, 0.34, segs=24, rot=(82, 0, 0), mat=m_st, bevel=0.05)
    add_cyl("Face", 0.76, 0.76, 0.38, segs=24, rot=(82, 0, 0), mat=mat_pbr("Dk", (0.08, 0.13, 0.22), 0.7, 0.3), bevel=0.03)
    add_torus("Arc", 0.60, 0.08, loc=(0, -0.14, 0.05), rot=(82, 0, 0), mat=m_cy)
    add_box("Needle", (0.14, 0.14, 0.78), loc=(0.16, -0.24, 0.16), rot=(8, -38, 0), mat=m_or, bevel=0.03)
    render_to(os.path.join(UI_DIR, "icon_speed.png"))

    # 2. Automation AI Chip Icon
    setup_scene(256, 256, ortho_scale=2.8, cam_loc=(0, -4.6, 2.2), cam_rot=(64, 0, 0), exposure=0.12)
    m_bl = mat_pbr("Bl", (0.10, 0.44, 0.94), metallic=0.55, roughness=0.22, coat=0.8)
    m_cy = mat_pbr("Cy", (0.12, 0.88, 1.0), metallic=0.1, roughness=0.1, emission=(0.12, 0.90, 1.0), emit=2.6)
    m_gd = mat_pbr("Gd", (1.0, 0.78, 0.14), metallic=0.90, roughness=0.18)
    add_box("Chip", (1.36, 0.40, 1.36), rot=(8, 0, 0), mat=m_bl, bevel=0.10)
    add_box("Core", (0.76, 0.46, 0.76), rot=(8, 0, 0), mat=m_cy, bevel=0.06)
    for k in [-0.42, 0.0, 0.42]:
        add_box(f"PinT_{k}", (0.16, 0.22, 0.36), loc=(k, 0, 0.84), rot=(8, 0, 0), mat=m_gd, bevel=0.02)
        add_box(f"PinB_{k}", (0.16, 0.22, 0.36), loc=(k, 0, -0.84), rot=(8, 0, 0), mat=m_gd, bevel=0.02)
        add_box(f"PinL_{k}", (0.36, 0.22, 0.16), loc=(-0.84, 0, k), rot=(8, 0, 0), mat=m_gd, bevel=0.02)
        add_box(f"PinR_{k}", (0.36, 0.22, 0.16), loc=(0.84, 0, k), rot=(8, 0, 0), mat=m_gd, bevel=0.02)
    render_to(os.path.join(UI_DIR, "icon_auto.png"))

    # 3. Value / Diamond Gem Multiplier Icon
    setup_scene(256, 256, ortho_scale=2.8, cam_loc=(0, -4.6, 2.2), cam_rot=(64, 0, 0), exposure=0.12)
    m_em = mat_pbr("Em", (0.04, 0.76, 0.48), metallic=0.35, roughness=0.12, emission=(0.06, 0.84, 0.54), emit=0.75, coat=1.0)
    m_gd = mat_pbr("Gd", (1.0, 0.76, 0.12), metallic=0.90, roughness=0.18)
    add_cyl("Crown", 0.95, 0.56, 0.46, segs=8, loc=(0, 0, 0.42), mat=m_em, bevel=0.03)
    add_cyl("Pavilion", 0.04, 0.95, 1.05, segs=8, loc=(0, 0, -0.32), mat=m_em, bevel=0.03)
    add_torus("Ring", 1.02, 0.08, loc=(0, 0, 0.16), rot=(14, 0, 0), mat=m_gd)
    render_to(os.path.join(UI_DIR, "icon_value.png"))

    # 4. Padlock 3D Icon (for locked Codex / Bot slots)
    setup_scene(256, 256, ortho_scale=2.8, cam_loc=(0, -4.6, 2.2), cam_rot=(64, 0, 0), exposure=0.12)
    m_st = mat_pbr("St", (0.68, 0.74, 0.82), metallic=0.90, roughness=0.22)
    m_dk = mat_pbr("Dk", (0.20, 0.26, 0.36), metallic=0.82, roughness=0.28)
    m_or = mat_pbr("Or", (0.98, 0.52, 0.08), metallic=0.45, roughness=0.20)
    add_torus("Shackle", 0.50, 0.14, loc=(0, 0, 0.46), rot=(90, 0, 0), mat=m_st)
    add_box("Body", (1.36, 0.62, 1.12), loc=(0, 0, -0.26), mat=m_dk, bevel=0.10)
    add_cyl("Key", 0.20, 0.20, 0.68, segs=18, loc=(0, 0, -0.20), rot=(90, 0, 0), mat=m_or, bevel=0.02)
    render_to(os.path.join(UI_DIR, "icon_lock.png"))

    # 5. Sound Speaker 3D Icon
    setup_scene(256, 256, ortho_scale=2.8, cam_loc=(0, -4.6, 2.2), cam_rot=(64, 0, 0), exposure=0.12)
    m_st = mat_pbr("St", (0.76, 0.82, 0.90), metallic=0.86, roughness=0.22)
    m_cy = mat_pbr("Cy", (0.10, 0.84, 1.0), metallic=0.1, roughness=0.12, emission=(0.10, 0.88, 1.0), emit=2.4)
    add_box("Base", (0.58, 0.56, 0.72), loc=(-0.48, 0, 0), mat=m_st, bevel=0.06)
    add_cyl("Cone", 0.34, 0.78, 0.68, segs=20, loc=(0.04, 0, 0), rot=(0, 90, 0), mat=m_st, bevel=0.03)
    add_torus("Wave1", 0.52, 0.08, loc=(0.54, 0, 0), rot=(0, 90, 0), mat=m_cy)
    add_torus("Wave2", 0.80, 0.08, loc=(0.76, 0, 0), rot=(0, 90, 0), mat=m_cy)
    render_to(os.path.join(UI_DIR, "icon_sound.png"))


def main():
    bake_cockpit_visor_hud("hud_visor_light.png", (0.76, 0.82, 0.90), (0.97, 0.98, 1.00), (0.98, 0.45, 0.08), dark=False)
    bake_cockpit_visor_hud("hud_visor_dark.png", (0.20, 0.27, 0.38), (0.09, 0.13, 0.22), (0.08, 0.84, 1.0), dark=True)

    bake_collector_tile("tile_blue_light.png", (0.08, 0.36, 0.86), (0.96, 0.98, 1.00), (0.72, 0.79, 0.88), dark=False)
    bake_collector_tile("tile_blue_dark.png", (0.10, 0.38, 0.88), (0.11, 0.16, 0.26), (0.24, 0.32, 0.44), dark=True)
    bake_collector_tile("tile_orange_light.png", (0.92, 0.34, 0.04), (1.00, 0.97, 0.92), (0.90, 0.60, 0.16), dark=False)
    bake_collector_tile("tile_green_light.png", (0.02, 0.54, 0.30), (0.94, 1.00, 0.97), (0.28, 0.72, 0.52), dark=False)
    bake_collector_tile("tile_locked.png", (0.34, 0.40, 0.48), (0.82, 0.86, 0.91), (0.56, 0.62, 0.70), dark=False)
    bake_collector_tile("tile_locked_dark.png", (0.18, 0.23, 0.32), (0.09, 0.13, 0.20), (0.22, 0.28, 0.38), dark=True)

    bake_extra_3d_icons()
    print("ALL V2 SCULPTED UI CARDS, VISORS & EXTRA 3D ICONS BAKED!")


if __name__ == "__main__":
    main()
