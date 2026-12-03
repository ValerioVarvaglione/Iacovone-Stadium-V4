"""Original baked PBR textures for V4. Runs inside the 3D Jutsu bpy scene."""
import bpy, math, random

random.seed(4326)
MATS=[m for m in bpy.data.materials if m.name.startswith('URB_')]
N=128
def fract(v):return v-math.floor(v)
def tex_image(name,base,kind):
    im=bpy.data.images.new(name,width=N,height=N,alpha=True)
    px=[]
    for y in range(N):
        for x in range(N):
            u=x/N;v=y/N
            grain=fract(math.sin(x*12.9898+y*78.233)*43758.5453)-.5
            coarse=math.sin(u*math.tau*5+math.cos(v*math.tau*3))*.5+math.sin(v*math.tau*7)*.25
            if kind=='metal':delta=grain*.035+math.sin(u*math.tau*54)*.018
            elif kind=='roof':delta=grain*.025+(1 if x%13<2 else 0)*-.07
            elif kind=='asphalt':delta=grain*.18+coarse*.045
            elif kind=='grass':delta=grain*.10+coarse*.07+(1 if x%26<13 else -1)*.025
            else:delta=grain*.085+coarse*.055
            px.extend((max(0,min(1,base[0]+delta)),max(0,min(1,base[1]+delta)),max(0,min(1,base[2]+delta)),1))
    im.pixels[:]=px;im.pack()
    return im

normal=bpy.data.images.new('V4_baked_fine_normal',width=N,height=N,alpha=True)
normal.colorspace_settings.name='Non-Color'
np=[]
for y in range(N):
    for x in range(N):
        n=fract(math.sin(x*91.7+y*37.4)*1487.5)-.5
        np.extend((.5+n*.07,.5-n*.06,.998,1))
normal.pixels[:]=np;normal.pack()

assigned=[]
for material in MATS+[bpy.data.materials[n] for n in ('M_RoofPaleSilver','M_SatinSilver') if n in bpy.data.materials]:
    bs=material.node_tree.nodes.get('Principled BSDF')
    if bs is None:continue
    name=material.name
    if name in ('URB_glass','URB_rail','URB_fieldline'):continue
    color=bs.inputs['Base Color'].default_value[:3]
    kind='roof' if name=='M_RoofPaleSilver' else 'metal' if name=='M_SatinSilver' else 'asphalt' if 'asphalt' in name or 'parking' in name else 'grass' if 'field' in name or 'leaf' in name else 'plaster'
    im=tex_image('V4_baked_'+name,color,kind)
    node=material.node_tree.nodes.new('ShaderNodeTexImage');node.name='V4_BASE_COLOR';node.image=im;node.extension='REPEAT'
    material.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    bump=material.node_tree.nodes.new('ShaderNodeTexImage');bump.image=normal;bump.extension='REPEAT'
    nm=material.node_tree.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.22 if kind in ('metal','roof') else .38
    material.node_tree.links.new(bump.outputs['Color'],nm.inputs['Color'])
    material.node_tree.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
    material['v4_texture_source']='Original procedural baked image'
    assigned.append(name)

uv_count=0
for ob in bpy.data.objects:
    if ob.type!='MESH' or not (ob.name.startswith('URB_') or ob.name.startswith('ROOF_') or ob.name.startswith('FACADE_')):continue
    mesh=ob.data
    uv=mesh.uv_layers.active or mesh.uv_layers.new(name='V4_World_Metric_UV')
    if not uv:continue
    for poly in mesh.polygons:
        vertical=abs(poly.normal.z)<.55
        for li in poly.loop_indices:
            p=mesh.vertices[mesh.loops[li].vertex_index].co
            uv.data[li].uv=(p.x/7,p.z/7) if vertical else (p.x/7,p.y/7)
    uv_count+=1

result={'baked_materials':assigned,'uv_meshes':uv_count,'images':len(bpy.data.images)}
