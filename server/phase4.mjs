import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,readFileSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verify} from './phase1b.mjs';

export function hasSmart(db){
  return !!db.prepare("SELECT 1 FROM sqlite_schema WHERE name='site_events'").get();
}
export async function stageSmart(source,destination){
  const from=new DatabaseSync(join(source,'campus.sqlite'),{readOnly:true});
  const temp=join(destination,'staging.sqlite');
  try{
    verify(from);
    if(hasSmart(from))throw Error('Already upgraded.');
    if(!from.prepare("SELECT 1 FROM sqlite_schema WHERE name='student_items'").get())
      throw Error('Stage Phase 3 first.');
    mkdirSync(destination,{mode:0o700});
    await backup(from,temp);
    const db=new DatabaseSync(temp);
    try {
      db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; BEGIN IMMEDIATE;');
      db.exec(readFileSync(new URL('./phase4.sql',import.meta.url),'utf8'));
      if(!hasSmart(db))throw Error('Smart migration failed.');
      for(const {name,sql} of from.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()){
        const count='SELECT count(*) n FROM "'+name.replaceAll('"','""')+'"';
        if(db.prepare(count).get().n!==from.prepare(count).get().n ||
           db.prepare("SELECT sql FROM sqlite_schema WHERE name=?").get(name)?.sql!==sql)
          throw Error('Mismatch in '+name);
      }
      verify(db);
      db.exec('COMMIT');
    }finally{db.close();}
    renameSync(temp,join(destination,'campus.sqlite'));
  }finally{from.close();}
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [source,destination]=process.argv.slice(2);
  if(!source||!destination)throw Error('Supply Phase 3 source and a new private destination.');
  await stageSmart(resolve(source),resolve(destination));
  console.log('Phase 4 staged on a verified copy.');
}
