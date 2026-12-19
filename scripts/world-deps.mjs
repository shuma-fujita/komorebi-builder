import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const prefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@2afa772aab0729b479e05c2269da0dd22b91c3d1/';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(prefix)){
  const [path,query]=specifier.slice(prefix.length).split('?');
  return next(pathToFileURL(resolve('.world-ci',path)).href+(query?'?'+query:''),context);
 }
 return next(specifier,context);
}});
