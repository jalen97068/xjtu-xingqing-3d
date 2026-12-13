import bpy, bmesh, math, os, random
from mathutils import Vector

BASE = r'C:\Users\JMM\Doubao\chats\2026-12-13\new-chat\xjtu-xingqing\assets\models'
os.makedirs(BASE, exist_ok=True)

# ------------------------------------------------------------------ utils
def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.curves):
        for b in list(block):
            if b.users == 0:
                block.remove(b)

def mat(name, color, metallic=0.0, roughness=0.75, emission=None, emission_strength=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1.0)
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if out is None:
        out = nt.nodes.new('ShaderNodeOutputMaterial')
    if not out.inputs['Surface'].is_linked:
        nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return m

def assign(o, m):
    o.data.materials.append(m)

def box(name, sx, sy, sz, x, y, z, m, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    assign(o, m)
    if bevel > 0:
        bpy.context.view_layer.objects.active = o
        mod = o.modifiers.new('bev', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def cyl(name, r1, depth, x, y, z, m, r2=None, axis='Z', verts=32, rot_extra=0.0):
    if r2 is None: r2 = r1
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    if axis == 'Y': o.rotation_euler = (math.pi / 2, 0, rot_extra)
    elif axis == 'X': o.rotation_euler = (0, math.pi / 2, rot_extra)
    else: o.rotation_euler = (0, 0, rot_extra)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    assign(o, m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def sphere(name, r, x, y, z, m, scale=(1, 1, 1), seg=24, ring=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    assign(o, m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def torus(name, R, r, x, y, z, m, axis='Z', major=32, minor=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    if axis == 'Y': o.rotation_euler = (math.pi / 2, 0, 0)
    elif axis == 'X': o.rotation_euler = (0, math.pi / 2, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    assign(o, m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def join_export(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    path = os.path.join(BASE, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True)
    print('EXPORT', path, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.data.objects.remove(o, do_unlink=True)

def curved_beam(name, xs, y_half, z_bottom_func, thickness, m, seg_material=None):
    bm = bmesh.new()
    rings = []
    for x in xs:
        zb = z_bottom_func(x)
        zt = zb + thickness
        vs = [
            bm.verts.new((x, -y_half, zb)),
            bm.verts.new((x, y_half, zb)),
            bm.verts.new((x, y_half, zt)),
            bm.verts.new((x, -y_half, zt)),
        ]
        rings.append(vs)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(tuple(reversed(rings[0])))
    bm.faces.new(tuple(rings[-1]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    assign(o, m)
    return o

def frustum_cap(name, w, d, h, x, y, z, m):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.7071, radius2=0.34, depth=h, location=(x, y, z))
    o = bpy.context.object
    o.name = name
    o.rotation_euler = (0, 0, math.pi / 4)
    o.scale = (w, d, 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    assign(o, m)
    return o

# ------------------------------------------------------------------ materials
clear()
M_WHITE = mat('gate_white', (0.86, 0.85, 0.80), 0.0, 0.62)
M_WHITE2 = mat('white_stone', (0.80, 0.78, 0.71), 0.0, 0.75)
M_BRONZE = mat('bronze', (0.22, 0.15, 0.08), 0.72, 0.38)
M_BRONZE2 = mat('bronze_light', (0.34, 0.24, 0.12), 0.65, 0.42)
M_STONE = mat('stone_beige', (0.72, 0.65, 0.52), 0.0, 0.82)
M_STONE2 = mat('stone_light', (0.80, 0.74, 0.62), 0.0, 0.78)
M_STONE_D = mat('stone_dark', (0.55, 0.51, 0.44), 0.0, 0.85)
M_GLASS = mat('glass_blue', (0.055, 0.12, 0.17), 0.55, 0.14)
M_GLASS2 = mat('glass_cyan', (0.09, 0.20, 0.27), 0.45, 0.18)
M_DARK = mat('dark_metal', (0.08, 0.08, 0.08), 0.55, 0.45)
M_GREEN = mat('copper_roof', (0.18, 0.29, 0.23), 0.15, 0.65)
M_RED = mat('lantern_red', (0.45, 0.03, 0.02), 0.0, 0.55, emission=(0.5, 0.03, 0.01), emission_strength=0.55)
M_GOLD = mat('gold', (0.72, 0.52, 0.16), 0.85, 0.28)
M_GREEN2 = mat('roof_green2', (0.24, 0.36, 0.29), 0.1, 0.7)

# ================================================================== NORTH GATE
def build_gate():
    objs = []
    objs.append(box('gate_step', 28, 8.5, 0.35, 0, 0, 0.175, M_STONE2, 0.04))
    # curved canopy: low on the west/left, sweeping up to the east/right
    xs = [-13 + 26 * i / 64 for i in range(65)]
    def f(x): return 6.55 + 1.95 * (x / 13.0) ** 2 + 1.05 * (x / 13.0)
    objs.append(curved_beam('gate_canopy', xs, 2.0, f, 1.4, M_WHITE))
    # pylons
    objs.append(box('gate_left_pylon', 2.4, 1.6, 7.5, -12.2, -2.7, 3.75, M_WHITE, 0.07))
    objs.append(box('gate_right_pylon', 2.4, 1.6, 9.6, 12.2, -2.7, 4.8, M_WHITE, 0.07))
    objs.append(box('gate_left_base', 3.2, 2.2, 0.6, -12.2, -2.7, 0.3, M_STONE2, 0.04))
    objs.append(box('gate_right_base', 3.2, 2.2, 0.6, 12.2, -2.7, 0.3, M_STONE2, 0.04))
    # central column + emblem
    objs.append(cyl('gate_column', 0.48, 6.55, 0, 0, 3.28, M_WHITE, r2=0.40, verts=32))
    objs.append(cyl('gate_emblem', 0.75, 0.16, 0, -2.95, 5.45, M_BRONZE, axis='Z', verts=40))
    objs.append(cyl('gate_emblem2', 0.56, 0.14, 0, -3.03, 5.45, M_WHITE2, axis='Z', verts=40))
    # bronze relief walls just outside the gate opening
    for side in (-1, 1):
        x = side * 16.2
        objs.append(box(f'relief_{side}', 4.0, 1.0, 4.2, x, 0, 2.1, M_BRONZE, 0.05))
        for i in range(14):
            objs.append(box(f'relief_detail_{side}_{i}', 0.35 + random.random() * 0.9, 0.20, 0.3 + random.random() * 0.8,
                            x - 1.5 + random.random() * 3.0, -0.62, 0.6 + random.random() * 3.0, M_BRONZE2, 0.02,
                            rot=(0, 0, random.random() * 0.4)))
    # white gate rails
    for y in (-2.55,):
        objs.append(box('rail_top', 20, 0.07, 0.07, 0, y, 1.65, M_WHITE2))
        objs.append(box('rail_mid', 20, 0.05, 0.05, 0, y, 0.9, M_WHITE2))
        for i in range(11):
            objs.append(box(f'post_{i}', 0.06, 0.06, 1.65, -9 + i * 1.8, y, 0.83, M_WHITE2))
    # lanterns removed: the real gate has no hanging lanterns in its current form
    join_export('north_gate', objs)

# ================================================================== LIBRARY
def build_library():
    objs = []
    # north building (back) - 山 shape
    objs.append(box('lib_north_main', 44, 26, 20, 0, 30, 10, M_STONE, 0.08))
    for side in (-1, 1):
        objs.append(box(f'lib_north_wing_{side}', 24, 26, 16, side * 34, 30, 8, M_STONE, 0.08))
        objs.append(box(f'lib_north_end_{side}', 10, 25, 12, side * 45, 30, 6, M_STONE2, 0.06))
    # north facade bands
    for z in (4, 8, 12, 15.5):
        objs.append(box(f'nband_{z}', 92, 0.35, 0.5, 0, 16.8, z, M_STONE2, 0.02))
    # south ziggurat
    tiers = [
        (84, 58, 9, -9, 9),
        (68, 46, 9, -7, 18),
        (52, 36, 9, -5, 27),
        (38, 28, 9, -3, 36),
        (22, 20, 13.75, -1, 49.75),
    ]
    for i, (w, d, h, yy, top) in enumerate(tiers):
        z0 = top - h
        objs.append(box(f'lib_tier_{i}', w, d, h, 0, yy, z0 + h / 2, M_STONE2 if i % 2 else M_STONE, 0.08))
        # green cap
        objs.append(frustum_cap(f'lib_cap_{i}', w, d, 4.0, 0, yy, top + 2.0, M_GREEN))
        # cornice
        objs.append(box(f'lib_cornice_{i}', w + 1.2, d + 1.2, 0.35, 0, yy, top - 0.25, M_STONE, 0.03))
    # glass strip on front (south face is -Y)
    for i, (w, d, h, yy, top) in enumerate(tiers):
        z0 = top - h
        objs.append(box(f'lib_glass_{i}', 12.5, 0.35, h - 0.6, 0, yy - d / 2 - 0.12, z0 + h / 2, M_GLASS, 0.02))
        for mx in (-4.2, 0, 4.2):
            objs.append(box(f'lib_mull_{i}_{mx}', 0.22, 0.30, h - 0.5, mx, yy - d / 2 - 0.16, z0 + h / 2, M_WHITE2, 0.0))
        # mullions
        for k in range(-2, 3):
            objs.append(box(f'lib_mull_{i}_{k}', 0.10, 0.42, h - 0.6, k * 3.0, yy - d / 2 - 0.2, z0 + h / 2, M_DARK, 0.0))
    # horizontal window bands, left/right of glass strip
    for i, (w, d, h, yy, top) in enumerate(tiers[:4]):
        z0 = top - h
        rows = max(1, int(h / 3.3))
        for r in range(rows):
            z = z0 + 2.0 + r * 3.3
            for side in (-1, 1):
                seg = (w - 16) / 2
                objs.append(box(f'lib_win_{i}_{r}_{side}', seg, 0.25, 1.65, side * (8.5 + seg / 2), yy - d / 2 - 0.14, z, M_GLASS2, 0.0))
    # side wings at ground
    for side in (-1, 1):
        objs.append(box(f'lib_sidewing_{side}', 20, 42, 13, side * 44, -4, 6.5, M_STONE, 0.06))
        for r in range(3):
            objs.append(box(f'lib_sw_win_{side}_{r}', 16, 0.25, 1.5, side * 44, -25.2, 3 + r * 3.6, M_GLASS2, 0.0))
    # entrance
    objs.append(box('lib_entrance_glass', 38, 0.5, 9.2, 0, -38.2, 4.6, M_GLASS, 0.02))
    objs.append(box('lib_entrance_frame', 40, 0.8, 0.6, 0, -38.5, 9.2, M_STONE, 0.03))
    for k in range(-4, 5):
        objs.append(box(f'lib_ent_col_{k}', 0.35, 0.55, 9.2, k * 4.6, -38.6, 4.6, M_STONE2, 0.02))
    objs.append(box('lib_canopy', 42, 7.5, 0.55, 0, -42.5, 9.5, M_STONE2, 0.03))
    # steps
    for i in range(4):
        objs.append(box(f'lib_step_{i}', 48 - i * 2, 2.0, 0.45, 0, -40.5 - i * 1.8, 0.22 + i * 0.0, M_STONE2, 0.02))
    # clock tower top
    objs.append(box('clock_body', 6.2, 1.4, 6.0, 0, -11.4, 46.5, M_STONE2, 0.05))
    objs.append(box('clock_face', 4.6, 0.25, 4.6, 0, -12.2, 46.6, mat('clock_white', (0.92, 0.92, 0.88), 0.0, 0.55), 0.05))
    objs.append(cyl('clock_rim', 2.35, 0.16, 0, -12.4, 46.6, M_DARK, axis='Y', verts=40))
    objs.append(cyl('clock_dial', 2.1, 0.1, 0, -12.5, 46.6, mat('clock_dial', (0.96, 0.96, 0.92), 0.0, 0.5), axis='Y', verts=40))
    objs.append(box('clock_hand_h', 0.14, 0.08, 1.6, 0, -12.58, 47.0, M_DARK))
    objs.append(box('clock_hand_m', 0.10, 0.08, 2.0, 0, -12.58, 46.9, M_DARK, rot=(0, 0.9, 0)))
    # roof details
    objs.append(box('lib_roof_rail', 22.5, 20.5, 0.18, 0, -1, 49.9, M_STONE2, 0.02))
    objs.append(cyl('lib_antenna', 0.12, 5.0, 0, -1, 52.5, M_DARK, verts=8))
    # north building roof boxes
    for i in range(4):
        objs.append(box(f'lib_roofbox_{i}', 5, 4, 2.2, -30 + i * 20, 30, 21.1, M_STONE_D, 0.03))
    join_export('library', objs)

# ================================================================== MAIN E
def build_main_e():
    objs = []
    # podium
    objs.append(box('me_podium', 60, 40, 18, 0, 0, 9, M_STONE, 0.08))
    for side in (-1, 1):
        objs.append(box(f'me_wing_{side}', 14, 40, 18, side * 23, 0, 9, M_STONE2, 0.06))
    objs.append(box('me_lobby', 24, 1.0, 13, 0, -20.2, 6.5, M_GLASS, 0.02))
    objs.append(box('me_canopy', 30, 9, 0.6, 0, -24, 13.2, M_STONE2, 0.03))
    for k in range(-2, 3):
        objs.append(box(f'me_lobby_col_{k}', 0.4, 0.6, 13, k * 5.5, -20.4, 6.5, M_STONE2, 0.02))
    for i in range(3):
        objs.append(box(f'me_step_{i}', 36 - i * 4, 2.0, 0.4, 0, -22 - i * 2, 0.2, M_STONE2, 0.02))
    # tower shaft
    objs.append(box('me_shaft', 30, 28, 62, 0, 0, 49, M_STONE, 0.06))
    objs.append(box('me_glass_strip', 14, 0.5, 62, 0, -14.2, 49, M_GLASS, 0.02))
    objs.append(box('me_glass_back', 14, 0.5, 62, 0, 14.2, 49, M_GLASS, 0.02))
    for side in (-1, 1):
        objs.append(box(f'me_glass_side_{side}', 0.5, 12, 62, side * 15.2, 0, 49, M_GLASS, 0.02))
    for k in range(-1, 2):
        objs.append(box(f'me_glass_mull_{k}', 0.12, 0.6, 62, k * 4.6, -14.5, 49, M_DARK, 0.0))
        objs.append(box(f'me_glass_bmull_{k}', 0.12, 0.6, 62, k * 4.6, 14.5, 49, M_DARK, 0.0))
    for side in (-1, 1):
        for k in range(5):
            objs.append(box(f'me_rib_{side}_{k}', 1.0, 0.5, 62, side * (10.5 + k * 0.0), -14.3, 49, M_STONE2, 0.0))
    # horizontal window bands on tower flanks
    for zi in range(22, 79, 4):
        for side in (-1, 1):
            objs.append(box(f'me_win_{side}_{zi}', 5.2, 0.45, 2.0, side * 11.0, -14.35, zi, M_GLASS2, 0.0))
    # podium window bands
    for zi in (4.5, 9.0, 13.5):
        for side in (-1, 1):
            objs.append(box(f'me_pwin_{side}_{zi}', 8.0, 0.45, 2.2, side * 23, -20.35, zi, M_GLASS2, 0.0))
    for zi in (4.5, 9.0, 13.5):
        for side in (-1, 1):
            objs.append(box(f'me_swin_{side}_{zi}', 0.45, 30, 2.2, side * 30.2, 0, zi, M_GLASS2, 0.0))
    # top frame: columns + beams, creating a hole
    for side in (-1, 1):
        objs.append(box(f'me_top_col_{side}', 6, 28, 27.45, side * 12, 0, 93.72, M_STONE, 0.06))
    objs.append(box('me_top_beam', 30, 28, 7.45, 0, 0, 103.72, M_STONE, 0.06))
    objs.append(box('me_bottom_beam', 30, 28, 4.0, 0, 0, 82.0, M_STONE, 0.06))
    # circular room inside hole
    objs.append(cyl('me_disc', 7.2, 4.0, 0, 0, 91.5, M_GLASS, axis='Y', verts=48))
    objs.append(torus('me_disc_rim', 7.3, 0.35, 0, -2.2, 91.5, M_STONE2, axis='Y', major=48, minor=8))
    objs.append(cyl('me_disc_core', 3.2, 4.4, 0, 0, 91.5, M_DARK, axis='Y', verts=32))
    # top details
    objs.append(box('me_roof_slab', 30.5, 28.5, 0.3, 0, 0, 107.55, M_STONE2, 0.02))
    for side in (-1, 1):
        objs.append(box(f'me_roof_rail_{side}', 30.5, 0.15, 1.0, 0, side * 14.0, 108.0, M_STONE2, 0.0))
    objs.append(cyl('me_antenna', 0.12, 9, 6, 6, 112, M_DARK, verts=8))
    # side vertical fins
    for side in (-1, 1):
        for k in range(4):
            objs.append(box(f'me_fin_{side}_{k}', 1.2, 3.0, 18, side * 15.1, -10 + k * 6, 9, M_STONE2, 0.03))
    join_export('main_e', objs)

# ================================================================== TENGFEI
def build_tengfei():
    objs = []
    objs.append(cyl('tf_platform', 8.2, 1.1, 0, 0, 0.55, M_STONE2, verts=16))
    objs.append(cyl('tf_platform2', 6.0, 1.0, 0, 0, 1.5, M_STONE, verts=16))
    # tapered obelisk, 8 segments
    segs = 10
    z0, z1 = 2.0, 31.0
    for i in range(segs):
        t0 = i / segs; t1 = (i + 1) / segs
        w0 = 2.65 * (1 - t0) ** 0.82 + 0.52
        w1 = 2.65 * (1 - t1) ** 0.82 + 0.52
        zz0 = z0 + (z1 - z0) * t0
        zz1 = z0 + (z1 - z0) * t1
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=w0 * 1.414, radius2=w1 * 1.414, depth=zz1 - zz0, location=(0, 0, (zz0 + zz1) / 2))
        o = bpy.context.object
        o.name = f'tf_seg_{i}'
        o.rotation_euler = (0, 0, math.pi / 4)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
        assign(o, mat('tf_granite', (0.66, 0.45, 0.39), 0.0, 0.72))
        objs.append(o)
    # black disc emblem
    objs.append(cyl('tf_disc', 1.25, 0.35, 0, -1.85, 21.0, M_DARK, axis='Y', verts=40))
    objs.append(cyl('tf_disc_in', 1.0, 0.4, 0, -1.95, 21.0, mat('tf_disc_in', (0.16, 0.12, 0.10), 0.2, 0.5), axis='Y', verts=40))
    # statue base
    objs.append(box('tf_statue_base', 2.8, 2.8, 1.2, 0, -5.2, 0.6, M_STONE2, 0.04))
    objs.append(box('tf_statue_base2', 2.2, 2.2, 0.7, 0, -5.2, 1.55, M_STONE, 0.03))
    # stylized female figure holding books
    white = mat('marble_white', (0.90, 0.88, 0.82), 0.0, 0.55)
    objs.append(cyl('tf_dress', 1.05, 3.1, 0, -5.2, 3.4, white, r2=0.55, verts=24))
    objs.append(sphere('tf_torso', 0.62, 0, -5.2, 4.55, white, scale=(1.0, 0.75, 1.1)))
    objs.append(sphere('tf_head', 0.42, 0, -5.2, 5.35, white, scale=(0.92, 0.92, 1.08)))
    objs.append(cyl('tf_neck', 0.18, 0.35, 0, -5.2, 4.95, white, verts=12))
    # arms
    objs.append(cyl('tf_arm_l', 0.14, 1.35, -0.55, -5.35, 4.45, white, r2=0.10, axis='X', verts=10, rot_extra=0.5))
    objs.append(cyl('tf_arm_r', 0.14, 1.35, 0.55, -5.35, 4.45, white, r2=0.10, axis='X', verts=10, rot_extra=-0.5))
    # book
    objs.append(box('tf_book', 1.2, 0.55, 0.18, 0, -5.75, 4.05, white, 0.02, rot=(0.1, 0, 0)))
    # bird at top: body + wings
    objs.append(sphere('tf_bird_body', 0.55, 0, 0, 31.9, white, scale=(0.7, 1.5, 0.55)))
    objs.append(box('tf_wing_l', 1.9, 0.55, 0.12, -1.0, 0, 32.2, white, 0.03, rot=(0, 0.55, 0.35)))
    objs.append(box('tf_wing_r', 1.9, 0.55, 0.12, 1.0, 0, 32.2, white, 0.03, rot=(0, -0.55, -0.35)))
    objs.append(cyl('tf_bird_neck', 0.16, 1.2, 0, -0.6, 32.3, white, r2=0.10, verts=10, rot_extra=0.0))
    objs.append(sphere('tf_bird_head', 0.22, 0, -1.15, 32.9, white))
    join_export('tengfei', objs)

# ================================================================== YINSHUI
def build_yinshui():
    objs = []
    objs.append(box('ys_base', 4.4, 4.4, 1.0, 0, 0, 0.5, M_STONE2, 0.05))
    objs.append(box('ys_base2', 3.4, 3.4, 0.7, 0, 0, 1.35, M_STONE, 0.04))
    # anvil
    objs.append(box('ys_anvil', 2.2, 1.1, 0.75, 0, 0, 2.2, M_BRONZE, 0.06))
    objs.append(box('ys_anvil_top', 2.5, 1.3, 0.18, 0, 0, 2.65, M_BRONZE2, 0.03))
    objs.append(cyl('ys_horn', 0.28, 1.0, 1.35, 0, 2.2, M_BRONZE2, r2=0.08, axis='X', verts=12))
    # gear
    objs.append(torus('ys_gear', 1.0, 0.16, 0, -0.2, 3.25, M_BRONZE2, axis='Y', major=28, minor=8))
    for i in range(12):
        a = i / 12 * math.pi * 2
        objs.append(box(f'ys_tooth_{i}', 0.28, 0.20, 0.30, math.cos(a) * 1.16, -0.2, 3.25 + math.sin(a) * 1.16, M_BRONZE2, 0.0, rot=(0, 0, a)))
    # books
    for i in range(3):
        objs.append(box(f'ys_book_{i}', 1.7 - i * 0.1, 0.5, 0.16, -1.35, 1.1, 1.85 + i * 0.18, M_BRONZE, 0.01, rot=(0, 0, 0.08 * i)))
    # hammer
    objs.append(cyl('ys_handle', 0.12, 2.2, 0.9, 1.1, 3.1, M_BRONZE, verts=10, rot_extra=0.0))
    objs.append(box('ys_head', 1.1, 0.45, 0.45, 0.9, 1.1, 4.2, M_BRONZE2, 0.04))
    join_export('yinshui', objs)

# ================================================================== QIAN STATUE
def build_qian():
    objs = []
    objs.append(box('q_base', 3.2, 3.2, 1.4, 0, 0, 0.7, M_STONE2, 0.05))
    objs.append(box('q_base2', 2.6, 2.6, 0.8, 0, 0, 1.8, M_STONE, 0.04))
    bronze = mat('qian_bronze', (0.16, 0.11, 0.06), 0.8, 0.35)
    # bust shoulders / chest
    objs.append(sphere('q_shoulders', 1.0, 0, 0, 2.9, bronze, scale=(1.25, 0.7, 0.65)))
    objs.append(box('q_chest', 1.5, 0.9, 1.0, 0, 0, 3.0, bronze, 0.08))
    objs.append(cyl('q_neck', 0.24, 0.4, 0, 0, 3.75, bronze, verts=16))
    objs.append(sphere('q_head', 0.46, 0, 0, 4.2, bronze, scale=(0.92, 0.92, 1.1)))
    objs.append(box('q_nose', 0.14, 0.25, 0.16, 0, -0.42, 4.18, bronze, 0.02))
    # collar
    objs.append(box('q_collar', 1.35, 0.9, 0.15, 0, 0, 3.55, bronze, 0.02))
    join_export('qian_statue', objs)

# ================================================================== NANYANG GATE
def build_nanyang():
    objs = []
    stone = mat('nanyang_stone', (0.55, 0.53, 0.47), 0.0, 0.85)
    for side in (-1, 1):
        objs.append(box(f'ny_pier_{side}', 1.3, 1.3, 6.2, side * 4.6, 0, 3.1, stone, 0.06))
        objs.append(box(f'ny_cap_{side}', 1.7, 1.7, 0.35, side * 4.6, 0, 6.35, M_STONE2, 0.03))
    objs.append(box('ny_beam', 10.5, 1.2, 1.0, 0, 0, 6.5, stone, 0.05))
    objs.append(box('ny_plaque', 3.4, 0.18, 1.2, 0, -0.7, 6.5, M_STONE2, 0.02))
    # small tiled roof
    objs.append(box('ny_roof', 11.5, 2.0, 0.35, 0, 0, 7.2, M_DARK, 0.02))
    for side in (-1, 1):
        objs.append(box(f'ny_eave_{side}', 2.0, 2.0, 0.3, side * 5.3, 0, 7.45, M_DARK, 0.02, rot=(0, side * 0.25, 0)))
    join_export('nanyang_gate', objs)

# ================================================================== FOUR INVENTIONS
def build_inventions():
    plinth = M_STONE2
    bronze = M_BRONZE2
    # 0 printing
    objs = [box('inv0_plinth', 6, 6, 1.2, 0, 0, 0.6, plinth, 0.05)]
    objs.append(box('inv0_block', 3.2, 2.5, 1.8, 0, 0, 2.1, bronze, 0.06))
    for ix in range(7):
        for iz in range(5):
            objs.append(box(f'inv0_ch_{ix}_{iz}', 0.28, 0.28, 0.16, -1.2 + ix * 0.4, -0.9 + iz * 0.45, 3.05, M_BRONZE, 0.01))
    join_export('invention_print', objs)
    # 1 paper
    objs = [box('inv1_plinth', 6, 6, 1.2, 0, 0, 0.6, plinth, 0.05)]
    for i in range(5):
        objs.append(box(f'inv1_sheet_{i}', 3.4 - i * 0.1, 2.8 - i * 0.1, 0.12, 0, 0, 1.4 + i * 0.14, bronze, 0.01, rot=(0, 0, 0.04 * i)))
    objs.append(cyl('inv1_roll', 0.45, 2.6, 1.6, 0, 1.6, bronze, axis='Y', verts=20))
    join_export('invention_paper', objs)
    # 2 compass
    objs = [box('inv2_plinth', 6, 6, 1.2, 0, 0, 0.6, plinth, 0.05)]
    objs.append(torus('inv2_ring', 2.1, 0.28, 0, 0, 2.2, bronze, axis='Z', major=40, minor=10))
    objs.append(cyl('inv2_ring2', 2.4, 0.25, 0, 0, 1.9, bronze, verts=40))
    objs.append(box('inv2_needle', 3.8, 0.22, 0.16, 0, 0, 2.55, M_BRONZE, 0.02, rot=(0, 0, 0.55)))
    objs.append(sphere('inv2_hub', 0.35, 0, 0, 2.55, bronze))
    join_export('invention_compass', objs)
    # 3 powder
    objs = [box('inv3_plinth', 6, 6, 1.2, 0, 0, 0.6, plinth, 0.05)]
    objs.append(sphere('inv3_sphere', 1.5, 0, 0, 2.8, bronze, seg=28, ring=18))
    for i in range(9):
        a = i / 9 * math.pi * 2
        objs.append(cyl(f'inv3_flame_{i}', 0.32, 1.8, math.cos(a) * 1.4, math.sin(a) * 1.4, 3.9, M_BRONZE, r2=0.02, verts=8, rot_extra=0))
    join_export('invention_powder', objs)

# ------------------------------------------------------------------ run
random.seed(3)
build_gate()
build_library()
build_main_e()
build_tengfei()
build_yinshui()
build_qian()
build_nanyang()
build_inventions()
print('ALL DONE')
