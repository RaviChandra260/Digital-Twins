import { DatabaseSync, backup } from 'node:sqlite';
import { readFileSync, mkdirSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const original=['accounts','logins','library_sessions','reservations'];
const additions=['departments','profiles','admin_events'];

export function enabled(db) {
  return additions.every(name=>db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name));
}

function check(db) {
  if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok' ||
     db.prepare('PRAGMA foreign_key_check').get()) throw Error('Database integrity check failed');
  return original.map(table=>db.prepare('SELECT count(*) n FROM '+table).get().n).join('/');
}

// Never run DDL on the source connection. Refuse an existing destination.
export async function stageMigration(source, destination) {
  const src=new DatabaseSync(join(source,'campus.sqlite'),{readOnly:true});
  const temp=join(destination,'staging.sqlite');
  try {
    if(enabled(src)) throw Error('Phase 1A is already present');
    const baseline=check(src);
    mkdirSync(destination,{mode:0o700});
    await backup(src,temp);
    const db=new DatabaseSync(temp);
    try {
      db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; BEGIN IMMEDIATE;');
      db.exec(readFileSync(new URL('./phase1a.sql',import.meta.url),'utf8'));
      if(!enabled(db) || baseline!==check(db)) throw Error('Migration verification failed');
      for(const name of original) {
        const sql="SELECT sql FROM sqlite_schema WHERE tbl_name=? ORDER BY name";
        if(JSON.stringify(src.prepare(sql).all(name))!==JSON.stringify(db.prepare(sql).all(name)))
          throw Error('Existing schema changed');
      }
      db.exec('COMMIT');
    } finally {db.close();}
    renameSync(temp,join(destination,'campus.sqlite'));
  } finally {src.close();}
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [source,destination]=process.argv.slice(2);
  if(!source || !destination) throw Error('Supply the stopped source data folder and a NEW private destination folder');
  await stageMigration(resolve(source),resolve(destination));
  console.log('Verified a separate Phase 1A database. The application has not switched databases.');
}
