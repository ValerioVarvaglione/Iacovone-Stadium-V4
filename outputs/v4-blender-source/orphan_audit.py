"""Audit: assign every window/balcony/rail/door island of the aggregated batches to the building that carries it."""
import bpy, bmesh, json, math, re, sys
from mathutils import Vector
def hull(pts):
    p=sorted(set(pts)); 
    if len(p)<3: return p
    cr=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    lo=[]; 
    for q in p:
        while len(lo)>=2 and cr(lo[-2],lo[-1],q)<=0: lo.pop()
        lo.append(q)
    up=[]
    for q in reversed(p):
        while len(up)>=2 and cr(up[-2],up[-1],q)<=0: up.pop()
        up.append(q)
    return lo[:-1]+up[:-1]
def inside(poly,x,y):
    ins=False
    for i in range(len(poly)):
        xi,yi=poly[i]; xj,yj=poly[i-1]
        if (yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi+1e-12)+xi: ins=not ins
    return ins
def dseg(px,py,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]; l2=dx*dx+dy*dy
    t=max(0,min(1,((px-a[0])*dx+(py-a[1])*dy)/l2)) if l2 else 0
    return math.hypot(px-a[0]-t*dx,py-a[1]-t*dy)
def dpoly(poly,x,y):
    if inside(poly,x,y): return 0.0
    return min(dseg(x,y,poly[i],poly[(i+1)%len(poly)]) for i in range(len(poly)))
def world_xy(o,v): w=o.matrix_world@v; return (w.x,w.y,w.z)
# stadium hull
pts=[]
for o in bpy.data.objects:
    if o.type=='MESH' and re.match(r'^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_)',o.name):
        for v in list(o.data.vertices)[::max(1,len(o.data.vertices)//500)]:
            w=world_xy(o,v.co); pts.append((w[0],w[1]))
H=hull(pts)
# buildings
B={}
for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM','BUILDINGS_FAR']:
    for o in bpy.data.collections[cn].objects:
        m=re.match(r'^URB_building_(\d+)$',o.name)
        if not m: continue
        ws=[world_xy(o,v.co) for v in o.data.vertices]
        B[m.group(1)]={'coll':cn,'poly':hull([(w[0],w[1]) for w in ws]),'zmax':max(w[2] for w in ws),'zmin':min(w[2] for w in ws),'obj':o.name}
res={'hull_n':len(H),'buildings':len(B)}
# distance to hull, zone policy as in V3
for k,b in B.items():
    d=min(dpoly(H,x,y) for x,y in b['poly']); 
    if any(inside(b['poly'],x,y) for x,y in H): d=0
    b['dist']=d; b['zone']='EXCLUDED' if d<3 else 'A' if d<=150 else 'B' if d<=330 else 'C'
import collections
res['zones']=dict(collections.Counter(b['zone'] for b in B.values()))
res['zones_by_coll']={cn:dict(collections.Counter(b['zone'] for b in B.values() if b['coll']==cn)) for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM','BUILDINGS_FAR']}
# islands of batches
polys=[(k,b['poly'],b) for k,b in B.items()]
stats=collections.defaultdict(lambda: collections.Counter())
orph=[]
for cn in ['BUILDINGS_NEAR','BUILDINGS_MEDIUM']:
    for o in bpy.data.collections[cn].objects:
        if not o.name.startswith('URB_BATCH_'): continue
        kind=o.name.split('URB_')[-1]
        bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        seen=set()
        for v in bm.verts:
            if v.index in seen: continue
            comp=[]; stack=[v]; seen.add(v.index)
            while stack:
                a=stack.pop(); comp.append(a)
                for e in a.link_edges:
                    n=e.other_vert(a)
                    if n.index not in seen: seen.add(n.index); stack.append(n)
            ws=[world_xy(o,x.co) for x in comp]
            cx=sum(w[0] for w in ws)/len(ws); cy=sum(w[1] for w in ws)/len(ws); zc=sum(w[2] for w in ws)/len(ws); zt=max(w[2] for w in ws)
            best=None
            for k,poly,b in polys:
                d=dpoly(poly,cx,cy)
                if best is None or d<best[0]: best=(d,k)
            d,k=best
            b=B[k]
            status='own' if d<=2.5 else 'ORPHAN'
            above = zt>b['zmax']+0.3
            stats[kind][status]+=1
            if above: stats[kind]['above_roof']+=1
            stats[kind]['zone_'+b['zone']+'_'+status]+=1
            if status=='ORPHAN' and len(orph)<8: orph.append((kind,round(cx,1),round(cy,1),k,round(d,1)))
        bm.free()
res['islands']={k:dict(v) for k,v in stats.items()}
res['orphan_examples']=orph
print('JSON'+json.dumps(res))
