import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sha=JSON.parse(readFileSync('dependencies.json','utf8')).world;
const files=execFileSync('git',['ls-files','-z','komorebi3d','scripts'],{encoding:'utf8'}).split('\0').filter(p=>/\.(js|mjs|html|css)$/.test(p));
for(const file of files)for(const match of readFileSync(file,'utf8').matchAll(/komorebi-world@([a-f0-9]{40})/g))assert.equal(match[1],sha,file);
console.log('Independent tracked World pin audit PASS');
