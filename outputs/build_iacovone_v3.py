import bpy, math, random
from mathutils import Vector

# Metres. Estimates for visual reconstruction, not surveyed dimensions.
P = dict(outer_length=190.0, outer_width=146.0, corner_radius=23.0,
         opening_length=151.0, opening_width=110.0, opening_radius=14.0,
         pitch_length=105.0, pitch_width=68.0, facade_base=9.0,
         eave_height=25.0, roof_inner_height=31.0, lower_rows=17,
         upper_rows=12, lower_rise=.39, upper_rise=.52)
random.seed(38)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
    if c.name != 'Collection': bpy.data.collections.remove(c)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=960; scene.render.resolution_y=600
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
root=bpy.data.collections.new('IACOVONE'); scene.collection.children.link(root)
cols={}
for name in ['Architecture','Roof','Facade','Structure','West_Stand','East_Stand','North_Stand','South_Stand','Seats','Aisles','Pitch','Lighting','Cameras']:
    c=bpy.data.collections.new(name); root.children.link(c); cols[name]=c

def mat(name, color, metallic=0, rough=.65, emission=None, alpha=1):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,alpha); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Alpha'].default_value=alpha
    if emission:
        bs.inputs['Emission Color'].default_value=(*emission[0],1)
        bs.inputs['Emission Strength'].default_value=emission[1]
    if alpha<1: m.surface_render_method='DITHERED'
    return m
silver=mat('M_SatinSilver',(.55,.64,.69),.76,.29)
roofmat=mat('M_RoofPaleSilver',(.58,.73,.81),.55,.37)
dark=mat('M_DarkSteel',(.055,.078,.09),.72,.39)
concrete=mat('M_Concrete',(.43,.45,.43),0,.87)
white=mat('M_AisleIvory',(.77,.73,.60),0,.79)
red=mat('M_SeatRosso',(.44,.035,.057),0,.72)
blue=mat('M_SeatBlu',(.035,.075,.22),0,.7)
maroon=mat('M_SeatBordeaux',(.25,.028,.045),0,.74)
grass=mat('M_Grass',(.075,.25,.055),0,.9)
grass2=mat('M_GrassStripe',(.095,.29,.069),0,.9)
line=mat('M_FieldLine',(.86,.88,.79),0,.9)
glow=mat('M_FacadeAccentBlue',(.04,.21,.65),.15,.3,((.04,.2,1.0),2.2))
glowred=mat('M_FacadeAccentRed',(.7,.025,.04),.1,.3,((1,.02,.025),2))

def mesh(name, verts, faces, material, col, mids=None):
    data=bpy.data.meshes.new(name); data.from_pydata(verts,[],faces); data.update()
    obj=bpy.data.objects.new(name,data); cols[col].objects.link(obj)
    if isinstance(material,list):
        for m in material: data.materials.append(m)
        if mids:
            for f,idx in zip(data.polygons,mids): f.material_index=idx
    else: data.materials.append(material)
    return obj

def rr(L,W,R,n=12):
    pts=[]
    for cx,cy,a0 in [(L/2-R,W/2-R,0),(-L/2+R,W/2-R,90),(-L/2+R,-W/2+R,180),(L/2-R,-W/2+R,270)]:
        # counterclockwise from east side to top side
        for j in range(n+1):
            a=math.radians(a0+j*90/n)
            pts.append((cx+R*math.cos(a),cy+R*math.sin(a)))
    return pts

def ring(name, profiles, material, col, mids=None):
    N=len(profiles[0]); verts=[(x,y,z) for prof in profiles for x,y,z in prof]
    faces=[]
    for k in range(len(profiles)-1):
        for i in range(N): faces.append((k*N+i,k*N+(i+1)%N,(k+1)*N+(i+1)%N,(k+1)*N+i))
    obj=mesh(name,verts,faces,material,col,mids)
    uv=obj.data.uv_layers.new(name='UV_Perimeter')
    for f,poly in enumerate(obj.data.polygons):
        k,i=divmod(f,N)
        coords=((i/N*8,k*2),((i+1)/N*8,k*2),((i+1)/N*8,(k+1)*2),(i/N*8,(k+1)*2))
        for loop_index,point in zip(poly.loop_indices,coords): uv.data[loop_index].uv=point
    return obj

def prof(L,W,R,z,n=12): return [(x,y,z) for x,y in rr(L,W,R,n)]

def cube(name,loc,scale,material,col):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for c in list(o.users_collection): c.objects.unlink(o)
    cols[col].objects.link(o); o.data.materials.append(material); return o

