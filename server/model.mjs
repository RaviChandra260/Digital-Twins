import { CAMPUS_BUILDINGS, SOUTH_EAST_WING_ROOMS } from '../src/data/campusData.ts';
import { FIRST_FLOOR } from '../src/data/firstFloor.ts';

export const buildings = CAMPUS_BUILDINGS.map(({id,name,code,floors,category})=>({
  id,name,code,levels:['core','academic','annex','workshop'].includes(category)?floors:0
}));
export const spaces = [SOUTH_EAST_WING_ROOMS,FIRST_FLOOR].flatMap((list,level)=>
  list.slice(1).map(({id,name,code,capacity})=>({
    id,name,level,capacity,code:code.toUpperCase().replaceAll(' ','-')
  }))
);
export function importModel(db) {
  const insert=(sql,...args)=>db.prepare(sql).run(...args).lastInsertRowid;
  for(const b of buildings){
    const building=insert('INSERT INTO buildings(code,name,model_key) VALUES(?,?,?)',b.code,b.name,b.id);
    for(let level=0;level<b.levels;level++){
      const floor=insert('INSERT INTO floors(code,name,building_id,level) VALUES(?,?,?,?)',
        level?'F'+level:'GF',level?'Floor '+level:'Ground floor',building,level);
      if(b.id!=='wing_se')continue;
      for(const r of spaces.filter(r=>r.level===level)){
        const room=insert('INSERT INTO rooms(code,name,floor_id,capacity,room_key) VALUES(?,?,?,?,?)',
          r.code,r.name,floor,r.capacity,r.id);
        if(level===1 || r.id==='electronics_lab'){
          insert('INSERT INTO laboratories(code,name,room_id,stations) VALUES(?,?,?,?)',
            level?'SE-'+r.code:'SE-EMBED',level?r.name:'Circuits & Embedded Lab',room,level?16:0);
        }
      }
    }
  }
}
