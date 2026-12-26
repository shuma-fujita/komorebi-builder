// Shared OAuth 2.0 Authorization Code + PKCE. No API writes or automatic login.
function randomUrlSafe(bytes=32){
 const data=new Uint8Array(bytes);
 crypto.getRandomValues(data);
 return btoa(String.fromCharCode(...data)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function urlSafeBase64(buffer){
 return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function scopedStorageGet(key){try{return sessionStorage.getItem(key);}catch(_){return null;}}
function scopedStorageSet(key,val){sessionStorage.setItem(key,val);}
function scopedStorageRemove(key){try{sessionStorage.removeItem(key);}catch(_){}}
export function createOsmOAuth(environment,{loadClientId,configError,loginRequiredError}){
 const TOKEN_KEY=environment.tokenKey,AUTH_KEY=environment.authKey,ERROR_KEY=environment.errorKey;
 const allowedRedirects=environment.redirectUris||[environment.redirectUri];
 const redirectUri=()=>{
  const page=new URL(location.href);
  page.search='';page.hash='';
  return allowedRedirects.includes(page.href)?page.href:null;
 };
 if(!environment.origin||!environment.redirectUri||!TOKEN_KEY||!AUTH_KEY||!ERROR_KEY||new Set([TOKEN_KEY,AUTH_KEY,ERROR_KEY]).size!==3)throw Error('OSM OAuth環境設定が不正です。');
 function storedToken(){try{return localStorage.getItem(TOKEN_KEY);}catch(_){return null;}}
 function hasToken(){return !!storedToken();}
 function forgetToken(expectedToken){try{if(expectedToken===undefined||storedToken()===expectedToken){localStorage.removeItem(TOKEN_KEY);globalThis.komorebiOAuthTrace?.('token-removed');}}catch(_){}}
 // Existing session-only tokens are not migrated; a new login establishes persistence.
 function consumeAuthError(){
  const msg=scopedStorageGet(ERROR_KEY)||'';scopedStorageRemove(ERROR_KEY);return msg;
 }
 function readToken(){const token=storedToken();if(!token)throw Error(loginRequiredError);return token;}
 async function startLogin(onRedirect=null){
  globalThis.komorebiOAuthTrace?.('login-start');
  // OAuth configuration is deliberately loaded only when login is requested.
  // A missing/stale configuration must never prevent the 3D game from booting.
  const redirect=redirectUri();
  if(!redirect)throw Error('OSM認証は登録済みの公開ゲーム画面から開始してください。');
  let id='';
  try{
   id=String(await loadClientId()||'').trim();
  }catch(_){throw Error('OAuth設定ファイルを取得できません。公開設定を確認し、ページを再読み込みしてください。');}
  if(!id||id.length>512)throw Error(configError);
  if(!crypto?.subtle||!crypto?.getRandomValues)throw Error('このブラウザでは安全なPKCE認証を利用できません。');
  const verifier=randomUrlSafe(32),state=randomUrlSafe(24);
  const challenge=urlSafeBase64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
  scopedStorageSet(AUTH_KEY,JSON.stringify({verifier,state,clientId:id,redirect}));
  globalThis.komorebiOAuthTrace?.('pkce-saved');
  const url=new URL(environment.origin+'/oauth2/authorize');
  for(const [key,value] of Object.entries({response_type:'code',client_id:id,redirect_uri:redirect,scope:'write_api',state,code_challenge:challenge,code_challenge_method:'S256'}))
   url.searchParams.set(key,value);
  // Never leave this tab when an unfinished edit could not be preserved.
  // Otherwise OAuth succeeds, but position, form and preview are all lost.
  try{
   if(onRedirect?.({state})===false)
    throw Error('ログイン前の編集状態を一時保存できませんでした。');
  }catch(error){
   scopedStorageRemove(AUTH_KEY);
   throw Error('OSM認証を開始しませんでした。編集内容はこの画面に残っています。'+
    String(error.message||error));
  }
  globalThis.komorebiOAuthTrace?.('resume-saved');
  globalThis.komorebiOAuthTrace?.('redirect-start');
  location.assign(url.href);
 }
 async function finishLogin(){
  const params=new URLSearchParams(location.search);
  if(!params.has('code')&&!params.has('error'))return;
  globalThis.komorebiOAuthTrace?.('callback-start');
  const raw=scopedStorageGet(AUTH_KEY);
  // Do not interpret unrelated authorization codes.
  if(!raw){globalThis.komorebiOAuthTrace?.('callback-session-missing');return;}
  // Both environments share a callback URL. Only the matching state owns it.
  let session;
  try{session=JSON.parse(raw);}catch(_){globalThis.komorebiOAuthTrace?.('callback-session-invalid');return;}
  if(!session?.state||params.get('state')!==session.state||!redirectUri()||session.redirect!==redirectUri()){globalThis.komorebiOAuthTrace?.('callback-state-mismatch');return;}
  globalThis.komorebiOAuthTrace?.('callback-state-ok');
  const clean=()=>{const next=new URL(location.href);for(const k of ['code','state','error','error_description'])next.searchParams.delete(k);history.replaceState(null,'',next.pathname+next.search+next.hash);};
  try{
   if(params.get('error'))throw Error('OAuth認証が中断されました: '+params.get('error'));
   if(!redirectUri()||!session?.state||params.get('state')!==session.state||session.redirect!==redirectUri())throw Error('OAuthのstate/リダイレクト照合に失敗しました。');
   const body=new URLSearchParams({grant_type:'authorization_code',code:params.get('code')||'',redirect_uri:session.redirect,client_id:session.clientId,code_verifier:session.verifier});
   globalThis.komorebiOAuthTrace?.('token-request');
   const response=await fetch(environment.origin+'/oauth2/token',{method:'POST',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
   globalThis.komorebiOAuthTrace?.(response.ok?'token-http-ok':'token-http-failed',response.status);
   if(!response.ok)throw Error('トークン取得失敗 HTTP '+response.status+': '+(await response.text()).slice(0,180));
   const data=await response.json();
   if(!data.access_token||(data.scope&&!String(data.scope).split(' ').includes('write_api')))throw Error('write_api 権限のトークンが取得できませんでした。');
   globalThis.komorebiOAuthTrace?.('token-response-ok');
   globalThis.komorebiOAuthTrace?.('token-save-start');
   localStorage.setItem(TOKEN_KEY,data.access_token);
   if(storedToken()!==data.access_token)throw Error('OSM認証情報を端末に保存できませんでした。');
   globalThis.komorebiOAuthTrace?.('token-save-ok');
  }catch(error){globalThis.komorebiOAuthTrace?.('callback-failed');scopedStorageSet(ERROR_KEY,String(error.message||error));}
  finally{globalThis.komorebiOAuthTrace?.('callback-clean-start');scopedStorageRemove(AUTH_KEY);clean();globalThis.komorebiOAuthTrace?.('callback-clean-ok');}
 }
 return Object.freeze({hasToken,forgetToken,consumeAuthError,readToken,startLogin,finishLogin});
}
