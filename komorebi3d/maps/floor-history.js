import {splitLevel} from './floor-level.js?v=osm-level-20261227';
// Per-floor history of changed entities, never a snapshot of other floors.
// A multi-level OSM entity has one shared geometry; reject stale undo/redo
// rather than overwrite a newer edit to that same entity on another floor.
const copy=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const index=items=>new Map(items.map(x=>[x.id,x]));
const levels=x=>splitLevel(x?.level);
function diff(before,after){
 const a=index(before),b=index(after);
 return [...new Set([...a.keys(),...b.keys()])].flatMap(id=>{
  const old=a.get(id)??null,next=b.get(id)??null;
  return same(old,next)?[]:[{id,old:copy(old),next:copy(next)}];
 });
}
export function createFloorHistory(initial,current=initial){
 const base=copy(initial),stacks=new Map();
 let committed=copy(current);
 const state=l=>{if(!stacks.has(l))stacks.set(l,{undo:[],redo:[]});return stacks.get(l)};
 const matches=(data,patch,side)=>{const m=index(data);return patch.every(p=>same(m.get(p.id)??null,p[side]))};
 function apply(data,patch,side){
  const m=index(data);
  for(const p of patch){const v=p[side];if(v===null)m.delete(p.id);else m.set(p.id,copy(v));}
  committed=copy([...m.values()]);return copy(committed);
 }
 return {
  record(l,data){
   if(l==='ALL')return;
   const patch=diff(committed,data);
   if(!patch.length)return;
   const s=state(l);s.undo.push(patch);s.redo=[];committed=copy(data);
  },
  canDiscard(l,data){
   if(l==='ALL')return false;
   const patch=diff(base,data).filter(p=>levels(p.old).includes(l)||levels(p.next).includes(l));
   const own=new Set(state(l).undo.flatMap(p=>p.map(x=>x.id)));
   const other=new Set([...stacks].filter(([key])=>key!==l).flatMap(([,v])=>v.undo.flatMap(p=>p.map(x=>x.id))));
   return patch.length>0&&patch.every(p=>!other.has(p.id)&&(own.has(p.id)||[...new Set([...levels(p.old),...levels(p.next)].filter(v=>v!=null))].length===1));
  },
  discard(l,data){
   if(!this.canDiscard(l,data))return null;
   if(l==='ALL')return copy(data);
   const s=state(l),patch=diff(base,data).filter(p=>levels(p.old).includes(l)||levels(p.next).includes(l));
   const own=new Set(s.undo.flatMap(p=>p.map(x=>x.id)));
   const other=new Set([...stacks].filter(([key])=>key!==l).flatMap(([,v])=>v.undo.flatMap(p=>p.map(x=>x.id))));
   const reset=patch.filter(p=>!other.has(p.id)&& (own.has(p.id)||[...new Set([...levels(p.old),...levels(p.next)].filter(v=>v!=null))].length===1));
   const ids=new Set(reset.map(p=>p.id));s.undo=[];s.redo=[];
   for(const v of stacks.values())for(const key of ['undo','redo'])v[key]=v[key].map(p=>p.filter(x=>!ids.has(x.id))).filter(p=>p.length);
   return apply(data,reset,'old');
  },
  hasChanges(data){return diff(base,data).length>0},
  dirty(l,data){return l!=='ALL'&&diff(base,data).some(p=>levels(p.old).includes(l)||levels(p.next).includes(l))},
  canUndo(l,data){const p=state(l).undo.at(-1);return l!=='ALL'&&!!p&&matches(data,p,'next')},
  canRedo(l,data){const p=state(l).redo.at(-1);return l!=='ALL'&&!!p&&matches(data,p,'old')},
  undo(l,data){if(!this.canUndo(l,data))return null;const s=state(l),p=s.undo.pop();s.redo.push(p);return apply(data,p,'old')},
  redo(l,data){if(!this.canRedo(l,data))return null;const s=state(l),p=s.redo.pop();s.undo.push(p);return apply(data,p,'next')}
 };
}
