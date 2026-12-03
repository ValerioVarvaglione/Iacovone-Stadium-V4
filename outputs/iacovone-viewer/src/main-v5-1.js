import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {batchStatic,instanceColumns} from './batch-static.js';
import {batchUrban} from './batch-urban.js';
import {createSeatRenderer} from './seat-renderer.js';
import './style.css';

const started=performance.now();
const viewport=document.querySelector('#viewport');
const status=document.querySelector('#status');
const debug=document.querySelector('#debug-panel');
const debugText=document.querySelector('#debug-metrics');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.setSize(viewport.clientWidth,viewport.clientHeight);
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
viewport.append(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9caec0);
scene.fog=new THREE.FogExp2(0x9caec0,.0007);
const camera=new THREE.PerspectiveCamera(42,viewport.clientWidth/viewport.clientHeight,.12,1200);
camera.position.set(178,93,222);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,12,0);controls.enableDamping=true;controls.dampingFactor=.085;
controls.autoRotateSpeed=.18;
controls.minDistance=5;controls.maxDistance=650;controls.maxPolarAngle=Math.PI*.58;
const hemi=new THREE.HemisphereLight(0xe4efff,0x35485a,1.1);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,1.75);sun.position.set(105,120,110);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-160;sun.shadow.camera.right=160;
sun.shadow.camera.top=130;sun.shadow.camera.bottom=-130;sun.shadow.camera.near=1;sun.shadow.camera.far=350;
scene.add(sun);
const accentLights=[];
for(const [x,z,color] of [[-90,-67,0x3166f7],[90,-67,0xb61d34],[-90,67,0x295fe2],[90,67,0x315fe8]]){
  const light=new THREE.PointLight(color,0,85,1.3);light.position.set(x,14,z);scene.add(light);accentLights.push(light);
}
const fieldLights=[];
for(const z of [-45,45]){
  const light=new THREE.PointLight(0xdce9ff,0,135,1);light.position.set(0,31,z);scene.add(light);fieldLights.push(light);
}

// Small procedural sky reflection. This is an original environment map, not
// a photo or an externally licensed HDRI.
const sky=new Uint8Array(128*64*4);
for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const t=y/63,i=(y*128+x)*4;
  const top=[112,145,184],horizon=[212,224,230],ground=[74,80,85];
  const a=t<.52?top:horizon,b=t<.52?horizon:ground,f=t<.52?t/.52:(t-.52)/.48;
  for(let k=0;k<3;k++)sky[i+k]=Math.round(a[k]*(1-f)+b[k]*f);
  sky[i+3]=255;
}
const env=new THREE.DataTexture(sky,128,64,THREE.RGBAFormat);
env.mapping=THREE.EquirectangularReflectionMapping;env.needsUpdate=true;
const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromEquirectangular(env).texture;
scene.environmentIntensity=.45;
env.dispose();pmrem.dispose();

let stadium=null,roof=[],facade=[],rowTargets=[],seatRenderer=null,selectedSeat=null,urbanMeshes=[],urbanBatchCount=0,professionalTextures=0,hdriLoaded=false;
const contextMeshes={HERO:[],MID:[],LOW:[]};
let exteriorView='hero';
let mode='EXTERIOR_MODE',night=false,qualityChoice='AUTO',profile='MEDIUM',lod='OVERVIEW',autoOverride=null,lastAutoCheck=0;
let transition=null,orbitUntil=0,frameQueued=false,roofOpacity=1,facadeOpacity=1;
let loadedAt=null,firstModelFrame=null,renderedFrames=0,lastFrame=null;
const frameIntervals=[],cpuTimes=[];
let lastCalls=0,lastTriangles=0,staticBatches=0,instancedColumns=0;
const pointerDown={x:0,y:0};
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const modeText={
  EXTERIOR_MODE:['VISTA ESTERNA','Lo stadio, la città','Lo Iacovone nel quartiere Salinella. Campo B e gli edifici restano contesto; altezze e facciate non documentate sono stime.'],
  BOOKING_MODE:['MAPPA SETTORI','Le tribune a vista','La copertura sfuma per lasciare visibili i settori. Seleziona un settore o clicca sulle gradinate.'],
  SEAT_MODE:['VISTA DAL POSTO','Dentro lo stadio','Esplora il campo dall’altezza degli occhi dello spettatore.'],
};

