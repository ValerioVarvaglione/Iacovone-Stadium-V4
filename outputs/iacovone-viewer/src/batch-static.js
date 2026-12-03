import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

function category(object){
  const name=object.name;
  // A glTF row has four material primitives; splitting and rejoining them
  // changed their shading in the first V2 browser test. Keep these 29 rows
  // intact and batch the other static parts instead.
  if(name.startsWith('STRUCT_brace_'))return 'braces';
  if(name.startsWith('GOAL_net_'))return 'nets';
  if(name.startsWith('PITCH_mowing_'))return 'mowing';
  if(name.startsWith('LIGHT_facade_strip_'))return 'facade-strips';
  const context=name.match(/^CTX_(HERO|MID|LOW)_/);
  if(context){
    const region=context[1]==='MID'?`${object.position.x<0?'W':'E'}${object.position.z<0?'N':'S'}`:'all';
    return `context-${context[1]}-${region}`;
  }
  return null;
}

export function batchStatic(root,scene){
  const groups=new Map();
  const originals=[];
  const rowTargets=[];
  root.updateMatrixWorld(true);
  root.traverse(object=>{
    if(!object.isMesh)return;
    if(object.name.includes('_ROW_'))rowTargets.push(object);
    const kind=category(object);
    if(!kind)return;
    originals.push(object);
    const materials=Array.isArray(object.material)?object.material:[object.material];
    const sourceGroups=object.geometry.groups.length?object.geometry.groups:[{start:0,count:object.geometry.index?.count??object.geometry.attributes.position.count,materialIndex:0}];
    for(const group of sourceGroups){
      const material=materials[group.materialIndex]??materials[0];
      const key=`${kind}|${material.uuid}`;
      if(!groups.has(key))groups.set(key,{kind,material,parts:[],sources:[]});
      const geometry=object.geometry.clone();
      geometry.clearGroups();
      if(object.geometry.index){
        const indices=object.geometry.index.array.slice(group.start,group.start+group.count);
        geometry.setIndex(Array.from(indices));
      }
      geometry.applyMatrix4(object.matrixWorld);
      groups.get(key).parts.push(geometry);
      groups.get(key).sources.push(object);
    }
  });
  const batched=[];
  for(const group of groups.values()){
    if(group.parts.length<2){group.parts.forEach(geo=>geo.dispose());continue}
    let merged=null;
    try{merged=mergeGeometries(group.parts,false)}catch(error){console.warn('Batch skipped',group.kind,error)}
    group.parts.forEach(geo=>geo.dispose());
    if(!merged)continue;
    const mesh=new THREE.Mesh(merged,group.material);
    mesh.name=`BATCH_${group.kind}_${batched.length}`;
    scene.add(mesh);batched.push(mesh);
    group.sources.forEach(source=>{source.visible=false});
  }
  return {batched,rowTargets,hidden:originals.filter(o=>!o.visible).length};
}

export function instanceColumns(root,scene){
  const columns=[];
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&o.name.startsWith('STRUCT_column_'))columns.push(o)});
  if(columns.length<2)return null;
  const material=columns[0].material;
  const instanced=new THREE.InstancedMesh(columns[0].geometry,material,columns.length);
  instanced.name='INSTANCED_columns';
  columns.forEach((column,index)=>{instanced.setMatrixAt(index,column.matrixWorld);column.visible=false});
  instanced.instanceMatrix.needsUpdate=true;instanced.computeBoundingSphere();
  scene.add(instanced);
  return instanced;
}
