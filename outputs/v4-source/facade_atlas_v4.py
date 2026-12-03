"""Bake indicative, repeatable apartment facades into the existing V4 scene.

OSM supplies the building outlines. The facade design is explicitly estimated,
and the atlas keeps distant buildings lightweight in the GLB and web viewer.
"""
import bpy
import math
import random
from mathutils import Vector

random.seed(1403)
SIZE = 384
SCHEMES = {
    'URB_cream': ((.69, .65, .56), (.16, .22, .27), (.83, .80, .72)),
    'URB_sand': ((.62, .52, .43), (.13, .20, .25), (.78, .68, .55)),
    'URB_pearl': ((.76, .75, .70), (.17, .24, .28), (.89, .87, .80)),
    'URB_peach': ((.69, .52, .44), (.17, .20, .25), (.83, .67, .56)),
    'URB_gray': ((.48, .50, .48), (.15, .20, .22), (.66, .67, .63)),
    'URB_white': ((.83, .82, .76), (.17, .23, .27), (.94, .92, .85)),
}

def mix(a, b, t):
    return tuple(a[k] * (1 - t) + b[k] * t for k in range(3))

for material_name, (wall, glass, trim) in SCHEMES.items():
    material = bpy.data.materials[material_name]
    image = bpy.data.images.new('V4_facade_atlas_' + material_name, width=SIZE, height=SIZE, alpha=True)
    pixels = [0.0] * (SIZE * SIZE * 4)
    for y in range(SIZE):
        v = y / (SIZE - 1)
        for x in range(SIZE):
            u = x / (SIZE - 1)
            seed = math.sin(x * 12.9898 + y * 78.233) * 43758.5453
            grain = (seed - math.floor(seed) - .5) * .026
            # One window bay per 4.5 m, one level per 3.1 m.
            in_window = .20 < u < .79 and .20 < v < .79
            in_frame = .175 < u < .815 and .175 < v < .815
            in_sill = .13 < u < .87 and .13 < v < .18
            in_spandrel = v < .075 or v > .965
            in_mullion = .485 < u < .515 and .21 < v < .79
            if in_window:
                color = mix(glass, (.35, .43, .47), .18 + .14 * u + .08 * v)
                if u < .24 or v > .75:
                    color = mix(color, glass, .5)
                if in_mullion:
                    color = mix(color, trim, .78)
            elif in_frame or in_sill:
                color = trim
            elif in_spandrel:
                color = mix(wall, trim, .29)
            else:
                color = wall
            # Plaster grain, subtle downward weather streaks, and floor shadows.
            streak = .019 * math.sin(u * 55 + math.sin(v * 7) * .3) * max(0, .9 - v)
            shadow = -.07 if .81 < v < .84 else 0
            delta = grain + streak + shadow
            offset = (y * SIZE + x) * 4
            for k in range(3):
                pixels[offset + k] = max(.01, min(.99, color[k] + delta))
            pixels[offset + 3] = 1.0
    image.pixels[:] = pixels
    image.pack()
    image.file_format = 'PNG'
    nodes = material.node_tree.nodes
    texture = nodes.get('V4_BASE_COLOR') or nodes.new('ShaderNodeTexImage')
    texture.name = 'V4_BASE_COLOR'
    texture.image = image
    texture.extension = 'REPEAT'
    bsdf = nodes.get('Principled BSDF')
    material.node_tree.links.new(texture.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .79
    material['v4_texture_source'] = 'Original procedural facade atlas, indicative'

count = 0
for obj in bpy.data.objects:
    if obj.type != 'MESH' or not obj.name.startswith('URB_building_'):
        continue
    mesh = obj.data
    uv = mesh.uv_layers.active or mesh.uv_layers.new(name='V4_Facade_Bay_UV')
    for polygon in mesh.polygons:
        if abs(polygon.normal.z) > .5:
            # The top face has a blank wall-colour patch under optional roof mesh.
            for li in polygon.loop_indices:
                uv.data[li].uv = (.06, .48)
            continue
        first = mesh.vertices[mesh.loops[polygon.loop_start].vertex_index].co
        second = mesh.vertices[mesh.loops[polygon.loop_start + 1].vertex_index].co
        direction = Vector((second.x - first.x, second.y - first.y))
        if direction.length < .001:
            continue
        direction.normalize()
        for li in polygon.loop_indices:
            vertex = mesh.vertices[mesh.loops[li].vertex_index].co
            along = (Vector((vertex.x - first.x, vertex.y - first.y))).dot(direction)
            uv.data[li].uv = (along / 4.5, vertex.z / 3.1)
    count += 1

result = {'facade_atlases': len(SCHEMES), 'building_uv_reworked': count}