function pushLimited(list,value){list.push(value);if(list.length>180)list.shift()}
function percentile(list,p){if(!list.length)return null;const xs=[...list].sort((a,b)=>a-b);return xs[Math.min(xs.length-1,Math.floor(xs.length*p))]}
function diagnostics(){
  const intervals=frameIntervals.filter(value=>value<200);
  const mean=xs=>xs.length?xs.reduce((sum,value)=>sum+value,0)/xs.length:null;
  return {frames:renderedFrames,mode,lod,qualityChoice,profile,autoOverride,dpr:renderer.getPixelRatio(),
    drawCalls:lastCalls,triangles:lastTriangles,geometries:renderer.info.memory.geometries,
    textures:renderer.info.memory.textures,fps:intervals.length?1000/mean(intervals):null,
    frameTimeMs:mean(intervals),frameP95Ms:percentile(intervals,.95),
    cpuFrameMs:mean(cpuTimes),cpuP95Ms:percentile(cpuTimes,.95),
    glbLoadMs:loadedAt===null?null:loadedAt-started,
    firstAssetMs:firstModelFrame===null?null:firstModelFrame-started,
    heapBytes:performance.memory?.usedJSHeapSize??null,
    seatInstances:seatRenderer?.seats.length??0,staticBatches,instancedColumns,urbanBatchCount,professionalTextures,hdriLoaded,
    contextVisible:Object.fromEntries(Object.entries(contextMeshes).map(([level,objects])=>
      [level,objects.filter(object=>object.visible).length]))};
}
function publishDiagnostics(){
  const d=diagnostics();
  document.documentElement.dataset.diagnostics=JSON.stringify(d);
  if(debug.hidden)return;
  const show=x=>x==null?'—':Number(x).toFixed(1);
  debugText.textContent=`FPS ${show(d.fps)}  ·  frame ${show(d.frameTimeMs)} ms\n`+
    `CPU ${show(d.cpuFrameMs)} ms  ·  p95 ${show(d.frameP95Ms)} ms\n`+
    `Draw ${d.drawCalls}  ·  Tri ${d.triangles.toLocaleString('it-IT')}\n`+
    `Geom ${d.geometries}  ·  Texture ${d.textures}\n`+
    `DPR ${d.dpr}  ·  ${d.profile} / ${d.lod}\n`+
    `Load ${show(d.glbLoadMs)} ms`;
}
setInterval(publishDiagnostics,750);
debug.hidden=new URLSearchParams(location.search).get('debug')!=='1';
document.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()==='d'&&!['INPUT','SELECT'].includes(document.activeElement?.tagName)){
    debug.hidden=!debug.hidden;publishDiagnostics();
  }
});

function requestRender(){if(frameQueued)return;frameQueued=true;requestAnimationFrame(renderFrame)}
function profileFromChoice(){
  if(qualityChoice!=='AUTO')return qualityChoice;
  if(autoOverride)return autoOverride;
  const memory=navigator.deviceMemory??8;
  return innerWidth<700||memory<=4?'LOW':'MEDIUM';
}
function applyProfile(){
  profile=profileFromChoice();
  renderer.setPixelRatio(Math.min(devicePixelRatio,profile==='LOW'?1:profile==='MEDIUM'?1.5:2));
  renderer.setSize(viewport.clientWidth,viewport.clientHeight);
  renderer.shadowMap.enabled=profile==='HIGH';
  if(seatRenderer)seatRenderer.setLOD(lod,profile,selectedSeat);
  updateContextVisibility();
  updateLighting();requestRender();
}
function updateContextVisibility(){
  urbanMeshes.forEach(object=>{object.visible=mode==='EXTERIOR_MODE'&&!(profile==='LOW'&&object.name.includes('_FAR_'))});
}
function updateLighting(){
  scene.background.set(night?0x07111f:0x9caec0);
  scene.fog.color.set(night?0x07111f:0x9caec0);
  hemi.intensity=night?.48:1.1;sun.intensity=night?.10:1.75;
  renderer.toneMappingExposure=night?1.12:.9;
  accentLights.forEach((light,index)=>{light.intensity=night?(profile==='LOW'&&index>1?0:210):0});
  fieldLights.forEach((light,index)=>{light.intensity=night?(profile==='LOW'&&index>0?0:480):0});
  for(const object of roof){
    const material=object.material;
    material.color.copy(object.userData.dayColor);
    if(night)material.color.multiplyScalar(object.name.includes('perimeter_skin')?.14:.42);
    material.metalness=night?.18:(object.name.includes('V51')?.38:.55);
  }
  for(const object of facade){
    const material=object.material;
    if(object.name.includes('V51')){
      material.metalness=night?.18:.38;
      material.emissive.set(night?0x72889a:0x000000);
      material.emissiveIntensity=night?.35:0;
    }else{
      material.metalness=night?.28:.65;
      material.emissive.set(night?(object.name.includes('continuous')?0x7696c5:0x1b395c):0x16232c);
      material.emissiveIntensity=night?(object.name.includes('continuous')?.75:.22):.08;
    }
  }
  document.querySelectorAll('.top-actions button').forEach(button=>button.classList.toggle('active',button.id===(night?'night':'day')));
  requestRender();
}

