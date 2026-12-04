"""Stage 1 — rebuild the urban context as complete logical building entities (body + roof + windows + balconies + rails + doors in ONE object).
Reads outputs/iacovone-v5-1.blend (untouched), writes outputs/iacovone-v4-professional.blend. Run: blender -b --python stage1_urban.py"""
import bpy, bmesh, json, math, re, collections, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
SRC=ROOT+'/outputs/iacovone-v5-1.blend'; DST=ROOT+'/outputs/iacovone-v4-professional.blend'
CFG=dict(exclusion_margin=3.0, adjacent_max=150.0, context_max=float(os.environ.get('CONTEXT_MAX','230')))
bpy.ops.wm.open_mainfile(filepath=SRC)
exec(open(os.path.dirname(os.path.abspath(__file__))+'/orphan_audit.py').read().split('# stadium hull')[0].split('import bpy')[1].split('\n',1)[1])  # hull/inside/dpoly helpers
def wxy(o,v): w=o.matrix_world@v; return (w.x,w.y,w.z)
pts=[]
for o in bpy.data.objects:
    if o.type=='MESH' and re.match(r'^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_)',o.name):
        for v in list(o.data.vertices)[::max(1,len(o.data.vertices)//500)]:
            w=wxy(o,v.co); pts.append((w[0],w[1]))
H=hull(pts)
def dist_to_hull(poly):
    if any(inside(poly,x,y) for x,y in H) or any(inside(H,x,y) for x,y in poly): return 0.0
    return min(dpoly(H,x,y) for x,y in poly)

# ---- 1. gather buildings and their batch islands --------------------------------------------------------------------------
bodies={}   # id -> dict(body,roof,poly)
for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM','BUILDINGS_FAR']:
    for o in bpy.data.collections[cn].objects:
        m=re.match(r'^URB_(building|roof)_(\d+)$',o.name)
        if m: bodies.setdefault(m.group(2),{})[m.group(1)]=o
for k,b in bodies.items():
    ws=[wxy(b['building'],v.co) for v in b['building'].data.vertices]
    b['poly']=hull([(w[0],w[1]) for w in ws]); b['zmax']=max(w[2] for w in ws)
    b['dist']=dist_to_hull(b['poly']); b['islands']=[]
polys=[(k,b['poly']) for k,b in bodies.items()]
unassigned=[]
batches=[o for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM'] for o in bpy.data.collections[cn].objects if o.name.startswith('URB_BATCH_')]
for o in batches:
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    uv=bm.loops.layers.uv.active
    seen=set(); verts_seen={}
    for f in bm.faces:
        pass
    # islands = connected vertex components
    comp_of={}; comps=[]
    for v in bm.verts:
        if v.index in comp_of: continue
        cid=len(comps); stack=[v]; comp_of[v.index]=cid; members=[]
        while stack:
            a=stack.pop(); members.append(a)
            for e in a.link_edges:
                n=e.other_vert(a)
                if n.index not in comp_of: comp_of[n.index]=cid; stack.append(n)
        comps.append(members)
    # faces by component
    faces_by=collections.defaultdict(list)
    for f in bm.faces: faces_by[comp_of[f.verts[0].index]].append(f)
    for cid,members in enumerate(comps):
        ws=[wxy(o,x.co) for x in members]; cx=sum(w[0] for w in ws)/len(ws); cy=sum(w[1] for w in ws)/len(ws)
        best=min(((dpoly(poly,cx,cy),k) for k,poly in polys))
        if best[0]>2.5: unassigned.append((o.name,round(cx,1),round(cy,1))); continue
        rec=[]
        for f in faces_by[cid]:
            rec.append(( [tuple(wxy(o,v.co)) for v in f.verts], [tuple(l[uv].uv) for l in f.loops] if uv else None, o.data.materials[f.material_index].name if f.material_index<len(o.data.materials) and o.data.materials[f.material_index] else None, f.smooth))
        bodies[best[1]]['islands'].append((o.name.split('URB_')[-1],rec))
    bm.free()

# ---- 2. classify -----------------------------------------------------------------------------------------------------------
def zone(b):
    d=b['dist']
    if d<CFG['exclusion_margin']: return 'OBSOLETE'
    if d<=CFG['adjacent_max']: return 'ADJACENT'
    if d<=CFG['context_max']: return 'CONTEXT'
    return 'ARCHIVE'
for b in bodies.values(): b['zone']=zone(b)

# ---- 3. collections --------------------------------------------------------------------------------------------------------
root=bpy.data.collections['IACOVONE']
def mk(name,parent=root):
    c=bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if c.name not in [x.name for x in parent.children]: parent.children.link(c)
    return c
URB=mk('URBAN_ACTIVE'); ADJ=mk('BUILDINGS_ADJACENT',URB); CTX=mk('BUILDINGS_CONTEXT',URB)
ARCH=mk('ARCHIVE_NOT_EXPORTED'); A_OLD=mk('ARCHIVE_OBSOLETE_2016_ANNEXES',ARCH); A_OUT=mk('ARCHIVE_OUTSIDE_ACTIVE_RING',ARCH)
A_VEG=mk('ARCHIVE_VEGETATION_UNVERIFIED',ARCH); A_FUR=mk('ARCHIVE_STREET_FURNITURE_UNVERIFIED',ARCH)
target={'ADJACENT':ADJ,'CONTEXT':CTX,'OBSOLETE':A_OLD,'ARCHIVE':A_OUT}
matcache={m.name:m for m in bpy.data.materials}
created=collections.Counter(); parts=collections.Counter()
for k,b in sorted(bodies.items()):
    bm=bmesh.new(); mats=[]; 
    def slot(name):
        if name not in mats: mats.append(name)
        return mats.index(name)
    def add_src(obj):
        if obj is None: return
        src=bmesh.new(); src.from_mesh(obj.data); uv=src.loops.layers.uv.active; duv=bm.loops.layers.uv.verify()
        for f in src.faces:
            nv=[bm.verts.new(obj.matrix_world@v.co) for v in f.verts]
            try: nf=bm.faces.new(nv)
            except ValueError: continue
            mi=f.material_index; nf.material_index=slot(obj.data.materials[mi].name if mi<len(obj.data.materials) and obj.data.materials[mi] else 'URB_white'); nf.smooth=f.smooth
            if uv: 
                for l,sl in zip(nf.loops,f.loops): l[duv].uv=sl[uv].uv
        src.free()
    add_src(b.get('building')); parts['body']+=1; add_src(b.get('roof')); parts['roof']+=1 if b.get('roof') else 0
    for kind,recs in b['islands']:
        duv=bm.loops.layers.uv.verify()
        for vs,uvs,mname,smooth in recs:
            nv=[bm.verts.new(p) for p in vs]
            try: nf=bm.faces.new(nv)
            except ValueError: continue
            nf.material_index=slot(mname or 'URB_glass'); nf.smooth=smooth
            if uvs:
                for l,u in zip(nf.loops,uvs): l[duv].uv=u
        parts[kind]+=len(recs)
    me=bpy.data.meshes.new('URB_building_'+k)
    bm.to_mesh(me); bm.free()
    for mn in mats: me.materials.append(matcache[mn])
    ob=bpy.data.objects.new('URB_building_'+k,me)
    src=b['building']
    for key in ('osm_id','typology','evidence'): 
        if key in src: ob[key]=src[key]
    ob['osm_id']=k; ob['zone']=b['zone']; ob['dist_to_stadium_m']=round(b['dist'],1); ob['height_m']=round(b['zmax'],1)
    ob['height_evidence']='estimated'; ob['footprint_evidence']='verified (OSM)'; ob['components']=','.join(sorted({kd for kd,_ in b['islands']}))
    target[b['zone']].objects.link(ob); created[b['zone']]+=1
# remove old building collections content (the source .blend is untouched; this is the new file)
for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM','BUILDINGS_FAR']:
    c=bpy.data.collections[cn]
    for o in list(c.objects): bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.collections.remove(c)
for c in (ADJ,CTX,A_OLD,A_OUT):
    for ob in c.objects:
        base='URB_building_'+ob['osm_id']; ob.name=base; ob.data.name=base
        assert ob.name==base, ob.name
# vegetation / furniture: nothing in the OSM data confirms trees, benches or lamps -> archived, not deleted
def archive(cn,dst):
    c=bpy.data.collections[cn]
    for o in list(c.objects): dst.objects.link(o); c.objects.unlink(o)
    bpy.data.collections.remove(c)
archive('VEGETATION',A_VEG); archive('STREET_FURNITURE',A_FUR)
for ob in list(bpy.data.collections['ARCHIVE_NOT_EXPORTED'].children_recursive):
    for o in ob.objects: o['archived']=True
# archived collections are excluded from the view layer: not exported, not visible, still in the file
def exclude(c):
    def walk(lc):
        if lc.collection.name==c.name: lc.exclude=True; return True
        return any(walk(x) for x in lc.children)
    walk(bpy.context.view_layer.layer_collection)
exclude(ARCH)
res=dict(config=CFG,hull_points=len(H),buildings=len(bodies),zones=dict(created),parts=dict(parts),unassigned=unassigned[:10],unassigned_n=len(unassigned),
         nearest=sorted([(round(b['dist'],1),k,b['zone']) for k,b in bodies.items()])[:6],
         counts_by_radius={r:sum(1 for b in bodies.values() if b['dist']<=r) for r in (150,200,230,260,330)})
bpy.ops.wm.save_as_mainfile(filepath=DST)
print('JSON'+json.dumps(res))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'stage1_report.json'),'w').write(json.dumps(res,indent=1))
