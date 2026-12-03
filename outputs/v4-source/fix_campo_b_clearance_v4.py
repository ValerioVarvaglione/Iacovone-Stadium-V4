"""Move estimated planting and lamps clear of verified Campo B geometry."""
import bpy

moved = []
for obj in bpy.data.objects:
    if obj.name.startswith(('URB_hero_tree_trunk_1_', 'URB_hero_tree_crown_1_')):
        obj.location.y += 55
        moved.append(obj.name)
    elif obj.name.startswith(('URB_promenade_lamp_pole_1_', 'URB_promenade_lamp_head_1_')):
        obj.location.y += 55
        moved.append(obj.name)

field = bpy.data.objects['URB_campoB_turf']
field_max_y = max((field.matrix_world @ vertex.co).y for vertex in field.data.vertices)
min_positive_tree_y = min(obj.location.y for obj in bpy.data.objects if obj.name.startswith('URB_hero_tree_trunk_1_'))
result = {'moved_objects': len(moved), 'field_max_y': field_max_y,
          'min_positive_tree_y': min_positive_tree_y,
          'clearance_m': min_positive_tree_y - field_max_y}
