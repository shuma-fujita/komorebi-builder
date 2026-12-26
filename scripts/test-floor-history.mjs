import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {createFloorHistory}=await import('data:text/javascript;base64,'+readFileSync('komorebi3d/maps/floor-history.js').toString('base64'));
const a={id:'node/1',l:'3',p:[[1,1]]},b={id:'node/2',l:'4',p:[[2,2]]};
let data=[a,b];const h=createFloorHistory(data);
data=[{...a,p:[[3,3]]},b];h.record('3',data);
assert.ok(h.canUndo('3',data));assert.ok(!h.canUndo('4',data));assert.ok(!h.canUndo('ALL',data));
data=[data[0],{...b,p:[[4,4]]}];h.record('4',data);
data=h.undo('3',data);assert.deepEqual(data,[a,{...b,p:[[4,4]]}]);assert.ok(!h.dirty('3',data));assert.ok(h.dirty('4',data));assert.ok(h.canRedo('3',data));
data=h.redo('3',data);assert.ok(h.dirty('3',data));data=h.undo('4',data);assert.deepEqual(data,[{...a,p:[[3,3]]},b]);
const shared={id:'node/3',levels:['3','4'],p:[[0,0]]};data=[shared];const k=createFloorHistory(data);
data=[{...shared,p:[[1,1]]}];k.record('3',data);assert.ok(k.dirty('4',data));
data=[{...shared,p:[[2,2]]}];k.record('4',data);assert.ok(!k.canUndo('3',data));data=k.undo('4',data);assert.ok(k.canUndo('3',data));data=k.undo('3',data);assert.deepEqual(data,[shared]);
console.log('Independent floor history PASS');

let d=[a,b],m=createFloorHistory(d);d=[{...a,p:[[8,8]]},b];m.record('3',d);d=[d[0],{...b,p:[[9,9]]}];m.record('4',d);d=m.discard('3',d);assert.deepEqual(d,[a,{...b,p:[[9,9]]}]);assert.ok(!m.canUndo('3',d));assert.ok(!m.canRedo('3',d));assert.ok(!m.dirty('3',d));assert.ok(m.canUndo('4',d));
let q=[shared],n=createFloorHistory(q);q=[{...shared,p:[[1,1]]}];n.record('3',q);q=[{...shared,p:[[2,2]]}];n.record('4',q);assert.equal(n.discard('3',q),null);assert.equal(n.discard('4',q),null);
console.log('Floor discard isolation PASS');

let frame=[a,b],frameHistory=createFloorHistory(frame);assert.equal(frameHistory.hasChanges(frame),false);frame=[{...a,p:[[6,6]]},b];frameHistory.record('3',frame);assert.equal(frameHistory.hasChanges(frame),true);frame=[frame[0],{...b,p:[[7,7]]}];frameHistory.record('4',frame);frame=frameHistory.undo('3',frame);assert.equal(frameHistory.hasChanges(frame),true);frame=frameHistory.discard('4',frame);assert.equal(frameHistory.hasChanges(frame),false);frame=frameHistory.redo('3',frame);assert.equal(frameHistory.hasChanges(frame),true);console.log('Building draft frame PASS');

const {restoreNodeFloor,rememberNodeFloor,readNodeFloorEdit}=await import('data:text/javascript;base64,'+readFileSync('komorebi3d/maps/node-floor-state.js').toString('base64'));
const existing={id:'node/123',t:'Node',l:'4',levels:['4'],p:[[1,2]]};
const added={id:'draft/42-A',t:'Node',l:'4',p:[[5,6]]};
const moved={...existing,p:[[3,4]]};
const session={floor:[]};
rememberNodeFloor(session,[existing],[moved,added]);
const restored=restoreNodeFloor(session,[existing]);
assert.deepEqual(restored.current,[moved,added]);
assert.deepEqual(readNodeFloorEdit(session,123),{base:existing,current:moved});
assert.deepEqual(restoreNodeFloor(session,[{...existing,p:[[8,9]]}]).current,[{...existing,p:[[8,9]]},added]);
const resumed=createFloorHistory(restored.baseline,restored.current);
assert.ok(resumed.dirty('4',restored.current));
const discarded=resumed.discard('4',restored.current);
assert.deepEqual(discarded,[existing]);
rememberNodeFloor(session,restored.baseline,discarded);
assert.equal(readNodeFloorEdit(session,123),null);
assert.deepEqual(restoreNodeFloor(session,[existing]).current,[existing]);
console.log('Session node movement, reopen and discard PASS');
