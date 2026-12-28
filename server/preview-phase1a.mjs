// Standalone demonstration with fresh, empty data. Never reads CAMPUS_DATA.
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApi} from './api.mjs';
import {stageMigration} from './phase1a.mjs';

const sandbox=mkdtempSync(join(tmpdir(),'pbr-phase1a-'));
createApi(sandbox).close();
process.env.CAMPUS_DATA=join(sandbox,'preview');
process.env.PORT='4816';
await stageMigration(sandbox,process.env.CAMPUS_DATA);
console.log('Isolated preview. Use test data only. Each launch creates a new private folder.');
console.log('Setup file:',join(process.env.CAMPUS_DATA,'first-admin.txt'));
await import('./start.mjs');

