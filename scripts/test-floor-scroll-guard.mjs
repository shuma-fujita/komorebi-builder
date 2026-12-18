import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {guardSheetScroll}=await import('data:text/javascript;base64,'+readFileSync('komorebi3d/maps/sheet-scroll-guard.js').toString('base64'));
class FakeElement {
 constructor(parent=null,isTabs=false){this.parentElement=parent;this.isTabs=isTabs;this.scrollHeight=100;this.clientHeight=100;this.scrollTop=0;this.events=new Map()}
 contains(el){for(let p=el;p;p=p.parentElement)if(p===this)return true;return false}
 closest(selector){for(let p=this;p;p=p.parentElement)if(p.isTabs)return p;return null}
 addEventListener(name,fn,options){if(options?.capture)this.events.set(name,fn)}
 removeEventListener(){}
}
globalThis.Element=FakeElement;
const mask=new FakeElement(),sheet=new FakeElement(mask),grip=new FakeElement(sheet),tabs=new FakeElement(sheet,true),button=new FakeElement(tabs),outside=new FakeElement(mask),row=new FakeElement(sheet);
const guard=guardSheetScroll(mask,sheet,grip);
function swipe(target,x=40,y=2){let blocked=false;mask.events.get('touchstart')({target,changedTouches:[{identifier:1,clientX:0,clientY:0}]});mask.events.get('touchmove')({target,changedTouches:[{identifier:1,clientX:x,clientY:y}],cancelable:true,preventDefault(){blocked=true}});mask.events.get('touchend')({changedTouches:[{identifier:1}]});return blocked}
assert.equal(swipe(button),false,'horizontal swipe with vertical jitter must not be cancelled');
assert.equal(swipe(tabs),false);
assert.equal(swipe(grip),true);
assert.equal(swipe(outside),true);
assert.equal(swipe(row),true);
sheet.scrollHeight=300;sheet.scrollTop=100;assert.equal(swipe(row,0,20),false);
let blocked=false;mask.events.get('wheel')({target:button,deltaX:40,deltaY:1,cancelable:true,preventDefault(){blocked=true}});assert.equal(blocked,false);
guard.destroy();console.log('Floor tab scroll guard PASS');
