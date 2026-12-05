"""Stage 2 — stadium source refinements, written into the Blender scene (not Three.js):
   * exterior sign IACOVONE STADIUM as a separate asset (geometry baked from the verified runtime fit, three.js Y-up -> Blender Z-up)
   * player tunnel + corner flags (replace the runtime-built ones)
   * secondary truss depth under the roof canopy + floodlight gantries (PLACEHOLDER evidence, flagged in custom properties)
   * the old white mirrored lettering (URB_brand_*) and the featureless tunnel box are archived (not exported)."""
import bpy, bmesh, json, math, os
from mathutils import Vector, Color, Matrix
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); HERE=os.path.dirname(os.path.abspath(__file__))
P=ROOT+'/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
root=bpy.data.collections['IACOVONE']
def mk(name,parent=root):
    c=bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if c.name not in [x.name for x in parent.children]: parent.children.link(c)
    return c
def lin(h):
    f=lambda c:(c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4)
    v=int(h,16); return (f(((v>>16)&255)/255),f(((v>>8)&255)/255),f((v&255)/255))
def mat(name,hexs,rough=0.6,metal=0.0,emit=None,emit_strength=0.0):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; c=lin(hexs)
    b.inputs['Base Color'].default_value=(c[0],c[1],c[2],1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit:
        e=lin(emit); b.inputs['Emission Color'].default_value=(e[0],e[1],e[2],1); b.inputs['Emission Strength'].default_value=emit_strength
    return m
def to_blender(x,y,z): return (x,-z,y)                      # three.js (Y up) -> Blender (Z up)
ARCHIVE=bpy.data.collections['ARCHIVE_NOT_EXPORTED']
def archive(o):
    for c in list(o.users_collection): c.objects.unlink(o)
    ARCHIVE.objects.link(o); o['archived']=True
report={}
# ---- 1. sign ---------------------------------------------------------------------------------------------------------------
for o in list(bpy.data.objects):
    if o.name.startswith('URB_brand_'): archive(o); report['old_sign_archived']=o.name
if 'ARCH_player_tunnel_void' in bpy.data.objects: archive(bpy.data.objects['ARCH_player_tunnel_void']); report['tunnel_void_archived']=True
dump=json.load(open(HERE+'/sign_world_three.json'))[0]
# V6 orientation fix: the sign was baked on the +z (east) façade; the sources put it on the Tribuna Ovest side (RaiNews/ANSA 09.10.2026), i.e. -z.
# The plan of the stadium is symmetric under a 180° turn about the vertical axis, so the baked letters are rotated (x,z)->(-x,-z): a proper rotation, the text still reads correctly from outside.
SIGN_SIDE='west'
pos=dump['pos']; rot=(-1.0,-1.0) if SIGN_SIDE=='west' else (1.0,1.0)
verts=[to_blender(pos[i]*rot[0],pos[i+1],pos[i+2]*rot[1]) for i in range(0,len(pos),3)]
faces=[(i,i+1,i+2) for i in range(0,len(verts),3)]
me=bpy.data.meshes.new('SIGN_IACOVONE_STADIUM'); me.from_pydata(verts,[],faces); me.update()
for p in me.polygons: p.use_smooth=True
if hasattr(bpy.ops.object,'shade_auto_smooth'): pass
ob=bpy.data.objects.new('SIGN_IACOVONE_STADIUM',me); BR=mk('BRANDING_SIGN'); BR.objects.link(ob)
me.materials.append(mat('M_SignBlue','1A4BD0',0.4,0.12))
ob['text']='IACOVONE STADIUM'; ob['side']=SIGN_SIDE; ob['evidence']='SIDE verified (commissioner announcement 09.10.2026: sign on the exterior façade, lit, Tribuna Ovest side; a planned work at that date); name, colour, size and exact placement are a PROPOSAL'; ob['glyphs']='original procedural, extruded + bevelled; no third-party font'
ob['source']='baked from src/signage.js fit on the measured façade profile (width 88.6 m, 10 deg tilt), then rotated 180 deg about the vertical axis to the west façade'
bpy.context.view_layer.objects.active=ob
for c in me.polygons: c.use_smooth=True
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
except Exception as e: report['smooth_by_angle']=str(e)
report['sign_tris']=len(faces)
# ---- helpers ---------------------------------------------------------------------------------------------------------------
def box_bm(bm,cx,cy,cz,sx,sy,sz,mi=0):
    r=bmesh.ops.create_cube(bm,size=1.0); 
    bmesh.ops.scale(bm,vec=(sx,sy,sz),verts=r['verts']); bmesh.ops.translate(bm,vec=(cx,cy,cz),verts=r['verts'])
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index=mi
def beam_bm(bm,p0,p1,w,mi=0):
    p0,p1=Vector(p0),Vector(p1); d=p1-p0; L=d.length
    if L<1e-6: return
    q=d.to_track_quat('Z','Y'); r=bmesh.ops.create_cube(bm,size=1.0)
    bmesh.ops.scale(bm,vec=(w,w,L),verts=r['verts'])
    bmesh.ops.rotate(bm,verts=r['verts'],cent=(0,0,0),matrix=q.to_matrix())
    bmesh.ops.translate(bm,vec=(p0+p1)/2,verts=r['verts'])
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index=mi
def make(name,bm,mats,coll,props):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob=bpy.data.objects.new(name,me); coll.objects.link(ob)
    for k,v in props.items(): ob[k]=v
    return ob
DET=mk('STADIUM_DETAILS'); STR=mk('STRUCTURE_V4')
# ---- 2. player tunnel (south side, pitch edge y=-33.9, mouth at y=-38; mirrors the runtime-built one it replaces) ----------------
M={'concrete':mat('TUN_concrete','C7C8C3',0.85),'floor':mat('TUN_floor','3B3F43',0.55),'wall':mat('TUN_wall','D7D8D4',0.85),'ceiling':mat('TUN_ceiling','A9ACAF',0.85),
   'blue':mat('TUN_blue','1D4FA8',0.5),'white':mat('TUN_white','F2F2EE',0.85),'red':mat('TUN_red','B3142B',0.5),
   'lamp':mat('TUN_lamp','FFF6E0',0.5,0,'FFF6E0',6.0),'glow':mat('TUN_far_end','E9C07D',0.9,0,'E9C07D',2.2)}
order=['concrete','floor','wall','ceiling','blue','white','red','lamp','glow']; ix={k:i for i,k in enumerate(order)}
bm=bmesh.new(); zM=38.0; depth=4.4
# V7 live review: the portal read as an oversized prefab (9.1 x 4.5 m with a 0.8 m blue lintel). Real player tunnels are 3-4.5 m wide and ~2.6 m clear
# (FIFA/UEFA stadium guidance: a clear opening about 2.5-3 m high; telescopic tunnels 3-4 m wide); they sit flush with the stand base. No photograph shows this
# tunnel, so size is a reasoned PLACEHOLDER: opening 4.2 x 2.7 m, slim portal frame, one thin club-colour band, nothing above the first-row sight line.
def tb(w,h,d,x,y,z,m): box_bm(bm,x,-z,y,w,d,h,ix[m])   # three (w,h,d at x,y,z) -> blender (x,-z,y), size (w, d, h)
W=4.2; H=2.7
tb(W,0.1,depth,0,0.08,zM+depth/2,'floor')
for s_ in (-1,1): tb(0.22,H,depth,s_*(W/2+0.11),H/2+0.08,zM+depth/2,'wall')
tb(W+0.66,0.2,depth,0,H+0.18,zM+depth/2,'ceiling')
for z in (zM+1.0,zM+2.2,zM+3.4): tb(2.6,0.04,0.2,0,H,z,'lamp')
tb(W,H,0.05,0,H/2+0.08,zM+depth-0.02,'glow')
for s_ in (-1,1): tb(0.34,H+0.5,0.45,s_*(W/2+0.4),(H+0.5)/2,zM-0.05,'concrete')
tb(W+1.14,0.26,0.47,0,H+0.44,zM-0.05,'blue'); tb(W+1.16,0.05,0.49,0,H+0.3,zM-0.05,'white')
make('DETAIL_player_tunnel',bm,[M[k] for k in order],DET,{'evidence':'PLACEHOLDER (position from the exported model, form invented)','replaces':'runtime stadium-details.js buildTunnel'})
# ---- corner flags -----------------------------------------------------------------------------------------------------------
bm=bmesh.new(); fm=[mat('FLAG_pole','F2F2EE',0.5),mat('FLAG_cloth','D6A414',0.8)]
for sx in (-1,1):
    for sy in (-1,1):
        x,y=sx*52.7,sy*33.9
        beam_bm(bm,(x,y,0),(x,y,1.55),0.04,0)
        a=[Vector((x,y,1.5)),Vector((x,y,1.15)),Vector((x-sx*0.42,y,1.32))]
        vs=[bm.verts.new(v) for v in a]
        f=bm.faces.new(vs); f.material_index=1; vs2=[bm.verts.new(v) for v in a]; g=bm.faces.new(vs2[::-1]); g.material_index=1
make('DETAIL_corner_flags',bm,fm,DET,{'evidence':'OBSERVED (standard pitch furniture), colour estimated'})
# ---- 3. secondary truss depth + floodlight gantries under the roof canopy (PLACEHOLDER) -----------------------------------------
def ring(name,zi):
    o=bpy.data.objects[name]; vs=sorted(o.data.vertices[:52],key=lambda v:0)  # first 52 vertices = lower loop, same parametrisation on both rings
    return [Vector((v.co.x,v.co.y,zi)) for v in o.data.vertices[:52]]
inner=ring('ROOF_inner_edge',30.2); outer=ring('ROOF_outer_fascia',22.9)
steel=mat('V4_truss_steel_secondary','8A9096',0.45,0.85); lamp_m=mat('V4_floodlight_lamp','F4F4F0',0.4,0,'FFF6E0',1.4); metal_dark=mat('V4_floodlight_frame','2B2F33',0.6,0.6)
bm=bmesh.new(); D=2.1; w=0.26; under=0.55
for i in range(len(inner)):
    a=outer[i]-Vector((0,0,under)); b=inner[i]-Vector((0,0,under))
    ad=a-Vector((0,0,0.9)); bd=b-Vector((0,0,D))
    beam_bm(bm,a,b,w); beam_bm(bm,ad,bd,w)                      # upper and lower chord
    beam_bm(bm,a,ad,w*0.8); beam_bm(bm,b,bd,w*0.8)             # end verticals
    n=4
    for k in range(n):                                          # Warren diagonals
        t0,t1=k/n,(k+1)/n
        p0=a.lerp(b,t0)-Vector((0,0,0)); p1=a.lerp(b,t1)
        q0=ad.lerp(bd,t0); q1=ad.lerp(bd,t1)
        if k%2==0: beam_bm(bm,p0,q1,w*0.55)
        else: beam_bm(bm,q0,p1,w*0.55)
for i in range(len(inner)):                                     # ring beams (inner and outer lower chords)
    j=(i+1)%len(inner)
    beam_bm(bm,inner[i]-Vector((0,0,D)),inner[j]-Vector((0,0,D)),w); beam_bm(bm,outer[i]-Vector((0,0,0.9)),outer[j]-Vector((0,0,0.9)),w)
make('TRUSS_V4_secondary_depth',bm,[steel],STR,{'evidence':'PLACEHOLDER (structural depth added from the visible lattice in public photos; not an official drawing)','chord_depth_m':D})
bm=bmesh.new(); N=16; step=len(inner)//N*1.0; cnt=0
for k in range(N):
    i=int(k*len(inner)/N); p=inner[i]; c=Vector((0,0,0)); inward=(c-Vector((p.x,p.y,0))).normalized()
    base=p-Vector((0,0,D*0.35)); tip=base+inward*1.8-Vector((0,0,1.0))
    beam_bm(bm,base,tip,0.18,1)
    box=tip+inward*0.55
    # lamp panel facing the pitch (a flat box tilted towards the centre)
    r=bmesh.ops.create_cube(bm,size=1.0); bmesh.ops.scale(bm,vec=(2.4,0.22,1.3),verts=r['verts'])
    rot=inward.to_track_quat('Y','Z').to_matrix(); bmesh.ops.rotate(bm,verts=r['verts'],cent=(0,0,0),matrix=rot)
    bmesh.ops.translate(bm,vec=box,verts=r['verts'])
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index=0
    cnt+=1
make('LIGHT_V4_floodlight_gantries',bm,[lamp_m,metal_dark],STR,{'evidence':'PLACEHOLDER (positions and count are a proposal; no photographic documentation of the real floodlights)','units':cnt})
report['truss_members']='bm'
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON'+json.dumps(report))
