import {logoMappingKey,getLogoMapping,getLogoMappingDisplay,isLogoHidden,loadPublicLogoMappings} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@6b6bc3ae4c45468369a8ab9a295b7f381be8f33c/komorebi3d/maps/logo-mappings.js?v=emission-settings-20261208';
import {LOGO_PICKER_URL,LOGO_PICKER_ORIGIN,validLogoSelection,logoMappingScope,saveLogoMapping} from './logo-mapping-writer.js?v=tag-logo-v3-catalog';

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
 pick.type='button';pick.textContent='Devkitからロゴを選択';
 const clear=document.createElement('button');
 clear.type='button';clear.textContent='選択を解除';
 const hide=document.createElement('button');
 hide.type='button';hide.textContent='ロゴを表示しない';hide.title='店舗・建物個別設定のみ';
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
 actions.append(pick,clear,hide);
 for(const button of [pick,clear,hide,save,dismiss]){
  button.style.cssText='border:1px solid #85bda0;border-radius:8px;background:#244a3c;color:#fff;padding:9px 10px;font:700 13px system-ui;min-height:39px';
 }
 save.style.background='#a8ef88';save.style.color='#16321c';
 token.style.cssText='box-sizing:border-box;width:100%;min-width:0;margin:6px 0;padding:9px;background:#fff;color:#132f26;border:1px solid #a0c3ae;border-radius:8px';
 section.append(title,description,scopeRow,current,selected,actions,frameWrap,token,save,status);
 form.appendChild(section);
 let mapping=null,draft='',draftDisplay=null,busy=false,disposed=false;
 const saved=()=>scope.value==='store'&&isLogoHidden(mapping,item)?false:getLogoMapping(mapping,item,scope.value);
 const resetDraft=()=>{draft=saved();draftDisplay=draft?getLogoMappingDisplay(mapping,item,scope.value):null;};
 const show=()=>{
  const existing=saved();
  current.textContent='現在のGitHub設定：'+(existing===false?'非表示':existing||'未設定');
  const settings=draftDisplay?['horizontal','symbol'].map(type=>{
   const value=draftDisplay[type]||{};
   return type+': Reverse '+(value.reversed===true?'ON':'OFF')+' / 背景 '+(value.background||'auto');
  }).join('　'):'';
  selected.textContent='選択中：'+(draft===false?'非表示':draft||'なし（自動判定）')+(settings?'\n'+settings:'');
  selected.style.whiteSpace='pre-wrap';
  const valid=Boolean(logoMappingKey(item,scope.value));
  clear.disabled=busy||!valid||draft==='';hide.disabled=busy||!valid||scope.value!=='store'||draft===false;
  save.disabled=busy||!valid||!mapping||(draft===existing&&(!draft||JSON.stringify(draftDisplay)===JSON.stringify(getLogoMappingDisplay(mapping,item,scope.value))));
  pick.disabled=busy||!valid;scope.disabled=busy;
 };
 const displayError=err=>String(err?.message||err).slice(0,240);
 const read=async()=>{
  status.textContent='公開済みの紐付け情報を確認中…';
  try{
   const result=await loadPublicLogoMappings();
   if(disposed)return;
   mapping=result;resetDraft();
   status.textContent='公開済み設定を読み込みました。';
  }catch(e){
   if(disposed)return;
   status.textContent='設定取得失敗：'+displayError(e)+'。保存時はGitHub mainの最新内容を使います。';
  }
  show();
 };
 scope.onchange=()=>{dismiss.onclick();resetDraft();show()};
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
 hide.onclick=()=>{if(hide.disabled)return;dismiss.onclick();draft=false;draftDisplay=null;status.textContent='非表示を選択しました。GitHubへ反映するには保存してください。';show()};
 clear.onclick=()=>{dismiss.onclick();draft='';draftDisplay=null;status.textContent='選択を解除しました。GitHubへ反映するには保存してください。';show()};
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
  const value=draft===false?false:draft||null;
  if(save.disabled)return;
  if(value&&(!draftDisplay||!['horizontal','symbol'].every(type=>typeof draftDisplay[type]?.reversed==='boolean'&&typeof draftDisplay[type]?.background==='string'))){status.textContent='ロゴを選び直してReverse・背景色設定を取得してください。';return;}
  if(!confirm('Komorebi World GitHub mainの「'+scope.options[scope.selectedIndex].textContent+'」を'+(value===false?'非表示に設定':value?'「'+value+'」に設定':'解除')+'しますか？'))return;
  busy=true;show();status.textContent='GitHubへ保存しています…';
  try{
   const updated=await saveLogoMapping(token.value,item,scope.value,value,draftDisplay);
   if(disposed)return;
   mapping=updated;resetDraft();
   status.textContent='GitHub設定確認完了（変更がある場合のみコミット）。保存済み設定：'+JSON.stringify(draftDisplay);
  }catch(e){if(!disposed)status.textContent='保存失敗：'+displayError(e)}
  finally{token.value='';busy=false;if(!disposed)show()}
 };
 show();void read();
 return {element:section,destroy(){
  disposed=true;window.removeEventListener('message',onMessage);
  iframe.removeAttribute('src');token.value='';
 }};
}
