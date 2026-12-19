import {buildTenantLayout} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@c796ca28daa491577efff1bb935be160c209c2a5/komorebi3d/objects/buildings/tenant-layout.js';
// Mock fixture only; editor operations are shared with the product.
import {mountFloorEditor} from './maps/floor-editor.js?v=floor-header-clean-20261219';
const outline=[[0,0],[240,0],[240,55],[275,55],[275,190],[0,190]];
const sample=[{id:1,l:'0',t:'Way',p:[[0,0],[105,0],[105,190],[0,190]],closed:true,n:'店舗A',color:'#5398df'},{id:2,l:'0',t:'Way',p:[[105,0],[240,0],[240,55],[275,55],[275,190],[105,190]],closed:true,n:'店舗B',color:'#24ae70'},{id:3,l:'1',t:'Way',p:[[0,0],[180,0],[180,115],[0,115]],closed:true,n:'店舗C',color:'#a879df'},{id:4,l:'1',t:'Node',p:[[225,145]],n:'店舗D',color:'#d99a35'},{id:5,l:'2',t:'Way',p:[[0,0],[240,0],[240,55],[0,55]],closed:true,n:'店舗E',color:'#d99a35'},{id:6,l:'-1',t:'Node',p:[[135,105]],n:'施設A',color:'#24ae70'}];

