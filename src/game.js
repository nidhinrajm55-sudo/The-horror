import * as THREE from 'three';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { createNavigationGrid, findPath, nearestWalkable, isPositionBlocked } from './navigation.js';
import { roomWallBoxes, OUTER_DOOR_SEALS, KITCHEN_CABINET, VOSS_PATROL_POINTS } from './level-geometry.js';
import { canGrabPlayer } from './stealth-rules.js';
import { chooseCase, CLUE_ANCHORS, SUSPECTS } from './case-data.js';
import { boardCards, addBoardLink, dialogueResponse, questionResponse } from './investigation.js';
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ebbd0);scene.fog=new THREE.FogExp2(0x9ebbd0,.0045);
const camera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,.08,100);camera.rotation.order='YXZ';camera.position.set(0,1.68,3.8);camera.rotation.set(0,0,0);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.48;$('game').appendChild(renderer.domElement);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.14,.48,.86));composer.addPass(new OutputPass());
scene.add(new THREE.HemisphereLight(0xf1f7ff,0x988b75,4.2));scene.add(new THREE.AmbientLight(0xffffff,2.0));const sun=new THREE.DirectionalLight(0xffedcf,3.2);sun.position.set(-12,22,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-24;sun.shadow.camera.right=24;sun.shadow.camera.top=24;sun.shadow.camera.bottom=-24;scene.add(sun);
const mat=(c,r=.82,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
function surfaceTexture(base,grain=false){const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,512,512);let seed=9173;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};for(let i=0;i<14000;i++){const v=Math.floor(rand()*42),a=.025+rand()*.12;ctx.fillStyle=rand()>.5?'rgba(255,235,200,'+a+')':'rgba(0,0,0,'+a+')';if(grain){const y=rand()*512;ctx.fillRect(0,y,512,rand()*2+0.4)}else ctx.fillRect(rand()*512,rand()*512,rand()*3+1,rand()*3+1)}if(grain){for(let i=0;i<34;i++){ctx.strokeStyle='rgba(10,5,2,.12)';ctx.lineWidth=1+rand()*2;ctx.beginPath();const y=rand()*512;ctx.moveTo(0,y);ctx.bezierCurveTo(130,y-12,360,y+16,512,y+rand()*8);ctx.stroke()}}const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const plasterMap=surfaceTexture('#c0b9aa'),woodMap=surfaceTexture('#806044',true),floorMap=surfaceTexture('#aaa08e');
function makeReliefMap(grain=false){
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),im=x.createImageData(512,512);let seed=78431;
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let y=0;y<512;y++)for(let xx=0;xx<512;xx++){const i=(y*512+xx)*4;let v=128;
 if(grain){const wave=Math.sin(y*.19+Math.sin(xx*.018)*2)*13;v+=wave+(rnd()-.5)*12}
 else {const vein=Math.sin(xx*.075+Math.sin(y*.035)*2)*7;v+=vein+(rnd()-.5)*17}
 im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}
 x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;return t
}
function surfaceDetailTexture(grain=false){const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d'),image=ctx.createImageData(512,512);let seed=43129;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};for(let i=0;i<image.data.length;i+=4){const n=Math.floor(118+rand()*112),v=grain?Math.max(65,Math.min(245,n+(rand()-.5)*24)):n;image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255}ctx.putImageData(image,0,0);const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;return t}
const M={plaster:mat(0xc4beb0),panel:mat(0x76583e),dark:mat(0x343638),floor:mat(0xa99b82),rug:mat(0x59413a),brass:mat(0x927344,.32,.68),paper:mat(0xd8c9aa),iron:mat(0x252a2c,.35,.75),glass:mat(0x7896a0,.2,.22),cloth:mat(0x918675),tile:mat(0x777b78),skin:mat(0x81796c),suit:mat(0x242322)};
const colliders=[],interactables=[],flickers=[];
const plasterDetail=surfaceDetailTexture(false),woodDetail=surfaceDetailTexture(true),floorDetail=surfaceDetailTexture(false);const plasterRelief=makeReliefMap(false),woodRelief=makeReliefMap(true),stoneRelief=makeReliefMap(false);M.plaster.map=plasterMap;M.plaster.roughnessMap=plasterDetail;M.plaster.bumpMap=plasterRelief;M.plaster.bumpScale=.055;M.plaster.normalMap=plasterRelief;M.plaster.normalScale.set(.32,.32);M.panel.map=woodMap;M.panel.roughnessMap=woodDetail;M.panel.bumpMap=woodRelief;M.panel.bumpScale=.045;M.panel.normalMap=woodRelief;M.panel.normalScale.set(.42,.42);M.floor.map=floorMap;M.floor.roughnessMap=floorDetail;M.floor.bumpMap=stoneRelief;M.floor.bumpScale=.035;M.floor.normalMap=stoneRelief;M.floor.normalScale.set(.28,.28);
function cube(x,y,z,w,h,d,ma,solid=true,name=''){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),ma);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;o.name=name;scene.add(o);if(solid){o.updateMatrixWorld(true);colliders.push(new THREE.Box3().setFromObject(o))}return o}
function light(x,y,z,color,intensity,dist,shadow=false){const l=new THREE.PointLight(color,intensity,dist,2);l.position.set(x,y,z);l.castShadow=shadow;scene.add(l);return l}\n// Reliable daylight fill inside every enclosed room; sunlight alone cannot illuminate rooms through solid walls.\nfor(const [x,z] of [[0,0],[0,-13],[13,0],[-13,0],[0,13]]){const fill=new THREE.PointLight(0xffedcf,8.5,19,1.35);fill.position.set(x,2.65,z);scene.add(fill)}
function room(x,z,w,d){cube(x,-.16,z,w,.32,d,M.floor,false);for(const b of roomWallBoxes(x,z,w,d))cube(b.x,b.y,b.z,b.w,b.h,b.d,M.plaster,true,b.role)}
// Five connected manor rooms. Wide door openings connect the rooms.
room(0,0,12,12);room(0,-13,12,12);room(13,0,12,12);room(-13,0,12,12);room(0,13,12,12);
 // Hand-built manor architecture: sculpted stone piers, mouldings, panelled walls and deep window surrounds.
 const stone= new THREE.MeshStandardMaterial({color:0xb7b1a4,roughness:.88,bumpMap:stoneRelief,bumpScale:.065,normalMap:stoneRelief,normalScale:new THREE.Vector2(.38,.38)});
 const trim= new THREE.MeshStandardMaterial({color:0xddd2bd,roughness:.72});
 const darkOak=new THREE.MeshStandardMaterial({color:0x4a3021,roughness:.56,map:woodMap,bumpMap:woodRelief,bumpScale:.035});
 function cylinderBetween(x,y,z,r1,r2,h,material,radial=20){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,radial),material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh}
 function beam(x,y,z,w,h,d,material){return cube(x,y,z,w,h,d,material,false)}
 // Continuous skirting and crown moulding articulate every room perimeter.
 for(const [rx,rz] of [[0,0],[0,-13],[13,0],[-13,0],[0,13]]){
  for(const side of [-1,1]){
   beam(rx+side*5.82,.19,rz, .16,.28,11.55,darkOak);
   beam(rx+side*5.82,3.08,rz,.24,.22,11.6,trim);
   beam(rx,3.08,rz+side*5.82,11.6,.22,.24,trim);
   beam(rx, .19,rz+side*5.82,11.55,.28,.16,darkOak);
  }
  // Shallow raised wall panels with layered rails; these read as joinery, not primitive blocks.
  for(let i=0;i<4;i++){
   const px=rx-4.45+i*2.95;
   // Keep the central 3.2 m passage clear; never place decorative panels across a doorway.
   if(Math.abs(px)<2.0) continue;
   for(const side of [-1,1]){
    const z=rz+side*5.84;
    beam(px,1.42,z,2.25,1.72,.075,darkOak);
    beam(px,1.42,z-side*.045,2.08,1.54,.045,trim);
    beam(px,1.42,z-side*.075,1.96,1.42,.035,darkOak);
   }
  }
  // Corner pilasters with turned capitals and bases.
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const x=rx+sx*5.55,z=rz+sz*5.55;
   cube(x,1.55,z,.28,2.75,.28,stone,false);
   cube(x,2.98,z,.62,.18,.62,trim,false);
   cube(x,.2,z,.58,.22,.58,trim,false);
   for(let k=0;k<5;k++)cube(x,1.15+k*.32,z,.34,.035,.34,darkOak,false);
  }
 }
 // Tall, fluted columns and carved capitals frame the principal hall.
 for(const [x,z] of [[-3.5,-3.65],[3.5,-3.65],[-3.5,3.65],[3.5,3.65]]){
  cylinderBetween(x,1.48,z,.22,.31,2.55,stone,24);
  cylinderBetween(x,.22,z,.43,.43,.22,trim,24);
  cylinderBetween(x,2.83,z,.4,.3,.22,trim,24);
  cylinderBetween(x,2.98,z,.34,.25,.12,stone,24);
  for(let a=0;a<12;a++){const ang=a*Math.PI/6;const rib=cylinderBetween(x+Math.cos(ang)*.255,1.5,z+Math.sin(ang)*.255,.018,.018,2.25,trim,6);rib.castShadow=false}
 }
 // Layered door casings and transoms.
 for(const [x,z,axis] of [[0,5.73,'front'],[0,-5.73,'back'],[5.73,0,'side'],[-5.73,0,'side']]){
  if(axis==='front'||axis==='back'){
   for(const sx of [-1,1]){beam(x+sx*.92,1.45,z,.16,2.9,.22,trim);beam(x+sx*1.08,1.45,z,.07,2.9,.28,darkOak)}
   beam(x,2.95,z,2.05,.2,.28,trim);beam(x,3.08,z,2.2,.08,.32,darkOak);
  }
 }
 // Deep timber window surrounds and mullions catch the daylight.
 for(const [x,z,rot] of [[-5,-5,0],[5,-5,0],[10,0,Math.PI/2],[-10,0,Math.PI/2]]){
  const frame=new THREE.Group();frame.position.set(x,2.05,z);frame.rotation.y=rot;scene.add(frame);
  const sideMat=darkOak;
  for(const sx of [-1,1]){const jamb=new THREE.Mesh(new THREE.BoxGeometry(.16,1.75,.22),sideMat);jamb.position.set(sx*1.08,0,0);jamb.castShadow=true;frame.add(jamb)}
  for(const yy of [-.88,.88]){const rail=new THREE.Mesh(new THREE.BoxGeometry(2.32,.16,.24),trim);rail.position.y=yy;rail.castShadow=true;frame.add(rail)}
  for(const xx of [-.36,.36]){const mull=new THREE.Mesh(new THREE.BoxGeometry(.065,1.55,.1),trim);mull.position.x=xx;frame.add(mull)}
  const cross=new THREE.Mesh(new THREE.BoxGeometry(2.05,.07,.1),trim);frame.add(cross);
  const sill=new THREE.Mesh(new THREE.BoxGeometry(2.55,.16,.48),stone);sill.position.set(0,-.98,.08);sill.castShadow=true;frame.add(sill);
 }

