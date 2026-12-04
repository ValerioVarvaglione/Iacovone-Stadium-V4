"""Stage 1b — geographic chirality correction of the urban context.
Finding (docs/SECTOR_ORIENTATION_AUDIT.md): the context inherited from V3 is the MIRROR IMAGE of the OSM map relative to the stadium frame
(model +X = geographic north, but model +Y = EAST in the old context, so the (X, Y, Z-up) frame was left-handed with respect to the world).
The compass names of the stands (+Z three.js = east) assume a right-handed world: north = +X, east = three +Z = Blender -Y, west = Blender +Y.
Fix: reflect every context object across the stadium's long axis (Blender y -> -y). The pitch stays the registration anchor (OSM main pitch centre = origin),
so Campo B (OSM way 85729793) keeps its exact offset from the pitch, now on the true east side.
Mirrors: CAMPO_B, ROADS, SIDEWALKS, PARKING, TERRAIN, URBAN_ACTIVE/*, ARCHIVE_NOT_EXPORTED/*. Never touches the stadium, sign, details or the V5.1 file.
Run: blender -b --python stage1b_geo_mirror.py   (operates on outputs/iacovone-v4-professional.blend, written by stage 1)"""
import bpy, os, json
from mathutils import Matrix
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')); P=ROOT+'/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
M=Matrix.Scale(-1,4,(0,1,0))                       # y -> -y
def gather(c,acc):
    for o in c.objects: acc.add(o)
    for ch in c.children: gather(ch,acc)
objs=set()
for cn in ('CAMPO_B','ROADS','SIDEWALKS','PARKING','TERRAIN','URBAN_ACTIVE','ARCHIVE_NOT_EXPORTED'):
    gather(bpy.data.collections[cn],objs)
# the two stadium-side archive objects (old sign, tunnel void) are not context
objs={o for o in objs if not (o.name.startswith('URB_brand_') or o.name=='ARCH_player_tunnel_void')}
done=0; flag=0
for o in sorted(objs,key=lambda x:x.name):
    if o.type!='MESH': continue
    assert o.parent is None and o.data.users==1, o.name
    me=o.data; me.transform(M@o.matrix_world); o.matrix_world=Matrix.Identity(4)
    me.flip_normals(); me.update(); done+=1
    o['geo_mirror']='v4.1: y->-y (chirality fix, OSM-registered)'

# ---- forecourt trim: the asphalt plaza (V5.1, +-123 x +-96 m) must not run under Campo B or under neighbouring buildings --------------------
import bmesh
fc=bpy.data.objects['ENV_asphalt_forecourt']; assert fc.parent is None
def footprint_cutter(ob, grow=2.0):
    """Convex footprint of a building grown by `grow` m, as a prism through the plaza slab (z -3..+3)."""
    ws=[ob.matrix_world@v.co for v in ob.data.vertices]
    cx=sum(w.x for w in ws)/len(ws); cy=sum(w.y for w in ws)/len(ws)
    bm=bmesh.new()
    for w in ws:
        dx,dy=w.x-cx,w.y-cy; L=max((dx*dx+dy*dy)**.5,1e-6)
        bm.verts.new((w.x+dx/L*grow,w.y+dy/L*grow,-3.0)); bm.verts.new((w.x+dx/L*grow,w.y+dy/L*grow,3.0))
    bmesh.ops.convex_hull(bm,input=bm.verts[:],use_existing_faces=False)
    me=bpy.data.meshes.new('cut'); bm.to_mesh(me); bm.free()
    return bpy.data.objects.new('cut',me)
cutters=[]
RECT=(-123.0,123.0,-96.0,96.0)
for c in ('BUILDINGS_ADJACENT','BUILDINGS_CONTEXT'):
    for ob in bpy.data.collections[c].objects:
        ws=[ob.matrix_world@v.co for v in ob.data.vertices]
        if max(w.x for w in ws)>RECT[0]-2 and min(w.x for w in ws)<RECT[1]+2 and max(w.y for w in ws)>RECT[2]-2 and min(w.y for w in ws)<RECT[3]+2:
            cutters.append(footprint_cutter(ob))
# Campo B: slab must stay >= 3 m clear of its perimeter fence (fence at |y| = 82.4 after the mirror)
campo=bpy.data.collections['CAMPO_B'].objects; cb=[o.matrix_world@v.co for o in campo for v in o.data.vertices]
cb_y=max(w.y for w in cb); cb_x0=min(w.x for w in cb)-3; cb_x1=max(w.x for w in cb)+3
bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.0)
for v in bm.verts: v.co=( (cb_x0 if v.co.x<0 else cb_x1), (cb_y+3 if v.co.y>0 else -400), (-3 if v.co.z<0 else 3) )
me=bpy.data.meshes.new('cutB'); bm.to_mesh(me); bm.free(); cutters.append(bpy.data.objects.new('cutB',me))
for o in cutters: bpy.context.scene.collection.objects.link(o)
before=len(fc.data.vertices)
bpy.ops.object.select_all(action='DESELECT')
for o in cutters:
    m=fc.modifiers.new('cut','BOOLEAN'); m.operation='DIFFERENCE'; m.solver='EXACT'; m.object=o
    bpy.context.view_layer.objects.active=fc; fc.select_set(True); bpy.ops.object.modifier_apply(modifier=m.name)
for o in cutters: bpy.data.objects.remove(o,do_unlink=True)
fc['geo_trim']='forecourt cut around %d building footprints (+2 m) and 3 m clear of the Campo B fence'%(len(cutters)-1)
rep_extra=dict(forecourt_verts=[before,len(fc.data.vertices)],forecourt_cutters=len(cutters))

# verification: bbox of Campo B turf (was x -91..16, y 82..152)
t=bpy.data.objects['URB_campoB_turf']; ws=[t.matrix_world@v.co for v in t.data.vertices]
rep=dict(**rep_extra,mirrored=done,turf_bbox=[[round(min(getattr(w,a) for w in ws),1) for a in 'xy'],[round(max(getattr(w,a) for w in ws),1) for a in 'xy']])
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON'+json.dumps(rep))
