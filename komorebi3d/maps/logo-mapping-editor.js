import {logoMappingKey,getLogoMapping,getLogoMappingDisplay,loadPublicLogoMappings,getLogoEmission} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@229a2ff3fd23f60b8eb7e8b65df8b7797a3c3db6/komorebi3d/maps/logo-mappings.js?v=emission-settings-20261208';
import {LOGO_PICKER_URL,LOGO_PICKER_ORIGIN,validLogoSelection,logoMappingScope,saveLogoMapping,saveLogoEmission} from './logo-mapping-writer.js?v=builder-logo-write-v1';
import {attachEmissionEditor} from './emission-editor.js?v=emission-settings-20261208';

// Optional editor panel; neither the game loop nor OSM tag updates wait for it.
export function attachLogoMappingEditor(form,item){
 const section=document.createElement('section');
 section.className='komo-logo-mapping';
 section.style.cssText='border:1px solid #618c79;border-radius:13px;background:#14352b;padding:12px;margin:14px 0;color:#e9fff1;';
 const title=document.createElement('h4');title.textContent='◇ ロゴ設定（Komorebi共通）';
 title.style.cssText='margin:0 0 5px;font-size:15px';
 const description=document.createElement('p');
 description.textContent='OSMタグとは別に管理。brand/name共通・店舗個別の設定はKomorebi World GitHubに保存され、3D描画に使われます。';
 description.style.cssText='font-size:12px;color:#c4e2d4;margin:4px 0 8px';
 const scopeRow=document.createElement('label');scopeRow.textContent='設定範囲';
 scopeRow.style.cssText='display:block;font-size:13px';
 const scope=document.createElement('select');
 scope.style.cssText='display:block;width:100%;margin:5px 0 9px;padding:9px;border-radius:8px;background:#f4fff7;color:#16332b';
 const choices=[
  ['brand','ブランド共通（OSM brand）'],
  ['name','名前共通（brand未設定時のname）'],
  ['store','この店舗・建物だけ（OSM ID）']
 ];
 for(const [value,label] of choices){
  const option=document.createElement('option');option.value=value;
  const key=logoMappingKey(item,value);
  option.textContent=key?label+'：'+key:label+'（使用不可）';option.disabled=!key;
  scope.append(option);
 }
 scope.value=logoMappingScope(item);scopeRow.append(scope);
 const current=document.createElement('p');
 current.style.cssText='font-size:12px;overflow-wrap:anywhere;color:#b6efce';
 const selected=document.createElement('p');
 selected.style.cssText='font-size:13px;overflow-wrap:anywhere;color:#fff';
 const status=document.createElement('p');status.style.cssText='font-size:12px;color:#c6e9da;white-space:pre-wrap;overflow-wrap:anywhere';
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const pick=document.createElement('button');
 pick.type='button';pick.textContent='Devkitからロゴを選ぶ';
 const clear=document.createElement('button');
 clear.type='button';clear.textContent='選択を解除';
 const save=document.createElement('button');
 save.type='button';save.textContent='GitHubに紐付けを保存';
 const token=document.createElement('input');
 token.type='password';token.id='github-pat';token.name='github-pat';token.autocomplete='current-password';token.autocapitalize='none';token.spellcheck=false;token.placeholder='World書き込み権限のあるGitHub PAT（保存時のみ）';
 token.setAttribute('aria-label','GitHub Personal Access Token');
 const frameWrap=document.createElement('div');frameWrap.hidden=true;
 const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='検索画面を閉じる';
 const iframe=document.createElement('iframe');
 iframe.title='ロゴ検索・選択';
 iframe.setAttribute('sandbox','allow-scripts'); // Opaque origin: Devkit cannot access parent DOM or PAT.
 iframe.setAttribute('referrerpolicy','origin');
 iframe.style.cssText='display:block;width:100%;height:540px;margin-top:8px;border:1px solid #658f7c;border-radius:8px;background:#fff';
 frameWrap.append(dismiss,iframe);
 const actions=document.createElement('div');actions.style.cssText='display:flex;gap:7px;flex-wrap:wrap;margin:8px 0';
 actions.append(pick,clear);
 for(const button of [pick,clear,save,dismiss]){
  button.style.cssText='border:1px solid #85bda0;border-radius:8px;background:#244a3c;color:#fff;padding:9px 10px;font:700 13px system-ui;min-height:39px';
 }
 save.style.background='#a8ef88';save.style.color='#16321c';
 token.style.cssText='box-sizing:border-box;width:100%;min-width:0;margin:6px 0;padding:9px;background:#fff;color:#132f26;border:1px solid #a0c3ae;border-radius:8px';
 section.append(title,description,scopeRow,current,selected,actions,frameWrap,token,save,status);
 form.appendChild(section);
 let mapping=null,draft='',draftDisplay=null,busy=false,disposed=false,emissionDraft=null;
 const emission=attachEmissionEditor(form,{onChange:value=>{emissionDraft=value;}});
 const emissionScope=document.createElement('p');emissionScope.style.cssText='font-size:12px;color:#c4e2d4;';
 const emissionStatus=document.createElement('p');emissionStatus.setAttribute('role','status');emissionStatus.style.cssText='font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;';
 const emissionToken=token.cloneNode();emissionToken.id='github-emission-pat';emissionToken.name='github-emission-pat';emissionToken.setAttribute('aria-label','発光設定保存用GitHub PAT');
 const emissionSave=save.cloneNode();emissionSave.textContent='GitHubに発光設定を保存';
 emission.element.append(emissionScope,emissionToken,emissionSave,emissionStatus);
 const refreshEmission=()=>{
  const domain=mapping?getLogoMapping(mapping,item,scope.value):'';
  emissionScope.textContent='設定範囲：'+scope.options[scope.selectedIndex].textContent+'（上のロゴ設定と共通）';
  emission.setValue(mapping?getLogoEmission(mapping,item,scope.value):null);
  emissionStatus.textContent=domain?'対象ロゴ：'+domain:'先にこの設定範囲のロゴ紐付けを保存してください。';
  emissionSave.disabled=busy||!domain;
 };
 emissionSave.onclick=async()=>{
  const domain=mapping?getLogoMapping(mapping,item,scope.value):'';
  if(busy||!domain)return;
  if(!emissionDraft?.color){emissionStatus.textContent='発光色を正しいHEX形式で入力してください。';return;}
  if(!confirm('「'+scope.options[scope.selectedIndex].textContent+'」の発光設定をGitHub mainに保存しますか？'))return;
  busy=true;show();emissionStatus.textContent='保存中…';
  try{
   const updated=await saveLogoEmission(emissionToken.value,item,scope.value,domain,emissionDraft);
   if(disposed)return;
   mapping=updated;refreshEmission();emissionStatus.textContent='発光設定を保存しました。';
  }catch(e){if(!disposed)emissionStatus.textContent='保存失敗：'+displayError(e)}
  finally{emissionToken.value='';busy=false;if(!disposed)show();}
 };
 const show=()=>{
  const existing=mapping?getLogoMapping(mapping,item,scope.value):'';
  current.textContent='現在のGitHub設定：'+(existing||'未設定');
  const settings=draftDisplay?['horizontal','symbol'].map(type=>{
   const value=draftDisplay[type]||{};
   return type+': Reverse '+(value.reversed===true?'ON':'OFF')+' / 背景 '+(value.background||'auto');
  }).join('　'):'';
  selected.textContent='選択中：'+(draft||'なし')+(settings?'\n'+settings:'');
  selected.style.whiteSpace='pre-wrap';
  clear.disabled=busy;save.disabled=busy;pick.disabled=busy;scope.disabled=busy;
  emissionSave.disabled=busy||!mapping||!getLogoMapping(mapping,item,scope.value);
 };
 const displayError=err=>String(err?.message||err).slice(0,240);
 const read=async()=>{
  status.textContent='公開済みの紐付け情報を確認中…';
  try{
   const result=await loadPublicLogoMappings();
   if(disposed)return;
   mapping=result;draft=getLogoMapping(result,item,scope.value);
   draftDisplay=getLogoMappingDisplay(result,item,scope.value);
   status.textContent='公開済み設定を読み込みました。';
  }catch(e){
   if(disposed)return;
   status.textContent='設定取得失敗：'+displayError(e)+'。保存時はGitHub mainの最新内容を使います。';
  }
  show();refreshEmission();
 };
 scope.onchange=()=>{draft=mapping?getLogoMapping(mapping,item,scope.value):'';
  draftDisplay=mapping?getLogoMappingDisplay(mapping,item,scope.value):null;show();refreshEmission()};
 pick.onclick=()=>{
  const url=new URL(LOGO_PICKER_URL);
  url.searchParams.set('view','picker');
  url.searchParams.set('editor','1');
  // Keep Safari's sandboxed iframe HTML in step with updated CORS-safe assets.
  url.searchParams.set('v','20261205-svg-vector-preview-v5-save-v2');
  // Prefill only the currently linked Registry logo; a new logo starts clean.
  if(draft&&draftDisplay&&Object.keys(draftDisplay).length){
   url.searchParams.set('linked',draft);
   url.searchParams.set('display',JSON.stringify(draftDisplay));
  }
  url.searchParams.set('q',String(item.tags?.brand||item.tags?.name||item.name||'').slice(0,150));
  url.searchParams.set('targetOrigin',location.origin);
  iframe.src=url.href;
  frameWrap.hidden=false;
  status.textContent='ロゴのReverse・背景色を調整し、画像をタップすると設定ごと選択されます。';
 };
 dismiss.onclick=()=>{frameWrap.hidden=true;iframe.removeAttribute('src')};
 clear.onclick=()=>{draft='';draftDisplay=null;status.textContent='選択を解除しました。GitHubへ反映するには保存してください。';show()};
 const onMessage=event=>{
  if(disposed||frameWrap.hidden||event.source!==iframe.contentWindow||event.origin!=='null' )return;
  if(event.data?.type!=='logo-selected')return;
  if(event.data.version!==2||!validLogoSelection(event.data)||!['horizontal','symbol'].every(type=>typeof event.data.logos[type].reversed==='boolean'&&typeof event.data.logos[type].background==='string')){
   status.textContent='色設定を含む選択通知が必要です。検索画面を開き直してください。';return;
  }
  draft=event.data.domain;
  draftDisplay=event.data.logos;
  show();
  frameWrap.hidden=true;iframe.removeAttribute('src');
  status.textContent='ロゴを選択しました。確認後にGitHubへ保存してください。';
 };
 window.addEventListener('message',onMessage);
 save.onclick=async()=>{
  const value=draft||null;
  if(busy)return;
  if(value&&(!draftDisplay||!['horizontal','symbol'].every(type=>typeof draftDisplay[type]?.reversed==='boolean'&&typeof draftDisplay[type]?.background==='string'))){status.textContent='ロゴを選び直してReverse・背景色設定を取得してください。';return;}
  if(!confirm('Komorebi World GitHub mainの「'+scope.options[scope.selectedIndex].textContent+'」を'+(value?'「'+value+'」に設定':'解除')+'しますか？'))return;
  busy=true;show();status.textContent='GitHubへ保存しています…';
  try{
   const updated=await saveLogoMapping(token.value,item,scope.value,value,draftDisplay);
   if(disposed)return;
   mapping=updated;draft=value||'';
   draftDisplay=getLogoMappingDisplay(updated,item,scope.value);
   refreshEmission();
   status.textContent='GitHub設定確認完了（変更がある場合のみコミット）。保存済み設定：'+JSON.stringify(draftDisplay);
  }catch(e){if(!disposed)status.textContent='保存失敗：'+displayError(e)}
  finally{token.value='';busy=false;if(!disposed)show()}
 };
 show();refreshEmission();void read();
 return {element:section,destroy(){
  disposed=true;window.removeEventListener('message',onMessage);
  iframe.removeAttribute('src');token.value='';emissionToken.value='';
 }};
}
