// Builder owns its test-panel preferences. Never read or delete the legacy shared keys.
export const TEST_SETTINGS_KEY='komorebi-builder-test-settings-v1';
export function restoreBuilderSettings(defaults,storage){
 const state=structuredClone(defaults);
 try{
  const saved=JSON.parse((storage??globalThis.localStorage).getItem(TEST_SETTINGS_KEY)||'null');
  if(!saved||typeof saved!=='object')return state;
  if(['matsudo','free'].includes(saved.worldId))state.worldId=saved.worldId;
  if(['A','B','compare'].includes(saved.renderMode))state.renderMode=saved.renderMode;
  for(const side of ['A','B']){
   if(['old','new'].includes(saved.screens?.[side]?.map))state.screens[side].map=saved.screens[side].map;
   
  }
  if(typeof saved.mapVisible==='boolean')state.mapVisible=saved.mapVisible;
  if(typeof saved.labelDebugVisible==='boolean')state.labelDebugVisible=saved.labelDebugVisible;
 }catch{}
 return state;
}
export function saveBuilderSettings(state,storage){
 try{
  const value={worldId:state.worldId,renderMode:state.renderMode,screens:{A:{map:state.screens.A.map},B:{map:state.screens.B.map}},mapVisible:Boolean(state.mapVisible),labelDebugVisible:Boolean(state.labelDebugVisible)};
  (storage??globalThis.localStorage).setItem(TEST_SETTINGS_KEY,JSON.stringify(value));
  return true;
 }catch{return false;}
}
