"""Estimated, low-poly forecourt planting and street furniture for hero cameras."""
import bpy
import math
import random

random.seed(1403)
collection = bpy.data.collections['STREET_FURNITURE']
vegetation = bpy.data.collections['VEGETATION']
leaf = bpy.data.materials['URB_leaf']
trunk = bpy.data.materials['URB_trunk']
metal = bpy.data.materials['URB_rail']

light = bpy.data.materials.get('URB_lamp_lens') or bpy.data.materials.new('URB_lamp_lens')
light.use_nodes = True
bsdf = light.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (.78, .85, .91, 1)
bsdf.inputs['Emission Color'].default_value = (.45, .62, .83, 1)
bsdf.inputs['Emission Strength'].default_value = .7

def cube(name, position, dimensions, material, target):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for old in list(obj.users_collection): old.objects.unlink(obj)
    target.objects.link(obj)
    obj.data.materials.append(material)
    obj['evidence'] = 'estimated'
    return obj

tree_count = 0
for side in (-1, 1):
    for i in range(12):
        x = -110 + i * 20
        if abs(x) < 14: continue  # main forecourt entrance
        y = (-106 - (i % 3) * .8) if side < 0 else (161 + (i % 3) * .8)
        height = 4.0 + (i % 4) * .2
        cube('URB_hero_tree_trunk_%s_%02d' % (side, i), (x, y, height / 2),
             (.48, .48, height), trunk, vegetation)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=2.7 + (i % 3) * .2,
                                               location=(x, y, height + 2.3))
        crown = bpy.context.object
        crown.name = 'URB_hero_tree_crown_%s_%02d' % (side, i)
        for old in list(crown.users_collection): old.objects.unlink(crown)
        vegetation.objects.link(crown)
        crown.data.materials.append(leaf)
        crown['evidence'] = 'estimated'
        tree_count += 1

bench_count = 0
for i, x in enumerate((-88, -61, -33, 33, 61, 88)):
    y = -101
    cube('URB_bench_seat_%02d' % i, (x, y, .48), (2.5, .65, .12), trunk, collection)
    cube('URB_bench_back_%02d' % i, (x, y + .33, .85), (2.5, .12, .75), trunk, collection)
    for dx in (-.9, .9):
        cube('URB_bench_leg_%02d_%s' % (i, dx), (x + dx, y, .23), (.10, .45, .46), metal, collection)
    bench_count += 1

lamp_count = 0
for side in (-1, 1):
    for i in range(9):
        x = -105 + i * 26
        y = -115 if side < 0 else 170
        cube('URB_promenade_lamp_pole_%s_%02d' % (side, i),
             (x, y, 3.4), (.12, .12, 6.8), metal, collection)
        cube('URB_promenade_lamp_head_%s_%02d' % (side, i),
             (x, y, 6.82), (.7, .7, .20), light, collection)
        lamp_count += 1

result = {'new_hero_trees': tree_count, 'benches': bench_count, 'promenade_lamps': lamp_count}
