// NX-4.1 · What the preloaders lay over the first photograph, taken from the finished model with the same camera: the edge of the roof (src/nx4/loader-art.json) and the lit letters of the sign (public/nx4/sign-<composition>-<light>.webp). node --experimental-websocket scripts/nx4/loader-art.mjs [url]. After posters.mjs, then build again. Needs cwebp
import { writeFile, readFile, mkdtemp, rm } from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { launch, sleep } from '../v9/cdp.mjs'; import { serve } from './serve.mjs'; import { asPhone } from './as-phone.mjs'; import { COMPS } from '../../src/nx4/stage/opening.js';
const url = process.argv[2] || (await serve()).url, OUT = new URL('../../public/nx4/', import.meta.url).pathname, art = {}, dir = await mkdtemp(join(tmpdir(), 'nx4-art-')), png = async (f, u) => writeFile(join(dir, f), Buffer.from(u.split(',')[1], 'base64'));
const PY = `import sys,os,json,subprocess,numpy as np;from PIL import Image
D,OUT,k,lights=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4].split(',');im=lambda n:np.asarray(Image.open(D+'/'+n).convert('RGB'),float)
M=im(k+'-roof.png')[...,0]>127;H,W=M.shape;P=[(x,int(np.argmax(M[:,x]))) for x in range(W) if M[:,x].any()]
runs=[[P[0]]]
for a,b in zip(P,P[1:]): (runs[-1].append(b) if b[0]-a[0]==1 and abs(b[1]-a[1])<H*.02 else runs.append([b]))
R=max(runs,key=len);R=np.array(R,float);w=9;R[w:-w,1]=np.convolve(R[:,1],np.ones(2*w+1)/(2*w+1),'valid')
def rdp(p,e):
    if len(p)<3: return p
    a,b=p[0],p[-1];d=b-a;q=np.abs(d[0]*(p[:,1]-a[1])-d[1]*(p[:,0]-a[0]))/np.hypot(*d);i=int(q.argmax())
    return np.vstack([rdp(p[:i+1],e)[:-1],rdp(p[i:],e)]) if q[i]>e else np.array([a,b])
Q=rdp(R,W/2600);roof='M'+'L'.join('%d %d'%(round(x),round(y)) for x,y in Q)
A={l:(im(f'{k}-{l}-0.png'),im(f'{k}-{l}-1.png')) for l in lights};d=np.max([np.abs(b-a).max(-1) for a,b in A.values()],0)>5
from PIL import ImageFilter
d=np.asarray(Image.fromarray((d*255).astype('uint8')).filter(ImageFilter.MedianFilter(5)))>0;ys,xs=np.where(d);x0,x1,y0,y1=max(0,xs.min()-6),min(W,xs.max()+7),max(0,ys.min()-6),min(H,ys.max()+7);size={}
for l,(a,b) in A.items():
    g={'day':1,'golden':.75,'night':.6}[l];cut=(slice(y0,y1),slice(x0,x1));a=a[cut];b=b[cut];lit=b
    b=np.clip(a+(b-a)*g,0,255) if l!='night' else np.clip(b+(b-a)*g,0,255);base=a if l=='day' else (a if l=='golden' else lit)
    up=np.where(b>=base,(b-base)/np.maximum(255-base,1),(base-b)/np.maximum(base,1)).max(-1);al=np.clip(up,0,1);al[al<.012]=0;c=np.clip(base+(b-base)/np.maximum(al,1e-3)[...,None],0,255);n=f'sign-{k}-{l}';al=al*np.clip((al-.03)/.05,0,1);bl=lambda x:np.asarray(Image.fromarray(np.clip(x*255,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(6)),float)/255
    c=np.where(al[...,None]>.15,c/255,np.dstack([bl(c[...,i]/255*al) for i in range(3)])/np.maximum(bl(al)[...,None],.004));I=Image.fromarray((np.clip(np.dstack([c,al]),0,1)*255).round().astype('uint8'),'RGBA')
    if k in ('telefono','tavola-v'): I=I.resize((round(I.width*.7),round(I.height*.7)),Image.LANCZOS)
    I.save(f'{D}/{n}.png');subprocess.run(['cwebp','-quiet','-q','55','-alpha_q','50','-m','6',f'{D}/{n}.png','-o',f'{OUT}{n}.webp'],check=True);size[l]=os.path.getsize(f'{OUT}{n}.webp')
print(json.dumps({'size':f'{W} {H}','sign':[int(v) for v in (x0,y0,x1-x0,y1-y0)],'roof':roof,'kb':size}))`;
for (const c of COMPS) { const phone = ['telefono', 'steso', 'tavola-v'].includes(c.k), k = c.low ? 2 : 1, p = await launch({ width: c.size[0] / k, height: c.size[1] / k, dpr: k, mobile: phone }); await p.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}traffico=0&intro=0&q=${phone ? 'mobile' : 'high'}` }); for (let i = 0; i < 500 && await p.evaluate("window.__nx4?.S.stage==='ready'") !== true; i++) await sleep(50);
  { const r = await p.evaluate(asPhone(c)); if (r?.error) throw new Error(r.error); }
  const lights = ['day', 'golden', 'night']; for (const l of lights) { const r = await p.evaluate(`(async()=>{const s=__nx4.stage,D=s.debug,E=D.sign.uniforms.uSignE;await s.setLight('${l}',0);for(let i=0;i<100&&s.light!=='${l}';i++)await new Promise(r=>setTimeout(r,50));await new Promise(r=>setTimeout(r,400));s.setFine(true);if(!(await s.firstFrame()))return null;const e=E.value,g=v=>{E.value=v;D.draw();D.draw();return D.renderer.domElement.toDataURL()},a=g('${l}'==='golden'?.62:0),b=g(1);E.value=e;return [a,b]})()`); if (!r?.[0]) throw new Error(`${c.k} ${l}`); await png(`${c.k}-${l}-0.png`, r[0]); await png(`${c.k}-${l}-1.png`, r[1]); }
  const m = await p.evaluate("(()=>{const D=__nx4.stage.debug,T=D.THREE,R=D.renderer,keep=[],want=/^D_(skin|roof)$/,mat=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,toneMapped:false,fog:false});D.scene.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints||o.isSprite){keep.push([o,o.visible]);o.visible=want.test(o.name)}});const bg=D.scene.background,cc=R.getClearColor(new T.Color()),ca=R.getClearAlpha();D.scene.background=null;D.scene.overrideMaterial=mat;R.setRenderTarget(null);R.setClearColor(0,1);R.clear();R.render(D.scene,D.camera);const u=R.domElement.toDataURL();D.scene.overrideMaterial=null;D.scene.background=bg;R.setClearColor(cc,ca);for(const [o,v] of keep)o.visible=v;return u})()"); await png(`${c.k}-roof.png`, m); await p.close();
  const o = JSON.parse(execFileSync('python3', ['-c', PY, dir, OUT, c.k, lights.join(',')]).toString()); const { kb, ...a } = o; art[c.k] = a; console.log(c.k, JSON.stringify(kb), a.sign.join(','), a.roof.length, 'caratteri'); }
await writeFile(new URL('../../src/nx4/loader-art.json', import.meta.url), JSON.stringify(art) + '\n'); if (process.env.KEEP) console.log(dir); else await rm(dir, { recursive: true, force: true });
const A = JSON.parse(await readFile(new URL('../../src/nx4/assets.json', import.meta.url), 'utf8')); for (const c of COMPS) for (const l of ['day', 'golden', 'night']) A[`sign-${c.k}-${l}.webp`] = `nx4/sign-${c.k}-${l}.webp`; await writeFile(new URL('../../src/nx4/assets.json', import.meta.url), JSON.stringify(A, null, 1) + '\n'); process.exit(0);
