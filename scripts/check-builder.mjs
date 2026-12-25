import {worldSha} from './world-pin.mjs';
import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);}
const files=walk('komorebi3d').filter(p=>p.endsWith('.js'));
for(const file of files){
 const code=readFileSync(file,'utf8');
 const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:code,encoding:'utf8'});
 if(result.status!==0)throw new Error(file+'\n'+result.stderr);
 for(const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.{1,2}\/[^'"]+)['"]/g)){
  const target=resolve(dirname(file),match[1].split(/[?#]/)[0]);
  if(!existsSync(target))throw new Error(file+': missing '+match[1]);
 }
}
if(!existsSync('komorebi3d/dev.html'))throw new Error('Missing Builder entry');
console.log('Checked '+files.length+' JavaScript modules');

// Only the live entry graphs must share World module identity. Protected mock
// and retired local assets are not part of the running product.
const live=new Set();
function trace(file){
 file=resolve(file);if(live.has(file))return;live.add(file);
 const code=readFileSync(file,'utf8');
 for(const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.{1,2}\/[^'"]+)['"]/g)){
  const target=resolve(dirname(file),match[1].split(/[?#]/)[0]);
  if(target.endsWith('.js'))trace(target);
 }
}
trace('komorebi3d/builder.js');trace('komorebi3d/editor-plugin-host.js');
const expected=worldSha;
const errors=[];
for(const file of live)for(const m of readFileSync(file,'utf8').matchAll(/komorebi-world@([a-f0-9]{40})/g)){
 if(m[1]!==expected)errors.push('Mixed World reference: '+file+' '+m[1]);
}
if(errors.length)throw new Error(errors.join('\n'));
console.log('Live World module identity checked across '+live.size+' local modules');
