import bpy, math, random
from mathutils import Vector
random.seed(26)
N=128
for name in ('M_RoofPaleSilver.004','M_SatinSilver.004'):
    m=bpy.data.materials[name];bs=m.node_tree.nodes.get('Principled BSDF')
    base=bs.inputs['Base Color'].default_value[:3]
    im=bpy.data.images.new('V4_baked_'+name,width=N,height=N,alpha=True)
    px=[]
    for y in range(N):
        for x in range(N):
            g=(math.sin(y*17+x*3)*.018)+(math.sin(x*math.tau*11)*.021)
            rib=-.10 if name.startswith('M_Roof') and x%13<2 else 0
            px.extend((max(0,base[0]+g+rib),max(0,base[1]+g+rib),max(0,base[2]+g+rib),1))
    im.pixels[:]=px;im.pack()
    tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;tex.extension='REPEAT'
    m.node_tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    m['v4_texture_source']='Original procedural baked image'

col=bpy.data.collections['VEGETATION']
leaf=bpy.data.materials['URB_leaf'];trunk=bpy.data.materials['URB_trunk']
for i in range(38):
    x=-360+(i%19)*40;y=(-238 if i<19 else 242)+(i%3)*3
    if abs(x)<125 and y>0:continue
    bpy.ops.mesh.primitive_cylinder_add(vertices=7,radius=.32,depth=5.5,location=(x,y,2.7))
    ob=bpy.context.object;ob.name='URB_tree_trunk_%02d'%i
    for old in list(ob.users_collection):old.objects.unlink(ob)
    col.objects.link(ob);ob.data.materials.append(trunk);ob['evidence']='estimated'
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=3.0+((i*3)%4)*.3,location=(x,y,7.0))
    ob=bpy.context.object;ob.name='URB_tree_crown_%02d'%i
    for old in list(ob.users_collection):old.objects.unlink(ob)
    col.objects.link(ob);ob.data.materials.append(leaf);ob['evidence']='estimated'

brandcol=bpy.data.collections['BRANDING']
letters=bpy.data.curves.new('IACOVONE_STADIUM_CONCEPT','FONT');letters.body='IACOVONE STADIUM';letters.align_x='CENTER';letters.size=3.2;letters.extrude=.035
ob=bpy.data.objects.new('URB_brand_IACOVONE_STADIUM_CONCEPT',letters)
brandcol.objects.link(ob);ob.location=(0,-78,17);ob.rotation_euler=(math.radians(90),0,0)
ob['evidence']='concept';ob['configurable']=True
ob.data.materials.append(bpy.data.materials['URB_white'])
bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH')
result={'roof_textures':2,'tree_count':38,'branding':ob.name}