def beam(name,a,b,r,material,col,vertices=6):
    d=Vector(b)-Vector(a); mid=(Vector(a)+Vector(b))/2
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=r, depth=d.length, location=mid)
    o=bpy.context.object; o.name=name; o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    for c in list(o.users_collection): c.objects.unlink(o)
    cols[col].objects.link(o); o.data.materials.append(material)
    return o

# Pitch, aligned to the long axis.
cube('PITCH_base',(0,0,.03),(P['pitch_length']+5,P['pitch_width']+5,.12),grass,'Pitch')
for i in range(10):
    x=-P['pitch_length']/2+(i+.5)*P['pitch_length']/10
    cube('PITCH_mowing_%02d'%i,(x,0,.105),(P['pitch_length']/10,P['pitch_width'],.008),grass2 if i%2 else grass,'Pitch')
for sx in [-1,1]:
    cube('PITCH_touchline_%s'%sx,(0,sx*34,.119),(105,.12,.012),line,'Pitch')
    cube('PITCH_goalline_%s'%sx,(sx*52.5,0,.119),(.12,68,.012),line,'Pitch')
cube('PITCH_halfway',(0,0,.12),(.12,68,.012),line,'Pitch')
for sx in [-1,1]:
    x=sx*52.5
    beam('GOAL_crossbar_%s'%sx,(x,-3.66,2.44),(x,3.66,2.44),.045,line,'Pitch')
    for y in [-3.66,3.66]: beam('GOAL_post_%s_%s'%(sx,y),(x,y,.1),(x,y,2.44),.045,line,'Pitch')