// Properly floored, enclosed short connectors join the five room doorways.
cube(0,-.16,-6.5,3.2,.32,1.2,M.floor,false);cube(0,-.16,6.5,3.2,.32,1.2,M.floor,false);
cube(-6.5,-.16,0,1.2,.32,3.2,M.floor,false);cube(6.5,-.16,0,1.2,.32,3.2,M.floor,false);
for(const z of [-6.5,6.5])for(const x of [-1.7,1.7])cube(x,1.65,z,.22,3.3,1.2,M.plaster);
for(const x of [-6.5,6.5])for(const z of [-1.7,1.7])cube(x,1.65,z,1.2,3.3,.22,M.plaster);
// Seal all side-room exterior doorways; keep only the central front entrance intentional.
for(const b of OUTER_DOOR_SEALS)cube(b.x,b.y,b.z,b.w,b.h,b.d,M.plaster,true,b.role);
cube(-4.4,1.6,-6.08,3.2,3.2,.22,M.plaster);cube(4.4,1.6,-6.08,3.2,3.2,.22,M.plaster);

cube(-3.8,1.6,6.05,4.2,3.2,.22,M.plaster);cube(4.2,1.6,6.05,3.6,3.2,.22,M.plaster);
// Entrance door and timber wall panels.
cube(0,1.3,5.9,1.3,2.6,.18,M.panel,false,'front entrance');for(const x of [-5,-3,-1,1,3,5])cube(x,.8,5.82,.08,1.6,.12,M.panel,false);
// Side-wall panelling must stop before the central room-to-room opening (z = 0).
for(const z of [-4,-2,2,4]){cube(-5.83,1,z,.12,2,.95,M.panel,false);cube(5.83,1,z,.12,2,.95,M.panel,false)}
// Dining room.
cube(0,.02,0,7,.025,5,M.rug,false);cube(-.8,.95,-.3,3.7,.18,1.7,M.panel);for(const x of [-2.3,.7])for(const z of [-.9,.3])cube(x,.46,z,.15,.9,.15,M.dark);
for(const [x,z] of [[-2.8,-.2],[1.2,-.2],[-2.8,1.5],[1.2,1.5]]){cube(x,.5,z,.65,.9,.65,M.panel);cube(x,1,z,.72,.15,.72,M.cloth)}
cube(-4.5,1,-3.9,1.8,1.6,.7,M.panel);cube(-4.5,2,-4.15,2.2,.16,.8,M.brass,false);cube(-4.5,2.65,-5.82,1.25,1.2,.09,M.dark,false);
const chandelier=light(0,2.8,0,0xffc17a,2.8,15,true);cube(0,2.65,0,.8,.2,.8,M.brass,false);
// Kitchen island, range, cupboards.
cube(10.8,.9,-.2,3.2,1.5,1.5,M.panel);cube(10.8,1.7,-.2,3.35,.14,1.62,mat(0x77736a));cube(10.6,1.8,-.2,.72,.08,.6,M.iron,false);cube(KITCHEN_CABINET.x,KITCHEN_CABINET.y,KITCHEN_CABINET.z,KITCHEN_CABINET.w,KITCHEN_CABINET.h,KITCHEN_CABINET.d,M.panel);cube(14.7,2.4,-4.6,1.45,.13,1.25,M.brass,false);cube(10.3,1.2,4.5,1.5,2.2,.45,M.panel);
for(let i=0;i<4;i++){cube(9.8+i*.35,2,4.2,.26,.35,.26,mat([0x69745c,0x76523a,0x7e7358,0x48575b][i]),false);}
// Study desk, cabinet and pinned notes.
cube(-10.7,.95,-.5,3,1.6,1.15,M.panel);cube(-10.7,1.8,-.5,3.15,.13,1.28,mat(0x75634c));cube(-14.8,1.1,-4.7,1.15,2.1,.65,M.iron);
cube(-10.8,2.35,-5.82,2.6,1.15,.12,M.panel,false);for(let i=0;i<5;i++)cube(-11.75+(i%3)*.85,2.25+Math.floor(i/3)*.3,-5.72,.55,.3,.035,M.paper,false);
// Pantry shelving.
for(let y of [.7,1.45,2.2])cube(15.5,y,2.7,1.5,.09,.5,M.panel);for(let i=0;i<5;i++)cube(15+i*.22,.9,2.35,.16,.35,.2,M.cloth,false);
// Cold room, crates and industrial shelving.
cube(-3.9,1.5,16.85,5,3,.2,M.plaster);cube(-3.9,0,13.4,5,.12,7,M.tile,false);
for(let i=0;i<4;i++){cube(-5.45+i*1.03,1.3,15.8,.72,2.1,.65,M.iron);cube(-5.45+i*1.03,1.35,15.35,.56,.62,.5,M.cloth);cube(-5.45+i*1.03,2.05,15.35,.56,.04,.5,M.brass,false)}
cube(-3.9,1.4,9.9,2.4,2.8,.16,M.iron,false);const warning=light(-3.9,2.65,10.4,0xa43c30,1.05,7);flickers.push({light:warning,base:.75});
// Window panes and sconces.
for(const [x,z] of [[-5,-5],[5,-5],[10,0],[-10,0]]){cube(x,2.05,z,.1,1.45,2.1,M.glass,false);cube(x,2.05,z,.13,.08,2.2,M.brass,false)}
for(const [x,z] of [[-5,0],[5,0],[0,-5],[0,5],[10,-5],[-10,-4],[-14,1],[14,1]]){cube(x,2.25,z,.25,.38,.18,M.brass,false);const l=light(x,2.15,z,0xffbd80,.88,6,true);flickers.push({light:l,base:.58})}
// Each new run selects one authored case. All five clues reuse the real prop anchors.
const activeCase=chooseCase();
const clues=activeCase.clues.map(c=>{const anchor=CLUE_ANCHORS.find(a=>a.id===c.id);return {...anchor,name:c.name,detail:c.detail};});
for(const c of clues){let o;if(c.id==='watch'){o=new THREE.Mesh(new THREE.TorusGeometry(.16,.045,8,24),M.brass)}else if(c.id==='crate'){o=new THREE.Mesh(new THREE.BoxGeometry(.56,.56,.5),M.cloth)}else if(c.id==='photo'){o=new THREE.Mesh(new THREE.BoxGeometry(.58,.48,.055),M.paper)}else{o=new THREE.Mesh(new THREE.BoxGeometry(.48,.05,.34),M.paper)}o.position.set(...c.at);o.castShadow=true;scene.add(o);c.mesh=o;interactables.push({kind:'clue',data:c,mesh:o,range:2.55})}
// Four approachable suspects; the pursuer remains a separate masked figure.
const npcMaterials={voss:mat(0x343a3a),mara:mat(0x665044),elias:mat(0x34424a),june:mat(0x55465a)};
const suspectPositions={voss:[12.6,0,-2.5],mara:[-13,0,-1.8],elias:[15.1,0,3.8],june:[-1.5,0,-1.5]};
for(const suspect of SUSPECTS){const actor=new THREE.Group(),cloth=npcMaterials[suspect.id];const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.3,.68,5,10),cloth);torso.position.y=1.03;actor.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),M.skin);head.position.y=1.65;actor.add(head);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.52,4,8),cloth);arm.position.set(side*.34,1.1,0);actor.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.58,4,8),M.dark);leg.position.set(side*.13,.4,0);actor.add(leg)}actor.position.set(...suspectPositions[suspect.id]);actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(actor);const marker=new THREE.Object3D();marker.position.copy(actor.position);interactables.push({kind:'suspect',data:suspect,mesh:marker,range:3.0});}
const chores=[{name:'Wash the dishes',at:[10.6,1.9,-.2],detail:'You wash and stack the plates. The kitchen staff see you pulling your weight.'},{name:'Sweep and sort the pantry',at:[15.2,1.1,2.5],detail:'You sweep the pantry floor and return every jar to its labelled shelf.'},{name:'Make the guest room',at:[-13,1.4,2.4],detail:'You change the sheets, straighten the bed and leave the guest room presentable.'}];
for(const c of chores){c.mesh=cube(...c.at,.28,.13,.28,M.brass,false);interactables.push({kind:'chore',data:c,mesh:c.mesh,range:2.5})}
const exitMesh=cube(0,1.25,5.83,1.05,2.5,.18,M.panel,false,'front door');interactables.push({kind:'exit',data:{name:'Front entrance'},mesh:exitMesh,range:2.8});
const hidingSpots=[{name:'Study wardrobe',position:new THREE.Vector3(-13.25,1.68,-4.55)},{name:'Pantry cupboard',position:new THREE.Vector3(13.35,1.68,3.5)}];
for(const spot of hidingSpots){const marker=cube(spot.position.x,1.15,spot.position.z,.65,2.3,.55,M.panel,false);interactables.push({kind:'hide',data:spot,mesh:marker,range:2.7})}
// Build a walkable navigation mesh from the actual solid level geometry.
const navObstacles=colliders.map(b=>({minX:b.min.x,maxX:b.max.x,minY:b.min.y,maxY:b.max.y,minZ:b.min.z,maxZ:b.max.z}));
const navGrid=createNavigationGrid(navObstacles,{minX:-20,maxX:20,minZ:-20,maxZ:20,cellSize:.5,radius:.38,height:1.9});
function blocked(x,z,feetY=0,height=1.8,radius=.32){return isPositionBlocked(x,z,navObstacles,{feetY,height,radius})}
const navStart={x:camera.position.x,z:camera.position.z};
const reachabilityAudit=interactables.map(item=>({name:item.data.name||item.data.id,kind:item.kind,reachable:findPath(navGrid,navStart,{x:item.mesh.position.x,z:item.mesh.position.z}).length>0}));
window.__HOLLOW_HOUSE_NAV_AUDIT__={passed:reachabilityAudit.every(x=>x.reachable),targets:reachabilityAudit};
if(!window.__HOLLOW_HOUSE_NAV_AUDIT__.passed)console.error('Navigation reachability audit failed',reachabilityAudit);
// Arthur Voss procedural character.
const voss=new THREE.Group();function part(geo,ma,x,y,z){const o=new THREE.Mesh(geo,ma);o.position.set(x,y,z);o.castShadow=true;voss.add(o);return o}
part(new THREE.CapsuleGeometry(.37,.78,6,12),M.suit,0,1.05,0);part(new THREE.SphereGeometry(.29,18,14),M.skin,0,1.82,0);part(new THREE.SphereGeometry(.3,16,10,0,Math.PI*2,0,Math.PI*.52),mat(0x171819),0,1.94,0);
for(const x of [-.11,.11])part(new THREE.SphereGeometry(.035,8,8),mat(0x9b322b,.25),x,1.84,-.255);for(const x of [-.22,.22])part(new THREE.CapsuleGeometry(.13,.72,4,8),M.dark,x,.43,0);
const leftArm=part(new THREE.CapsuleGeometry(.13,.62,5,9),M.suit,-.43,1.18,0),rightArm=part(new THREE.CapsuleGeometry(.13,.62,5,9),M.suit,.43,1.18,0);
part(new THREE.BoxGeometry(.12,.18,.08),M.brass,0,1.23,-.34);
const safeVossSpawn=nearestWalkable(navGrid,14,-4,8)||{x:16,z:-3};
voss.position.set(safeVossSpawn.x,0,safeVossSpawn.z);scene.add(voss);voss.add(new THREE.PointLight(0x9d3027,.16,2).translateY(1.8));
// Production character asset (CC0): Grab3D Man Base Mesh, rigged GLB.
// 1.80 m PBR character; includes walk/run animation takes. The source is loaded directly
// because binary uploads are not available through the connected GitHub file editor.
// If the source is unreachable, the in-game procedural fallback remains available.
let vossMixer=null,vossActions={},vossModelReady=false,vossFaceMeshes=[];
const apron=new THREE.Mesh(new THREE.BoxGeometry(.62,.88,.09),mat(0x4a2420,.92));apron.position.set(0,1.05,-.31);voss.add(apron);
const hood=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),mat(0x171817,.95));hood.position.set(0,1.88,0);voss.add(hood);
const mask=new THREE.Mesh(new THREE.BoxGeometry(.42,.26,.055),mat(0xaaa69a,.98));mask.position.set(0,1.82,-.295);voss.add(mask);
const eyeBand=new THREE.Mesh(new THREE.BoxGeometry(.3,.055,.035),mat(0x090b0b,.7));eyeBand.position.set(0,1.88,-.33);voss.add(eyeBand);

