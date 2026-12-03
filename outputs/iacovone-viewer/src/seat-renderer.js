import * as THREE from 'three';
import {createSeatLayout, representativeSeat} from './seat-layout.js';

const colors={red:0x9c1830,blue:0x203e84};
const bodyGeometry=new THREE.BoxGeometry(.54,.16,.48);
const backGeometry=new THREE.BoxGeometry(.54,.56,.11);

export function createSeatRenderer(scene){
  const seats=createSeatLayout();
  const byId=new Map(seats.map(seat=>[seat.id,seat]));
  const groups=new Map();
  for(const seat of seats){
    const key=`${seat.sector}-${seat.tier}`;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(seat);
  }
  const dummy=new THREE.Object3D();
  const bodies=[],backs=[];
  for(const [key,groupSeats] of groups){
    const material=new THREE.MeshStandardMaterial({color:colors[groupSeats[0].color],roughness:.43,metalness:0});
    const body=new THREE.InstancedMesh(bodyGeometry,material,groupSeats.length);
    body.name=`SEATS_${key}`;body.userData.allSeats=groupSeats;body.userData.seatIds=[];
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.visible=false;body.frustumCulled=true;scene.add(body);bodies.push(body);
    const back=new THREE.InstancedMesh(backGeometry,material,groupSeats.length);
    back.name=`SEAT_BACKS_${key}`;back.count=0;back.visible=false;
    back.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    back.frustumCulled=true;scene.add(back);backs.push(back);
  }

  function populateBody(profile){
    const skip=profile==='LOW'?2:1;
    for(const mesh of bodies){
      const selected=mesh.userData.allSeats.filter((_,index)=>index%skip===0);
      mesh.count=selected.length;
      mesh.userData.seatIds=selected.map(seat=>seat.id);
      selected.forEach((seat,index)=>{
        dummy.position.set(seat.x,seat.y,seat.z);
        dummy.rotation.set(0,seat.yaw,0);
        dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
    }
  }
  populateBody('MEDIUM');

  function setLOD(lod,profile,focus){
    populateBody(profile);
    bodies.forEach(mesh=>mesh.visible=lod!=='OVERVIEW');
    for(let i=0;i<backs.length;i++){
      const mesh=backs[i];mesh.count=0;
      if(lod==='SEAT'&&focus){
        const nearby=mesh.userData.allSeats??bodies[i].userData.allSeats;
        for(const seat of nearby){
          if(Math.hypot(seat.x-focus.x,seat.z-focus.z)>18)continue;
          const outward=Math.hypot(seat.x,seat.z);
          dummy.position.set(seat.x+seat.x/outward*.21,seat.y+.32,seat.z+seat.z/outward*.21);
          dummy.rotation.set(0,seat.yaw,0);
          dummy.updateMatrix();mesh.setMatrixAt(mesh.count++,dummy.matrix);
        }
      }
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.count)mesh.computeBoundingSphere();
    }
  }
  function seatFromHit(hit){
    if(!hit?.object?.isInstancedMesh||hit.instanceId==null)return null;
    return byId.get(hit.object.userData.seatIds?.[hit.instanceId])??null;
  }
  return {seats,bodies,backs,byId,setLOD,seatFromHit,
    representative:sector=>representativeSeat(seats,sector)};
}
