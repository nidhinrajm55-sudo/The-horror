import test from 'node:test';
import assert from 'node:assert/strict';
import { createNavigationGrid, findPath, isPositionBlocked, nearestWalkable } from '../src/navigation.js';

// Mirrors the room wall dimensions and door openings used by room() in game.js.
const obstacles=[];
function box(x,y,z,w,h,d){obstacles.push({minX:x-w/2,maxX:x+w/2,minY:y-h/2,maxY:y+h/2,minZ:z-d/2,maxZ:z+d/2});}
function room(x,z,w=12,d=12){
  const gap=3.2,seg=(w-gap)/2,side=(d-gap)/2;
  for(const zz of [z-d/2,z+d/2]){
    box(x-w/2+seg/2,1.65,zz,seg,3.3,.22);
    box(x+w/2-seg/2,1.65,zz,seg,3.3,.22);
    box(x,2.85,zz,gap,.3,.22); // lintel: above character height
  }
  for(const xx of [x-w/2,x+w/2]){
    box(xx,1.65,z-d/2+side/2,.22,3.3,side);
    box(xx,1.65,z+d/2-side/2,.22,3.3,side);
    box(xx,2.85,z,.22,.3,gap);
  }
}
room(0,0);room(0,-13);room(13,0);room(-13,0);room(0,13);
// Exterior seals and corridor side walls.
box(0,1.65,-19,3.2,3.3,.24);box(0,1.65,19,3.2,3.3,.24);
box(-19,1.65,0,.24,3.3,3.2);box(19,1.65,0,.24,3.3,3.2);
for(const z of [-6.5,6.5])for(const x of [-1.7,1.7])box(x,1.65,z,.22,3.3,1.2);
for(const x of [-6.5,6.5])for(const z of [-1.7,1.7])box(x,1.65,z,1.2,3.3,.22);
// Relevant solid furniture, including the cabinet that overlapped Voss's old spawn.
box(10.8,.9,-.2,3.2,1.5,1.5);
box(-10.7,.95,-.5,3,1.6,1.15);
box(-4.5,1,-3.9,1.8,1.6,.7);
box(14.7,1.2,-4.6,1.3,2.3,1.1);
box(10.3,1.2,4.5,1.5,2.2,.45);
box(-14.8,1.1,-4.7,1.15,2.1,.65);

const grid=createNavigationGrid(obstacles,{minX:-20,maxX:20,minZ:-20,maxZ:20,cellSize:.5,radius:.38,height:1.9});
const playerSpawn={x:0,z:9};

test('door lintels do not block a standing player or Voss',()=>{
  assert.equal(isPositionBlocked(0,-6,obstacles,{radius:.32,feetY:0,height:1.8}),false);
  assert.equal(isPositionBlocked(0,-6,obstacles,{radius:.38,feetY:0,height:1.9}),false);
});
test('solid wall segments block movement',()=>{
  assert.equal(isPositionBlocked(-4,-6,obstacles,{radius:.32,feetY:0,height:1.8}),true);
});
test('A* routes between rooms through the doorway and connector',()=>{
  const path=findPath(grid,{x:0,z:0},{x:-10.7,z:-.5});
  assert.ok(path.length>0);
  assert.ok(path.every(p=>!isPositionBlocked(p.x,p.z,obstacles,{radius:.38,feetY:0,height:1.9})));
});
test('Voss spawn is moved out of the kitchen cabinet collider',()=>{
  const spawn=nearestWalkable(grid,14,-4,8);
  assert.ok(spawn);
  assert.equal(isPositionBlocked(spawn.x,spawn.z,obstacles,{radius:.38,feetY:0,height:1.9}),false);
});
test('every clue, duty, hiding spot and exit is reachable from the player start',()=>{
  const targets=[
    ['delivery ledger','clue',-10.7,-.5],['pocket watch','clue',-.8,-.3],
    ['after-hours receipt','clue',10.7,-.2],['market photograph','clue',-4.5,-4.05],
    ['sealed crate','clue',-3.9,15.35],
    ['wash dishes','duty',10.6,-.2],['sort pantry','duty',15.2,2.5],
    ['prepare guest room','duty',-13,2.4],
    ['study wardrobe','hiding',-13.25,-4.55],['pantry cupboard','hiding',13.35,3.5],
    ['front exit','exit',0,5.83]
  ];
  for(const [name,kind,x,z] of targets){
    const path=findPath(grid,playerSpawn,{x,z});
    assert.ok(path.length>0,name+' ('+kind+') should be reachable');
  }
});
