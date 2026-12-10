// Preserve the original Komorebi keys; Builder-specific map choices use a separate key.
const WORLD='komorebi3d-last-world-dev',MODE='komorebi3d-render-mode-dev',MAPS='komorebi-builder-map-sources-v1';
export function restoreBuilderSettings(defaults,storage){
 const state=structuredClone(defaults);
 try{
  storage=storage??globalThis.localStorage;
  const world=storage.getItem(WORLD),mode=storage.getItem(MODE);
  if(['matsudo','free'].includes(world))state.worldId=world;
  if(['A','B','compare'].includes(mode))state.renderMode=mode;
  const maps=JSON.parse(storage.getItem(MAPS)||'null');
  for(const side of ['A','B'])if(['old','new'].includes(maps?.[side]))state.screens[side].map=maps[side];
 }catch{}
 return state;
}
export function saveBuilderSettings(state,storage){
 try{
  storage=storage??globalThis.localStorage;
  storage.setItem(WORLD,state.worldId);
  storage.setItem(MODE,state.renderMode);
  storage.setItem(MAPS,JSON.stringify({A:state.screens.A.map,B:state.screens.B.map}));
  return true;
 }catch{return false;}
}
