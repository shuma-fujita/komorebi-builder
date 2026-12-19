import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const prefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@01c3e37d8ad5fad35abc0e2f715c3fe028e46faa/';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(prefix)){
  const [path,query]=specifier.slice(prefix.length).split('?');
  return next(pathToFileURL(resolve('.world-ci',path)).href+(query?'?'+query:''),context);
 }
 return next(specifier,context);
}});