function cameraForMode(next){
  if(next==='EXTERIOR_MODE')return exteriorView==='urban'
    ?{position:new THREE.Vector3(390,330,-340),look:new THREE.Vector3(0,0,0)}
    :{position:new THREE.Vector3(178,93,222),look:new THREE.Vector3(0,12,0)};
  if(next==='BOOKING_MODE')return {position:camera.aspect<1?new THREE.Vector3(0,245,340):new THREE.Vector3(0,190,250),look:new THREE.Vector3(0,5,0)};
  const seat=selectedSeat??seatRenderer?.representative('west');
  if(!seat)return cameraForMode('BOOKING_MODE');
  const position=new THREE.Vector3(seat.x,seat.y+1.18,seat.z);
  const towards=new THREE.Vector3(-seat.x,5-position.y,-seat.z).normalize();
  return {position,look:position.clone().addScaledVector(towards,.3)};
}
function flightPath(next,end){
  const start=camera.position.clone();
  if(next==='SEAT_MODE'){
    return new THREE.CubicBezierCurve3(start,new THREE.Vector3(start.x*.35,Math.max(start.y,70),start.z*.35),
      new THREE.Vector3(end.x*.55,38,end.z*.55),end);
  }
  if(mode==='SEAT_MODE'||camera.position.y<35){
    return new THREE.CubicBezierCurve3(start,new THREE.Vector3(start.x*.55,38,start.z*.55),
      new THREE.Vector3(0,80,0),end);
  }
  return new THREE.CubicBezierCurve3(start,start.clone().lerp(end,.35).add(new THREE.Vector3(0,20,0)),
    start.clone().lerp(end,.7).add(new THREE.Vector3(0,15,0)),end);
}
function setMode(next){
  if(!modeText[next])return;
  if(next==='SEAT_MODE'&&!selectedSeat)selectedSeat=seatRenderer?.representative('west')??null;
  const previous=mode;
  const destination=cameraForMode(next);
  const path=flightPath(next,destination.position);
  transition={start:performance.now(),duration:next==='SEAT_MODE'?2800:2000,path,
    lookStart:controls.target.clone(),lookEnd:destination.look,from:previous,to:next};
  mode=next;
  lod=next==='EXTERIOR_MODE'?'OVERVIEW':next==='BOOKING_MODE'?'SECTOR':'SEAT';
  if(seatRenderer)seatRenderer.setLOD(lod,profile,selectedSeat);
  updateContextVisibility();
  controls.minDistance=next==='SEAT_MODE'?.12:5;
  controls.maxDistance=650;
  controls.maxPolarAngle=next==='SEAT_MODE'?Math.PI*.85:Math.PI*.58;
  const [label,title,copy]=modeText[next];
  document.querySelector('#mode-label').textContent=label;
  document.querySelector('#panel-title').textContent=title;
  document.querySelector('#panel-copy').textContent=copy;
  document.querySelector('#sectors').hidden=next!=='BOOKING_MODE';
  document.querySelector('#exterior-views').hidden=next!=='EXTERIOR_MODE';
  document.querySelector('#seat-guide').hidden=next!=='SEAT_MODE';
  document.querySelectorAll('[data-mode]').forEach(button=>button.classList.toggle('active',button.dataset.mode===next));
  if(next==='SEAT_MODE'&&selectedSeat)status.textContent=`Posto dimostrativo ${selectedSeat.id}`;
  else status.textContent='Modello caricato';
  orbitUntil=0;requestRender();
}
function chooseSector(sector){
  selectedSeat=seatRenderer?.representative(sector)??null;
  document.querySelectorAll('[data-sector]').forEach(button=>button.classList.toggle('active',button.dataset.sector===sector));
  setMode('SEAT_MODE');
}
function sideFromPoint(p){
  if(Math.abs(p.x)/95>Math.abs(p.z)/73)return p.x>0?'north':'south';
  return p.z>0?'east':'west';
}
function setOpacity(objects,value){
  for(const object of objects){
    object.visible=value>.025;
    const material=object.material;
    material.opacity=value;
    material.transparent=value<.995;
    material.depthWrite=value>.7;
  }
}
function renderFrame(now){
  frameQueued=false;
  const start=performance.now();
  if(lastFrame!==null&&start-lastFrame<200)pushLimited(frameIntervals,start-lastFrame);
  lastFrame=start;
  let active=false;
  if(transition){
    const t=Math.min(1,(now-transition.start)/transition.duration);
    const eased=t*t*(3-2*t);
    camera.position.copy(transition.path.getPoint(eased));
    controls.target.lerpVectors(transition.lookStart,transition.lookEnd,eased);
    if(t>=1){transition=null;if(mode==='EXTERIOR_MODE')orbitUntil=now+6500;if(mode==='SEAT_MODE')controls.maxDistance=.65}else active=true;
  }
  const roofTarget=mode==='BOOKING_MODE'||(mode==='SEAT_MODE'&&transition&&now-transition.start<transition.duration*.82)?0:1;
  const facadeTarget=mode==='BOOKING_MODE'?0:1;
  roofOpacity=THREE.MathUtils.lerp(roofOpacity,roofTarget,.15);
  facadeOpacity=THREE.MathUtils.lerp(facadeOpacity,facadeTarget,.15);
  if(Math.abs(roofOpacity-roofTarget)>.005||Math.abs(facadeOpacity-facadeTarget)>.005)active=true;
  if(Math.abs(roofOpacity-roofTarget)<.005)roofOpacity=roofTarget;
  if(Math.abs(facadeOpacity-facadeTarget)<.005)facadeOpacity=facadeTarget;
  setOpacity(roof,roofOpacity);setOpacity(facade,facadeOpacity);
  controls.autoRotate=mode==='EXTERIOR_MODE'&&now<orbitUntil;
  if(controls.autoRotate)active=true;
  controls.update();
  renderer.render(scene,camera);
  if(stadium&&firstModelFrame===null)firstModelFrame=performance.now();
  renderedFrames++;
  lastCalls=renderer.info.render.calls;lastTriangles=renderer.info.render.triangles;
  pushLimited(cpuTimes,performance.now()-start);
  if(qualityChoice==='AUTO'&&renderedFrames-lastAutoCheck>=120){
    lastAutoCheck=renderedFrames;
    const p95=percentile(frameIntervals.filter(value=>value<200),.95);
    if(p95!==null&&p95>38&&profile!=='LOW'){
      autoOverride='LOW';applyProfile();
    }else if(p95!==null&&p95<18&&profile==='LOW'&&innerWidth>900){
      autoOverride='MEDIUM';applyProfile();
    }
  }
  if(active)requestRender();
}
controls.addEventListener('start',()=>{transition=null;orbitUntil=0});
controls.addEventListener('change',requestRender);
renderer.domElement.addEventListener('pointerdown',event=>{pointerDown.x=event.clientX;pointerDown.y=event.clientY});
renderer.domElement.addEventListener('pointerup',event=>{
  if(mode!=='BOOKING_MODE'||!stadium||Math.hypot(event.clientX-pointerDown.x,event.clientY-pointerDown.y)>5)return;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  raycaster.setFromCamera(pointer,camera);
  const seatHit=raycaster.intersectObjects(seatRenderer?.bodies??[],false)[0];
  const seat=seatRenderer?.seatFromHit(seatHit);
  if(seat){selectedSeat=seat;setMode('SEAT_MODE');return}
  const rowHit=raycaster.intersectObjects(rowTargets,false)[0];
  if(rowHit)chooseSector(sideFromPoint(rowHit.point));
});
document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mode)));
document.querySelectorAll('[data-sector]').forEach(button=>button.addEventListener('click',()=>chooseSector(button.dataset.sector)));
document.querySelectorAll('[data-exterior-view]').forEach(button=>button.addEventListener('click',()=>{
  exteriorView=button.dataset.exteriorView;
  document.querySelectorAll('[data-exterior-view]').forEach(item=>item.classList.toggle('active',item===button));
  setMode('EXTERIOR_MODE');
}));
document.querySelector('#day').addEventListener('click',()=>{night=false;updateLighting()});
document.querySelector('#night').addEventListener('click',()=>{night=true;updateLighting()});
document.querySelector('#quality').addEventListener('change',event=>{qualityChoice=event.target.value;autoOverride=null;applyProfile()});
window.addEventListener('resize',()=>{
  camera.aspect=viewport.clientWidth/viewport.clientHeight;camera.updateProjectionMatrix();
  renderer.setSize(viewport.clientWidth,viewport.clientHeight);applyProfile();requestRender();
});

