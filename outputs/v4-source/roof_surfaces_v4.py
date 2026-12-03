"""Give urban roofs their own baked material, separate from wall atlases."""
import bpy
import math
import random

random.seed(1403)
N = 256
roof_materials = {}
for source_name, base in [('URB_gray', (.46, .45, .41)), ('URB_white', (.70, .69, .62))]:
    material = bpy.data.materials.new(source_name + '_roof')
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .88
    image = bpy.data.images.new('V4_baked_' + source_name + '_roof', width=N, height=N, alpha=True)
    pixels = []
    for y in range(N):
        for x in range(N):
            noise = math.sin(x * 91.73 + y * 18.21) * 157.35
            grain = (noise - math.floor(noise) - .5) * .065
            seam = -.045 if x % 48 < 2 or y % 64 < 2 else 0
            stain = math.sin(x / 23 + y / 37) * .018
            pixels.extend((*[max(.02, min(.95, c + grain + seam + stain)) for c in base], 1))
    image.pixels[:] = pixels
    image.pack()
    texture = material.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image = image
    texture.extension = 'REPEAT'
    material.node_tree.links.new(texture.outputs['Color'], bsdf.inputs['Base Color'])
    material['v4_texture_source'] = 'Original procedural baked roof membrane'
    roof_materials[source_name] = material

count = 0
for obj in bpy.data.objects:
    if obj.type != 'MESH' or not obj.name.startswith('URB_roof_'):
        continue
    source = obj.active_material.name
    if source not in roof_materials:
        continue
    obj.data.materials.clear()
    obj.data.materials.append(roof_materials[source])
    count += 1

result = {'roof_materials': len(roof_materials), 'urban_roofs_reassigned': count}
