// Session-only geometry edits. Existing nodes and new nodes use the same
// floor identity and point record; authoritative geometry stays separate.
const copy=value=>structuredClone(value);
const isNode=e=>e?.t==='Node'&&/^(?:node\/[1-9]\d*|draft\/[1-9]\d*-[A-Z]+)$/.test(String(e.id))&&Array.isArray(e.p)&&e.p.length===1&&e.p[0]?.length===2&&e.p[0].every(Number.isFinite);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function restoreNodeFloor(state,original){
 const baseline=copy(original);
 const saved=new Map((state.floor||[]).filter(isNode).map(e=>[String(e.id),e]));
 const edits=state.nodeEdits??new Map();
 const current=baseline.map(e=>{
  const patch=edits.get(String(e.id));
  // Never reapply a session edit to a changed authoritative point.
  return patch&&same(patch.base,e)?copy(patch.current):e;
 });
 for(const e of saved.values())if(String(e.id).startsWith('draft/'))current.push(copy(e));
 return {baseline,current};
}
export function rememberNodeFloor(state,baseline,current){
 const base=new Map(baseline.filter(isNode).map(e=>[String(e.id),e]));
 state.nodeEdits=new Map();
 for(const e of current.filter(isNode)){
  const original=base.get(String(e.id));
  if(original&&!same(original,e))state.nodeEdits.set(String(e.id),{base:copy(original),current:copy(e)});
 }
 state.floor=copy(current);
}
export function readNodeFloorEdit(state,id){
 const patch=state?.nodeEdits?.get('node/'+String(id));
 return patch?copy(patch):null;
}
