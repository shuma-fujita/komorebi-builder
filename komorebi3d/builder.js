import {createRenderer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@aeb84fc88f3e60c9c5a0717815ab2dd5e3a3551e/engine/3d/renderer/RendererFactory.js';
import {createMeshGeometry,createMeshRenderSnapshot} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@aeb84fc88f3e60c9c5a0717815ab2dd5e3a3551e/engine/3d/renderer/MeshRenderSnapshot.js';
import {loadMap} from './maps/map-loader.js';
import {createMapBuildSteps} from './maps/map-builder.js';
import {createMapLabels} from './maps/map-labels.js';
import {createBuildingEditorPreview,buildingEditorCamera} from './maps/building-editor-preview.js';
import {createMapFacadeTextureLayer,prepareFacadeImageMetadata} from './maps/map-facade-textures.js';
import {createLogoWorkQueue} from './maps/logo-work-queue.js';
const $=id=>document.getElementById(id);
const host=$('surface'),button=$('load');
let canvas=$('map'),renderer,facades,labels,objects=[],faces=[],preview=null,edit=null,gesture={},frame=0,ready=false,busy=false;
let x=0,z=0,distance=160,drag=null;
const status=s=>{$('status').textContent=s};
const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
const workQueue=createLogoWorkQueue(work=>requestAnimationFrame(()=>setTimeout(work,0)));
const drawItem=(geometry,id)=>({id,geometry,position:[0,0,0],yaw:0,opacity:1,visible:true});
function camera(){return {eye:[x,distance*.65,z+distance],target:[x,0,z],fovDegrees:45,near:.1,far:2200};}
function refreshPreview(draft=null){preview=edit?.building?createBuildingEditorPreview(edit.building,edit.shops,createMeshGeometry,draft):null;}
function bindCanvas(){
 canvas.addEventListener('pointerdown',e=>{if(edit)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;if(drag.moved){x=Math.max(-1000,Math.min(1000,x-dx*distance/400));z=Math.max(-1000,Math.min(1000,z-dy*distance/400));drag.x=e.clientX;drag.y=e.clientY;}});
 canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&!busy){const hit=labels?.hitTest(e.clientX,e.clientY);if(hit)labels.openHit(hit);else labels?.selectTappedBuildingAt(e.clientX,e.clientY);}drag=null;});
 canvas.addEventListener('pointercancel',()=>{drag=null});
 canvas.addEventListener('wheel',e=>{if(edit)return;e.preventDefault();distance=Math.max(15,Math.min(800,distance*Math.exp(e.deltaY*.001)));},{passive:false});
}
async function load(){
 if(busy||edit)return;busy=true;button.disabled=true;ready=false;
 try{
  labels?.dispose();labels=null;facades?.dispose();renderer?.dispose();renderer=null;
  const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;bindCanvas();
  objects=[];faces=[];preview=null;x=0;z=0;distance=160;
  const source=$('source').value;
  renderer=await createRenderer($('backend').value,{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:true,mode:'linear',color:'#c0d6c5',start:1000,end:2200}}});
  await renderer.initialize({canvas});facades=createMapFacadeTextureLayer(renderer,{workQueue});
  labels=createMapLabels(host,{screen:'A',mapSource:source,onEditorStateChange:(open,details)=>{edit=open?details:null;gesture={};refreshPreview();button.disabled=busy||open;},onEditorPreviewGesture:g=>{gesture=g;},onEditorDraftChange:refreshPreview});
  ready=true;await prepareFacadeImageMetadata();
  const map=await loadMap({source,tileId:$('tile').value,onLog:status});
  const steps=createMapBuildSteps(map,{halfSize:1000,timeBatched:true,splitPreparation:true});
  let control,started=performance.now(),index=0;
  for(;;){
   const result=steps.next(control);control=undefined;
   if(result.done){labels.setLabels(result.value.labels);labels.setBuildingFeatures(result.value.mapFeatures);status('地図生成完了: '+result.value.counts.buildings+' 建物');break;}
   const step=result.value;
   if(step.type==='batch'){
    for(const mesh of step.batch.meshes){if(!mesh.positions.length)continue;const id='map:'+index++;objects.push(drawItem(createMeshGeometry({id,positions:mesh.positions,normals:mesh.normals,colors:mesh.colors}),id));}
    faces.push(...(step.batch.texturedFaces||[]));labels.appendLabels(step.batch.labels||[]);labels.appendBuildingFeatures(step.batch.mapFeatures||[]);status('地図生成 '+step.processed+' / '+step.total);
   }
   if(step.type==='feature'&&performance.now()-started>=6){control={flush:true,playerX:x,playerZ:z};}
   if(step.type==='batch'||step.type==='preparation'||performance.now()-started>=6){await yieldFrame();started=performance.now();}
  }
 }catch(error){status('読み込み失敗: '+error.message);console.error(error);}
 finally{busy=false;button.disabled=Boolean(edit);}
}
function render(){
 requestAnimationFrame(render);if(!ready||!renderer)return;
 try{
  const pose=preview?{...buildingEditorCamera(preview,canvas.clientWidth/Math.max(1,canvas.clientHeight),gesture),fovDegrees:45,near:.1,far:2200}:camera();
  const items=preview?[...preview.meshes,...preview.liveMeshes.values()].map((g,i)=>drawItem(g,'preview:'+i)):objects;
  const width=Math.round(canvas.clientWidth*(window.devicePixelRatio||1)),height=Math.round(canvas.clientHeight*(window.devicePixelRatio||1));if(width!==canvas._builderWidth||height!==canvas._builderHeight){renderer.resize();canvas._builderWidth=width;canvas._builderHeight=height;}renderer.render(createMeshRenderSnapshot({frameId:++frame,camera:pose,objects:items}),facades.prepare(preview?preview.texturedFaces:faces));facades.releaseRetired();
  if(!edit)labels?.update(pose,{x,y:distance*.65,z});
 }catch(error){ready=false;status('描画失敗: '+error.message);console.error(error);}
}
document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{if(edit)return;switch(b.dataset.move){case 'left':x-=20;break;case 'right':x+=20;break;case 'forward':z-=20;break;case 'back':z+=20;break;case 'near':distance/=1.2;break;case 'far':distance*=1.2;break;}x=Math.max(-1000,Math.min(1000,x));z=Math.max(-1000,Math.min(1000,z));distance=Math.max(15,Math.min(800,distance));}));
button.addEventListener('click',load);requestAnimationFrame(render);load();