# Distinct lower and upper seating bands. Corner contour follows the building.
for tier,count,startL,startW,startR,z0,rise,step,collection in [
    ('Lower',P['lower_rows'],119,81,12,1.7,P['lower_rise'],1.32,'Seats'),
    ('Upper',P['upper_rows'],158,118,18,11.8,P['upper_rise'],1.30,'Seats')]:
    for j in range(count):
        L=startL+2*j*step; W=startW+2*j*step; R=startR+j*.13; z=z0+j*rise
        inner=prof(L,W,R,z); outer=prof(L+2*step,W+2*step,R+.13,z+rise*.62)
        materials=[red,maroon,blue,white]
        mids=[]
        N=len(inner)
        for i in range(N):
            # Pale vertical aisles at regular angular spans; side-dependent red/blue blocks.
            side=i//13
            aisle=(i%13 in (0,1)) and (i//13)%2==0
            main=2 if side in (0,2) else (0 if (i+j//4)%4 else 1)
            mids.append(3 if aisle else main)
        ring('%s_ROW_%02d'%(tier,j),[inner,outer],materials,collection,mids)

# Structural rake and continuous concourse band.
ring('ARCH_lower_rake',[prof(117,79,12,1.0),prof(163,125,18,7.9)],concrete,'Architecture')
ring('ARCH_upper_rake',[prof(157,117,18,10.4),prof(186,142,22,16.9)],dark,'Architecture')
ring('ARCH_mid_concourse',[prof(154,114,17,10.7),prof(171,131,19,10.7)],white,'Architecture')
ring('ARCH_pitch_parapet',[prof(117,79,12,1.3),prof(118,80,12,2.1)],dark,'Architecture')

# Roof is one independent semantic collection. Its aperture remains open.
outer=prof(P['outer_length'],P['outer_width'],P['corner_radius'],P['eave_height'])
inner=prof(P['opening_length'],P['opening_width'],P['opening_radius'],P['roof_inner_height'])
ring('ROOF_perimeter_skin',[outer,inner],roofmat,'Roof')
ring('ROOF_outer_fascia',[prof(190,146,23,22.9),outer],dark,'Roof')
ring('ROOF_inner_edge',[prof(P['opening_length'],P['opening_width'],P['opening_radius'],30.2),inner],silver,'Roof')

# Smooth silver envelope with convex rounded corners and a recess below the roof.
ring('FACADE_continuous_metal',[
    prof(185,141,22,P['facade_base']),prof(191,147,23,15.2),
    prof(194,150,24,21),prof(190,146,23,25)],silver,'Facade')
ring('FACADE_dark_glazing',[prof(184,140,21,8.7),prof(185,141,22,12.4)],dark,'Facade')
ring('FACADE_base_plinth',[prof(189,145,22,6.6),prof(185,141,22,9.1)],concrete,'Facade')

# Explicit columns and diagonal bracing visible below the silver body.
perim=rr(185,141,22,12)
for i,(x,y) in enumerate(perim[::3]):
    beam('STRUCT_column_%02d'%i,(x,y,1.0),(x,y,10.3),.20,dark,'Structure')
for i in range(0,len(perim),3):
    a=perim[i]; b=perim[(i+3)%len(perim)]
    beam('STRUCT_brace_%02d'%i,(a[0],a[1],9.5),(b[0],b[1],5.2),.09,dark,'Structure')

# Triangulated inner-edge steel truss, visually prominent at night.
tr=rr(P['opening_length']+4,P['opening_width']+4,P['opening_radius']+1,12)
for i in range(len(tr)):
    a=tr[i]; b=tr[(i+1)%len(tr)]
    beam('TRUSS_top_%03d'%i,(a[0],a[1],31.2),(b[0],b[1],31.2),.095,silver,'Structure')
    beam('TRUSS_low_%03d'%i,(a[0],a[1],28.3),(b[0],b[1],28.3),.075,silver,'Structure')
    if i%2==0: beam('TRUSS_diag_%03d'%i,(a[0],a[1],28.3),(b[0],b[1],31.2),.055,silver,'Structure')
    else: beam('TRUSS_diag_%03d'%i,(a[0],a[1],31.2),(b[0],b[1],28.3),.055,silver,'Structure')
for i in range(0,len(tr),4):
    a=tr[i]; x,y=a
    o=Vector((x,y,31)); n=Vector((x,y,0)).normalized()
    b=o-n*20
    beam('TRUSS_radial_%02d'%i,o,b,.065,silver,'Structure')

def pointlight(name,loc,energy,color,radius=5):
    data=bpy.data.lights.new(name,'POINT'); data.energy=energy; data.color=color; data.shadow_soft_size=radius
    ob=bpy.data.objects.new(name,data); cols['Lighting'].objects.link(ob); ob.location=loc
    return ob
for i,(x,y) in enumerate(rr(190,146,23,6)[::3]):
    m=glow if i%4 else glowred
    cube('LIGHT_facade_strip_%02d'%i,(x*1.005,y*1.005,9.7),(1.6,1.6,.11),m,'Lighting')
    pointlight('LGT_facade_%02d'%i,(x*1.02,y*1.02,8.5),270,(.17,.35,1) if i%4 else (1,.08,.07),6)
for i,(x,y) in enumerate(rr(P['opening_length']+2,P['opening_width']+2,P['opening_radius']+1,6)[::3]):
    pointlight('LGT_bowl_%02d'%i,(x,y,30),700,(.85,.91,1),2)

world=bpy.data.worlds.new('DAY_world'); scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.42,.55,.72,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.55
sun=bpy.data.lights.new('LGT_day_sun','SUN'); sun.energy=2.3; sun.angle=.12
sunob=bpy.data.objects.new('LGT_day_sun',sun); cols['Lighting'].objects.link(sunob)
sunob.rotation_euler=(math.radians(24),math.radians(-18),math.radians(-28))
pointlight('LGT_day_fill',(60,-90,105),8000,(.72,.82,1),60)

def camera(name,location,target,lens):
    data=bpy.data.cameras.new(name); ob=bpy.data.objects.new(name,data); cols['Cameras'].objects.link(ob)
    ob.location=location; ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    data.lens=lens; return ob
camera('CAM_day_aerial',(236,-270,180),(0,0,9),43)
camera('CAM_night_elevated',(175,-320,75),(0,0,17),51)
camera('CAM_booking',(0,-205,185),(0,0,6),44)
camera('CAM_seat_west',(-70,-39,15),(0,0,1),36)
scene.camera=bpy.data.objects['CAM_day_aerial']
scene['IACOVONE_parameters_m']=str(P)
scene['roof_mode']='EXTERIOR_MODE'
result={'objects':len(bpy.data.objects),'roof_objects':len(cols['Roof'].objects),'parameters':P,'cameras':[o.name for o in cols['Cameras'].objects]}

# V2: retain the V1 stadium proportions, add restrained visible detail, and
# batch static truss members. These additions are inferred where the photos do
# not resolve a precise position.
P.update(asphalt_length=246.0, asphalt_width=192.0, tunnel_width=7.0,
         screen_width=10.0, screen_height=4.2, bench_length=7.0)
asphalt=mat('M_Asphalt',(.105,.115,.12),0,.92)
glass=mat('M_SmokedGlazing',(.085,.12,.15),.12,.21)
plastic_red=mat('M_SeatPlasticRed',(.43,.025,.042),0,.38)
plastic_blue=mat('M_SeatPlasticBlue',(.025,.065,.19),0,.38)
signage=mat('M_GenericSignage',(.16,.18,.19),.08,.43)
netting=mat('M_GoalNet',(.60,.66,.68),0,.85)

# Small original procedural normal texture, embedded for glTF portability.
normal_image=bpy.data.images.new('T_FineSurfaceNormal',width=64,height=64,alpha=True)
pixels=[]
for yy in range(64):
    for xx in range(64):
        n=math.sin(xx*12.9898+yy*78.233)*43758.5453
        v=(n-math.floor(n))-.5
        pixels.extend((.5+v*.055,.5-v*.04,.997,1.0))
normal_image.pixels=list(pixels)
normal_image.colorspace_settings.name='Non-Color'
normal_image.pack()
for material,strength in ((silver,.18),(roofmat,.12),(concrete,.32),(asphalt,.24),(red,.08),(blue,.08),(grass,.10),(grass2,.10)):
    nodes=material.node_tree.nodes; links=material.node_tree.links
    tex=nodes.new('ShaderNodeTexImage'); tex.image=normal_image; tex.extension='REPEAT'
    bump=nodes.new('ShaderNodeNormalMap'); bump.inputs['Strength'].default_value=strength
    links.new(tex.outputs['Color'],bump.inputs['Color'])
    links.new(bump.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])

cube('ENV_asphalt_forecourt',(0,0,-.48),(P['asphalt_length'],P['asphalt_width'],.45),asphalt,'Architecture')
ring('FACADE_glass_reveal',[prof(184.4,140.4,21.5,8.7),prof(184.4,140.4,21.5,10.4)],glass,'Facade')

# Dark recessed tunnel and two pitch-side benches. Placement is indicative.
cube('ARCH_player_tunnel_void',(0,-40.0,2.1),(P['tunnel_width'],3.2,3.8),dark,'Architecture')
for i,x in enumerate((-20.0,20.0)):
    cube('PITCH_bench_base_%d'%i,(x,-39.0,.62),(P['bench_length'],1.55,.65),concrete,'Pitch')
    cube('PITCH_bench_glazing_%d'%i,(x,-39.0,1.58),(P['bench_length'],1.25,1.2),glass,'Pitch')

# Screen and steel border on the inner roof edge; generic, unbranded.
cube('SIGN_screen_body',(0,56.2,26.8),(P['screen_width'],.32,P['screen_height']),signage,'Structure')
cube('SIGN_screen_face',(0,55.99,26.8),(P['screen_width']-.4,.04,P['screen_height']-.4),dark,'Structure')

# Thin perimeter railings at the concourse are batched as one named structure.
ring('ARCH_concourse_guard',[prof(170.5,130.5,19,10.8),prof(170.5,130.5,19,11.55)],silver,'Architecture')

# Wireframe goal nets. Sparse strands are sufficient for aerial silhouettes.
for sx in (-1,1):
    gx=sx*52.5
    for i in range(7):
        y=-3.66+i*7.32/6
        beam('GOAL_net_vertical_%s_%02d'%(sx,i),(gx,y,.15),(gx,y,2.44),.012,netting,'Pitch',vertices=4)
    for i in range(4):
        z=.15+i*2.29/3
        beam('GOAL_net_horizontal_%s_%02d'%(sx,i),(gx,-3.66,z),(gx,3.66,z),.012,netting,'Pitch',vertices=4)

# Punctual lamps in V1 duplicated viewer lighting and were expensive. Emissive
# facade strips remain; the viewer owns a small, profile-dependent light rig.
for ob in list(bpy.data.objects):
    if ob.type=='LIGHT' and (ob.name.startswith('LGT_facade_') or ob.name.startswith('LGT_bowl_')):
        bpy.data.objects.remove(ob,do_unlink=True)

# One static truss mesh avoids 169 separate draw calls, while the roof itself
# remains an independent, fadeable collection.
truss_members=[ob for ob in cols['Structure'].objects if ob.name.startswith('TRUSS_')]
bpy.ops.object.select_all(action='DESELECT')
for ob in truss_members: ob.select_set(True)
bpy.context.view_layer.objects.active=truss_members[0]
bpy.ops.object.join()
truss_members[0].name='TRUSS_static_batch'
bpy.ops.object.select_all(action='DESELECT')

scene.camera=bpy.data.objects['CAM_day_aerial']
scene['IACOVONE_parameters_m']=str(P)
result={'objects':len(bpy.data.objects),'truss_meshes':len([o for o in bpy.data.objects if o.name.startswith('TRUSS_')]),
        'lights':len([o for o in bpy.data.objects if o.type=='LIGHT']),'parameters':P}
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
