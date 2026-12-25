import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
export const worldSha=JSON.parse(readFileSync(new URL('../dependencies.json',import.meta.url),'utf8')).world;
if(!/^[a-f0-9]{40}$/.test(worldSha))throw Error('Invalid World SHA');
export const worldPrefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@'+worldSha+'/';
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);}
export function syncWorldPins(write=false){
 const paths=walk('komorebi3d').filter(p=>/\.(?:js|mjs|html|css)$/.test(p));
 paths.push(...walk('scripts').filter(p=>p.endsWith('.mjs')&&!p.endsWith('world-pin.mjs')));
 const changed=[];
 for(const file of paths){const before=readFileSync(file,'utf8');const after=before.replace(/(komorebi-world@)[a-f0-9]{40}(?=\/)/g,(_,prefix)=>prefix+worldSha);if(before!==after){changed.push(file);if(write)writeFileSync(file,after);}}
 if(changed.length&&!write)throw Error('World pin mismatch; run node scripts/world-pin.mjs --write:\n'+changed.join('\n'));
 return changed;
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){
 if(process.argv[2]==='--sha')console.log(worldSha);
 else if(process.argv[2]==='--write')console.log(syncWorldPins(true).join('\n')||'World pins already aligned');
 else if(process.argv[2]==='--check') {syncWorldPins();console.log('World pins aligned');}
 else throw Error('Use --sha, --check or --write');
}
