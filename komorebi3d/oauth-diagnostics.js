/* Lightweight diagnostic only. Never accept URLs, tokens, error messages or editor data. */
(function(){
 const key='komorebi3d:oauth-diagnostics:v1',limit=80;
 const allowed=new Set('page-start callback-present login-start pkce-saved resume-saved redirect-start callback-start callback-session-missing callback-session-invalid callback-state-mismatch callback-state-ok token-request token-http-ok token-http-failed token-response-ok token-save-start token-save-ok callback-failed callback-clean-start callback-clean-ok token-removed resume-found resume-missing game-start game-scheduled first-frame map-ready renderer-ready plugin-start plugin-ready plugin-failed restore-start restore-retry restore-ok restore-failed editor-form-start editor-form-ok editor-form-failed js-error promise-error webgl-lost webgl-restored startup-failed'.split(' '));
 let rows=[];try{const value=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(value))rows=value.filter(r=>r&&allowed.has(r.phase)&&Number.isFinite(r.t)&&['play','builder'].includes(r.app)&&Number.isInteger(r.status)&&r.status>=0&&r.status<=599).slice(-limit);}catch(_){}
 const app=location.pathname.includes('/komorebi-play/')?'play':'builder';
 let output=null,storageFailed=false;
 const render=()=>{if(output)output.textContent=rows.map(r=>new Date(r.t).toLocaleTimeString()+' ['+r.app+'] '+r.phase+(r.status?' HTTP '+r.status:'')).join('\n')+(storageFailed?'\n診断ログの永続保存失敗':'');};
 globalThis.komorebiOAuthTrace=(phase,status=0)=>{if(!allowed.has(phase))return;const row={t:Date.now(),app,phase,status:Number.isInteger(status)&&status>=100&&status<=599?status:0};rows.push(row);rows=rows.slice(-limit);try{localStorage.setItem(key,JSON.stringify(rows));}catch(_){storageFailed=true;}render();};
 const log=globalThis.komorebiOAuthTrace;
 log('page-start');const params=new URLSearchParams(location.search);if(params.has('code')||params.has('error'))log('callback-present');
 window.addEventListener('error',()=>log('js-error'));
 window.addEventListener('unhandledrejection',()=>log('promise-error'));
 document.addEventListener('webglcontextlost',()=>log('webgl-lost'),true);
 document.addEventListener('webglcontextrestored',()=>log('webgl-restored'),true);
 const mount=()=>{const panel=document.querySelector('[data-panel-id="runtime"]');if(!panel)return;const section=document.createElement('div');section.style.cssText='padding:8px;margin:6px 0;border:1px solid #3e5446;border-radius:8px;font-size:11px;grid-column:1/-1';const title=document.createElement('strong');title.textContent='OSM認証・復帰ログ';output=document.createElement('pre');output.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto';const copy=document.createElement('button');copy.type='button';copy.textContent='全ログをコピー';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output.textContent);copy.textContent='コピー完了';}catch(_){copy.textContent='コピー失敗（ログを選択してください）';}});section.append(title,copy,output);panel.append(section);render();};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();