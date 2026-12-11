import {TouchStick} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-engine@19bb795e1c552e228dc32c99241cd52db3e94c74/engine/controller/input/TouchStick.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const MIN_ZOOM_FACTOR=15/160,MAX_ZOOM_FACTOR=800/160;
export class InvisibleTouchAdapter {
 constructor(movePad,cameraPad){
  this.movement=new TouchStick({pad:movePad,radius:64,deadzone:.08});
  this.cameraPad=cameraPad;this.active=true;
  this.cameraPointers=new Map();this.pinchDistance=0;this.zoomFactor=1;
  this.dragX=0;this.dragY=0;
  this.listeners=[
   ['pointerdown',e=>{
    if(!this.active||this.cameraPointers.has(e.pointerId)||this.cameraPointers.size>=2)return;
    e.preventDefault();
    this.cameraPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.cameraPointers.size===2){
     this.dragX=0;this.dragY=0;
     this.pinchDistance=this.measurePinch();
    }
    try{cameraPad.setPointerCapture?.(e.pointerId)}catch(_){}
   }],
   ['pointermove',e=>{
    const prev=this.cameraPointers.get(e.pointerId);
    if(!this.active||!prev)return;
    e.preventDefault();
    if(this.cameraPointers.size===1){
     this.dragX+=e.clientX-prev.x;this.dragY+=e.clientY-prev.y;
    }
    this.cameraPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.cameraPointers.size===2){
     const distance=this.measurePinch();
     if(this.pinchDistance>4&&distance>4){
      this.zoomFactor=clamp(this.zoomFactor*this.pinchDistance/distance,MIN_ZOOM_FACTOR,MAX_ZOOM_FACTOR);
     }
     this.pinchDistance=distance;
    }
   }],
   ['pointerup',e=>this.endCameraPointer(e)],
   ['pointercancel',e=>this.endCameraPointer(e)],
   ['lostpointercapture',e=>this.endCameraPointer(e)]
  ];
  cameraPad.style.touchAction='none';
  for(const [name,handler] of this.listeners)cameraPad.addEventListener(name,handler);
 }
 measurePinch(){
  if(this.cameraPointers.size!==2)return 0;
  const [a,b]=[...this.cameraPointers.values()];
  return Math.hypot(a.x-b.x,a.y-b.y);
 }
 endCameraPointer(e){
  if(!this.cameraPointers.has(e.pointerId))return;
  this.cameraPointers.delete(e.pointerId);
  // Do not replay leftover swipe movement when returning to one finger.
  this.dragX=0;this.dragY=0;this.pinchDistance=0;
  try{if(this.cameraPad.hasPointerCapture?.(e.pointerId))this.cameraPad.releasePointerCapture(e.pointerId)}catch(_){}
 }
 poll(){
  const move=this.movement.poll();
  return {moveX:move.x,moveY:move.y,cameraX:0,cameraY:0,reset:false};
 }
 takeCameraDrag(){
  const drag={x:this.dragX,y:this.dragY};
  this.dragX=0;this.dragY=0;return drag;
 }
 resetZoom(){this.zoomFactor=1;}
 clear(){
  this.movement.clear();
  const ids=[...this.cameraPointers.keys()];
  this.cameraPointers.clear();
  this.dragX=0;this.dragY=0;this.pinchDistance=0;
  for(const id of ids){
   try{if(this.cameraPad.hasPointerCapture?.(id))this.cameraPad.releasePointerCapture(id)}catch(_){}
  }
 }
 pause(){this.active=false;this.movement.pause();this.clear();}
 resume(){this.movement.resume();this.active=true;}
 dispose(){
  this.pause();this.movement.dispose();
  for(const [name,handler] of this.listeners)this.cameraPad.removeEventListener(name,handler);
  this.listeners=[];
 }
}

export function mountGameScrollGuard(view){
const gameTouchIds=new Set();
if(view){
 const touchStart=event=>{
  for(const touch of event.changedTouches)gameTouchIds.add(touch.identifier);
 };
 const touchMove=event=>{
  if(!event.cancelable||!gameTouchIds.size)return;
  for(const touch of event.changedTouches){
   if(gameTouchIds.has(touch.identifier)){event.preventDefault();return;}
  }
 };
 const touchEnd=event=>{
  for(const touch of event.changedTouches)gameTouchIds.delete(touch.identifier);
 };
 for(const zone of [view.movePad,view.cameraPad])
  zone.addEventListener('touchstart',touchStart,{passive:true});
 document.addEventListener('touchmove',touchMove,{capture:true,passive:false});
 document.addEventListener('touchend',touchEnd,{capture:true,passive:true});
 document.addEventListener('touchcancel',touchEnd,{capture:true,passive:true});
 window.addEventListener('blur',()=>gameTouchIds.clear());
 window.addEventListener('pagehide',()=>gameTouchIds.clear());
}

}
