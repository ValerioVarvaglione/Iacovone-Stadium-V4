import test from 'node:test';
import assert from 'node:assert/strict';
import {createSeatLayout,representativeSeat} from '../src/seat-layout.js';

test('seat IDs and coordinates are deterministic and unique',()=>{
  const first=createSeatLayout(),second=createSeatLayout();
  assert.ok(first.length>10000&&first.length<20000);
  assert.deepEqual(first,second);
  assert.equal(new Set(first.map(seat=>seat.id)).size,first.length);
});

test('each sector has a representative seat with a stable location',()=>{
  const seats=createSeatLayout();
  for(const sector of ['west','east','north','south']){
    const seat=representativeSeat(seats,sector);
    assert.ok(seat);
    assert.equal(seat.sector,sector);
    assert.ok(Number.isFinite(seat.x+seat.y+seat.z));
  }
});