applyProfile();requestRender();
await MeshoptDecoder.ready;
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/iacovone-v5-1-web.glb',g=>{
  loadedAt=performance.now();stadium=g.scene;scene.add(stadium);
  const contextPalette={CTX_ground:0x303a3d,CTX_road:0x252c30,CTX_paving:0x727870,
    CTX_field_green:0x12512c,CTX_wall_warm:0x927c69,CTX_wall_pale:0xa6a59b,
    CTX_wall_gray:0x78838b,CTX_window:0x1d343e,CTX_tree_leaf:0x285331};
  const seenMaterials=new Set();
  stadium.traverse(object=>{
    if(object.isLight){object.visible=false;return}
    if(!object.isMesh)return;
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      if(seenMaterials.has(material))continue;
      seenMaterials.add(material);
      if(contextPalette[material.name])material.color.setHex(contextPalette[material.name]);
    }
    if(object.name.startsWith('ROOF_')||object.name.startsWith('TRUSS_V51_')){
      object.material=object.material.clone();object.material.side=THREE.DoubleSide;
      object.userData.dayColor=object.material.color.clone();roof.push(object);
    }
    if(object.name.startsWith('FACADE_')){
      object.material=object.material.clone();object.material.side=THREE.DoubleSide;facade.push(object);
    }
    if(profile==='HIGH'&&(object.name.startsWith('ROOF_')||object.name.startsWith('ARCH_')))object.castShadow=true;
    if(object.name.startsWith('ENV_')||object.name.startsWith('PITCH_'))object.receiveShadow=true;
  });
  const batch=batchStatic(stadium,scene);
  rowTargets=batch.rowTargets;staticBatches=batch.batched.length;
  instancedColumns=instanceColumns(stadium,scene)?.count??0;
  const urban=batchUrban(stadium,scene);
  urbanMeshes=[...urban.batches,...urban.remaining];urbanBatchCount=urban.batches.length;
  for(const object of urbanMeshes){
    const level=object.name.includes('_FAR_')?'LOW':object.name.includes('_MEDIUM_')?'MID':'HERO';
    contextMeshes[level].push(object);
  }
  loadProfessionalMaterials();
  new HDRLoader().load('/construction_yard_1k.hdr',hdr=>{
    hdr.mapping=THREE.EquirectangularReflectionMapping;
    scene.environment=new THREE.PMREMGenerator(renderer).fromEquirectangular(hdr).texture;
    scene.environmentIntensity=.62;hdriLoaded=true;hdr.dispose();requestRender();
  },undefined,error=>console.warn('HDRI unavailable',error));
  updateContextVisibility();
  seatRenderer=createSeatRenderer(scene);
  seatRenderer.setLOD(lod,profile,selectedSeat);
  updateLighting();
  status.textContent='Modello caricato';
  orbitUntil=performance.now()+6500;
  requestRender();
},undefined,error=>{status.textContent='Errore nel caricamento del GLB';console.error(error);publishDiagnostics()});

