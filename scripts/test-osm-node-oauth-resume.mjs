import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {captureOsmDraftNodeResumeItem,isOsmDraftNodeResumeItem,restoreOsmDraftNodeState,
 captureOsmEditorPreviewSource,isOsmEditorPreviewSource,saveOsmLoginResume,consumeOsmLoginResume}
 from '../komorebi3d/maps/osm-login-resume.js';

const store=new Map();
globalThis.sessionStorage={getItem:key=>store.get(key)??null,
 setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
const building={type:'building',osmType:'way',osmId:4433,
 bounds:[0,10,0,10],height:12,previewTile:{id:'0_0',gridX:0,gridY:0,sizeM:2000},
 previewSource:{type:'way',id:4433,tags:{building:'yes'},
  geometry:[{lat:35.78,lon:139.9},{lat:35.78,lon:139.91},{lat:35.79,lon:139.91},{lat:35.78,lon:139.9}]}};
const original={kind:'poi',osmType:'node',osmId:'draft/7',draftNode:true,
 draftPoint:[3.25,-4.75],draftName:'node A',name:'node A',
 tags:{name:'GU',brand:'GU',level:'4','brand:wikidata':'Q5512642'}};
const preview=captureOsmEditorPreviewSource({building,shops:[original]});
assert(isOsmEditorPreviewSource(preview,'way:4433'));
const item=captureOsmDraftNodeResumeItem(original);
assert(isOsmDraftNodeResumeItem(item));
assert.notStrictEqual(item.draftPoint,original.draftPoint);
assert.notStrictEqual(item.tags,original.tags);
assert.equal(captureOsmDraftNodeResumeItem({...original,createAttempt:{changesetId:'5'}}),null);
assert.equal(captureOsmDraftNodeResumeItem({...original,draftPoint:[Infinity,0]}),null);
assert.equal(captureOsmDraftNodeResumeItem({...original,osmId:'draft/x'}),null);
const snapshot={kind:'poi',osmType:'node',osmId:item.osmId,draftNode:true,
 item,ownerKey:'way:4433',mapSource:'new',view:'review',
 rows:[{key:'name',value:'GU'},{key:'level',value:'4'}],productionDraft:{...item.tags},preview};
const state='abcdefghijklmnopqrstuvwxyz1234';
const game={world:'builder',screen:'B',source:'new',tile:'0_0',renderMode:'B'};
assert(saveOsmLoginResume({environment:'production',state,game,editor:snapshot},1000));
assert.equal(consumeOsmLoginResume('?code=x&state=wrong',1200),null);
assert(!store.size,'state mismatch is consumed once');
assert(saveOsmLoginResume({environment:'production',state,game,editor:snapshot},1000));
const result=consumeOsmLoginResume('?code=oauth&state='+state,1200);
assert.deepEqual(result.editor,snapshot);
assert.equal(consumeOsmLoginResume('?code=oauth&state='+state,1300),null);
const drafts={items:[],floor:[],names:new Map(),nextId:1};
const restored=restoreOsmDraftNodeState(drafts,result.editor.item);
assert(restored);
assert.equal(restored.osmId,'draft/7');
assert.deepEqual(restored.draftPoint,[3.25,-4.75]);
assert.deepEqual(restored.tags,original.tags);
assert.equal(drafts.floor[0].level,'4');
assert.equal(drafts.nextId,8);
assert.equal(drafts.names.get('draft/7'),'node A');
const again=restoreOsmDraftNodeState(drafts,{...item,tags:{name:'GU edited',level:'5'}});
assert.strictEqual(again,restored);
assert.equal(drafts.items.length,1);
assert.equal(drafts.floor.length,1);
assert.equal(drafts.floor[0].level,'5');
restored.createAttempt={changesetId:'123'};
assert.equal(restoreOsmDraftNodeState(drafts,item),null,'never resume a prior create attempt');
assert(saveOsmLoginResume({environment:'production',state,game,editor:snapshot},1000));
assert.equal(consumeOsmLoginResume('?code=x&state='+state,1000+30*60*1000+1),null,'expired OAuth editor');
const labels=readFileSync('komorebi3d/maps/map-labels.js','utf8');
assert.match(labels,/const ENABLE_NODE_CREATE_SEND=true;/,'production node creation is explicitly released');
assert.match(labels,/productionLogin\.disabled=productionBusy\|\|\(newNode&&Boolean\(item\.createAttempt\)\)/);
assert.match(labels,/restoreOsmDraftNodeState\(draftState\(snapshot\.ownerKey\),snapshot\.item\)/);
assert.match(labels,/captureOsmDraftNodeResumeItem\(\{\.\.\.item,tags:captureDraft\(\)\}\)/);
assert.match(labels,/isOsmEditorPreviewSource\(restore\?\.preview,originalOwnerKey\)/);
console.log('Unsent node OAuth snapshot, state isolation, draft restoration and release gate PASS');

const {osmElementPageUrl,osmChangesetPageUrl,osmSuccessPageLinks}=await import('../komorebi3d/maps/osm-element-page-url.js');
assert.equal(osmChangesetPageUrl('production','345'),'https://www.openstreetmap.org/changeset/345');
assert.equal(osmChangesetPageUrl('old','345'),null);
assert.equal(osmChangesetPageUrl('production','draft/1'),null);
assert.deepEqual(osmSuccessPageLinks('production',{osmType:'node',osmId:'draft/7',draftNode:true,createAttempt:{changesetId:'345'}}),{elementUrl:null,changesetUrl:null});
const created={osmType:'node',osmId:'draft/7',draftNode:true,createAttempt:{changesetId:'345',officialId:'123456789'}};
assert.deepEqual(osmSuccessPageLinks('production',created),{elementUrl:'https://www.openstreetmap.org/node/123456789',changesetUrl:'https://www.openstreetmap.org/changeset/345'});
assert.deepEqual(osmSuccessPageLinks('production',{osmType:'node',osmId:'123456789',osmChangesetId:'345'}),{elementUrl:'https://www.openstreetmap.org/node/123456789',changesetUrl:'https://www.openstreetmap.org/changeset/345'});
assert.deepEqual(osmSuccessPageLinks('old',created),{elementUrl:null,changesetUrl:null});
assert.equal(osmSuccessPageLinks('production',{osmType:'way',osmId:'678'},'456').changesetUrl,'https://www.openstreetmap.org/changeset/456');
assert.equal(osmElementPageUrl('production',{type:'node',id:'draft/7'}),null);
// Builder persists the official identity; World owns display records.
assert.match(labels,/finishUnifiedNodeSend\(item\.osmId,result\.id,result\.version\)/);
assert.doesNotMatch(labels,/writeDrafts|readDrafts|usesUnifiedDraft/);
assert.doesNotMatch(labels,/state\.confirmed/);
assert.match(labels,/if\(newNode\)item.createAttempt=\{\.\.\.item.createAttempt,changesetId:result.changesetId,officialId:result.id\}/);
assert.match(labels,/const ENABLE_NODE_CREATE_SEND=true;/);
console.log('OSM success link contract PASS');

const {captureOsmNodePositionResume,restoreOsmNodePositionResume}=await import('../komorebi3d/maps/osm-login-resume.js');
const sourceNode={type:'node',id:'123',version:8,lat:35.78,lon:139.9,tags:{name:'Shop'}};
const moveReview={osm:{type:'node',id:'123',version:8},basePosition:{lat:35.78,lon:139.9},position:{lat:35.7801,lon:139.9002}};
const move=captureOsmNodePositionResume(moveReview);
assert(move);
const moveSnapshot={...snapshot,osmId:'123',item:{kind:'poi',osmType:'node',osmId:'123'},nodePosition:move,originalOsmSource:sourceNode};
assert(saveOsmLoginResume({environment:'production',state,game,editor:moveSnapshot},1000));
const resumedMove=consumeOsmLoginResume('?code=oauth&state='+state,1200).editor;
assert.deepEqual(restoreOsmNodePositionResume(resumedMove.nodePosition,resumedMove.originalOsmSource),move);
assert.equal(restoreOsmNodePositionResume(move,{...sourceNode,version:9}),null);
assert.equal(restoreOsmNodePositionResume(move,{...sourceNode,lat:35.79}),null);
assert.equal(restoreOsmNodePositionResume(move,{...sourceNode,id:'124'}),null);
assert.equal(restoreOsmNodePositionResume(move,{...sourceNode,visible:false}),null);
assert.equal(captureOsmNodePositionResume({...moveReview,position:{lat:91,lon:139.9}}),null);
assert.equal(captureOsmNodePositionResume({...moveReview,position:moveReview.basePosition}),null);
console.log('Existing-node OAuth coordinate round-trip and stale source rejection PASS');