const launch=document.createElement('button');launch.type='button';launch.textContent='ビル編集（mock）';document.querySelector('.test-panel-body').prepend(launch);
const root=document.createElement('div');root.hidden=true;document.body.append(root);
let session=null;launch.onclick=()=>{session?.destroy();root.hidden=false;session=mountFloorEditor(root,{outline,sample,buildTenantLayout,levels:['ALL','-2','-1',...Array.from({length:21},(_,i)=>String(i))],onExit:()=>{root.hidden=true;session?.destroy();session=null}})};

 
// Mock-only selection and two-page floor guide. No OSM or storage writes.
const guideLaunch=document.createElement('button');
guideLaunch.type='button';guideLaunch.textContent='編集タブ・平面図ガイド（mock）';
launch.after(guideLaunch);
const fixture=document.createElement('dialog');
fixture.className='floor-guide-fixture';
fixture.innerHTML=`<style>
.floor-guide-fixture,.floor-guide-dialog{box-sizing:border-box;width:min(92vw,420px);max-height:85dvh;overflow:auto;background:#152c26;color:#d3ead7;border:1px solid #536459;border-radius:12px;padding:14px;font:14px system-ui}
.floor-guide-fixture::backdrop,.floor-guide-dialog::backdrop{background:#0009}
.floor-guide-fixture button,.floor-guide-dialog button{font:inherit;color:inherit;background:#222c26;border:1px solid #536459;border-radius:6px;padding:8px;touch-action:manipulation;cursor:pointer}
.floor-guide-fixture .guide-row,.floor-guide-dialog .guide-row{display:flex;align-items:center;gap:6px;justify-content:space-between}
.floor-guide-fixture .guide-tabs{display:flex;margin:10px 0}
.floor-guide-fixture .guide-tabs button{flex:1;background:transparent;border:0;border-bottom:1px solid #435c4d;border-radius:0;height:36px;padding:0 2px;font-size:13px;white-space:nowrap}
.floor-guide-fixture .guide-tabs [aria-selected=true]{color:#b3efc6;border-bottom:2px solid #91dda7;font-weight:700}
.floor-guide-fixture .guide-tabs [data-unavailable=true]{opacity:.35}
.floor-guide-fixture .guide-list,.floor-guide-dialog .guide-list{display:grid;gap:6px;padding:10px;background:#19221c;border-radius:8px}
.floor-guide-fixture .guide-list button{text-align:left}
.floor-guide-fixture .guide-list [aria-pressed=true],.floor-guide-dialog .guide-highlight{border:1px solid #91dda7;background:#234638;border-radius:6px;padding:8px}
.floor-guide-dialog h3{text-align:center;font-size:17px;margin:12px 0 6px}
.floor-guide-dialog p{text-align:center;line-height:1.6}
.floor-guide-dialog .guide-dot{flex:none;width:36px;height:36px;border:0;background:transparent;display:grid;place-items:center;padding:0}
.floor-guide-dialog .guide-dot span{width:8px;height:8px;border-radius:50%;background:#68766e}
.floor-guide-dialog .guide-dot[aria-current=true] span{background:#d3ead7}
.floor-guide-dialog [hidden]{display:none!important}
.floor-guide-dialog svg{display:block;width:100%;height:auto}
.floor-guide-dialog .guide-close,.floor-guide-fixture .guide-close{flex:none;width:40px;height:40px;padding:0}
.floor-guide-dialog .guide-nav{display:flex;justify-content:center;gap:4px;margin-top:10px}
</style><div class="guide-row"><strong>編集パネル（mock）</strong><button class="guide-close" aria-label="閉じる">×</button></div>
<div class="guide-list"><strong>タグ一覧</strong><button data-kind="building" aria-pressed="false">建物　building: commercial</button><button data-kind="shop" aria-pressed="true">↳ 店舗A</button></div>
<div class="guide-tabs" role="tablist" aria-label="編集機能"><button role="tab" aria-selected="true" data-tab="tags">OSMタグ編集</button><button role="tab" aria-selected="false" data-tab="floor" data-unavailable="true">平面図編集</button><button role="tab" aria-selected="false" data-tab="logo">ロゴ設定</button></div><div data-fixture-content>店舗AのOSMタグ（サンプル）</div>`;
document.body.append(fixture);
const guide=document.createElement('dialog');guide.className='floor-guide-dialog';guide.setAttribute('aria-label','平面図編集ガイド');
guide.innerHTML=`<div class="guide-row"><strong>平面図編集ガイド</strong><button class="guide-close" aria-label="閉じる">×</button></div>
<section data-page="0"><h3>建物を選択してください</h3><p>平面図を編集するには、タグ一覧から建物を選択してください。</p><div class="guide-list"><strong>タグ一覧</strong><div class="guide-highlight">✓ 建物　building: commercial</div><div>　↳ 店舗A</div><div>　↳ 店舗B</div></div><p>↓</p><div class="guide-highlight" style="text-align:center">✓ 平面図編集が利用可能に</div></section>
<section data-page="1" hidden><h3>平面図編集でできること</h3><p>階ごとに店舗の位置や区画を編集できます。</p><div class="guide-list"><div class="guide-row"><strong>平面図</strong><div><button data-level="0" aria-pressed="true">0</button> <button data-level="1" aria-pressed="false">1</button></div></div><svg viewBox="0 0 300 215" role="img" aria-label="店舗の区画と頂点の模型"><rect width="300" height="215" rx="6" fill="#151d18"/><g transform="translate(12 12)"><path d="M0 0H240V55H275V190H0Z" fill="#363d41" stroke="#aebdb3" stroke-width="2"/><g data-model="0"><path d="M0 0H105V190H0Z" fill="#5398df55" stroke="#5398df" stroke-width="2"/><path d="M105 0H240V55H275V190H105Z" fill="#24ae7055" stroke="#24ae70" stroke-width="2"/><text x="52" y="95" text-anchor="middle" fill="white">店舗A</text><text x="190" y="110" text-anchor="middle" fill="white">店舗B</text><g fill="white"><circle cx="105" cy="0" r="4"/><circle cx="105" cy="190" r="4"/></g></g><g data-model="1" hidden><path d="M0 0H180V115H0Z" fill="#a879df55" stroke="#a879df" stroke-width="2"/><text x="90" y="60" text-anchor="middle" fill="white">店舗C</text><circle cx="225" cy="145" r="7" fill="#d99a35"/><text x="225" y="165" text-anchor="middle" fill="white">店舗D</text></g></g></svg><div style="text-align:center">node・way追加／頂点編集／階数切替</div></div></section>
<div class="guide-nav"><button data-prev aria-label="前へ">‹</button><button class="guide-dot" data-dot="0" aria-label="建物の選択"><span></span></button><button class="guide-dot" data-dot="1" aria-label="機能紹介"><span></span></button><button data-next aria-label="次へ">›</button></div>`;
document.body.append(guide);
let kind='shop',page=0;
function showPage(n){page=n;guide.querySelectorAll('[data-page]').forEach(el=>el.hidden=Number(el.dataset.page)!==n);guide.querySelectorAll('[data-dot]').forEach(el=>el.setAttribute('aria-current',String(Number(el.dataset.dot)===n)));guide.querySelector('[data-prev]').disabled=n===0;guide.querySelector('[data-next]').disabled=n===1;}
function setKind(value){kind=value;fixture.querySelectorAll('[data-kind]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.kind===kind)));fixture.querySelector('[data-tab=floor]').dataset.unavailable=String(kind==='shop');fixture.querySelector('[data-fixture-content]').textContent=(kind==='shop'?'店舗A':'建物')+'のOSMタグ（サンプル）';fixture.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-selected',String(el.dataset.tab==='tags')));}
function closeOutside(dialog){dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});dialog.querySelector('.guide-close').onclick=()=>dialog.close();}
closeOutside(fixture);closeOutside(guide);
guideLaunch.onclick=()=>{setKind('shop');fixture.showModal();};
fixture.querySelectorAll('[data-kind]').forEach(el=>el.onclick=()=>setKind(el.dataset.kind));
fixture.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{if(el.dataset.tab==='floor'){if(kind==='shop'){showPage(0);guide.showModal();}else{fixture.close();launch.click();root.scrollIntoView({block:'start'});}return;}fixture.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b===el)));fixture.querySelector('[data-fixture-content]').textContent=el.dataset.tab==='logo'?'ロゴ設定（サンプル）':(kind==='shop'?'店舗A':'建物')+'のOSMタグ（サンプル）';});
guide.querySelectorAll('[data-dot]').forEach(el=>el.onclick=()=>showPage(Number(el.dataset.dot)));
guide.querySelector('[data-prev]').onclick=()=>showPage(0);guide.querySelector('[data-next]').onclick=()=>showPage(1);
guide.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{guide.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));guide.querySelectorAll('[data-model]').forEach(g=>g.style.display=g.dataset.model===el.dataset.level?'':'none');guide.querySelectorAll('[data-model]').forEach(g=>g.removeAttribute('hidden'));});
