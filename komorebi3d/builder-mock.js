import {createFrameRateIndicator} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@190cd72396c338cf3811f54e4e5b0557c1292588/komorebi3d/frame-rate-indicator.js';
import {mountTestControlsPanel,mountMockTouchInput} from './dev-panel-components.js?v=tenant-modes-mock-20261217';
/* Mock-only: reflect the display mode in the black game surface. */
function renderFauxGame(state){
 const surface=document.getElementById('play-surface');
 if(!surface)return;
 const mode=state.renderMode;
 const names={map:{old:'旧2km',new:'新2km'},engine:{A:'WebGL'}};
 const shown=mode==='compare'?['A','B']:[mode];
 surface.classList.toggle('ab-compare',mode==='compare');
 surface.replaceChildren();
 for(const s of shown){
  const v=document.createElement('div');v.className='screen-view';
  const tag=document.createElement('span');tag.className='screen-tag';tag.textContent='画面'+s;
  const body=document.createElement('div');
  body.textContent='🌳 描画なし';
  const sm=document.createElement('small');
  sm.textContent='WebGL'+' / '+names.map[state.screens[s].map];
  body.appendChild(sm);v.append(tag,body);surface.appendChild(v);
  createFrameRateIndicator(v).setFps(60);
 }
}
(function(){
 const panel=document.querySelector('#test-ops-panel');
 if(!panel)return;
 // The same controls run locally without a Game API; only the game image is fake.
 const defaults={worldId:'matsudo',renderMode:'B',screens:{A:{map:'old',engine:'A'},B:{map:'new',engine:'A'}},mapVisible:false,labelDebugVisible:false,tenantFacades:'off'};let state=structuredClone(defaults);const listeners=new Set();const notify=()=>{for(const fn of listeners)fn({type:'state'});};mountTestControlsPanel(panel,{getState:()=>state,subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn);},reset:()=>{state=structuredClone(defaults);notify();},setWorld:v=>{state.worldId=v;notify();},setRenderMode:v=>{state.renderMode=v;notify();},setScreenConfig:({screen,setting,value})=>{state.screens[screen][setting]=value;notify();},setMapVisible:v=>{state.mapVisible=v;notify();},setLabelDebugVisible:v=>{state.labelDebugVisible=v;notify();},setTenantFacades:v=>{state.tenantFacades=['logo','all'].includes(v)?v:'off';notify();}});
 const readState=()=>{
  const renderMode=panel.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode||'B';
  const screens={};
  for(const screen of ['A','B']){
   screens[screen]={};
   for(const kind of ['map']){
    screens[screen][kind]=panel.querySelector('[data-screen="'+screen+'"] [data-setting="'+kind+'"] input:checked')?.value||(kind==='map'?'new':'B');
   }
  }
  return {renderMode,screens};
 };
 const update=()=>{renderFauxGame(readState());const world=panel.querySelector('[data-world][aria-pressed="true"]')?.dataset.world;const surface=document.getElementById('play-surface');if(surface)surface.dataset.world=world||'matsudo';};
 panel.addEventListener('click',event=>{if(event.target.closest('[data-mode],[data-world],#reset'))queueMicrotask(update);});
 panel.addEventListener('change',event=>{if(event.target.closest('.screen-settings input'))update();});
 update();
})();

// The game mock is a simple black-green A/B placeholder; no OSM editor overlays.

import {mountDefaultPanelLayoutEditor} from './dev-panel-layout.js?v=engine-panel-mock-20261208';
import {mountLocalStorageManager} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@190cd72396c338cf3811f54e4e5b0557c1292588/komorebi3d/local-storage-panel.js';
// Initialize the hidden optional panel before the layout parks it.
mountLocalStorageManager(document,{readOnly:true});

mountDefaultPanelLayoutEditor(document);
mountMockTouchInput(document.querySelector('.landscape-game'));
