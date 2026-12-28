import * as THREE from 'three';
import {labRooms} from '../data/firstFloor';
import type {SouthEastWingInteriorController} from './SouthEastWingInterior3D';

export function buildFirstFloor(wing: THREE.Group): SouthEastWingInteriorController {
  const floor = new THREE.Group(), roof = new THREE.Group();
  floor.name='South-East · Floor 1 · Proposed';
  floor.position.y=4.52;
  wing.add(floor);
  floor.add(roof);
  const zones: THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]=[];
  const cube=new THREE.BoxGeometry();
  const batches=new Map<number,THREE.Matrix4[]>();
  function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color)!.push(new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  const white=0xf4f5f4, navy=0x192f48, timber=0xd09e65, wall=0xe3e8ed;
  box(wall,38.5,-.12,0,46,.24,13.8);
  box(0x9db8cb,41,.01,5.48,40,.02,2.7);
  for(const x of [21,41,61])box(white,x,1.7,-1.35,.15,3.4,11.1);
  for(const {x,id,accent} of labRooms){
    box(white,x,.52,-6.8,20,1.04,.15);
    for(let i=-9;i<=9;i+=2){
      box(navy,x+i,2,-6.8,.09,2,.14);
      box(0x95c8d7,x+i,2,-6.84,1.9,1.9,.04);
    }
    box(white,x-1,1.65,4.1,18,3.3,.12);
    box(accent,x-1,1.3,4.02,18,.18,.05);
    box(navy,x-9.86,1.97,-1.3,.12,1.8,5.8);
    box(white,x-9.77,1.97,-1.3,.07,1.64,5.6);
    box(timber,x-8,.78,-1.3,1,.12,3);
    box(navy,x-8,.38,-1.3,.7,.74,2.7);
    box(accent,x,.02,5.45,19,.03,.15);
    for(let row=0;row<4;row++)for(const z of [-5.1,-2.85,.05,2.3]){
      const dx=x-5.6+row*4.05;
      box(timber,dx,.78,z,1.12,.1,1.98);
      for(const side of [-.85,.85])box(navy,dx,.37,z+side,.8,.74,.07);
      box(navy,dx-.25,1.02,z,.08,.45,.09);
      box(navy,dx-.25,1.34,z,.1,.7,1.15);
      box(accent,dx-.19,1.34,z,.025,.61,1.06);
      box(0xbce9fe,dx-.17,1.5,z,.02,.03,.9);
      box(navy,dx+.24,.855,z,.28,.045,.7);
      box(navy,dx+1,.25,z,.12,.5,.12);
      box(accent,dx+1,.49,z,.58,.13,.65);
      box(accent,dx+1.28,.8,z,.09,.64,.65);
    }
    const zone=new THREE.Mesh(new THREE.PlaneGeometry(19.85,10.75),
      new THREE.MeshBasicMaterial({transparent:true,opacity:0,color:accent,depthWrite:false}));
    zone.rotation.x=-Math.PI/2;
    zone.position.set(x,.04,-1.36);
    zone.name=id;zone.userData.roomId=id;
    floor.add(zone);zones.push(zone);
  }
  for(const [color,matrices] of batches){
    const mesh=new THREE.InstancedMesh(cube,new THREE.MeshStandardMaterial({color}),matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.castShadow=mesh.receiveShadow=true;
    floor.add(mesh);
  }
  const ceiling=new THREE.Mesh(new THREE.BoxGeometry(46,.15,13.8),new THREE.MeshStandardMaterial({color:white}));
  ceiling.position.set(38.5,3.8,0);roof.add(ceiling);
  return {interiorGroup:floor,ceilingGroup:roof,roomHitMeshes:zones,fanBladesList:[],
    setCutawayMode:cut=>{roof.visible=!cut;},
    setHighlightedRoom:id=>zones.forEach(zone=>{zone.material.opacity=zone.name===id ? 0.17:0;}),
    dispose:()=>floor.removeFromParent()};
}
