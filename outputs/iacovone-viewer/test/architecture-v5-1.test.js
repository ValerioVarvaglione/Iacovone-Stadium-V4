import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

function glb(path){
  const bytes=readFileSync(resolve(import.meta.dirname,path));
  assert.equal(bytes.toString('utf8',0,4),'glTF');
  const length=bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.toString('utf8',20,20+length));
  return {doc,nodes:new Map(doc.nodes.filter(node=>node.name).map(node=>[node.name,node]))};
}

const v4=glb('../../iacovone-v4-urban.glb');
const v51=glb('../../iacovone-v5-1.glb');

test('V5.1 preserves all urban objects and seating rows',()=>{
  for(const prefix of ['URB_','Lower_ROW_','Upper_ROW_']){
    const names=asset=>[...asset.nodes.keys()].filter(name=>name.startsWith(prefix)).sort();
    assert.deepEqual(names(v51),names(v4),`${prefix} names changed`);
  }
  assert.equal([...v51.nodes.keys()].filter(name=>name.includes('_ROW_')).length,29);
});

test('V5.1 preserves seat row geometry bounds',()=>{
  const bounds=(asset,name)=>{
    const node=asset.nodes.get(name);
    const mesh=asset.doc.meshes[node.mesh];
    return mesh.primitives.map(primitive=>{
      const position=asset.doc.accessors[primitive.attributes.POSITION];
      return [...position.min,...position.max];
    });
  };
  for(const name of v4.nodes.keys()){
    if(!name.includes('_ROW_'))continue;
    const before=bounds(v4,name),after=bounds(v51,name);
    assert.equal(after.length,before.length,name);
    before.forEach((coordinates,index)=>coordinates.forEach((value,k)=>
      assert.ok(Math.abs(after[index][k]-value)<.001,`${name} bound ${k} moved`)));
  }
});

test('V5.1 exports independent architectural layers and retains Campo B',()=>{
  for(const name of ['FACADE_V51_panels','ROOF_V51_panels','ROOF_V51_ribs',
    'TRUSS_V51_spatial','BASE_V51_frame','BASE_V51_recesses']){
    assert.ok(v51.nodes.has(name),`${name} missing`);
  }
  assert.ok([...v51.nodes.keys()].some(name=>name.startsWith('URB_brand_IACOVONE_STADIUM_CONCEPT')));
  assert.ok([...v51.nodes.keys()].some(name=>name.startsWith('URB_')&&name.includes('campo')));
  assert.ok(!v51.nodes.has('TRUSS_static_batch'));
});

test('Campo B has no dedicated user view',()=>{
  const html=readFileSync(resolve(import.meta.dirname,'../index.html'),'utf8');
  const viewer=readFileSync(resolve(import.meta.dirname,'../src/main-v5-1.js'),'utf8');
  assert.ok(!html.includes('data-exterior-view="field"'));
  assert.ok(!viewer.includes("exteriorView==='field'"));
});
