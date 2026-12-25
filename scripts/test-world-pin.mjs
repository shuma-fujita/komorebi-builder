import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=mkdtempSync(join(tmpdir(),'world-pin-'));
try{
 for(const p of ['komorebi3d','scripts','dependencies.json'])cpSync(p,join(root,p),{recursive:true});
 const manifest=join(root,'dependencies.json');
 const old=JSON.parse(readFileSync(manifest,'utf8')).world;
 const next=old==='a'.repeat(40)?'b'.repeat(40):'a'.repeat(40);
 const run=arg=>spawnSync(process.execPath,['scripts/world-pin.mjs',arg],{cwd:root,encoding:'utf8'});
 const ok=arg=>{const r=run(arg);assert.equal(r.status,0,r.stderr);return r.stdout;};
 const orphan=join(root,'komorebi3d','unreferenced-pin-fixture.js');
 writeFileSync(orphan,'export const url="https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@'+old+'/example.js";');
 ok('--check');
 writeFileSync(manifest,JSON.stringify({world:next}));
 const mismatch=run('--check');assert.notEqual(mismatch.status,0);assert.match(mismatch.stderr,/World pin mismatch/);
 const changed=ok('--write');assert.match(changed,/\.js/);
 assert(readFileSync(orphan,'utf8').includes(next));
 ok('--check');assert.match(ok('--write'),/already aligned/);
 assert.equal(ok('--sha').trim(),next);
 writeFileSync(manifest,JSON.stringify({world:'main'}));assert.notEqual(run('--check').status,0);
 console.log('World pin migration, drift rejection and idempotence passed');
}finally{rmSync(root,{recursive:true,force:true});}
