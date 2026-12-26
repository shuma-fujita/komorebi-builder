import {createRenderer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/RendererFactory.js';
import {createMeshRenderSnapshot} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@017111601ca5a63ab19f97de1f2d9236aa9612ed/engine/graphics/renderer/MeshRenderSnapshot.js';
import {createMapFacadeTextureLayer} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@9e6046e39dc4defa8d6d45f4901e01d7e29fec4b/komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {createLogoWorkQueue} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@9e6046e39dc4defa8d6d45f4901e01d7e29fec4b/komorebi3d/maps/logo-work-queue.js';
// Editor-only rendering: no tile loader, map view or map generation.
export function createEditorPreviewRenderer({view,onError=()=>{},onFrame=()=>{}}){
 const sides=['A','B'];let session=null;
 function release(r){r.facades?.dispose();r.facades=null;r.renderer?.dispose();r.renderer=null;r.geometry.clear();}
 function close(){
  const old=session;if(!old)return;session=null;
  for(const side of sides){const r=old[side];r.cancelled=true;if(!r.pending)release(r);r.canvas.remove();r.original.style.visibility=r.visibility;}
 }
 function open(){
  if(session)return;session={};
  for(const side of sides){
   const original=side==='A'?view.canvasA:view.canvasB,canvas=original.cloneNode(false);
   canvas.removeAttribute('id');canvas.style.cssText=original.style.cssText;canvas.style.visibility='visible';canvas.style.position='absolute';canvas.style.inset='0';canvas.style.width='100%';canvas.style.height='100%';canvas.style.pointerEvents='none';
   const r=session[side]={canvas,original,visibility:original.style.visibility,renderer:null,facades:null,geometry:new Set(),pending:true,cancelled:false,frame:0,width:0,height:0};
   original.style.visibility='hidden';original.after(canvas);
   void (async()=>{
    try{
     r.renderer=await createRenderer('A',{profile:'mesh',settings:{background:{color:'#c0d6c5'},fog:{enabled:false}}});
     if(r.cancelled)return;
     await r.renderer.initialize({canvas});if(r.cancelled)return;
     r.facades=createMapFacadeTextureLayer(r.renderer,{workQueue:createLogoWorkQueue(work=>requestAnimationFrame(()=>setTimeout(work,0)))});
    }catch(error){release(r);if(!r.cancelled)onError(side,error);}
    finally{r.pending=false;if(r.cancelled)release(r);}
   })();
  }
 }
 function frame(getScene,now){
  if(!session||document.hidden)return;
  for(const side of sides){
   const r=session[side];if(!r?.facades||r.pending||!r.renderer)continue;
   try{
    const scene=getScene(side,r.canvas.clientWidth,r.canvas.clientHeight);if(!scene)continue;
    const width=Math.round(r.canvas.clientWidth*(globalThis.devicePixelRatio||1)),height=Math.round(r.canvas.clientHeight*(globalThis.devicePixelRatio||1));
    if(width!==r.width||height!==r.height){r.renderer.resize();r.width=width;r.height=height;}
    const geometry=new Set((scene.geometry||[]).filter(Boolean));
    for(const g of r.geometry)if(!geometry.has(g))r.renderer.releaseGeometry(g);r.geometry=geometry;
    const snapshot=createMeshRenderSnapshot({frameId:++r.frame,camera:scene.camera,objects:[...geometry].map(g=>({id:g.id,geometry:g,position:[0,0,0],yaw:0,opacity:1,visible:true}))});
    r.renderer.render(snapshot,r.facades.prepare(scene.texturedFaces||[]));r.facades.releaseRetired();onFrame(side,now);
   }catch(error){release(r);onError(side,error);}
  }
 }
 return {open,close,frame,preloadLogo(id){return !!session&&sides.map(side=>session[side]?.facades?.preloadGeneric(id)??false).every(Boolean);},getResourceDiagnostics(ids){return Object.fromEntries(sides.map(side=>[side,ids.filter(id=>session?.[side]?.facades?.genericFailure(id))]));}};
}
