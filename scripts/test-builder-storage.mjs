import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreBuilderSettings,saveBuilderSettings} from '../komorebi3d/builder-settings.js?v=unified-test-settings-20261210';
import {readOsmChange,planOsmChanges} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@7a454cc6594ff0e7fd598d751b29118ac142f21c/komorebi3d/maps/osm-pending-changes.js?v=osm-base-changes-20261206';
import {recordConfirmedOsmTagChanges,readEditorOsmChange,releaseEditorOsmChange,saveEditorOsmChange} from '../komorebi3d/maps/osm-edit-storage.js?v=persistent-storage-only-20261219';
const store=new Map();
globalThis.localStorage={get length(){return store.size;},key:i=>[...store.keys()][i],getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const defaults={worldId:'matsudo',renderMode:'B',mapVisible:false,labelDebugVisible:false};
assert.deepEqual(restoreBuilderSettings(defaults),defaults);
const changed=structuredClone(defaults);changed.renderMode='A';changed.worldId='free';changed.mapVisible=true;changed.labelDebugVisible=true;
assert(saveBuilderSettings(changed));assert.deepEqual(restoreBuilderSettings(defaults),changed);
assert.deepEqual([...store.keys()],['komorebi-builder-test-settings-v1']);
assert(!JSON.parse(localStorage.getItem('komorebi-builder-test-settings-v1')).screens,'Legacy map source settings must not be persisted');
localStorage.setItem('komorebi-builder-test-settings-v1',JSON.stringify({worldId:'free',renderMode:'A',screens:{A:{map:'old'},B:{map:'new'}},mapVisible:true,labelDebugVisible:true}));
assert.deepEqual(restoreBuilderSettings(defaults),changed,'Legacy map selection must be ignored');
localStorage.setItem('komorebi3d-render-mode-dev','compare');assert.equal(restoreBuilderSettings(defaults).renderMode,'A');
localStorage.removeItem('komorebi-builder-test-settings-v1');assert.deepEqual(restoreBuilderSettings(defaults),defaults);
assert.equal(localStorage.getItem('komorebi3d-render-mode-dev'),'compare');
const record=recordConfirmedOsmTagChanges({type:'way',id:'123',version:7,changes:{name:'new'},baseTags:{name:'old'}});
assert(record.persisted);assert.equal(readOsmChange('way','123').osmVersion,7);assert.equal(localStorage.getItem('komorebi3d:osm-tag-changes:v2:way/123'),null);
assert.throws(()=>saveEditorOsmChange({type:'way',id:'123',osmVersion:null,changes:{name:'draft'},baseTags:{name:'old'}}));
const v3plan=planOsmChanges([{type:'way',id:123,version:6,tags:{name:'old'}}],[readOsmChange('way','123')],{source:'new',containsPosition:()=>false});
assert.equal(v3plan.elements[0].tags.name,'new');
const absorbed=planOsmChanges([{type:'way',id:123,version:7,tags:{name:'new'}}],[readOsmChange('way','123')],{source:'new',containsPosition:()=>false});
assert.deepEqual(absorbed.absorbed,[record.key]);
// Legacy keys do not participate in editor reads or writes.
localStorage.removeItem(record.key);
const oldKey='komorebi3d:osm-tag-changes:v2:way/123';
const oldValue=JSON.stringify({type:'way',id:'123',osmVersion:7,changes:{name:'legacy'},baseTags:{name:'old'}});
localStorage.setItem(oldKey,oldValue);
assert.equal(readEditorOsmChange('way','123'),null);
saveEditorOsmChange({type:'way',id:'123',osmVersion:null,changes:{name:'draft'},baseTags:{name:'new'}});
assert.equal(readEditorOsmChange('way','123').changes.name,'draft');
assert.equal(localStorage.getItem(oldKey),oldValue);
releaseEditorOsmChange('way','123');
assert.equal(readEditorOsmChange('way','123'),null);
assert.equal(localStorage.getItem(oldKey),oldValue);
localStorage.removeItem(oldKey);
// A failed confirmed write must not create an in-memory overlay.
const setItem=localStorage.setItem;
localStorage.setItem=()=>{throw Error('quota');};
assert.throws(()=>recordConfirmedOsmTagChanges({type:'node',id:'456',version:2,changes:{name:'new'},baseTags:{name:'old'}}),/quota/);
assert.equal(readOsmChange('node','456'),null);
localStorage.setItem=setItem;
const b=readFileSync('komorebi3d/builder.js','utf8');
assert(b.includes('const editorConnection=mountEditor({'));const plugin=readFileSync('komorebi3d/editor-plugin-host.js','utf8');assert(plugin.includes('onConfirmedOsmTagSave:value=>'));assert(plugin.includes('onReviewStorageChange:change=>'));assert(b.includes('komorebi:local-storage-deleted'));assert(b.includes('saveBuilderSettings(state)'));
console.log('Builder settings and OSM storage PASS');

const envSource=readFileSync('komorebi3d/maps/osm-environments.js','utf8');
const oauthSource=readFileSync('komorebi3d/maps/osm-oauth.js','utf8');
const {OSM_PRODUCTION,OSM_CALLBACK_URLS}=await import('data:text/javascript;base64,'+Buffer.from(envSource).toString('base64'));
const {createOsmOAuth}=await import('data:text/javascript;base64,'+Buffer.from(oauthSource).toString('base64'));
const authStore=new Map();globalThis.sessionStorage={getItem:k=>authStore.get(k)??null,setItem:(k,v)=>authStore.set(k,v),removeItem:k=>authStore.delete(k)};
let assigned='',tokenRequests=0;
const page=(href)=>{globalThis.location={href,search:new URL(href).search,origin:new URL(href).origin,assign:url=>{assigned=url;}};};
globalThis.history={replaceState(){}};
const oldFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{tokenRequests++;assert.equal(options.body.get('redirect_uri'),location.href.split('?')[0]);return {ok:true,json:async()=>({access_token:'mock-token',scope:'write_api'})};};
for(const env of [OSM_PRODUCTION]){
 const auth=createOsmOAuth(env,{loadClientId:async()=> 'mock-client',configError:'config',loginRequiredError:'login'});
 for(const uri of OSM_CALLBACK_URLS){
  page(uri+'?debug=1#view');assigned='';
  await auth.startLogin(()=>true);
  const request=new URL(assigned),state=request.searchParams.get('state');
  assert.equal(request.searchParams.get('redirect_uri'),uri);
  assert.equal(request.searchParams.get('code_challenge_method'),'S256');
  const wrong=OSM_CALLBACK_URLS.find(x=>x!==uri);
  const before=tokenRequests;
  page(wrong+'?code=mock&state='+state);await auth.finishLogin();assert.equal(tokenRequests,before);assert(authStore.has(env.authKey));
  page(uri+'?code=mock&state=wrong');await auth.finishLogin();assert.equal(tokenRequests,before);assert(authStore.has(env.authKey));
  page(uri+'?code=mock&state='+state);await auth.finishLogin();assert.equal(tokenRequests,before+1);assert(auth.hasToken());assert(!authStore.has(env.authKey));
  assert.equal(localStorage.getItem(env.tokenKey),'mock-token');assert(!authStore.has(env.tokenKey));
  const reopened=createOsmOAuth(env,{loadClientId:async()=> 'mock-client',configError:'config',loginRequiredError:'login'});
  authStore.clear();assert.equal(reopened.readToken(),'mock-token');
  await auth.finishLogin();assert.equal(tokenRequests,before+1);
  localStorage.removeItem(env.tokenKey);assert(!reopened.hasToken());assert.throws(()=>reopened.readToken(),/login/);
  localStorage.setItem(env.tokenKey,'new-token');auth.forgetToken('old-token');assert.equal(auth.readToken(),'new-token');auth.forgetToken('new-token');assert(!auth.hasToken());
 }
 page('https://shuma-fujita.github.io/unregistered/dev.html');assigned='';await assert.rejects(()=>auth.startLogin(),/登録済み/);assert.equal(assigned,'');
 page(OSM_CALLBACK_URLS[1]);await assert.rejects(()=>auth.startLogin(()=>false),/編集内容/);assert(!authStore.has(env.authKey));assert.equal(assigned,'');
}
globalThis.fetch=oldFetch;
console.log('Builder and Play OAuth callback allowlist / PKCE / state isolation PASS');

// Real ESM imports, preserving query-string identities, not independent source mocks.
const apiModule=await import('../komorebi3d/maps/osm-api.js?v=osm-production-only-20261219');
const envModule=await import('../komorebi3d/maps/osm-environments.js?v=osm-production-only-20261219');
assert.doesNotThrow(()=>apiModule.createOsmApi(envModule.OSM_PRODUCTION));
assert.throws(()=>apiModule.createOsmApi({...envModule.OSM_PRODUCTION}),/環境設定/);
await import('../komorebi3d/maps/osm-production-write.js?v=osm-persistent-login-20261219');
console.log('Actual OSM transport/auth module identity PASS');



const {saveUnifiedOsmEdit,saveUnifiedNodeDraft,startUnifiedNodeSend,finishUnifiedNodeSend}=await import('../komorebi3d/maps/osm-edit-storage.js?v=persistent-storage-only-20261219');
const draftId='draft/builder-test';
const position={lat:35.78,lon:139.90};
const saved=saveUnifiedNodeDraft({id:draftId,position,tags:{name:'Example'}});
assert.equal(saved.key,'komorebi3d:osm-changes:v3:node/'+draftId);
saveUnifiedNodeDraft({id:draftId,position,tags:{name:'Example',level:'4'}});
startUnifiedNodeSend(draftId,'1234');
assert.throws(()=>startUnifiedNodeSend(draftId,'1235'));
assert.throws(()=>saveUnifiedNodeDraft({id:draftId,position,tags:{name:'Changed'}}));
const done=finishUnifiedNodeSend(draftId,'98765',1);
assert.equal(localStorage.getItem(saved.key),null);
assert.deepEqual(done.entry.position,position);
assert.equal(done.entry.changes.level,'4');
assert.equal(done.entry.version,1);
const modified=saveUnifiedOsmEdit({type:'node',id:'98765',osmVersion:2,changes:{name:'Updated'},baseTags:{name:'Example',level:'4'}});
assert.equal(modified.entry.operation,'create');
assert.deepEqual(modified.entry.position,position);
assert.equal(modified.entry.changes.level,'4');
assert.throws(()=>saveUnifiedOsmEdit({type:'node',id:'98765',osmVersion:null,changes:{name:'Draft'},baseTags:{}}));
assert.equal(localStorage.getItem('komorebi3d:osm-tag-changes:v2:node/98765'),null);
console.log('Builder unified storage adapter PASS');

// Saved status and tag-diff regressions: unsent is never confirmed.
const {pendingOsmLabel,PENDING_OSM_LABEL,PENDING_GEOFABRIK_LABEL,syncPendingTagRows}=await import('../komorebi3d/maps/osm-pending-tag-visual.js');
assert.equal(pendingOsmLabel({osmVersion:null}),PENDING_OSM_LABEL);
assert.equal(pendingOsmLabel({osmVersion:14}),PENDING_GEOFABRIK_LABEL);
assert.equal(pendingOsmLabel({}), '');
const {buildOsmTagReview}=await import('../komorebi3d/maps/osm-tag-review.js');
const review=buildOsmTagReview({osm:{type:'node',id:'821386703',version:13},originalTags:{shop:'convenience',name:'old',wheelchair:'yes'},rows:[{key:'shop',value:'convenience'},{key:'name',value:'new'},{key:'level',value:'0'}]});
assert.deepEqual({...review.changes},{name:'new',wheelchair:null,level:'0'});
let note=null;
const row={children:[{value:'level'}],classList:{contains:()=>true,toggle(){}},querySelectorAll:()=>note?[note]:[],appendChild(n){note=n;n.isConnected=true;}};
globalThis.document={createElement:()=>({dataset:{},remove(){note=null;}})};
syncPendingTagRows({children:[row]},{entry:{osmVersion:null,changes:{level:'0'}}});assert.equal(note.textContent,PENDING_OSM_LABEL);
syncPendingTagRows({children:[row]},{entry:{osmVersion:14,changes:{level:'0'}}});assert.equal(note.textContent,PENDING_GEOFABRIK_LABEL);
syncPendingTagRows({children:[row]},{entry:null});assert.equal(note,null);
console.log('OSM pending labels and tag diff PASS');

// Exercise actual preview/serialization with a minimal in-memory DOM, no OSM network.
const {readOsmUpdatePreview}=await import('../komorebi3d/maps/osm-production-write.js?v=optional-visible-20261226');
class PreviewElement {
 constructor(tagName){this.tagName=tagName;this.attrs=new Map();this.children=[];}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 getAttribute(k){return this.attrs.get(k)??null;}
 get attributes(){return [...this.attrs].map(([name,value])=>({name,value}));}
 get firstElementChild(){return this.children[0]??null;}
 appendChild(e){this.children.push(e);return e;}
}
const previewDoc=()=>({documentElement:new PreviewElement('osm'),createElement:n=>new PreviewElement(n),importNode(e){const copy=new PreviewElement(e.tagName);for(const [k,v] of e.attrs)copy.setAttribute(k,v);return copy;}});
globalThis.document={createElement:n=>new PreviewElement(n),implementation:{createDocument:previewDoc}};
const serialize=e=>'<'+e.tagName+[...e.attrs].map(([k,v])=>' '+k+'="'+v+'"').join('')+'>'+e.children.map(serialize).join('')+'</'+e.tagName+'>';
globalThis.XMLSerializer=class{serializeToString(d){return serialize(d.documentElement);}};
const rawNode={type:'node',id:821386703,version:13,lat:35.78,lon:139.90,tags:{shop:'convenience'}};
const nodeReview={osm:{type:'node',id:'821386703',version:13},originalTags:rawNode.tags,changes:{level:'0'},tags:{...rawNode.tags,level:'0'}};
const nodePreview=readOsmUpdatePreview(nodeReview,rawNode);
assert.equal(nodePreview.payload.osm.node.version,13);
assert.equal(Object.hasOwn(nodePreview.payload.osm.node,'visible'),false);
assert.match(nodePreview.xml,/<tag k="level" v="0">/);
assert.equal(readOsmUpdatePreview(nodeReview,{...rawNode,visible:true}).payload.osm.node.visible,true);
assert.throws(()=>readOsmUpdatePreview(nodeReview,{...rawNode,visible:false}),/削除済み/);
assert.throws(()=>readOsmUpdatePreview(nodeReview,{...rawNode,visible:'true'}),/visible/);
assert.throws(()=>readOsmUpdatePreview(nodeReview,{...rawNode,version:14}),/version/);
assert.throws(()=>readOsmUpdatePreview(nodeReview,{...rawNode,lat:undefined}),/座標/);
for(const type of ['way','relation']){
 const src={type,id:123,version:2,tags:{name:'old'}};
 const rev={osm:{type,id:'123',version:2},originalTags:src.tags,changes:{name:'new'},tags:{name:'new'}};
 assert.throws(()=>readOsmUpdatePreview(rev,src),/構成node|member/);
 const valid=type==='way'?{...src,nodes:[1,2]}:{...src,members:[{type:'node',ref:1,role:''}]};
 const result=readOsmUpdatePreview(rev,valid);
 assert.equal(Object.hasOwn(result.payload.osm[type],'visible'),false);
 assert.equal(result.payload.osm[type][type==='way'?'nd':'member'].length,type==='way'?2:1);
}
console.log('Optional visible / deleted element / source metadata regression PASS');

// GU: the creation is confirmed but absent from the Geofabrik snapshot.
const {resolveProductionEditSource}=await import('../komorebi3d/maps/osm-confirmed-edit-source.js');
const gu={type:'node',id:'14520886401',operation:'create',osmVersion:1,position:{lat:35.7839703,lon:139.9025831},baseTags:{},changes:{name:'GU',level:'4',brand:'GU','brand:wikidata':'Q5512642'}};
const guSource=resolveProductionEditSource(null,gu,'node',gu.id);
assert.equal(guSource.version,1);assert.equal(guSource.lat,gu.position.lat);assert.equal(guSource.tags.name,'GU');
const guReview={osm:{type:'node',id:gu.id,version:1},originalTags:guSource.tags,tags:{...guSource.tags,shop:'clothes'},changes:{shop:'clothes'}};
const guPreview=readOsmUpdatePreview(guReview,guSource);
assert.equal(guPreview.payload.osm.node.version,1);assert.match(guPreview.xml,/<tag k="shop" v="clothes">/);
assert.equal(resolveProductionEditSource(null,{...gu,osmVersion:null},'node',gu.id),null);
 // Incomplete map snapshots must not hide a confirmed local creation.
 for(const raw of [{type:'node',id:gu.id},{type:'node',id:gu.id,version:1,tags:{name:'GU'}},{type:'node',id:gu.id,version:null,tags:{name:'GU'}}]){
  const recovered=resolveProductionEditSource(raw,gu,'node',gu.id);
  assert.deepEqual(recovered,guSource);
  assert.equal(readOsmUpdatePreview(guReview,recovered).payload.osm.node.version,1);
 }
 const capturedGu=structuredClone(guSource);
 assert.equal(resolveProductionEditSource(capturedGu,null,'node',gu.id),capturedGu);
 const newerIncomplete={type:'node',id:gu.id,version:2,tags:{name:'newer'}};
 assert.equal(resolveProductionEditSource(newerIncomplete,gu,'node',gu.id),newerIncomplete);
 assert.equal(resolveProductionEditSource({type:'node',id:gu.id,visible:false},gu,'node',gu.id).visible,false);
 assert.equal(resolveProductionEditSource({type:'node',id:gu.id,visible:'true'},gu,'node',gu.id).visible,'true');
 assert.equal(resolveProductionEditSource({type:'node',id:'999'},gu,'node',gu.id).id,'999');
 assert.equal(resolveProductionEditSource({type:'node',id:gu.id},{...gu,osmVersion:null},'node',gu.id).version,undefined);

const rawExisting={type:'node',id:'992',version:3,lat:35.78,lon:139.9,tags:{name:'old'}};
const sentExisting={type:'node',id:'992',operation:'modify',osmVersion:4,baseTags:{name:'old'},changes:{name:'new'}};
assert.equal(resolveProductionEditSource(rawExisting,sentExisting,'node','992').version,4);
assert.equal(resolveProductionEditSource({...rawExisting,version:2},sentExisting,'node','992'),null);
const exact={...rawExisting,version:4,tags:{name:'new'}};
assert.equal(resolveProductionEditSource(null,{...sentExisting,confirmedSource:exact},'node','992').tags.name,'new');
 assert.equal(resolveProductionEditSource({...rawExisting,version:undefined},sentExisting,'node','992'),null);
 assert.equal(resolveProductionEditSource({...rawExisting,lat:undefined},sentExisting,'node','992'),null);
 for(const type of ['way','relation']){
  const raw={type,id:'123',version:4,tags:{name:'new'}};
  const geometry=type==='way'?{nodes:[1,2]}:{members:[{type:'node',ref:'1',role:''}]};
  const confirmedSource={...raw,...geometry};
  const saved={type,id:'123',operation:'modify',osmVersion:4,baseTags:{name:'old'},changes:{name:'new'},confirmedSource};
  const recovered=resolveProductionEditSource(raw,saved,type,'123');
  assert.deepEqual({...recovered,tags:{...recovered.tags}},confirmedSource);
  const review={osm:{type,id:'123',version:4},originalTags:recovered.tags,changes:{name:'newer'},tags:{name:'newer'}};
  assert.equal(readOsmUpdatePreview(review,recovered).payload.osm[type].version,4);
  assert.equal(resolveProductionEditSource({...raw,version:5},saved,type,'123').version,5);
 }

assert.equal(resolveProductionEditSource({...rawExisting,version:5},sentExisting,'node','992').version,5);
assert.equal(resolveProductionEditSource({...rawExisting,visible:false},sentExisting,'node','992').visible,false);
console.log('Confirmed creation and consecutive update baseline PASS');

// Store exact successful PUT source, including subsequent edits before map absorption.
const guStorageKey='komorebi3d:osm-changes:v3:node/'+gu.id;
localStorage.setItem(guStorageKey,JSON.stringify(gu));
const guV2Source={type:'node',id:gu.id,version:2,...gu.position,tags:{...guSource.tags,shop:'clothes'}};
recordConfirmedOsmTagChanges({type:'node',id:gu.id,version:2,changes:{shop:'clothes'},baseTags:guSource.tags,confirmedSource:guV2Source});
const storedGu=readOsmChange('node',gu.id);
assert.equal(storedGu.osmVersion,2);
assert.equal(storedGu.operation,'create');
assert.equal(storedGu.changes.shop,'clothes');
assert.equal(storedGu.changes.name,'GU');
assert.deepEqual(JSON.parse(JSON.stringify(storedGu.confirmedSource)),guV2Source);
const guAgain=resolveProductionEditSource(null,storedGu,'node',gu.id);
assert.equal(guAgain.version,2);assert.equal(guAgain.tags.shop,'clothes');
const guV3Source={...guV2Source,version:3,tags:{...guV2Source.tags,level:'5'}};
recordConfirmedOsmTagChanges({type:'node',id:gu.id,version:3,changes:{level:'5'},baseTags:guAgain.tags,confirmedSource:guV3Source});
assert.equal(readOsmChange('node',gu.id).confirmedSource.tags.level,'5');
const newerRaw={...guV3Source,version:5,lat:35.784,tags:{...guV3Source.tags,name:'GU Matsudo'}};
assert.equal(resolveProductionEditSource(newerRaw,readOsmChange('node',gu.id),'node',gu.id).version,5);
const guV6Source={...newerRaw,version:6,tags:{...newerRaw.tags,level:'4'}};
recordConfirmedOsmTagChanges({type:'node',id:gu.id,version:6,changes:{level:'4'},baseTags:newerRaw.tags,confirmedSource:guV6Source});
assert.equal(readOsmChange('node',gu.id).confirmedSource.tags.name,'GU Matsudo');
assert.equal(readOsmChange('node',gu.id).position.lat,35.784);
console.log('Consecutive successful PUT persistence and newer source replacement PASS');



// Management panel protects confirmed v3 records and permits explicit removal of unsent reviews.
const {deleteLocalStorageKey}=await import('../komorebi3d/local-storage-panel.js');
const currentGu=localStorage.getItem(guStorageKey);
assert(currentGu);
assert.throws(()=>deleteLocalStorageKey(guStorageKey,currentGu),/本番送信済み/);
assert.equal(localStorage.getItem(guStorageKey),currentGu);
const reviewKey='komorebi3d:osm-changes:v3:way/987';
const reviewValue=JSON.stringify({type:'way',id:'987',operation:'modify',osmVersion:null,changes:{name:'Draft'},baseTags:{name:'Old'}});
localStorage.setItem(reviewKey,reviewValue);
assert.deepEqual(deleteLocalStorageKey(reviewKey,reviewValue),{key:reviewKey,osm:{type:'way',id:'987'}});
assert.equal(localStorage.getItem(reviewKey),null);
console.log('v3 management panel protection PASS');

const {hasOsmReviewChanges,withNodePositionReview}=await import('../komorebi3d/maps/osm-tag-review.js');
const positionOnly=withNodePositionReview({...nodeReview,changes:{},tags:rawNode.tags},{lat:rawNode.lat,lon:rawNode.lon},{lat:35.7801,lon:139.9002});
assert.equal(hasOsmReviewChanges(positionOnly),true);
const movedPreview=readOsmUpdatePreview(positionOnly,rawNode);
assert.equal(movedPreview.payload.osm.node.lat,35.7801);
assert.equal(movedPreview.payload.osm.node.lon,139.9002);
assert.match(movedPreview.xml,/lat="35.7801"/);
assert.throws(()=>readOsmUpdatePreview(positionOnly,{...rawNode,lat:35.79}),/座標/);
const combined=withNodePositionReview(nodeReview,positionOnly.basePosition,positionOnly.position);
assert.equal(readOsmUpdatePreview(combined,rawNode).payload.osm.node.lat,35.7801);
assert.equal(hasOsmReviewChanges(withNodePositionReview({...positionOnly,position:undefined},positionOnly.basePosition,positionOnly.basePosition)),false);
const {sendOsmProductionTags}=await import('../komorebi3d/maps/osm-production-write.js');
console.log('Existing node position review PASS');
const {validateReviewedOsmUpdate}=await import('../komorebi3d/maps/osm-production-write.js');
const {buildOsmChangeComment}=await import('../komorebi3d/maps/osm-xml.js');
assert.match(buildOsmChangeComment(rawNode.tags,rawNode.tags,positionOnly),/position/);
assert.match(buildOsmChangeComment(rawNode.tags,combined.tags,combined),/level/);
assert.throws(()=>buildOsmChangeComment(rawNode.tags,rawNode.tags),/変更/);
assert(Object.isFrozen(movedPreview.prepared.basePosition));
// Minimal parser for known generated XML fixture: no HTTP or OAuth.
PreviewElement.prototype.hasAttribute=function(k){return this.attrs.has(k);};
globalThis.DOMParser=class{parseFromString(xml){
 const root=new PreviewElement('osm');
 const match=xml.match(/<(node|way|relation)\b([^>]*)>([\s\S]*?)<\/\1>/);
 if(!match)return {documentElement:root,querySelector:()=>true};
 const el=new PreviewElement(match[1]);root.appendChild(el);
 const attrs=(e,s)=>{for(const a of s.matchAll(/([\w:]+)="([^"]*)"/g))e.setAttribute(a[1],a[2]);};
 attrs(el,match[2]);
 for(const t of match[3].matchAll(/<tag\b([^>]*)>/g)){const child=new PreviewElement('tag');attrs(child,t[1]);el.appendChild(child);}
 return {documentElement:root,querySelector:()=>null};
}};
const validatedMove={...positionOnly,updateSnapshot:movedPreview.prepared};
assert.deepEqual(validateReviewedOsmUpdate(validatedMove).position,positionOnly.position);
assert.match(validateReviewedOsmUpdate(validatedMove).prepared.comment,/position/);
assert.throws(()=>validateReviewedOsmUpdate({...validatedMove,position:{lat:35.79,lon:139.9}}),/座標/);
assert.throws(()=>validateReviewedOsmUpdate({...validatedMove,basePosition:{lat:35.79,lon:139.9}}),/座標/);
assert.throws(()=>validateReviewedOsmUpdate({...validatedMove,updateSnapshot:{...movedPreview.prepared,xml:movedPreview.xml.replace('35.7801','35.79')}}),/座標/);
assert.throws(()=>validateReviewedOsmUpdate({...validatedMove,tags:{shop:'clothes'}}),/タグ/);
assert.throws(()=>validateReviewedOsmUpdate({...validatedMove,updateSnapshot:{...movedPreview.prepared,xml:movedPreview.xml.replace('convenience','clothes')}}),/タグ/);
assert.match(validateReviewedOsmUpdate({...nodeReview,updateSnapshot:nodePreview.prepared}).prepared.comment,/level/);
console.log('Reviewed update validation: coordinate-only, tag-only, mismatch rejection PASS');

const {saveOsmReviewStorageCheck,releaseOsmReviewStorageCheck}=await import('../komorebi3d/maps/osm-review-storage-check.js');
const localMove={...positionOnly,updateSnapshot:movedPreview.prepared};
assert.throws(()=>saveOsmReviewStorageCheck({...localMove,basePosition:{lat:35.79,lon:139.9}}),/座標/);
saveOsmReviewStorageCheck(localMove);
assert.deepEqual(readEditorOsmChange('node',localMove.osm.id).position,localMove.position);
assert.deepEqual({...readEditorOsmChange('node',localMove.osm.id).changes},{});
releaseOsmReviewStorageCheck(localMove);
assert.equal(readEditorOsmChange('node',localMove.osm.id),null);
console.log('Position-only v3 save and release PASS');

// Confirmed position changes survive subsequent tag-only and coordinate-only PUTs.
const movedId='993',originalPoint={lat:35.78,lon:139.9},firstPoint={lat:35.7801,lon:139.9002},secondPoint={lat:35.7802,lon:139.9003};
const originalMoveTags={name:'Shop'};
const confirmMove=(version,baseTags,changes,point,basePosition)=>recordConfirmedOsmTagChanges({type:'node',id:movedId,version,baseTags,changes,...(basePosition?{position:point,basePosition}:{}),confirmedSource:{type:'node',id:movedId,version,...point,tags:{...baseTags,...changes}}});
confirmMove(4,originalMoveTags,{},firstPoint,originalPoint);
let storedMove=readOsmChange('node',movedId);
assert.deepEqual(storedMove.basePosition,originalPoint);assert.deepEqual(storedMove.position,firstPoint);
confirmMove(5,originalMoveTags,{shop:'clothes'},firstPoint);
storedMove=readOsmChange('node',movedId);
assert.deepEqual(storedMove.basePosition,originalPoint);assert.deepEqual(storedMove.position,firstPoint);assert.equal(storedMove.changes.shop,'clothes');
confirmMove(6,{...originalMoveTags,shop:'clothes'},{},secondPoint,firstPoint);
storedMove=readOsmChange('node',movedId);
assert.deepEqual(storedMove.basePosition,originalPoint);assert.deepEqual(storedMove.position,secondPoint);assert.equal(storedMove.osmVersion,6);
// An already accepted PUT must not be rejected by stale local coordinate history.
confirmMove(7,{...originalMoveTags,shop:'clothes'},{},firstPoint,originalPoint);
assert.equal(readOsmChange('node',movedId).osmVersion,7);
assert.deepEqual(readOsmChange('node',movedId).position,firstPoint);
confirmMove(8,{...originalMoveTags,shop:'clothes'},{},originalPoint,firstPoint);
assert.deepEqual(readOsmChange('node',movedId).position,originalPoint);
assert.equal(readOsmChange('node',movedId).changes.shop,'clothes');
console.log('Confirmed cumulative node position and consecutive tag updates PASS');

// Exercise the real writer with an isolated mock transport. Never send an OSM request.
const {OSM_PRODUCTION:productionEnv}=await import('../komorebi3d/maps/osm-environments.js?v=osm-production-only-20261219');
const calls=[];const previousFetch=globalThis.fetch;
localStorage.setItem(productionEnv.tokenKey,'mock-coordinate-token');
try{
 globalThis.fetch=async(url,options)=>{calls.push({url:String(url),...options});assert.equal(options.method,'PUT');const path=String(url).split('/api/0.6')[1];assert(['/changeset/create','/node/'+rawNode.id,'/changeset/42/close'].includes(path));return {ok:true,text:async()=>path==='/changeset/create'?'42':path.startsWith('/node/')?'14':''};};
 const result=await sendOsmProductionTags(validatedMove);
 assert.equal(calls.length,3);assert.match(calls[1].body,/lat="35.7801"/);assert.match(calls[1].body,/version="13"/);assert.match(calls[1].body,/changeset="42"/);
 assert.deepEqual(result.position,positionOnly.position);assert.deepEqual(result.basePosition,positionOnly.basePosition);assert.equal(result.confirmedSource.lat,35.7801);assert.equal(Number(result.version),14);
 recordConfirmedOsmTagChanges(result);assert.deepEqual(readOsmChange('node',rawNode.id).position,positionOnly.position);
 const count=calls.length;await assert.rejects(()=>sendOsmProductionTags({...validatedMove,position:{lat:35.79,lon:139.9}}),/座標/);assert.equal(calls.length,count);
}finally{globalThis.fetch=previousFetch;localStorage.removeItem(productionEnv.tokenKey);}
console.log('Mocked coordinate PUT, confirmed v3 and pre-network rejection PASS');

const {diffOsmTags}=await import('../komorebi3d/maps/osm-tag-review.js');
assert.deepEqual({...diffOsmTags({a:'old',b:'remove',c:'same'},{a:'new',c:'same',d:'add'})},{a:'new',b:null,d:'add'});
assert.deepEqual({...diffOsmTags({name:'same'},{name:'same'})},{});
assert.deepEqual({...diffOsmTags({},JSON.parse('{"__proto__":"tag"}'))},JSON.parse('{"__proto__":"tag"}'));
assert.throws(()=>saveOsmReviewStorageCheck(localMove),/本番OSM送信済み/);
console.log('Shared tag diff and local coordinate baseline rejection PASS');

// Confirmed tags are taken from the exact submitted source, not a second local delta.
const acceptedWay={type:'way',id:'79824366',version:8,tags:{name:'アトレ松戸','brand:wikidata':'Q11284027'},nodes:['1','2']};
const acceptedResult=recordConfirmedOsmTagChanges({type:acceptedWay.type,id:acceptedWay.id,version:acceptedWay.version,baseTags:{name:'アトレ松戸'},changes:{},confirmedSource:acceptedWay});
assert.equal(acceptedResult.key,'komorebi3d:osm-changes:v3:way/79824366');
assert.equal(readOsmChange('way',acceptedWay.id).changes['brand:wikidata'],'Q11284027');
assert.equal(readOsmChange('way',acceptedWay.id).confirmedSource.tags['brand:wikidata'],'Q11284027');
console.log('Confirmed source authoritative v3 tag persistence PASS');

// Repeated manual saves keep the source version threshold, not an edit counter.
const versionReview={osm:{type:'way',id:'79824367',version:7},originalTags:{name:'アトレ松戸'},changes:{'brand:wikidata':'Q11284027'},tags:{name:'アトレ松戸','brand:wikidata':'Q11284027'}};
saveOsmReviewStorageCheck(versionReview);
let manualVersionRecord=readEditorOsmChange('way','79824367');
assert.equal(manualVersionRecord.osmVersion,null);
assert.equal(manualVersionRecord.releaseVersion,8);
saveOsmReviewStorageCheck({...versionReview,tags:{...versionReview.tags,shop:'mall'}});
manualVersionRecord=readEditorOsmChange('way','79824367');
assert.equal(manualVersionRecord.releaseVersion,8);
const versionOptions={source:'new',containsPosition:()=>false};
for(const version of [7,8,9]){
 const remote={type:'way',id:79824367,version,tags:{name:'Other','brand:wikidata':'Q999'}};
 const plan=planOsmChanges([remote],[manualVersionRecord],versionOptions);
 assert.equal(plan.absorbed.length,version>=8?1:0);
 assert.equal(plan.elements[0].tags['brand:wikidata'],version>=8?'Q999':'Q11284027');
}
releaseOsmReviewStorageCheck(versionReview);
console.log('Repeated manual save and remote version release PASS');
