import {execFileSync} from 'node:child_process';
import {copyFile, mkdir, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename, join, resolve} from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRONOS_EXTENSIONS} from '@gltf-transform/extensions';
import {getBounds} from '@gltf-transform/functions';
import {MeshoptDecoder} from 'meshoptimizer';

const source=resolve(process.argv[2]??'../iacovone-v3.glb');
const output=resolve(process.argv[3]??'../iacovone-v3-optimized.glb');
const scratchRoot=resolve(process.env.IACOVONE_WORK??'../../work/asset-optimizer');
await mkdir(scratchRoot,{recursive:true});
const scratch=await mkdtemp(join(scratchRoot,'run-'));
const cli=resolve('node_modules/.bin/gltf-transform');
const stages=['dedup','prune','weld','tangents','meshopt'];
let previous=source;
try{
  for(const [index,stage] of stages.entries()){
    const next=index===stages.length-1?output:join(scratch,`${index}-${stage}.glb`);
    execFileSync(cli,[stage,previous,next],{stdio:'pipe'});
    previous=next;
  }
  await MeshoptDecoder.ready;
  const io=new NodeIO()
    .registerExtensions([...KHRONOS_EXTENSIONS,EXTMeshoptCompression])
    .registerDependencies({'meshopt.decoder':MeshoptDecoder});
  const [before,after]=await Promise.all([io.read(source),io.read(output)]);
  const nodes=doc=>new Map(doc.getRoot().listNodes().map(node=>[node.getName(),node]));
  const a=nodes(before),b=nodes(after);
  const protectedPrefixes=['ROOF_','FACADE_','CAM_','Lower_ROW_','Upper_ROW_','STRUCT_column_',
    'CTX_HERO_sports_','CTX_MID_building_','CTX_LOW_city_'];
  const protectedNames=[...a.keys()].filter(name=>protectedPrefixes.some(prefix=>name.startsWith(prefix)));
  const missing=protectedNames.filter(name=>!b.has(name));
  if(missing.length)throw Error(`Missing protected nodes: ${missing.join(', ')}`);
  const maxDiff=(xs,ys)=>Math.max(...xs.map((x,i)=>Math.abs(x-ys[i])));
  const beforeBounds=getBounds(before.getRoot().listScenes()[0]);
  const afterBounds=getBounds(after.getRoot().listScenes()[0]);
  const sceneError=Math.max(maxDiff(beforeBounds.min,afterBounds.min),maxDiff(beforeBounds.max,afterBounds.max));
  if(sceneError>.05)throw Error(`Scene bounds moved ${sceneError.toFixed(3)} m`);
  let rowError=0,cameraError=0;
  for(const name of protectedNames){
    if(name.includes('_ROW_')){
      const x=getBounds(a.get(name)),y=getBounds(b.get(name));
      rowError=Math.max(rowError,maxDiff(x.min,y.min),maxDiff(x.max,y.max));
    }
    if(name.startsWith('CAM_'))cameraError=Math.max(cameraError,maxDiff(a.get(name).getWorldMatrix(),b.get(name).getWorldMatrix()));
  }
  if(rowError>.05||cameraError>.001)throw Error(`Protected transform changed: rows ${rowError.toFixed(3)} m, cameras ${cameraError.toFixed(5)}`);
  await copyFile(output,resolve('public',basename(output)));
  console.log(JSON.stringify({source,output,protectedNodes:protectedNames.length,sceneError,rowError,cameraError}));
}finally{
  await rm(scratch,{recursive:true,force:true});
}
