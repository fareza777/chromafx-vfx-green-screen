"""
ChromaFX — Blender 5.3 Procedural 3D GUI Modeling, PBR Shading & Baking Pipeline
Generates pixel-aligned 9-slice sculpted hardware frames, tactile keycaps, fader knobs,
hollow viewport monitor bezels, and 3D category icons for both Light & Dark themes.

Run:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python scripts/bake_gui_blender.py
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "gui"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(width, height, samples=32):
    scene = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in engines else engines[0]
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 15

    # AgX preserves rich saturated metallics & emissive color without clipping to flat cyan/white
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    if hasattr(scene, "eevee"):
        if hasattr(scene.eevee, "taa_render_samples"):
            scene.eevee.taa_render_samples = samples
        if hasattr(scene.eevee, "use_gtao"):
            scene.eevee.use_gtao = True

    # Subtle studio HDR-like world fill so metallics reflect crisply
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.36, 0.42, 0.50, 1.0)
    bg.inputs["Strength"].default_value = 0.75
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def setup_ortho_camera(ortho_scale=2.06, z=6.0):
    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("OrthoCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, 0.0, z)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.scene.camera = cam_obj
    return cam_obj


def setup_persp_camera(location=(0.0, -3.4, 2.2), target=(0.0, 0.0, 0.0), lens=50.0):
    cam_data = bpy.data.cameras.new("PerspCam")
    cam_data.type = "PERSP"
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("PerspCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = location
    direction = Vector(target) - Vector(location)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


def add_area_light(name, loc, rot_deg, energy, size, color=(1.0, 1.0, 1.0)):
    ld = bpy.data.lights.new(name, type="AREA")
    ld.energy = energy
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    bpy.context.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    return lo


def add_studio_lights(dark=False):
    mult = 1.15 if dark else 1.0
    # Top-left warm-white key light (sculpts top & left bevel highlights)
    add_area_light("Key", (-2.6, 2.8, 4.8), (-28, -26, 0), 340 * mult, 3.6, (1.0, 0.98, 0.95))
    # Bottom-right cool fill light (soft metallic bounce)
    add_area_light("Fill", (2.8, -2.6, 3.6), (26, 28, 0), 175 * mult, 4.2, (0.82, 0.91, 1.0))
    # Crisp emerald-tinted overhead rim specular
    add_area_light("Rim", (0.0, 3.5, 2.8), (-55, 0, 0), 140 * mult, 3.0, (0.76, 1.0, 0.88))


def make_pbr_mat(name, base_color, metallic=0.5, roughness=0.28, clearcoat=0.0, bump_scale=35.0, bump_strength=0.03, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.08

    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    if bump_strength > 0:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (bump_scale, bump_scale * 0.25, bump_scale)
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 4.0
        noise.inputs["Detail"].default_value = 6.0
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.01

        nt.links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_rounded_slab(name, width, height, depth, corner_radius=0.14, bevel_width=0.032, z_center=0.0, mat=None):
    """Creates a precision-beveled rounded rectangular 3D plate."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()

    hw = width * 0.5
    hh = height * 0.5
    r = min(corner_radius, hw * 0.85, hh * 0.85)
    segs = 8

    pts = []
    corners = [
        (hw - r, hh - r, 0.0, math.pi * 0.5),
        (-hw + r, hh - r, math.pi * 0.5, math.pi),
        (-hw + r, -hh + r, math.pi, math.pi * 1.5),
        (hw - r, -hh + r, math.pi * 1.5, math.pi * 2.0),
    ]
    for cx, cy, a0, a1 in corners:
        for i in range(segs + 1):
            a = a0 + (a1 - a0) * (i / segs)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))

    verts_bot = [bm.verts.new((x, y, z_center - depth * 0.5)) for x, y in pts]
    verts_top = [bm.verts.new((x, y, z_center + depth * 0.5)) for x, y in pts]

    n = len(pts)
    bm.faces.new(list(reversed(verts_bot)))
    bm.faces.new(verts_top)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([verts_bot[i], verts_bot[j], verts_top[j], verts_top[i]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    if bevel_width > 0:
        bev = obj.modifiers.new("Bevel", "BEVEL")
        bev.width = bevel_width
        bev.segments = 4
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(30)

    for poly in obj.data.polygons:
        poly.use_smooth = True

    if mat:
        obj.data.materials.append(mat)
    return obj


def create_hollow_bezel(name, outer_w, outer_h, border, depth, corner_r=0.14, mat=None):
    """Creates a true hollow 3D picture-frame bezel (transparent center) for monitor viewports."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()

    def rounded_loop(w, h, r, segs=8):
        hw, hh = w * 0.5, h * 0.5
        r = min(r, hw * 0.85, hh * 0.85)
        out = []
        corners = [
            (hw - r, hh - r, 0.0, math.pi * 0.5),
            (-hw + r, hh - r, math.pi * 0.5, math.pi),
            (-hw + r, -hh + r, math.pi, math.pi * 1.5),
            (hw - r, -hh + r, math.pi * 1.5, math.pi * 2.0),
        ]
        for cx, cy, a0, a1 in corners:
            for i in range(segs + 1):
                a = a0 + (a1 - a0) * (i / segs)
                out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        return out

    outer_pts = rounded_loop(outer_w, outer_h, corner_r)
    inner_pts = rounded_loop(outer_w - border * 2, outer_h - border * 2, max(0.04, corner_r - border * 0.65))
    n = len(outer_pts)

    ob = [bm.verts.new((x, y, -depth * 0.5)) for x, y in outer_pts]
    ot = [bm.verts.new((x, y, depth * 0.5)) for x, y in outer_pts]
    ib = [bm.verts.new((x, y, -depth * 0.5)) for x, y in inner_pts]
    it = [bm.verts.new((x, y, depth * 0.5)) for x, y in inner_pts]

    for i in range(n):
        j = (i + 1) % n
        # Top face ring
        bm.faces.new([ot[i], ot[j], it[j], it[i]])
        # Bottom face ring
        bm.faces.new([ib[i], ib[j], ob[j], ob[i]])
        # Outer wall
        bm.faces.new([ob[i], ob[j], ot[j], ot[i]])
        # Inner wall
        bm.faces.new([it[i], it[j], ib[j], ib[i]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = min(0.022, border * 0.25)
    bev.segments = 3
    bev.limit_method = "ANGLE"
    bev.angle_limit = math.radians(30)
    for p in obj.data.polygons:
        p.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_corner_bolts(w, h, inset, z, mat, radius=0.028):
    for sx in (-1, 1):
        for sy in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=16, radius=radius, depth=0.03,
                location=(sx * (w * 0.5 - inset), sy * (h * 0.5 - inset), z)
            )
            b = bpy.context.active_object
            b.data.materials.append(mat)


def render_to(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("Baked:", filename)


# ==============================================================================
# 1. BAKE 9-SLICE HARDWARE PANELS, CARDS, BUTTONS, TABS, VIEWPORT BEZELS & FADER
# ==============================================================================

def bake_panel_sheet(theme="light"):
    clear_scene()
    setup_render(256, 256)
    setup_ortho_camera(2.04)
    add_studio_lights(dark=(theme == "dark"))

    if theme == "light":
        frame_mat = make_pbr_mat("FrameL", (0.58, 0.66, 0.75), metallic=0.78, roughness=0.24, clearcoat=0.4, bump_strength=0.03)
        body_mat = make_pbr_mat("BodyL", (0.90, 0.93, 0.96), metallic=0.18, roughness=0.30, clearcoat=0.2, bump_strength=0.015)
        led_mat = make_pbr_mat("LedL", (0.0, 0.72, 0.38), metallic=0.15, roughness=0.15, emission=(0.0, 0.78, 0.42), emission_strength=1.5)
        bolt_mat = make_pbr_mat("BoltL", (0.42, 0.50, 0.60), metallic=0.92, roughness=0.20)
    else:
        frame_mat = make_pbr_mat("FrameD", (0.14, 0.20, 0.29), metallic=0.88, roughness=0.22, clearcoat=0.35, bump_strength=0.035)
        body_mat = make_pbr_mat("BodyD", (0.05, 0.08, 0.13), metallic=0.55, roughness=0.34, bump_strength=0.018)
        led_mat = make_pbr_mat("LedD", (0.0, 0.95, 0.48), metallic=0.15, roughness=0.14, emission=(0.0, 0.95, 0.48), emission_strength=2.2)
        bolt_mat = make_pbr_mat("BoltD", (0.30, 0.39, 0.52), metallic=0.94, roughness=0.18)

    # Outer machined chassis
    create_rounded_slab("Chassis", 1.94, 1.94, 0.16, corner_radius=0.16, bevel_width=0.038, z_center=0.0, mat=frame_mat)
    # Recessed inner studio plate
    create_rounded_slab("InnerDeck", 1.76, 1.76, 0.12, corner_radius=0.11, bevel_width=0.022, z_center=0.045, mat=body_mat)
    # Subtle glowing top lip LED trim bar (placed cleanly on TOP frame border for 9-slice!)
    led = create_rounded_slab("TopLed", 0.58, 0.036, 0.04, corner_radius=0.016, bevel_width=0.008, z_center=0.095, mat=led_mat)
    led.location = (0.0, 0.915, 0.0)
    add_corner_bolts(1.94, 1.94, 0.11, 0.088, bolt_mat, radius=0.024)

    render_to(f"panel_sheet_{theme}.png")


def bake_modal_frame(theme="light"):
    clear_scene()
    setup_render(256, 256)
    setup_ortho_camera(2.04)
    add_studio_lights(dark=(theme == "dark"))

    if theme == "light":
        outer = make_pbr_mat("MOutL", (0.72, 0.79, 0.86), metallic=0.72, roughness=0.24, clearcoat=0.35, bump_strength=0.028)
        inner = make_pbr_mat("MInL", (0.97, 0.98, 1.0), metallic=0.08, roughness=0.32, bump_strength=0.008)
        trim = make_pbr_mat("MTrimL", (0.0, 0.78, 0.44), metallic=0.2, roughness=0.18, emission=(0.0, 0.85, 0.46), emission_strength=1.8)
    else:
        outer = make_pbr_mat("MOutD", (0.16, 0.22, 0.32), metallic=0.88, roughness=0.22, clearcoat=0.35, bump_strength=0.032)
        inner = make_pbr_mat("MInD", (0.055, 0.08, 0.125), metallic=0.45, roughness=0.35, bump_strength=0.015)
        trim = make_pbr_mat("MTrimD", (0.0, 1.0, 0.54), metallic=0.2, roughness=0.15, emission=(0.0, 1.0, 0.54), emission_strength=3.4)

    create_rounded_slab("Outer", 1.94, 1.94, 0.20, corner_radius=0.18, bevel_width=0.045, z_center=0.0, mat=outer)
    create_hollow_bezel("GlowRing", 1.80, 1.80, 0.024, 0.06, corner_r=0.12, mat=trim)
    bpy.context.active_object
    create_rounded_slab("Face", 1.72, 1.72, 0.14, corner_radius=0.10, bevel_width=0.02, z_center=0.052, mat=inner)
    render_to(f"modal_frame_{theme}.png")


def bake_preset_card(theme="light", active=False):
    clear_scene()
    setup_render(256, 160)
    setup_ortho_camera(2.06)
    add_studio_lights(dark=(theme == "dark"))

    if theme == "light":
        rim = make_pbr_mat("CRimL", (0.0, 0.62, 0.32) if active else (0.58, 0.66, 0.76),
                           metallic=0.55 if active else 0.78, roughness=0.22,
                           emission=(0.0, 0.65, 0.34) if active else None, emission_strength=0.55 if active else 0.0)
        face = make_pbr_mat("CFaceL", (0.86, 0.96, 0.90) if active else (0.93, 0.955, 0.98),
                            metallic=0.12, roughness=0.28, clearcoat=0.28, bump_strength=0.012)
    else:
        rim = make_pbr_mat("CRimD", (0.0, 0.82, 0.42) if active else (0.20, 0.28, 0.40),
                           metallic=0.58 if active else 0.88, roughness=0.20,
                           emission=(0.0, 0.88, 0.45) if active else None, emission_strength=1.25 if active else 0.0)
        face = make_pbr_mat("CFaceD", (0.03, 0.13, 0.09) if active else (0.075, 0.11, 0.17),
                            metallic=0.48, roughness=0.30, clearcoat=0.22, bump_strength=0.016)

    create_rounded_slab("CardRim", 1.94, 1.18, 0.13, corner_radius=0.15, bevel_width=0.032, z_center=0.0, mat=rim)
    create_rounded_slab("CardFace", 1.80, 1.04, 0.10, corner_radius=0.10, bevel_width=0.018, z_center=0.042, mat=face)

    suffix = "_active" if active else ""
    render_to(f"card_preset{suffix}_{theme}.png")


def bake_viewport_bezel(theme="light"):
    clear_scene()
    setup_render(256, 256)
    setup_ortho_camera(2.04)
    add_studio_lights(dark=(theme == "dark"))

    if theme == "light":
        metal = make_pbr_mat("VMetL", (0.74, 0.80, 0.87), metallic=0.78, roughness=0.22, clearcoat=0.35, bump_strength=0.025)
        accent = make_pbr_mat("VAccL", (0.0, 0.86, 0.48), metallic=0.2, roughness=0.15, emission=(0.0, 0.92, 0.50), emission_strength=2.2)
    else:
        metal = make_pbr_mat("VMetD", (0.15, 0.21, 0.30), metallic=0.90, roughness=0.22, clearcoat=0.35, bump_strength=0.03)
        accent = make_pbr_mat("VAccD", (0.0, 1.0, 0.54), metallic=0.2, roughness=0.12, emission=(0.0, 1.0, 0.54), emission_strength=3.6)

    create_hollow_bezel("MonitorBezel", 1.94, 1.94, 0.12, 0.16, corner_r=0.16, mat=metal)
    # Subtle corner registration markers
    for sx in (-1, 1):
        for sy in (-1, 1):
            create_rounded_slab(f"Lug_{sx}_{sy}", 0.12, 0.028, 0.04, corner_radius=0.01, bevel_width=0.005,
                                z_center=0.088, mat=accent).location = (sx * 0.72, sy * 0.91, 0.0)
    render_to(f"viewport_bezel_{theme}.png")


def bake_button(filename, base_col, rim_col, emit_col=None, emit_str=0.0, metallic=0.35, dark_lights=False, height_px=96):
    clear_scene()
    setup_render(256, height_px)
    setup_ortho_camera(2.06)
    add_studio_lights(dark=dark_lights)

    rim_mat = make_pbr_mat("BRim", rim_col, metallic=0.72, roughness=0.22, clearcoat=0.35)
    cap_mat = make_pbr_mat("BCap", base_col, metallic=metallic, roughness=0.24, clearcoat=0.45,
                           bump_strength=0.015, emission=emit_col, emission_strength=emit_str)

    h = 2.0 * (height_px / 256.0) - 0.10
    create_rounded_slab("KeyHousing", 1.94, h, 0.14, corner_radius=h * 0.34, bevel_width=0.034, z_center=0.0, mat=rim_mat)
    create_rounded_slab("KeyCap", 1.82, h - 0.10, 0.11, corner_radius=(h - 0.10) * 0.32, bevel_width=0.028, z_center=0.055, mat=cap_mat)
    render_to(filename)


def bake_slider_track(theme="light"):
    clear_scene()
    setup_render(256, 40)
    setup_ortho_camera(2.04)
    add_studio_lights(dark=(theme == "dark"))

    if theme == "light":
        outer = make_pbr_mat("STOutL", (0.76, 0.82, 0.88), metallic=0.68, roughness=0.25)
        groove = make_pbr_mat("STInL", (0.58, 0.65, 0.73), metallic=0.35, roughness=0.45)
    else:
        outer = make_pbr_mat("STOutD", (0.20, 0.27, 0.38), metallic=0.86, roughness=0.24)
        groove = make_pbr_mat("STInD", (0.04, 0.06, 0.10), metallic=0.4, roughness=0.42)

    create_rounded_slab("TrackOuter", 1.94, 0.24, 0.08, corner_radius=0.11, bevel_width=0.02, z_center=0.0, mat=outer)
    create_rounded_slab("TrackGroove", 1.84, 0.12, 0.05, corner_radius=0.055, bevel_width=0.01, z_center=0.03, mat=groove)
    render_to(f"slider_track_{theme}.png")


def bake_slider_knob():
    clear_scene()
    setup_render(96, 96)
    setup_ortho_camera(1.25)
    add_studio_lights(dark=False)

    metal = make_pbr_mat("KnobMet", (0.82, 0.87, 0.92), metallic=0.88, roughness=0.20, clearcoat=0.4, bump_strength=0.02)
    cap = make_pbr_mat("KnobCap", (0.14, 0.20, 0.28), metallic=0.72, roughness=0.24, clearcoat=0.45)
    led = make_pbr_mat("KnobLed", (0.0, 1.0, 0.54), metallic=0.1, roughness=0.12, emission=(0.0, 1.0, 0.54), emission_strength=3.8)

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.52, depth=0.22, location=(0, 0, 0))
    base = bpy.context.active_object
    bev = base.modifiers.new("Bevel", "BEVEL")
    bev.width = 0.05
    bev.segments = 4
    for p in base.data.polygons:
        p.use_smooth = True
    base.data.materials.append(metal)

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.40, depth=0.10, location=(0, 0, 0.11))
    top = bpy.context.active_object
    bev2 = top.modifiers.new("Bevel", "BEVEL")
    bev2.width = 0.025
    bev2.segments = 3
    for p in top.data.polygons:
        p.use_smooth = True
    top.data.materials.append(cap)

    # Luminous emerald center fader line
    create_rounded_slab("Indicator", 0.12, 0.44, 0.06, corner_radius=0.05, bevel_width=0.012, z_center=0.165, mat=led)
    render_to("slider_knob.png")


# ==============================================================================
# 2. BAKE 7 SCULPTED 3D CATEGORY ICONS (PERSPECTIVE STUDIO PBR)
# ==============================================================================

def setup_icon_scene():
    clear_scene()
    setup_render(128, 128, samples=40)
    setup_persp_camera(location=(0.0, -3.2, 1.65), target=(0.0, 0.0, 0.0), lens=48.0)
    add_studio_lights(dark=True)


def smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def bake_icon_fire():
    setup_icon_scene()
    core = make_pbr_mat("FireCore", (1.0, 0.45, 0.05), metallic=0.1, roughness=0.18, emission=(1.0, 0.55, 0.08), emission_strength=3.6)
    ring = make_pbr_mat("FireRing", (0.95, 0.22, 0.04), metallic=0.65, roughness=0.22, emission=(1.0, 0.25, 0.02), emission_strength=1.5)
    metal = make_pbr_mat("FireBase", (0.22, 0.24, 0.28), metallic=0.9, roughness=0.25)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.52, location=(0, 0, 0.08))
    s = bpy.context.active_object
    s.scale = (0.82, 0.82, 1.18)
    smooth(s)
    s.data.materials.append(core)

    for i, rot in enumerate([(0.65, 0.35, 0.2), (-0.55, 0.45, 0.8)]):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.76 + i * 0.12, minor_radius=0.085, location=(0, 0, 0.04), rotation=rot)
        t = bpy.context.active_object
        smooth(t)
        t.data.materials.append(ring)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.65, minor_radius=0.07, location=(0, 0, -0.52))
    b = bpy.context.active_object
    smooth(b)
    b.data.materials.append(metal)
    render_to("icon_cat_fire.png")


def bake_icon_explosions():
    setup_icon_scene()
    core = make_pbr_mat("ExpCore", (1.0, 0.82, 0.25), metallic=0.1, roughness=0.15, emission=(1.0, 0.72, 0.18), emission_strength=4.2)
    shard = make_pbr_mat("ExpShard", (0.92, 0.30, 0.08), metallic=0.75, roughness=0.22, emission=(1.0, 0.32, 0.05), emission_strength=1.1)
    wave = make_pbr_mat("ExpWave", (0.88, 0.92, 0.96), metallic=0.85, roughness=0.18)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.40, location=(0, 0, 0))
    c = bpy.context.active_object
    smooth(c)
    c.data.materials.append(core)

    for k in range(8):
        ang = k * (math.pi * 2 / 8)
        elev = 0.28 * math.sin(k * 2.1)
        loc = (math.cos(ang) * 0.72, math.sin(ang) * 0.72, elev)
        bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.17, radius2=0.02, depth=0.52, location=loc)
        sh = bpy.context.active_object
        sh.rotation_euler = Vector(loc).to_track_quat("Z", "Y").to_euler()
        sh.data.materials.append(shard)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.92, minor_radius=0.055, location=(0, 0, -0.15), rotation=(0.25, 0.15, 0))
    w = bpy.context.active_object
    smooth(w)
    w.data.materials.append(wave)
    render_to("icon_cat_explosions.png")


def bake_icon_lightning():
    setup_icon_scene()
    bolt_mat = make_pbr_mat("BoltMat", (0.05, 0.42, 0.98), metallic=0.45, roughness=0.14, clearcoat=0.8, emission=(0.06, 0.52, 1.0), emission_strength=1.4)
    coil_mat = make_pbr_mat("CoilMat", (0.22, 0.30, 0.44), metallic=0.92, roughness=0.20)

    # 3D sculpted lightning prism segments (bold silhouette)
    segs = [
        ((0.20, 0.0, 0.50), (0, 0.48, 0), (0.24, 0.20, 0.56)),
        ((0.0, 0.0, 0.05), (0, -0.95, 0), (0.22, 0.20, 0.52)),
        ((-0.14, 0.0, -0.44), (0, 0.48, 0), (0.20, 0.20, 0.60)),
    ]
    for loc, rot, sc in segs:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.scale = sc
        bev = o.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.03
        bev.segments = 2
        smooth(o)
        o.data.materials.append(bolt_mat)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.84, minor_radius=0.07, location=(0, 0, 0), rotation=(1.05, 0.25, 0))
    r = bpy.context.active_object
    smooth(r)
    r.data.materials.append(coil_mat)
    render_to("icon_cat_lightning.png")


def bake_icon_water():
    setup_icon_scene()
    drop_mat = make_pbr_mat("DropMat", (0.08, 0.72, 1.0), metallic=0.25, roughness=0.06, clearcoat=1.0, emission=(0.04, 0.45, 0.72), emission_strength=1.2)
    ring_mat = make_pbr_mat("RipMat", (0.65, 0.92, 1.0), metallic=0.82, roughness=0.14, emission=(0.18, 0.78, 1.0), emission_strength=1.0)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.48, location=(0, 0, 0.18))
    d = bpy.context.active_object
    d.scale = (0.88, 0.88, 1.18)
    smooth(d)
    d.data.materials.append(drop_mat)

    for rad, z in [(0.62, -0.36), (0.94, -0.46)]:
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.055, location=(0, 0, z))
        t = bpy.context.active_object
        smooth(t)
        t.data.materials.append(ring_mat)
    render_to("icon_cat_water.png")


def bake_icon_smoke():
    setup_icon_scene()
    puff = make_pbr_mat("PuffMat", (0.80, 0.85, 0.91), metallic=0.12, roughness=0.45, clearcoat=0.15)
    vent = make_pbr_mat("VentMat", (0.24, 0.29, 0.36), metallic=0.90, roughness=0.24)

    spheres = [
        ((0.0, 0.0, 0.22), 0.42),
        ((-0.40, 0.06, 0.02), 0.34),
        ((0.42, -0.05, 0.06), 0.32),
        ((0.12, -0.10, 0.56), 0.28),
        ((-0.20, 0.08, 0.44), 0.26),
    ]
    for loc, rad in spheres:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=rad, location=loc)
        s = bpy.context.active_object
        smooth(s)
        s.data.materials.append(puff)

    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.58, depth=0.18, location=(0, 0, -0.48))
    v = bpy.context.active_object
    smooth(v)
    v.data.materials.append(vent)
    render_to("icon_cat_smoke.png")


def bake_icon_scifi():
    setup_icon_scene()
    core = make_pbr_mat("SciCore", (0.0, 1.0, 0.65), metallic=0.2, roughness=0.12, emission=(0.0, 1.0, 0.65), emission_strength=3.8)
    ring1 = make_pbr_mat("SciR1", (0.20, 0.82, 1.0), metallic=0.85, roughness=0.16, emission=(0.08, 0.72, 1.0), emission_strength=1.4)
    ring2 = make_pbr_mat("SciR2", (0.68, 0.76, 0.88), metallic=0.92, roughness=0.18)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.34, location=(0, 0, 0))
    c = bpy.context.active_object
    c.data.materials.append(core)

    for rad, rot, m in [
        (0.68, (0.5, 0.2, 0.0), ring1),
        (0.86, (-0.7, 0.8, 0.3), ring2),
        (0.98, (1.2, -0.5, 0.4), ring1),
    ]:
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.055, location=(0, 0, 0), rotation=rot)
        t = bpy.context.active_object
        smooth(t)
        t.data.materials.append(m)
    render_to("icon_cat_scifi.png")


def bake_icon_particles():
    setup_icon_scene()
    star = make_pbr_mat("PStar", (1.0, 0.86, 0.36), metallic=0.35, roughness=0.14, emission=(1.0, 0.82, 0.28), emission_strength=3.4)
    orb = make_pbr_mat("POrb", (0.0, 0.96, 0.58), metallic=0.65, roughness=0.18, emission=(0.0, 0.96, 0.58), emission_strength=2.4)
    silver = make_pbr_mat("PSilv", (0.85, 0.92, 1.0), metallic=0.92, roughness=0.16)

    # Central geometric 3D diamond crystal
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.44, location=(0, 0, 0))
    c = bpy.context.active_object
    c.scale = (0.82, 0.82, 1.25)
    c.data.materials.append(star)

    coords = [
        ((0.72, 0.15, 0.45), 0.15, orb),
        ((-0.76, -0.10, 0.35), 0.13, silver),
        ((0.64, -0.25, -0.45), 0.14, silver),
        ((-0.58, 0.20, -0.52), 0.16, orb),
        ((0.15, -0.55, 0.65), 0.11, star),
        ((-0.22, 0.45, -0.68), 0.11, star),
    ]
    for loc, rad, m in coords:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rad, location=loc)
        p = bpy.context.active_object
        p.data.materials.append(m)
    render_to("icon_cat_particles.png")


def main():
    for theme in ("light", "dark"):
        bake_panel_sheet(theme)
        bake_modal_frame(theme)
        bake_preset_card(theme, active=False)
        bake_preset_card(theme, active=True)
        bake_viewport_bezel(theme)
        bake_slider_track(theme)

    # Tactile sculpted hardware buttons & tabs (rich deep contrast for bold white/dark typography)
    bake_button("btn_primary_green.png", (0.01, 0.34, 0.17), (0.02, 0.72, 0.36), emit_col=(0.0, 0.45, 0.22), emit_str=0.22, metallic=0.32)
    bake_button("btn_gold_pro.png", (0.64, 0.34, 0.03), (0.98, 0.72, 0.18), emit_col=(0.75, 0.42, 0.04), emit_str=0.22, metallic=0.62)
    bake_button("btn_secondary_light.png", (0.86, 0.90, 0.94), (0.58, 0.66, 0.76), metallic=0.32, dark_lights=False)
    bake_button("btn_secondary_dark.png", (0.11, 0.16, 0.24), (0.26, 0.36, 0.50), metallic=0.78, dark_lights=True)
    bake_button("tab_active.png", (0.01, 0.36, 0.18), (0.02, 0.78, 0.40), emit_col=(0.0, 0.48, 0.24), emit_str=0.26, metallic=0.32, height_px=84)
    bake_button("tab_idle_light.png", (0.84, 0.88, 0.93), (0.60, 0.68, 0.78), metallic=0.34, dark_lights=False, height_px=84)
    bake_button("tab_idle_dark.png", (0.09, 0.14, 0.22), (0.22, 0.31, 0.44), metallic=0.78, dark_lights=True, height_px=84)

    bake_slider_knob()

    # 7 Sculpted 3D Category Emblems
    bake_icon_fire()
    bake_icon_explosions()
    bake_icon_lightning()
    bake_icon_water()
    bake_icon_smoke()
    bake_icon_scifi()
    bake_icon_particles()

    print("ALL 27 BLENDER 5.3 GUI ASSETS BAKED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