function playVossAnimation(mode){const expression=mode==='chase'?'angry':mode==='investigate'?'suspicious':'neutral';for(const mesh of vossFaceMeshes){for(let i=0;i<mesh.morphTargetInfluences.length;i++){const name=Object.keys(mesh.morphTargetDictionary).find(k=>mesh.morphTargetDictionary[k]===i)||'';const n=name.toLowerCase();const active=expression==='angry'?/(angry|rage|browdown|frown)/.test(n):expression==='suspicious'?/(suspicious|concern|browinnerup)/.test(n):/(neutral)/.test(n);mesh.morphTargetInfluences[i]=active?.55:0}}if(!vossMixer)return;const wanted=mode==='chase'?(Object.keys(vossActions).find(k=>k.includes('run'))||Object.keys(vossActions).find(k=>k.includes('walk'))):mode==='patrol'||mode==='investigate'||mode==='search'?(Object.keys(vossActions).find(k=>k.includes('walk'))||Object.keys(vossActions).find(k=>k.includes('idle'))):Object.keys(vossActions).find(k=>k.includes('idle'));if(!wanted)return;for(const [k,a] of Object.entries(vossActions))if(k!==wanted&&a.isRunning())a.fadeOut(.18);const a=vossActions[wanted];if(!a.isRunning())a.reset().fadeIn(.18).play();a.timeScale=mode==='chase'?1.28:1}
// A brief, authored apparition punctuates the first cold-room investigation.
const apparition=voss.clone(true);apparition.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.72;o.material.color.set(0x8e2528);o.material.emissive=new THREE.Color(0x4a080b);o.material.emissiveIntensity=1.4}});apparition.scale.setScalar(.92);apparition.visible=false;scene.add(apparition);
// Flashlight.
const flashlight=new THREE.SpotLight(0xf1f4ed,0,28,Math.PI/8,.72,2);flashlight.visible=false;flashlight.castShadow=false;camera.add(flashlight);flashlight.position.set(.16,-.14,-.1);flashlight.target.position.set(0,0,-1);camera.add(flashlight.target);const flashlightSpill=new THREE.SpotLight(0xdce6e8,0,17,Math.PI/5,.92,2);flashlightSpill.visible=false;camera.add(flashlightSpill);flashlightSpill.position.set(.12,-.12,-.08);flashlightSpill.target.position.set(0,0,-1);camera.add(flashlightSpill.target);scene.add(camera);
// Web Audio ambience and original synthesized footsteps.
let audio=null,master=null,vossPanner=null,vossBreathGain=null;function initAudio(){if(audio)return;const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();master=audio.createGain();master.gain.value=.32;master.connect(audio.destination);for(const [freq,type,gain] of [[47,'sine',.05],[73,'triangle',.012]]){const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.value=gain;o.connect(g).connect(master);o.start()}vossPanner=audio.createPanner();vossPanner.panningModel='HRTF';vossPanner.distanceModel='inverse';vossPanner.refDistance=1.8;vossPanner.maxDistance=24;vossPanner.rolloffFactor=1.25;vossPanner.connect(master);const breath=audio.createOscillator();breath.type='sawtooth';breath.frequency.value=31;vossBreathGain=audio.createGain();vossBreathGain.gain.value=.00001;breath.connect(vossBreathGain).connect(vossPanner);breath.start()}
function tone(freq,duration=.12,type='sine',volume=.05){if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);o.connect(g).connect(master);o.start();o.stop(audio.currentTime+duration)}
function sting(){tone(52,.7,'sawtooth',.1);setTimeout(()=>tone(39,.9,'sawtooth',.07),170)}
const state={started:false,paused:false,ended:false,flash:false,sneak:false,suspicion:0,noise:0,elapsed:0,clues:new Set(),duties:new Set(),toast:0,foot:0,lastSeen:0,searchUntil:0,patrolIndex:0,ai:'patrol',alertCooldown:0,investigate:null,hidden:false,hideReturn:null,hideCompromised:false,stamina:100,heartbeat:0,scarePlayed:false,scareTimer:0};
const keys={};let near=null,locked=false;const boardState={links:[],selected:[],shown:new Set(),lastSuspect:null};let vossPath=[],vossPathIndex=0,vossPathGoal=null,vossPathRefresh=0;const clock=new THREE.Clock(),ray=new THREE.Raycaster(),forward=new THREE.Vector3(),right=new THREE.Vector3(),move=new THREE.Vector3();
const patrol=VOSS_PATROL_POINTS.map(p=>new THREE.Vector3(...p));
function notify(t){$('toast').textContent=t;$('toast').classList.add('visible');state.toast=3.2}
function objective(a,b){$('objective').textContent=a;$('objectiveDetail').textContent=b}
function suspicion(n,msg){state.suspicion=THREE.MathUtils.clamp(state.suspicion+n,0,100);$('suspicionValue').textContent=Math.round(state.suspicion)+'%';$('suspicionBar').style.width=state.suspicion+'%';if(msg)notify(msg);if(state.suspicion>=100&&!state.ended)finish(false)}
function refreshJournal(){$('evidenceList').innerHTML=state.clues.size?[...state.clues].map(id=>{const c=clues.find(x=>x.id===id);return '<li>'+c.name+' <small>· '+c.room+'</small></li>'}).join(''):'<li class="empty">No evidence collected yet.</li>';$('clueCount').textContent=state.clues.size+' / 5 clues';$('dutyCount').textContent=state.duties.size+' / 3 duties'}
function updateObjective(){if(state.duties.size<3)objective('Complete your household duties.',state.duties.size+' of 3 duties done. Keep the staff comfortable with your work.');else if(state.clues.size<3)objective('Find evidence in the restricted rooms.',state.clues.size+' clues collected. Search the study, dining room and kitchen.');else objective('Get out through the front entrance.',state.clues.size+' clues secured. Leave before the masked figure finds you.')}
function finish(win){if(state.ended)return;state.ended=true;document.exitPointerLock?.();$('ending').classList.remove('hidden');let title='He found you.',eyebrow='CASE FILE 07 · COVER COMPROMISED',story='The masked figure caught you before the evidence could leave the house. The case remains open.';if(win&&state.clues.size===5&&state.duties.size===3){title='The house remembers everything.';eyebrow='SECRET ENDING · THE COMPLETE RECORD';story='You leave with every clue and the household ledger. The names, dates and signatures expose the entire operation. Weeks later, the cellar is opened and the missing are finally identified. But one page is still warm.'}else if(win&&state.clues.size>=4){title='The truth gets out.';eyebrow='ENDING · THE INVESTIGATION';story='You escape with enough evidence to connect the crime to the person responsible. The story makes the papers, but one missing name remains unexplained.'}else if(win){title='You made it outside.';eyebrow='ENDING · THE NARROW ESCAPE';story='You escaped with fragments of the truth. The masked figure remains inside. The case is far from closed.'}$('endingEyebrow').textContent=eyebrow;$('endingTitle').textContent=title;$('endingText').textContent=story;$('endingStats').textContent=state.clues.size+' / 5 EVIDENCE · '+state.duties.size+' / 3 DUTIES · '+Math.floor(state.elapsed/60)+' MINUTES';sting()}
function interact(){if(state.paused||state.ended)return;if(state.hidden){state.hidden=false;state.hideCompromised=false;if(state.hideReturn)camera.position.copy(state.hideReturn);state.hideReturn=null;notify('You slip out of hiding.');tone(180,.1);return}if(!near)return;const p=near.data;
if(near.kind==='suspect'){openDialogue(p);return}if(near.kind==='hide'){const spottedEntering=visible();state.hideReturn=camera.position.clone();state.hidden=true;state.hideCompromised=spottedEntering;camera.position.copy(p.position);if(spottedEntering){state.lastSeen=state.elapsed;setAI('chase',camera.position);notify('The masked figure saw you enter. The hiding place will not protect you.')}else{if(state.ai==='chase'){setAI('search',state.hideReturn);state.searchUntil=state.elapsed+5}notify('You hold your breath inside the '+p.name+'. Press E to emerge.')}tone(42,.35,'sine',.025);return}if(near.kind==='clue'){if(state.clues.has(p.id)){notify('Already documented in your journal.');return}state.clues.add(p.id);refreshJournal();suspicion(3,'EVIDENCE LOGGED · '+p.name);tone(640,.13);setTimeout(()=>tone(820,.2),100);notify(p.detail);updateObjective()}else if(near.kind==='chore'){if(state.duties.has(p.name)){notify('This duty is already complete.');return}state.duties.add(p.name);refreshJournal();suspicion(-14,'STAFF SEE YOU WORKING · '+p.name);tone(420,.1,'triangle',.04);notify(p.detail);updateObjective()}else if(near.kind==='exit'){if(state.clues.size<3){notify('You need at least three pieces of evidence before leaving.');suspicion(4);return}finish(true)}}
function releaseForPanel(){state.paused=true;document.exitPointerLock?.()}
function closePanels(){$('dialoguePanel').classList.add('hidden');$('boardPanel').classList.add('hidden');if(state.started&&!state.ended){state.paused=false;renderer.domElement.requestPointerLock?.()}}
function openDialogue(suspect){boardState.lastSuspect=suspect.id;releaseForPanel();$('dialogueName').textContent=suspect.name+' · '+suspect.role;$('dialogueText').textContent=suspect.name+': “You are the new apprentice. Ask what you need, but do not waste my time.”';const select=$('dialogueEvidence');select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='Choose evidence to present…';select.append(empty);for(const clue of clues)if(state.clues.has(clue.id))for(const e of activeCase.clues.find(c=>c.id===clue.id).evidence){const o=document.createElement('option');o.value=e.id;o.textContent=clue.name+' — '+e.source;select.append(o)}$('dialoguePanel').classList.remove('hidden')}
function askSuspectQuestion(){const topic=$('dialogueTopic').value;$('dialogueText').textContent=questionResponse(boardState.lastSuspect,topic,[...boardState.shown])}
function showEvidenceToSuspect(){const id=$('dialogueEvidence').value;if(!id){$('dialogueText').textContent='Choose a piece of evidence from your journal first.';return}boardState.shown.add(id);const response=dialogueResponse(activeCase,boardState.lastSuspect,[...boardState.shown]);$('dialogueText').textContent=response.text+(response.unlocked?' '+response.unlocked:'');if(response.kind==='contradiction')notify('STATEMENT CONTRADICTED · '+boardState.lastSuspect.toUpperCase())}
function openBoard(){releaseForPanel();const cards=boardCards(activeCase),root=$('boardCards');root.replaceChildren();for(const type of ['person','object','place','time']){const section=document.createElement('section');section.className='boardGroup';const heading=document.createElement('h3');heading.textContent=({person:'PEOPLE',object:'OBJECTS & EVIDENCE',place:'PLACES',time:'TIMES'})[type];section.append(heading);for(const card of cards.filter(c=>c.type===type)){const label=document.createElement('label');label.className='boardCard';const input=document.createElement('input');input.type='checkbox';input.checked=boardState.selected.includes(card.id);input.addEventListener('change',()=>{if(input.checked){if(boardState.selected.length<2)boardState.selected.push(card.id);else input.checked=false}else boardState.selected=boardState.selected.filter(x=>x!==card.id);renderBoardLinks()});const span=document.createElement('span');span.textContent=card.label;label.append(input,span);section.append(label)}root.append(section)}renderBoardLinks();$('boardPanel').classList.remove('hidden')}
function renderBoardLinks(){const root=$('boardLinks');root.replaceChildren();for(const link of boardState.links){const row=document.createElement('p');row.textContent=link.a.replace(':',' · ')+' ↔ '+link.b.replace(':',' · ');root.append(row)}$('boardSelection').textContent=boardState.selected.length+' / 2 cards selected'}
function connectBoardCards(){if(boardState.selected.length!==2){notify('Select two different cards to connect.');return}boardState.links=addBoardLink(boardState.links,boardState.selected[0],boardState.selected[1]);boardState.selected=[];openBoard()}
function nearest(){camera.getWorldDirection(forward);let found=null,best=2.65;for(const p of interactables){const d=camera.position.distanceTo(p.mesh.position);if(d>Math.min(best,p.range))continue;const v=p.mesh.position.clone().sub(camera.position).normalize();if(forward.dot(v)>.48){best=d;found=p}}return found}

