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
# verification: bbox of Campo B turf (was x -91..16, y 82..152)
t=bpy.data.objects['URB_campoB_turf']; ws=[t.matrix_world@v.co for v in t.data.vertices]
rep=dict(mirrored=done,turf_bbox=[[round(min(getattr(w,a) for w in ws),1) for a in 'xy'],[round(max(getattr(w,a) for w in ws),1) for a in 'xy']])
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON'+json.dumps(rep))
