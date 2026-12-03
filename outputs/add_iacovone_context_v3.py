"""V3 surroundings added to the existing V2 scene in 3D Jutsu.

All coordinates are editable estimates in metres. Only the existence and broad
placement of the adjacent sports field and urban fabric are visible in the two
supplied reference photographs; no survey coordinates are asserted.
"""
import bpy, math, random
from mathutils import Vector

S = dict(field_center=(162.0,-143.0), field_size=(112.0,66.0),
         context_length=660.0, context_width=540.0,
         stadium_forecourt=(246.0,192.0), camera_height=245.0)
root=bpy.data.collections['IACOVONE']
for level in ('HERO','MID','LOW'):
    name='Context_'+level
    if name not in bpy.data.collections:
        c=bpy.data.collections.new(name); root.children.link(c)

# One unit cube datablock per material: repeated masses share actual mesh data.
unit_vertices=[(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),
               (-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)]
unit_faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
meshes={}
def material(name,color,rough=.8):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color=(*color,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    return m
m_ground=material('CTX_ground',(.19,.21,.21))
m_road=material('CTX_road',(.115,.125,.13))
m_paving=material('CTX_paving',(.38,.39,.36))
m_field=material('CTX_field_green',(.035,.15,.07))
m_line=material('CTX_line',(.75,.77,.71))
m_fence=material('CTX_fence',(.12,.18,.19))
m_wall=material('CTX_wall_warm',(.44,.38,.32))
m_wall2=material('CTX_wall_pale',(.57,.56,.52))
m_wall3=material('CTX_wall_gray',(.38,.41,.42))
m_window=material('CTX_window',(.10,.15,.17),.36)
m_tree=material('CTX_tree_leaf',(.09,.18,.10))
m_trunk=material('CTX_tree_trunk',(.17,.13,.09))
m_mark=material('CTX_parking_mark',(.65,.66,.59))

def box(name,loc,size,mat,level='HERO',evidence='estimated'):
    key=mat.name
    if key not in meshes:
        me=bpy.data.meshes.new('CTX_unit_'+key)
        me.from_pydata(unit_vertices,[],unit_faces); me.update(); me.materials.append(mat)
        meshes[key]=me
    ob=bpy.data.objects.new(name,meshes[key])
    bpy.data.collections['Context_'+level].objects.link(ob)
    ob.location=loc; ob.scale=size
    ob['evidence']=evidence; ob['detail_level']=level
    return ob

def cylinder(name,loc,radius,depth,mat,level='MID',evidence='estimated',vertices=8):
    # A lightweight shared cylinder for repeated trees and fence posts.
    key=('cylinder',mat.name,vertices)
    if key not in meshes:
        vs=[]; fs=[]
        for z in (-.5,.5):
            for i in range(vertices):
                a=2*math.pi*i/vertices; vs.append((math.cos(a),math.sin(a),z))
        fs.append(tuple(reversed(range(vertices))))
        fs.append(tuple(range(vertices,2*vertices)))
        for i in range(vertices): fs.append((i,(i+1)%vertices,(i+1)%vertices+vertices,i+vertices))
        me=bpy.data.meshes.new('CTX_cylinder_'+mat.name)
        me.from_pydata(vs,[],fs); me.update(); me.materials.append(mat); meshes[key]=me
    ob=bpy.data.objects.new(name,meshes[key]); bpy.data.collections['Context_'+level].objects.link(ob)
    ob.location=loc; ob.scale=(radius,radius,depth)
    ob['evidence']=evidence; ob['detail_level']=level
    return ob

# HERO: the adjacent sports enclosure is visible on the near/right side of the
# daylight photograph. Its exact dimensions, sports markings and offset are inferred.
box('CTX_HERO_terrain',(0,0,-.78),(S['context_length'],S['context_width'],.2),m_ground,'HERO','estimated')
fx,fy=S['field_center']; fl,fw=S['field_size']
box('CTX_HERO_sports_base',(fx,fy,-.45),(fl+8,fw+8,.40),m_road,'HERO','verified')
box('CTX_HERO_sports_turf',(fx,fy,-.235),(fl,fw,.035),m_field,'HERO','verified')
for sign in (-1,1):
    box('CTX_HERO_sports_touchline_'+str(sign),(fx,fy+sign*(fw/2-1),-.205),(fl-2,.12,.015),m_line,'HERO','estimated')
    box('CTX_HERO_sports_endline_'+str(sign),(fx+sign*(fl/2-1),fy,-.205),(.12,fw-2,.015),m_line,'HERO','estimated')
box('CTX_HERO_sports_midline',(fx,fy,-.205),(.12,fw-2,.015),m_line,'HERO','estimated')
for sign in (-1,1):
    box('CTX_HERO_sports_goal_'+str(sign),(fx+sign*(fl/2-3),fy,-.17),(.12,7,.1),m_line,'HERO','placeholder')
for x in (fx-fl/2-3,fx+fl/2+3):
    box('CTX_HERO_fence_long_'+str(round(x)),(x,fy,1.15),(.10,fw+8,2.7),m_fence,'HERO','estimated')
for y in (fy-fw/2-4,fy+fw/2+4):
    box('CTX_HERO_fence_end_'+str(round(y)),(fx,y,1.15),(fl+6,.10,2.7),m_fence,'HERO','estimated')
for x in range(int(fx-fl/2-3),int(fx+fl/2+4),15):
    for y in (fy-fw/2-4,fy+fw/2+4):
        cylinder('CTX_HERO_fence_post_%s_%s'%(x,int(y)),(x,y,1.15),.08,2.8,m_fence,'HERO','estimated',6)

# Immediate paved forecourt, main approaches and gate canopies. Their functions
# are inferred; the reference supports only open space and access around the base.
for name,loc,size in [
    ('west_access',(-126,-2,-.43),(8,76,.12)),
    ('south_access',(0,-103,-.43),(90,13,.12)),
    ('east_access',(130,18,-.43),(11,70,.12)),
    ('field_link',(121,-110,-.43),(21,30,.12))]:
    box('CTX_HERO_path_'+name,loc,size,m_paving,'HERO','estimated')
for x in (-50,45):
    box('CTX_HERO_gate_canopy_'+str(x),(x,-101,2.3),(16,5,.32),m_wall2,'HERO','placeholder')
    for xx in (x-6,x+6): cylinder('CTX_HERO_gate_post_'+str(xx),(xx,-101,.75),.18,3,m_fence,'HERO','placeholder')

# MID: roads, parking and apartments closest to the stadium. Placement and
# heights are estimates from the aerial photos, with no claim of footprints.
for name,loc,size in [
    ('south_road',(0,-224,-.54),(480,19,.14)),
    ('west_road',(-232,0,-.54),(18,430,.14)),
    ('north_road',(0,205,-.54),(480,19,.14)),
    ('east_road',(263,0,-.54),(16,390,.14))]:
    box('CTX_MID_'+name,loc,size,m_road,'MID','estimated')
for name,loc,size,mat in [
    ('southwest_apartments',(-160,-168,11),(72,22,22),m_wall2),
    ('south_apartments',(-58,-178,10),(58,24,20),m_wall),
    ('west_block',(-169,-72,9),(38,45,18),m_wall),
    ('west_north_block',(-175,84,11),(41,53,22),m_wall2),
    ('northwest_block',(-115,162,12),(62,32,24),m_wall),
    ('north_center_block',(-18,155,10),(54,31,20),m_wall2),
    ('northeast_block',(83,166,9),(44,35,18),m_wall3),
    ('east_block',(163,108,8),(33,68,16),m_wall2),
    ('far_east_block',(222,72,8),(34,48,16),m_wall3)]:
    bx,by,bz=loc; sx,sy,sz=size
    box('CTX_MID_building_'+name,loc,size,mat,'MID','estimated')
    # Two horizontal window ribbons add scale without individual windows.
    for j in (0,1):
        box('CTX_MID_windows_'+name+'_'+str(j),(bx,by-sy/2-.04,bz-sz*.19+j*sz*.29),(sx*.80,.08,.56),m_window,'MID','estimated')
for x in (-150,-135,-120,-105,-90,-75,-60):
    box('CTX_MID_parking_mark_'+str(x),(x,-129,-.45),(.12,9,.015),m_mark,'MID','placeholder')

# Shared tree meshes; these remain spaced along roads, not over the sports pitch.
for i,(x,y) in enumerate([(-212,-115),(-212,-85),(-210,-25),(-210,35),(-210,120),
                         (-125,-218),(-85,-218),(-38,-216),(20,-216),(67,-216),
                         (120,197),(160,195),(210,190),(247,135),(250,22)]):
    cylinder('CTX_MID_tree_trunk_%02d'%i,(x,y,2.2),.34,4.7,m_trunk,'MID','estimated',6)
    cylinder('CTX_MID_tree_crown_%02d'%i,(x,y,6.1),3.0,5.6,m_tree,'MID','estimated',8)

# LOW: an intentionally sparse city silhouette. These are placeholders, not
# identifiable buildings. Mesh/material reuse and viewer LOD keep cost bounded.
random.seed(1403)
for i in range(24):
    x=-285+(i%12)*49
    y=255+(i//12)*31
    h=10+((i*7)%7)*4
    box('CTX_LOW_city_%02d'%i,(x,y,h/2-.5),(24+((i*3)%4)*5,19+((i*5)%3)*5,h),
        (m_wall,m_wall2,m_wall3)[i%3],'LOW','placeholder')

# Cameras supplement, rather than replace, the V2 reference cameras.
def camera(name,loc,target,lens):
    data=bpy.data.cameras.new(name); ob=bpy.data.objects.new(name,data)
    bpy.data.collections['Cameras'].objects.link(ob)
    ob.location=loc; ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    data.lens=lens; ob['evidence']='estimated'; return ob
camera('CAM_context_field',(345,-425,S['camera_height']),(65,-65,0),35)
camera('CAM_context_urban',(-110,-330,175),(0,60,0),37)
bpy.context.scene.camera=bpy.data.objects['CAM_context_field']
bpy.context.scene['IACOVONE_context_parameters_m']=str(S)
result={'context_objects':sum(1 for o in bpy.data.objects if o.name.startswith('CTX_')),
        'hero':len(bpy.data.collections['Context_HERO'].objects),
        'mid':len(bpy.data.collections['Context_MID'].objects),
        'low':len(bpy.data.collections['Context_LOW'].objects),
        'field_center':S['field_center'],'field_size':S['field_size'],
        'cameras':['CAM_context_field','CAM_context_urban']}
