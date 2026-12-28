import type {InteriorRoomId,InteriorRoomInfo} from '../types/campus';

export const labRooms = [
  {id:'computer_a',name:'Computer Lab A',code:'Lab A',x:31,accent:0x1869bd},
  {id:'computer_b',name:'Computer Lab B',code:'Lab B',x:51,accent:0x048577}
] as const;
const world=(x:number,y:number,z:number):[number,number,number]=>[(x-z)*Math.SQRT1_2,y,(x+z)*Math.SQRT1_2];
const common={department:'Computer labs',occupancy:0,status:'Proposed layout'};
export const FIRST_FLOOR: InteriorRoomInfo[]=[
  {...common,id:'first_plan',name:'First floor · Computer labs',code:'Floor 1',capacity:32,
    description:'Two proposed computer labs connected by a shared corridor. No first-floor photos were supplied.',
    features:['Two computer labs','32 proposed student workstations','Shared corridor'],
    cameraPosition:world(41,57,5),cameraTarget:world(41,4.5,0)},
  ...labRooms.map(lab=>({...common,id:lab.id,name:lab.name,code:lab.code,capacity:16,
    description:'Proposed teaching space with four rows of networked computer desks.',
    features:['16 computer stations','Instructor desk','Presentation board'],
    cameraPosition:world(lab.x+8.8,7.6,1.8),cameraTarget:world(lab.x-5,5.65,-1.1)}))
];
export const isFirstFloor=(id?:InteriorRoomId|null)=>FIRST_FLOOR.some(room=>room.id===id);
