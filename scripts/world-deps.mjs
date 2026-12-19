import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const prefix='https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@da95effb9ef655e65e81fe50d657ab9731b6164b/';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(prefix)){
  const [path,query]=specifier.slice(prefix.length).split('?');
  return next(pathToFileURL(resolve('.world-ci',path)).href+(query?'?'+query:''),context);
 }
 return next(specifier,context);
}});
