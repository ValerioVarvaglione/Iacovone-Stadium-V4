import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const viewport=document.querySelector('#viewport');
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(viewport.clientWidth,viewport.clientHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.2;
viewport.append(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9caec0);
scene.fog=new THREE.Fog(0x9caec0,320,650);
const camera=new THREE.PerspectiveCamera(42,viewport.clientWidth/viewport.clientHeight,.15,1200);
camera.position.set(230,150,240);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,9,0);controls.enableDamping=true;controls.dampingFactor=.075;
controls.minDistance=5;controls.maxDistance=650;controls.maxPolarAngle=Math.PI*.55;
controls.autoRotate=true;controls.autoRotateSpeed=.3;
const hemi=new THREE.HemisphereLight(0xe9f3ff,0x35485a,2.7);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,3.8);sun.position.set(-80,120,110);scene.add(sun);
const nightLights=[];
for(const [x,z,color] of [[-85,-65,0x3569ff],[85,65,0xff293a],[-85,65,0x3569ff],[85,-65,0x3569ff]]){
  const light=new THREE.PointLight(color,0,85,1.3);light.position.set(x,14,z);scene.add(light);nightLights.push(light);
}
const fieldLights=[];
for(const [x,z] of [[-62,-44],[62,-44],[-62,44],[62,44]]){
  const light=new THREE.PointLight(0xeaf3ff,0,135,1);light.position.set(x,32,z);scene.add(light);fieldLights.push(light);
}
let stadium,roof=[],facade=[],seatMeshes=[],mode='EXTERIOR_MODE',night=false,selected='west';
let targetCamera=new THREE.Vector3(230,150,240),targetLook=new THREE.Vector3(0,9,0),transitioning=false;
controls.addEventListener('start',()=>{transitioning=false});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
const modeText={EXTERIOR_MODE:['VISTA ESTERNA','Una forma riconoscibile','Esplora la copertura continua, l’apertura centrale e l’involucro metallico. Trascina per ruotare.'],BOOKING_MODE:['MAPPA SETTORI','Le tribune a vista','La copertura sfuma per lasciare visibili i settori. Seleziona un settore o clicca sulle gradinate.'],SEAT_MODE:['VISTA DAL POSTO','Dentro lo stadio','Esplora il campo dall’altezza degli occhi dello spettatore.']};
function setLook(type){
  night=type==='night';
  scene.background.set(night?0x07111f:0x9caec0);scene.fog.color.copy(scene.background);
  hemi.intensity=night?.48:2.7;sun.intensity=night?.12:3.8;
  renderer.toneMappingExposure=night?1.45:1.2;
  nightLights.forEach(l=>l.intensity=night?260:0);
  fieldLights.forEach(l=>l.intensity=night?650:0);
  roof.forEach(o=>{
    o.material.color.copy(o.userData.dayColor);
    if(night)o.material.color.multiplyScalar(o.name.includes('perimeter_skin')?.18:.45);
    o.material.metalness=night?.08:.55;
  });
  facade.forEach(o=>{
    const m=o.material;if(!m?.isMeshStandardMaterial)return;
    m.metalness=night?.18:.23;
    m.emissive.set(night?(o.name.includes('continuous')?0x84a8e7:0x28466a):0x6d8494);
    m.emissiveIntensity=night?(o.name.includes('continuous')?1.0:.32):.25;
  });
  document.querySelectorAll('.top-actions button').forEach(b=>b.classList.toggle('active',b.id===type));
}
function sectorCamera(s){
  return {west:[-5,14,-53],east:[5,14,53],north:[72,15,0],south:[-72,15,0]}[s];
}
function selectSector(s,fly=false){
  selected=s;
  document.querySelectorAll('[data-sector]').forEach(b=>b.classList.toggle('active',b.dataset.sector===s));
  if(fly)setMode('SEAT_MODE');
}
function setMode(m){
  mode=m;const [label,title,copy]=modeText[m];
  document.querySelector('#mode-label').textContent=label;
  document.querySelector('#panel-title').textContent=title;
  document.querySelector('#panel-copy').textContent=copy;
  document.querySelector('#sectors').hidden=m!=='BOOKING_MODE';
  document.querySelector('#seat-guide').hidden=m!=='SEAT_MODE';
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));
  controls.autoRotate=m==='EXTERIOR_MODE';
  controls.minDistance=m==='SEAT_MODE'?2:5;
  controls.maxDistance=m==='SEAT_MODE'?75:650;
  controls.maxPolarAngle=m==='SEAT_MODE'?Math.PI*.78:Math.PI*.55;
  if(m==='EXTERIOR_MODE'){targetCamera.set(230,150,240);targetLook.set(0,9,0)}
  if(m==='BOOKING_MODE'){
    if(camera.aspect<1)targetCamera.set(0,245,340);
    else targetCamera.set(0,190,250);
    targetLook.set(0,5,0);
  }
  if(m==='SEAT_MODE'){
    targetCamera.fromArray(sectorCamera(selected));
    targetLook.set(selected==='north'?-15:selected==='south'?15:0,9,
      selected==='west'?18:selected==='east'?-18:0);
  }
  transitioning=true;
}
function sideFromPoint(p){
  if(Math.abs(p.x)/95>Math.abs(p.z)/73)return p.x>0?'north':'south';
  return p.z>0?'east':'west';
}
renderer.domElement.addEventListener('pointerup',e=>{
  if(mode!=='BOOKING_MODE'||!stadium)return;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.set((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(seatMeshes,true)[0];
  if(hit)selectSector(sideFromPoint(hit.point),true);
});
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
document.querySelectorAll('[data-sector]').forEach(b=>b.addEventListener('click',()=>selectSector(b.dataset.sector,true)));
document.querySelector('#day').addEventListener('click',()=>setLook('day'));
document.querySelector('#night').addEventListener('click',()=>setLook('night'));
new GLTFLoader().load('/iacovone.glb',g=>{
  stadium=g.scene;scene.add(stadium);
  stadium.traverse(o=>{
    if(!o.isMesh)return;
    if(o.name.startsWith('ROOF_'))roof.push(o);
    if(o.name.startsWith('FACADE_'))facade.push(o);
    if(o.name.includes('_ROW_'))seatMeshes.push(o);
    o.material=o.material.clone();
    o.material.side=THREE.DoubleSide;
    if(o.name.startsWith('ROOF_'))o.userData.dayColor=o.material.color.clone();
  });
  setLook('day');document.querySelector('#status').textContent='Modello caricato';
},undefined,err=>{document.querySelector('#status').textContent='Errore nel caricamento del GLB';console.error(err)});
function animate(){
  requestAnimationFrame(animate);
  const desired=mode==='BOOKING_MODE'?.08:1;
  for(const o of roof){
    const m=o.material;m.opacity=THREE.MathUtils.lerp(m.opacity,desired,.08);
    m.transparent=m.opacity<.995;m.depthWrite=m.opacity>.6;
  }
  const desiredFacade=mode==='BOOKING_MODE'?.14:1;
  for(const o of facade){
    const m=o.material;m.opacity=THREE.MathUtils.lerp(m.opacity,desiredFacade,.08);
    m.transparent=m.opacity<.995;m.depthWrite=m.opacity>.6;
  }
  if(transitioning){
    camera.position.lerp(targetCamera,.055);controls.target.lerp(targetLook,.055);
    if(camera.position.distanceTo(targetCamera)<.18&&controls.target.distanceTo(targetLook)<.18)transitioning=false;
  }
  controls.update();renderer.render(scene,camera);
}
animate();
window.addEventListener('resize',()=>{const w=viewport.clientWidth,h=viewport.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)});
