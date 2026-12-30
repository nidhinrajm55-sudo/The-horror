import test from 'node:test';
import assert from 'node:assert/strict';
import { createNavigationGrid, findPath, isPositionBlocked, nearestWalkable } from '../src/navigation.js';
import { roomWallBoxes, OUTER_DOOR_SEALS, KITCHEN_CABINET, VOSS_PATROL_POINTS } from '../src/level-geometry.js';
import { canGrabPlayer } from '../src/stealth-rules.js';

// These descriptors are the same source consumed by src/game.js to create
// the live Three.js room walls, exterior seals and kitchen cabinet.
const boxes = [];
function addBox(b) {
  boxes.push({
    minX:b.x-b.w/2,maxX:b.x+b.w/2,
    minY:b.y-b.h/2,maxY:b.y+b.h/2,
    minZ:b.z-b.d/2,maxZ:b.z+b.d/2
  });
}
for (const [x,z] of [[0,0],[0,-13],[13,0],[-13,0],[0,13]]) {
  for (const b of roomWallBoxes(x,z,12,12)) addBox(b);
}
for (const b of OUTER_DOOR_SEALS) addBox(b);

// Connector partitions are the same dimensions placed by game.js.
for (const z of [-6.5,6.5]) for (const x of [-1.7,1.7]) addBox({x,y:1.65,z,w:.22,h:3.3,d:1.2});
for (const x of [-6.5,6.5]) for (const z of [-1.7,1.7]) addBox({x,y:1.65,z,w:1.2,h:3.3,d:.22});

// Actual solid furniture that constrains the navigation checks.
for (const b of [
  {x:10.8,y:.9,z:-.2,w:3.2,h:1.5,d:1.5},
  {x:-10.7,y:.95,z:-.5,w:3,h:1.6,d:1.15},
  {x:-4.5,y:1,z:-3.9,w:1.8,h:1.6,d:.7},
  KITCHEN_CABINET,
  {x:10.3,y:1.2,z:4.5,w:1.5,h:2.2,d:.45},
  {x:-14.8,y:1.1,z:-4.7,w:1.15,h:2.1,d:.65}
]) addBox(b);

const grid = createNavigationGrid(boxes, {
  minX:-20,maxX:20,minZ:-20,maxZ:20,cellSize:.5,radius:.38,height:1.9
});
const playerSpawn = {x:0,z:9};

test('door lintels do not block a standing player or Voss',()=>{
  const northRoom = roomWallBoxes(0,0,12,12);
  const lintel = northRoom.find(b=>b.role==='lintel' && b.x===0 && b.z===-6);
  assert.ok(lintel, 'test uses the real room() lintel descriptor');
  const roomObstacles = northRoom.map(b=>({
    minX:b.x-b.w/2,maxX:b.x+b.w/2,minY:b.y-b.h/2,maxY:b.y+b.h/2,
    minZ:b.z-b.d/2,maxZ:b.z+b.d/2
  }));
  assert.equal(isPositionBlocked(0,-6,roomObstacles,{radius:.32,feetY:0,height:1.8}),false);
  assert.equal(isPositionBlocked(0,-6,roomObstacles,{radius:.38,feetY:0,height:1.9}),false);
});

test('all eight side-room outer doorways are sealed by the live level geometry',()=>{
  const eightSideRoomSeals = OUTER_DOOR_SEALS.slice(4);
  assert.equal(eightSideRoomSeals.length,8);
  const openings = [
    [-6,-13],[6,-13],[13,-6],[13,6],
    [-13,-6],[-13,6],[-6,13],[6,13]
  ];
  for (const [x,z] of openings) {
    assert.ok(eightSideRoomSeals.some(b =>
      Math.abs(x-b.x) <= b.w/2+.001 && Math.abs(z-b.z) <= b.d/2+.001
    ), 'doorway at '+x+','+z+' has a seal descriptor');
    assert.equal(isPositionBlocked(x,z,boxes,{radius:.32,feetY:0,height:1.8}),true,
      'player cannot pass through outer doorway at '+x+','+z);
  }
});

test('the front entrance remains the only unsealed exterior doorway',()=>{
  assert.equal(isPositionBlocked(0,6,boxes,{radius:.32,feetY:0,height:1.8}),false);
});

test('Voss kitchen patrol point is moved clear of the actual cabinet collider',()=>{
  const point = VOSS_PATROL_POINTS[4];
  assert.deepEqual(point,[12.5,0,-3.5]);
  assert.equal(isPositionBlocked(point[0],point[2],boxes,{radius:.38,feetY:0,height:1.9}),false);
});

test('Voss spawn search never leaves him inside the kitchen cabinet',()=>{
  const spawn = nearestWalkable(grid,14,-4,8);
  assert.ok(spawn);
  assert.equal(isPositionBlocked(spawn.x,spawn.z,boxes,{radius:.38,feetY:0,height:1.9}),false);
});

test('Voss cannot grab a hidden player unless he saw them enter',()=>{
  assert.equal(canGrabPlayer(true,false),false,'unseen entry is protected');
  assert.equal(canGrabPlayer(true,true),true,'observed entry is compromised');
  assert.equal(canGrabPlayer(false,false),true,'visible player remains vulnerable');
});

test('A* routes between rooms through the doorway and connector',()=>{
  const path=findPath(grid,{x:0,z:0},{x:-10.7,z:-.5});
  assert.ok(path.length>0);
  assert.ok(path.every(p=>!isPositionBlocked(p.x,p.z,boxes,{radius:.38,feetY:0,height:1.9})));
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
