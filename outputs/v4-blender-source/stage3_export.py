import bpy, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
bpy.ops.wm.open_mainfile(filepath=os.environ.get('IAC_BLEND', ROOT+'/outputs/iacovone-v4-professional.blend'))      # V10: IAC_BLEND / IAC_GLB let a pilot export a copy
bpy.ops.export_scene.gltf(filepath=os.environ.get('IAC_GLB', ROOT+'/outputs/iacovone-v4-professional.glb'),export_format='GLB',export_cameras=False,export_lights=False,use_visible=True,export_extras=True,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
print('EXPORTED',sum(1 for o in bpy.context.view_layer.objects if o.visible_get()))
