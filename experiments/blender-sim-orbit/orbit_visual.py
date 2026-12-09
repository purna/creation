"""Visual PoC: Blender 5 Simulation Nodes drive an Earth-orbit animation.

Same validated sim-zone math as simnodes_poc.py (population + orbit checks),
plus: the planet is a real mesh whose vertices are rotated by the simulation
state each frame, rendered headless (Workbench, transparent background).

Ground truth from src/model.ts:
  population: p = 30; repeat 80x: p += r*p*(1-p/K)
  orbit:      v = 29.7847 * sqrt(a / b)   -> Earth period ~365.25 d at 1 AU
"""
import math
import os

import bmesh
import bpy

K, RATE, P0, STEPS = 1000.0, 0.2, 30.0, 80
V_EARTH_FACTOR = 29.7847  # km/s, matches model.ts
AU_KM = 1.496e8
ORBIT_R = 0.1  # scene units per AU
OUT = '/tmp/orbit_frames'
DAYS = 365

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_end = DAYS  # sim zone only plays within the scene frame range
scene.world = bpy.data.worlds.new('W')  # Workbench renders nothing without a world
scene.world.use_nodes = True
bg = next(n for n in scene.world.node_tree.nodes if n.bl_idname == 'ShaderNodeBackground')
bg.inputs['Color'].default_value = (0.012, 0.02, 0.045, 1.0)  # deep space navy
scene.render.film_transparent = False