function loadProfessionalMaterials(){
  const loader=new THREE.TextureLoader();
  for(const [name,prefix] of [['URB_asphalt','asphalt'],['M_Asphalt.001','asphalt'],['M_Concrete.004','plaster']]){
    const materials=new Set();
    stadium.traverse(object=>{
      if(object.isMesh)for(const m of Array.isArray(object.material)?object.material:[object.material])if(m?.name===name)materials.add(m);
    });
    if(!materials.size)continue;
    const maps={};
    for(const channel of ['diffuse','normal','roughness']){
      maps[channel]=loader.load(`/textures/${prefix}_${channel}.jpg`,()=>{professionalTextures++;requestRender()});
      maps[channel].wrapS=maps[channel].wrapT=THREE.RepeatWrapping;
      if(name==='M_Asphalt.001')maps[channel].repeat.set(18,14);
      if(name==='M_Concrete.004')maps[channel].repeat.set(6,2);
      if(channel==='diffuse')maps[channel].colorSpace=THREE.SRGBColorSpace;
    }
    for(const material of materials){
      material.map=maps.diffuse;material.normalMap=maps.normal;material.roughnessMap=maps.roughness;
      material.color.setHex(prefix==='asphalt'?0x9a9a9a:0xe6e5e1);
      material.needsUpdate=true;
    }
  }
}
