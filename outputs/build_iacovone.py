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
    return mesh(name,verts,faces,material,col,mids)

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