def make_sphere(name, radius, subdiv, color, location=(0, 0, 0), offset=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    if offset is not None:
        for v in bm.verts:
            v.co += __import__('mathutils').Vector(offset)
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new(name, mesh)
    ob.color = (*color, 1.0)
    ob.location = location
    bpy.context.collection.objects.link(ob)
    return ob


def make_ring(name, radius, tube, color):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    seg, ring = 128, 6
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(ring):
            b = 2 * math.pi * j / ring
            verts.append(bm.verts.new((
                (radius + tube * math.cos(b)) * math.cos(a),
                (radius + tube * math.cos(b)) * math.sin(a),
                tube * math.sin(b),
            )))
    for i in range(seg):
        i2 = (i + 1) % seg
        for j in range(ring):
            j2 = (j + 1) % ring
            bm.faces.new((verts[i * ring + j], verts[i2 * ring + j],
                          verts[i2 * ring + j2], verts[i * ring + j2]))
    bm.to_mesh(mesh)
    bm.free()
    ob = bpy.data.objects.new(name, mesh)
    ob.color = (*color, 1.0)
    bpy.context.collection.objects.link(ob)
    return ob


# --- planet: sim-zone driven mesh ---
# base mesh sits ON the orbit (r=ORBIT_R): sim-zone rotation around Z swings it around the sun
planet = make_sphere('Planet', 0.02, 2, (0.45, 0.72, 1.0), offset=(ORBIT_R, 0, 0))
mod = planet.modifiers.new('sim', 'NODES')
tree = bpy.data.node_groups.new('OrbitSim', 'GeometryNodeTree')
mod.node_group = tree
tree.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
tree.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')

n_in = tree.nodes.new('NodeGroupInput')
n_out = tree.nodes.new('NodeGroupOutput')
n_sim_in = tree.nodes.new('GeometryNodeSimulationInput')
n_sim_out = tree.nodes.new('GeometryNodeSimulationOutput')
n_sim_in.location = (-700, 0)
n_sim_out.location = (800, 0)
n_sim_out.state_items.new('FLOAT', name='p')
n_sim_out.state_items.new('FLOAT', name='theta')
n_sim_in.pair_with_output(n_sim_out)


def const(val, x, y):
    n = tree.nodes.new('ShaderNodeValue')
    n.outputs[0].default_value = val
    n.location = (x, y)
    return n.outputs[0]


def math_op(op, a=None, b=None, x=0, y=0, value_a=None, value_b=None):
    n = tree.nodes.new('ShaderNodeMath')
    n.operation = op
    n.location = (x, y)
    if a is not None:
        tree.links.new(a, n.inputs[0])
    else:
        n.inputs[0].default_value = value_a
    if b is not None:
        tree.links.new(b, n.inputs[1])
    elif value_b is not None:
        n.inputs[1].default_value = value_b
    return n.outputs[0]


# --- logistic state (validated against model.ts): p' = p + r*p*(1-p/K) ---
p_state = n_sim_in.outputs['p']
# seed: state starts at default 0 -> max(state, P0); logistic is monotonic here
p = math_op('MAXIMUM', p_state, None, -500, 200, value_b=P0)
p_r = math_op('MULTIPLY', p, None, -350, 250, value_b=RATE)
p_k = math_op('DIVIDE', p, None, -350, 150, value_b=K)
one_minus = math_op('SUBTRACT', None, p_k, -200, 180, value_a=1.0)
delta = math_op('MULTIPLY', p_r, one_minus, -50, 220)
p_next = math_op('ADD', p, delta, 100, 240)
tree.links.new(p_next, n_sim_out.inputs['p'])

# --- orbit velocity via math nodes: v = 29.7847 * sqrt(a/b), a=b=1 ---
ratio = math_op('DIVIDE', const(1.0, -500, -50), const(1.0, -500, -100), -350, -75)
v_sqrt = math_op('SQRT', ratio, None, -200, -75)
v_out = math_op('MULTIPLY', v_sqrt, None, -50, -75, value_b=V_EARTH_FACTOR)

# --- motion: omega = v*86400/AU rad per day; theta' = theta + omega ---
theta_state = n_sim_in.outputs['theta']
sec_per_day = math_op('MULTIPLY', v_out, None, 100, -75, value_b=86400.0)
omega = math_op('DIVIDE', sec_per_day, None, 250, -75, value_b=AU_KM)
theta_next = math_op('ADD', theta_state, omega, 400, -150)
tree.links.new(theta_next, n_sim_out.inputs['theta'])

# --- planet mesh: rotate base positions around Z by theta (absolute) ---
pos = tree.nodes.new('GeometryNodeInputPosition')
pos.location = (400, -300)
rot = tree.nodes.new('ShaderNodeVectorRotate')
rot.location = (550, -300)
tree.links.new(pos.outputs[0], rot.inputs['Vector'])
rot.inputs['Axis'].default_value = (0.0, 0.0, 1.0)
rot.inputs['Center'].default_value = (0.0, 0.0, 0.0)
tree.links.new(theta_next, rot.inputs['Angle'])
set_pos = tree.nodes.new('GeometryNodeSetPosition')
set_pos.location = (700, -200)
tree.links.new(n_in.outputs[0], set_pos.inputs['Geometry'])
tree.links.new(rot.outputs[0], set_pos.inputs['Position'])


def store_attr(name, value_out, x, y):
    n = tree.nodes.new('GeometryNodeStoreNamedAttribute')
    n.data_type = 'FLOAT'
    n.inputs['Name'].default_value = name
    n.location = (x, y)
    tree.links.new(value_out, n.inputs['Value'])
    return n


# inspection stores INSIDE the zone (downstream edits of zone output fail in 5.2)
store_p = store_attr('p', p_next, 850, 240)
store_theta = store_attr('theta', theta_next, 850, -150)
tree.links.new(set_pos.outputs[0], store_p.inputs['Geometry'])
tree.links.new(store_p.outputs[0], store_theta.inputs['Geometry'])
tree.links.new(store_theta.outputs[0], n_sim_out.inputs['Geometry'])
tree.links.new(n_sim_out.outputs[0], n_out.inputs[0])

# --- sun + orbit ring + camera ---
make_sphere('Sun', 0.03, 3, (1.0, 0.62, 0.18))
make_ring('OrbitRing', ORBIT_R, 0.0012, (0.45, 0.45, 0.52))

cam_data = bpy.data.cameras.new('Cam')
cam_data.lens = 50
cam = bpy.data.objects.new('Cam', cam_data)
bpy.context.collection.objects.link(cam)
cam.location = (0.0, -0.56, 0.32)
direction = __import__('mathutils').Vector((0, 0, 0)) - cam.location  # camera looks along -Z toward target
cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

# --- render settings: Workbench, transparent background ---
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'OBJECT'
scene.display.shading.show_cavity = True
scene.display.render_aa = 'FXAA'
scene.display.shading.background_type = 'WORLD'
scene.render.resolution_x = 480
scene.render.resolution_y = 270
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 50
scene.render.filepath = f'{OUT}/d'
os.makedirs(OUT, exist_ok=True)

# --- ground truth from model.ts ---
expect_p = P0
for _ in range(STEPS):
    expect_p += RATE * expect_p * (1.0 - expect_p / K)
expect_v = V_EARTH_FACTOR * math.sqrt(1.0 / 1.0)


def read_eval(attr, frame):
    scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = planet.evaluated_get(dg)
    return ev.data.attributes[attr].data[0].value


# run sim frames (also warms caches for rendering)
for f in range(1, DAYS + 1):
    scene.frame_set(f)

p_got = read_eval('p', STEPS)
theta_got = read_eval('theta', DAYS)
implied_period = DAYS / (theta_got / (2 * math.pi))
v_from_theta = theta_got * AU_KM / (86400.0 * DAYS)

print(f"[population] blender={p_got:.6f} ts={expect_p:.6f} diff={abs(p_got - expect_p):.2e}")
print(f"[orbit]      sim-motion-v={v_from_theta:.6f} km/s  ts={expect_v:.6f} km/s  implied period={implied_period:.2f} d (expect 365.25)")
ok = abs(p_got - expect_p) < 1e-4 and abs(v_from_theta - expect_v) < 1e-3
print('PASS' if ok else 'FAIL')
if not ok:
    raise SystemExit(1)

# --- render the whole frame range (Blender appends frame numbers) ---
scene.frame_start = 1
bpy.ops.render.render(animation=True)
print('RENDERED', DAYS)
