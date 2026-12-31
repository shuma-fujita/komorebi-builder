import {splitLevel} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@3a3945eadacfe2ad534a2555d6799a9c2547dd9b/komorebi3d/maps/osm-level-format.js';
// Per-floor history of changed entities, never a snapshot of other floors.
// A multi-level OSM entity has one shared geometry; reject stale undo/redo
// rather than overwrite a newer edit to that same entity on another floor.
const copy=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const index=items=>new Map(items.map(x=>[x.id,x]));
const membership=x=>splitLevel(x?.level);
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
 const state=level=>{if(!stacks.has(level))stacks.set(level,{undo:[],redo:[]});return stacks.get(level)};
 const matches=(data,patch,side)=>{const m=index(data);return patch.every(p=>same(m.get(p.id)??null,p[side]))};
 function apply(data,patch,side){
  const m=index(data);
  for(const p of patch){const v=p[side];if(v===null)m.delete(p.id);else m.set(p.id,copy(v));}
  committed=copy([...m.values()]);return copy(committed);
 }
 return {
  record(level,data){
   if(level==='ALL')return;
   const patch=diff(committed,data);
   if(!patch.length)return;
   const s=state(level);s.undo.push(patch);s.redo=[];committed=copy(data);
  },
  canDiscard(level,data){
   if(level==='ALL')return false;
   const patch=diff(base,data).filter(p=>membership(p.old).includes(level)||membership(p.next).includes(level));
   const own=new Set(state(level).undo.flatMap(p=>p.map(x=>x.id)));
   const other=new Set([...stacks].filter(([key])=>key!==level).flatMap(([,v])=>v.undo.flatMap(p=>p.map(x=>x.id))));
   return patch.length>0&&patch.every(p=>!other.has(p.id)&&(own.has(p.id)||[...new Set([...membership(p.old),...membership(p.next)].filter(v=>v!=null))].length===1));
  },
  discard(level,data){
   if(!this.canDiscard(level,data))return null;
   if(level==='ALL')return copy(data);
   const s=state(level),patch=diff(base,data).filter(p=>membership(p.old).includes(level)||membership(p.next).includes(level));
   const own=new Set(s.undo.flatMap(p=>p.map(x=>x.id)));
   const other=new Set([...stacks].filter(([key])=>key!==level).flatMap(([,v])=>v.undo.flatMap(p=>p.map(x=>x.id))));
   const reset=patch.filter(p=>!other.has(p.id)&& (own.has(p.id)||[...new Set([...membership(p.old),...membership(p.next)].filter(v=>v!=null))].length===1));
   const ids=new Set(reset.map(p=>p.id));s.undo=[];s.redo=[];
   for(const v of stacks.values())for(const key of ['undo','redo'])v[key]=v[key].map(p=>p.filter(x=>!ids.has(x.id))).filter(p=>p.length);
   return apply(data,reset,'old');
  },
  hasChanges(data){return diff(base,data).length>0},
  dirty(level,data){return level!=='ALL'&&diff(base,data).some(p=>membership(p.old).includes(level)||membership(p.next).includes(level))},
  canUndo(level,data){const p=state(level).undo.at(-1);return level!=='ALL'&&!!p&&matches(data,p,'next')},
  canRedo(level,data){const p=state(level).redo.at(-1);return level!=='ALL'&&!!p&&matches(data,p,'old')},
  undo(level,data){if(!this.canUndo(level,data))return null;const s=state(level),p=s.undo.pop();s.redo.push(p);return apply(data,p,'old')},
  redo(level,data){if(!this.canRedo(level,data))return null;const s=state(level),p=s.redo.pop();s.undo.push(p);return apply(data,p,'next')}
 };
}
