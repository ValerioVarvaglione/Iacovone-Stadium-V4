import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function batchUrban(root,scene,options={}){
  const dropped=[];
  const grouped=new Map(),remaining=[];
  root.updateMatrixWorld(true);
  root.traverse(object=>{
    if(!object.isMesh||!object.name.startsWith('URB_'))return;
    if(object.name.startsWith('URB_brand_')||object.name.startsWith('URB_pilot_')){remaining.push(object);return}      // pilots keep their own LOD levels (src/lod-pilot.js)
    if(options.decide){const verdict=options.decide(object);if(verdict&&verdict.action==='drop'){object.visible=false;dropped.push({name:object.name,...verdict});return}}
    const material=object.material;
    if(Array.isArray(material)||!material)return;
    object.geometry.computeBoundingSphere();
    const center=object.geometry.boundingSphere.center.clone().applyMatrix4(object.matrixWorld);
    const radius=Math.hypot(center.x,center.z);
    const zone=radius<180?'NEAR':radius<440?'MEDIUM':'FAR';
    const kind=object.name.startsWith('URB_campoB_')?'FIELD':zone;
    const key=`${kind}|${material.uuid}`;
    if(!grouped.has(key))grouped.set(key,{kind,material,geometries:[],sources:[]});
    const geometry=options.replace?.(object)??object.geometry.clone().applyMatrix4(object.matrixWorld);
    grouped.get(key).geometries.push(geometry);
    grouped.get(key).sources.push(object);
  });
  const batches=[];
  for(const entry of grouped.values()){
    if(entry.sources.length<2){entry.geometries.forEach(geo=>geo.dispose());remaining.push(...entry.sources);continue}
    let merged;
    try{merged=mergeGeometries(entry.geometries,false)}catch(error){console.warn('Urban batch skipped',entry.kind,error)}
    entry.geometries.forEach(geo=>geo.dispose());
    if(!merged){remaining.push(...entry.sources);continue}
    const mesh=new THREE.Mesh(merged,entry.material);
    mesh.name=`URBAN_BATCH_${entry.kind}_${batches.length}`;
    scene.add(mesh);batches.push(mesh);
    entry.sources.forEach(source=>{source.visible=false});
  }
  return {batches,remaining,dropped,hidden:[...grouped.values()].reduce((n,g)=>n+g.sources.length,0)-remaining.length};
}