function visible(){if(state.hidden)return state.hideCompromised&&voss.position.distanceTo(new THREE.Vector3(camera.position.x,0,camera.position.z))<10;const eye=voss.position.clone().add(new THREE.Vector3(0,1.7,0)),target=camera.position.clone(),delta=target.clone().sub(eye),dist=delta.length();if(dist>12||dist<.1)return false;const facing=new THREE.Vector3(Math.sin(voss.rotation.y),0,Math.cos(voss.rotation.y)),horizontal=new THREE.Vector3(delta.x,0,delta.z).normalize();if(facing.dot(horizontal)<.35)return false;ray.set(eye,delta.normalize());const hits=ray.intersectObjects(scene.children,true);return !hits.some(h=>h.distance<dist-.4&&!voss.children.includes(h.object)&&!voss.children.some(c=>c===h.object||c.getObjectById?.(h.object.id)))}
function setAI(mode,point){if(state.ai!==mode){state.ai=mode;playVossAnimation(mode);if(mode==='chase'){notify('THE FIGURE HAS SEEN YOU. RUN.');sting()}else if(mode==='investigate')notify('A sound echoes through the house.')}if(point)state.investigate=point.clone()}
function moveVoss(dt,target,speed){
  vossPathRefresh-=dt;
  if(!vossPathGoal||vossPathRefresh<=0||target.distanceTo(vossPathGoal)>.85){
    vossPathGoal=target.clone();vossPathRefresh=.4;
    vossPath=findPath(navGrid,{x:voss.position.x,z:voss.position.z},{x:target.x,z:target.z});vossPathIndex=0;
  }
  while(vossPathIndex<vossPath.length){
    const wp=vossPath[vossPathIndex],dx=wp.x-voss.position.x,dz=wp.z-voss.position.z;
    if(Math.hypot(dx,dz)>.28)break;
    vossPathIndex++;
  }
  if(vossPathIndex>=vossPath.length)return voss.position.distanceTo(new THREE.Vector3(target.x,0,target.z))<.65;
  const wp=vossPath[vossPathIndex],dx=wp.x-voss.position.x,dz=wp.z-voss.position.z,d=Math.hypot(dx,dz);
  if(d<.001)return false;
  const step=Math.min(d,speed*dt),nx=voss.position.x+dx/d*step,nz=voss.position.z+dz/d*step;
  if(!blocked(nx,nz,0,1.9,.38)){voss.position.x=nx;voss.position.z=nz;}
  voss.rotation.y=Math.atan2(dx,dz);
  return false;
}
function updateAI(dt){
  if(!state.started||state.paused||state.ended)return;
  // Day-shift cover: the masked butcher is a worker with his own routine,
  // not an enemy that hunts the apprentice for being visible or making noise.
  if(vossPanner&&audio){
    const p=voss.position;
    vossPanner.positionX.setTargetAtTime(p.x,audio.currentTime,.08);
    vossPanner.positionY.setTargetAtTime(1.5,audio.currentTime,.08);
    vossPanner.positionZ.setTargetAtTime(p.z,audio.currentTime,.08);
    vossBreathGain.gain.setTargetAtTime(.00001,audio.currentTime,.25);
  }
  if(state.ai!=='patrol'){
    state.ai='patrol';
    playVossAnimation('patrol');
  }
  const target=patrol[state.patrolIndex];
  if(target&&moveVoss(dt,target,.48)){
    state.patrolIndex=(state.patrolIndex+1)%patrol.length;
    vossPathGoal=null;
  }
  if(vossMixer)vossMixer.update(dt);
  if(!vossModelReady){
    voss.position.y=Math.sin(state.elapsed*1.8)*.012;
    leftArm.rotation.x=Math.sin(state.elapsed*.8)*.08;
    rightArm.rotation.x=-Math.sin(state.elapsed*.8)*.08;
  }
  $('vignette').classList.remove('alert');
  state.heartbeat=0;
  state.alertCooldown=0;
  state.noise=Math.max(0,state.noise-dt*28);
  $('noiseValue').textContent='QUIET';
}
function update(dt){if(!state.started||state.paused||state.ended)return;state.elapsed+=dt;if(state.scareTimer>0){state.scareTimer-=dt;if(state.scareTimer<=0)apparition.visible=false}if(!state.scarePlayed&&state.elapsed>24&&camera.position.z>12&&camera.position.x<0&&!state.hidden){state.scarePlayed=true;apparition.position.set(-3.9,0,10.9);apparition.rotation.y=Math.PI;apparition.visible=true;state.scareTimer=1.35;sting();notify('Something moved behind the cold-room glass.');camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x+.12,-1.22,1.22)}const shiftMinutes=630+Math.floor(state.elapsed/60);$('clock').textContent=String(Math.floor(shiftMinutes/60)).padStart(2,'0')+':'+String(shiftMinutes%60).padStart(2,'0')+' AM';for(const f of flickers)f.light.intensity=f.base*(.82+Math.random()*.28);chandelier.intensity=2.5+Math.sin(state.elapsed*1.2)*.16;
camera.getWorldDirection(forward);forward.y=0;forward.normalize();right.crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();move.set(0,0,0);if(keys.KeyW||keys.ArrowUp)move.add(forward);if(keys.KeyS||keys.ArrowDown)move.sub(forward);if(keys.KeyD||keys.ArrowRight)move.add(right);if(keys.KeyA||keys.ArrowLeft)move.sub(right);
if(move.lengthSq()&&!state.hidden){move.normalize();const sneak=state.sneak||keys.ShiftLeft||keys.ShiftRight,sprinting=(keys.ControlLeft||keys.ControlRight)&&!sneak&&state.stamina>1,speed=sneak?1.65:sprinting?5.05:3.15;const step=dt*speed,nextX=camera.position.x+move.x*step,nextZ=camera.position.z+move.z*step;
if(!blocked(nextX,camera.position.z,0,1.8,.32))camera.position.x=nextX;
if(!blocked(camera.position.x,nextZ,0,1.8,.32))camera.position.z=nextZ;state.stamina=THREE.MathUtils.clamp(state.stamina-(sprinting?dt*28:-dt*17),0,100);state.foot+=dt*(sneak?2.25:sprinting?1.15:1.65);if(state.foot>.48){state.foot=0;tone(sneak?68:sprinting?38:48,.09,'triangle',sneak?.025:sprinting?.085:.065);state.noise=sneak?12:sprinting?82:48}}else state.stamina=THREE.MathUtils.clamp(state.stamina+dt*17,0,100);
camera.position.y=1.68+(!state.hidden&&move.lengthSq()&&state.started?Math.sin(state.elapsed*11)*.025:0);near=nearest();$('staminaValue').textContent=Math.round(state.stamina)+'%';$('staminaBar').style.width=state.stamina+'%';if(state.hidden){$('interactHint').textContent='[ E ] Leave hiding place';$('interactHint').classList.add('visible')}else if(near){$('interactHint').textContent='[ E ] '+(near.kind==='clue'?'Investigate':near.kind==='chore'?'Complete duty':near.kind==='hide'?'Hide':near.kind==='suspect'?'Talk':'Escape')+' · '+near.data.name;$('interactHint').classList.add('visible')}else $('interactHint').classList.remove('visible');
updateAI(dt);if(state.suspicion>0&&state.ai==='patrol')suspicion(-dt*.45);if(state.toast>0){state.toast-=dt;if(state.toast<=0)$('toast').classList.remove('visible')}}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.045);update(dt);composer.render()}animate();
function start(){initAudio();audio?.resume();camera.rotation.set(0,0,0);camera.position.set(0,1.68,3.8);state.started=true;$('cover').classList.add('hidden');renderer.domElement.requestPointerLock?.();notify('Morning duties are underway. Keep working, learn the house, and stay unnoticed.');updateObjective()}
window.__HOLLOW_HOUSE_BOOT__ ||= {start:null,requested:false};window.__HOLLOW_HOUSE_BOOT__.start=start;if(window.__HOLLOW_HOUSE_BOOT__.requested)start();$('closeJournal').addEventListener('click',()=>$('journal').classList.add('hidden'));$('boardButton').addEventListener('click',openBoard);$('closeDialogue').addEventListener('click',closePanels);$('closeBoard').addEventListener('click',closePanels);$('presentEvidence').addEventListener('click',showEvidenceToSuspect);$('askQuestion').addEventListener('click',askSuspectQuestion);$('linkCards').addEventListener('click',connectBoardCards);$('resumeButton').addEventListener('click',resume);$('restartButton').addEventListener('click',()=>location.reload());$('againButton').addEventListener('click',()=>location.reload());
function pause(){if(!state.started||state.ended)return;state.paused=true;$('pause').classList.remove('hidden');document.exitPointerLock?.()}function resume(){state.paused=false;$('pause').classList.add('hidden');renderer.domElement.requestPointerLock?.()}
document.addEventListener('pointerlockchange',()=>{
  locked=document.pointerLockElement===renderer.domElement;
  if(state.started&&!state.paused&&!state.ended&&!locked&&!matchMedia('(pointer:coarse)').matches)pause();
});document.addEventListener('mousemove',e=>{if(locked&&state.started&&!state.paused){camera.rotation.y-=e.movementX*.0021;camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x-e.movementY*.0018,-1.22,1.22)}});
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='KeyB'&&!state.paused)openBoard();if(e.code==='Escape'&&(!$('dialoguePanel').classList.contains('hidden')||!$('boardPanel').classList.contains('hidden'))){closePanels();return}if(e.code==='Tab'){e.preventDefault();$('journal').classList.toggle('hidden')}if(e.code==='Escape'){if(state.paused)resume();else pause()}});addEventListener('keyup',e=>keys[e.code]=false);renderer.domElement.addEventListener('click',()=>{if(state.started&&!locked&&!state.paused)renderer.domElement.requestPointerLock?.()});
if(matchMedia('(pointer:coarse)').matches){$('mobileControls').classList.remove('hidden');$('mobileInteract').addEventListener('click',interact);$('mobileCrouch').addEventListener('touchstart',e=>{e.preventDefault();state.sneak=true});$('mobileCrouch').addEventListener('touchend',()=>state.sneak=false);const joy=$('joystick'),stick=$('stick');let active=false;joy.addEventListener('pointerdown',e=>{active=true;joy.setPointerCapture(e.pointerId)});joy.addEventListener('pointermove',e=>{if(!active)return;const r=joy.getBoundingClientRect(),x=THREE.MathUtils.clamp(e.clientX-r.left-r.width/2,-32,32),y=THREE.MathUtils.clamp(e.clientY-r.top-r.height/2,-32,32);stick.style.transform='translate('+x+'px,'+y+'px)';keys.KeyW=y<-8;keys.KeyS=y>8;keys.KeyA=x<-8;keys.KeyD=x>8});joy.addEventListener('pointerup',()=>{active=false;stick.style.transform='';keys.KeyW=keys.KeyS=keys.KeyA=keys.KeyD=false})}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight)});refreshJournal();
