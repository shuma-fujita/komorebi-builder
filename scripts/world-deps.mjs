import {worldPrefix} from './world-pin.mjs';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const prefix=worldPrefix;
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(prefix)){
  const [path,query]=specifier.slice(prefix.length).split('?');
  return next(pathToFileURL(resolve('.world-ci',path)).href+(query?'?'+query:''),context);
 }
 return next(specifier,context);
}});
