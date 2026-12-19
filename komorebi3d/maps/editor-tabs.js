// Shared compact editor tabs. Panels stay mounted to retain their drafts.
export function mountEditorTabs({form,handle,header,panels,canSwitch=()=>true,onSwitch=()=>{}}){
 const bar=document.createElement('div');bar.className='komo-editor-tabs';bar.setAttribute('role','tablist');bar.setAttribute('aria-label','編集機能');
 const style=document.createElement('style');style.textContent=`
 .komo-editor-tabs{display:flex;flex:none;position:sticky;top:36px;z-index:4;background:#152c26;margin:0 0 8px;}
 .komo-editor-tabs button{flex:1;min-width:0;height:36px;padding:0 2px;border:0;border-bottom:1px solid #435c4d;border-radius:0;background:transparent;color:#a7b9ae;font:500 13px system-ui;white-space:nowrap;touch-action:manipulation;}
 .komo-editor-tabs button[aria-selected=true]{color:#b3efc6;border-bottom:2px solid #91dda7;font-weight:700;}
 .komo-editor-tabs button:disabled{opacity:.35;}
 .komo-editor-tab-panel[hidden]{display:none!important;}
 `;
 form.prepend(style);
 const buttons=new Map();let active='tags';const offsets=new Map();
 for(const [key,label] of [['tags','OSMタグ編集'],['floor','平面図編集'],['logo','ロゴ設定']]){
  if(!panels[key])continue;
  const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('role','tab');button.disabled=!panels[key];buttons.set(key,button);bar.append(button);
  if(panels[key]){panels[key].classList.add('komo-editor-tab-panel');panels[key].setAttribute('role','tabpanel');panels[key].setAttribute('aria-label',label);}
  button.onclick=()=>select(key);
 }
 header.after(bar);
 const original={display:form.style.display,direction:form.style.flexDirection,touch:form.style.touchAction};
 const fixed=[handle,header,bar].filter(Boolean).map(el=>[el,el.style.flexShrink]);
 function select(key,initial=false){
  if(!panels[key]||(!initial&&(key===active||!canSwitch())))return false;
  if(!initial)offsets.set(active,form.scrollTop);
  active=key;const floor=key==='floor';
  for(const [id,button] of buttons){button.setAttribute('aria-selected',String(id===key));if(panels[id])panels[id].hidden=id!==key;}
  form.style.display=floor?'flex':original.display;form.style.flexDirection=floor?'column':original.direction;form.style.touchAction=floor?'auto':original.touch;
  for(const [el,shrink] of fixed)el.style.flexShrink=floor?'0':shrink;
  onSwitch(key);form.scrollTop=offsets.get(key)||0;return true;
 }
 select('tags',true);return {select};
}
