import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,readFileSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {enabled} from './phase1a.mjs';
import {importModel} from './model.mjs';

export function verify(db){
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())
    throw Error('Database integrity check failed');
}

export async function stageCampus(source,destination){
  const from=new DatabaseSync(join(source,'campus.sqlite'),{readOnly:true});
  const temp=join(destination,'staging.sqlite');
  try{
    verify(from);
    if(!enabled(from))throw Error('Stage Phase 1A first.');
    if(from.prepare("SELECT 1 FROM sqlite_schema WHERE name='buildings'").get())throw Error('Already upgraded.');
    mkdirSync(destination,{mode:0o700});
    await backup(from,temp);
    const db=new DatabaseSync(temp);
    try {
      db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; BEGIN IMMEDIATE;');
      db.exec(readFileSync(new URL('./phase1b.sql',import.meta.url),'utf8'));
      importModel(db);
      for(const table of ['accounts','logins','library_sessions','reservations','departments','profiles','admin_events']){
        const sql='SELECT count(*) n FROM '+table;
        if(db.prepare(sql).get().n!==from.prepare(sql).get().n)throw Error('Mismatch in '+table);
      }
      verify(db);
      db.exec('COMMIT');
    }finally{db.close();}
    renameSync(temp,join(destination,'campus.sqlite'));
  }finally{from.close();}
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [source,destination]=process.argv.slice(2);
  if(!source||!destination)throw Error('Supply Phase 1A source and new private destination directories.');
  await stageCampus(resolve(source),resolve(destination));
  console.log('Phase 1B staged and verified in a separate directory.');
}
