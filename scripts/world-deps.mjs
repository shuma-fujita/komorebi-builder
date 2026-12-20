import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const prefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@9c1088b6126f5f2ab88c6d19eb674c4498867c63/';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(prefix)){
  const [path,query]=specifier.slice(prefix.length).split('?');
  return next(pathToFileURL(resolve('.world-ci',path)).href+(query?'?'+query:''),context);
 }
 return next(specifier,context);
}});
