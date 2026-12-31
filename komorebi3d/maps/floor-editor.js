import {splitLevel} from 'https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi-world@19be5592f028ca54210ceb8bcb5c440c5609a490/komorebi3d/maps/osm-level-format.js';
import {createFloorHistory} from './floor-history.js?v=strict-level-20261228';
import {createNodeRegionDisplay,regionWayPolygon,findWayNodePoint,regionLabelPoint} from './floor-node-regions.js?v=strict-level-20261228';
import {snapFloorPoint} from './floor-edge-snap.js?v=outline-first-20261219';
// Shared floor plan editor; session-local geometry only.
export function mountFloorEditor(root,{outline,sample,baseline=sample,floorTabs,onExit=()=>{},onTab=()=>{},initialThree=false,embedded=false,sheetMode=false,buildTenantLayout=null,onDraftChange=()=>{},draftLabel=d=>d.n,allocateDraftId=null}){
root.classList.add('komo-floor-editor');
root.innerHTML='<style>.komo-floor-editor[hidden]{display:none}.komo-floor-editor{position:relative;background:#111813;color:#e4ebe5;display:flex;justify-content:center;align-items:center;padding:12px;font:14px system-ui}.komo-floor-editor,.komo-floor-editor *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.komo-floor-editor *{box-sizing:border-box}.komo-floor-editor .sheet{width:min(100%,640px);max-height:100%;overflow:auto;background:#19221c;border:1px solid #536459;border-radius:12px;padding:12px}.komo-floor-editor.has-draft .sheet{border-color:#ffbd62;box-shadow:inset 0 0 0 1px #ffbd62}.komo-floor-editor button{font:inherit;color:inherit;background:#222c26;border:1px solid #536459;border-radius:6px;padding:8px;cursor:pointer}.komo-floor-editor [hidden]{display:none!important}.komo-floor-editor button:disabled{opacity:.3}.komo-floor-editor .row{display:flex;gap:6px;align-items:center;margin-bottom:8px}.komo-floor-editor .diagnostic-controls{display:flex;gap:4px;margin-left:auto;align-items:center;pointer-events:auto}.komo-floor-editor .diagnostic-controls button{font-size:10px;padding:4px 5px;white-space:nowrap;touch-action:manipulation}.komo-floor-editor .diagnostic-controls [aria-pressed=true]{color:#ffbd62;border-color:#ffbd62}.komo-floor-editor .levels{flex:none;min-width:0;max-width:100%;overflow:hidden;gap:6px} .komo-floor-editor .level-scroll{display:flex;flex:1 1 0;min-width:0;width:0;gap:6px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;touch-action:pan-x;-webkit-overflow-scrolling:touch;scrollbar-width:none}.komo-floor-editor .level-scroll::-webkit-scrollbar{display:none}.komo-floor-editor .levels button{flex:0 0 auto;min-width:36px;white-space:nowrap;width:auto;padding:8px;touch-action:pan-x}.komo-floor-editor .levels [data-all]{touch-action:manipulation}.komo-floor-editor .level-scroll button *{touch-action:pan-x}.komo-floor-editor .selected{border-color:#5398df;background:#23384a}.komo-floor-editor .levels .editing:not(.selected){color:#ffbd62;border-color:#ffbd62}.komo-floor-editor .level-pencil{color:#ffbd62;margin-right:3px;display:inline-flex;vertical-align:-2px}.komo-floor-editor .level-pencil svg{width:13px;height:13px;stroke-width:2}.komo-floor-editor canvas{display:block;width:100%;height:100%;min-height:0;touch-action:none;background:#151d18}.komo-floor-editor .field{position:relative;border:1px solid #536459;border-radius:7px;overflow:hidden}.komo-floor-editor .popup{position:absolute;pointer-events:auto;background:#27332b;border:1px solid #64776a;border-radius:6px;box-shadow:0 3px 12px #0006;min-width:92px;z-index:10;max-width:100%}.komo-floor-editor .popup button{display:block;width:100%;border:0;background:transparent;text-align:left;padding:9px 12px;white-space:nowrap;touch-action:manipulation}.komo-floor-editor .popup [data-discard]{color:#ee7777} .komo-floor-editor .popup [data-to-node],.komo-floor-editor .popup [data-convert],.komo-floor-editor .popup [data-discard],.komo-floor-editor .popup [data-close-menu]{display:flex;align-items:center;gap:6px}.komo-floor-editor .popup button svg{width:15px;height:15px;flex:none;stroke-width:1.8}.komo-floor-editor .popup button+button{border-top:1px solid #536459}.komo-floor-editor svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.komo-floor-editor .map-controls{position:absolute;top:6px;right:6px;display:flex;flex-direction:column;align-items:flex-end;gap:5px;z-index:1}.komo-floor-editor .map-history,.komo-floor-editor .map-view-controls{display:flex;gap:4px} .komo-floor-editor .map-controls button{flex:none;width:28px;height:28px;padding:5px;display:grid;place-items:center;border-radius:5px;background:#222c26ed}.komo-floor-editor .map-controls svg{width:16px;height:16px}.komo-floor-editor .map-compass{position:absolute;top:6px;left:6px;display:flex;flex-direction:column;align-items:center;width:32px;pointer-events:none;font-size:10px;line-height:1;color:#e4ebe5}.komo-floor-editor .map-compass svg{width:30px;height:30px}.komo-floor-editor [data-back]{padding:4px}.komo-floor-editor [data-back] svg{width:17px;height:17px}.komo-floor-editor .map-hint{position:absolute;bottom:5px;left:6px;right:6px;text-align:center;pointer-events:none;font-size:11px;opacity:.7}</style><div class="sheet" role="dialog" aria-label="ビル編集"><div class="row"><button data-back aria-label="戻る"><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19"/></svg></button><strong>ビル編集</strong><div class="diagnostic-controls"><button data-diagnostic-start aria-pressed="false">診断ログ開始</button><button data-diagnostic-copy disabled>コピー</button></div></div><div class="row"><button data-three style="flex:1">3D</button><button data-plan class="selected" style="flex:1">平面図</button></div><div class="row levels"><button data-all>ALL</button><div class="level-scroll"></div></div><div class="field"><canvas aria-label="平面図"></canvas><div class="map-controls"><div class="map-view-controls"><button type="button" data-zoom-in aria-label="拡大" title="拡大"><svg viewBox="0 0 24 24"><path d="M12 5V19M5 12H19"/></svg></button><button type="button" data-zoom-out aria-label="縮小" title="縮小"><svg viewBox="0 0 24 24"><path d="M5 12H19"/></svg></button><button type="button" data-rotate-back aria-label="反時計回りに回転" title="反時計回りに回転"><svg viewBox="0 0 24 24"><path d="M4 11A8 8 0 1 1 7 18M4 4V11H11"/></svg></button><button type="button" data-rotate aria-label="時計回りに回転" title="時計回りに回転"><svg viewBox="0 0 24 24"><path d="M20 11A8 8 0 1 0 17 18M20 4V11H13"/></svg></button><button type="button" data-view-reset aria-label="表示リセット" title="表示リセット"><svg viewBox="0 0 24 24"><path d="M8 3H3V8M16 3H21V8M21 16V21H16M3 16V21H8M12 9V15M9 12H15"/></svg></button></div><div class="map-history"><button type="button" data-undo aria-label="元に戻る" title="元に戻る"><svg viewBox="0 0 24 24"><path d="M9 4L3 10L9 16M3 10H15A6 6 0 0 1 15 22"/></svg></button><button type="button" data-redo aria-label="次へ進む" title="次へ進む"><svg viewBox="0 0 24 24"><path d="M15 4L21 10L15 16M21 10H9A6 6 0 0 0 9 22"/></svg></button></div></div><div class="map-compass" aria-label="北方向"><svg viewBox="0 0 32 32"><g data-needle><path d="M16 3L22 17L16 14L10 17Z" fill="#e36c6c" stroke="none"/><path d="M16 29L10 15L16 18L22 15Z" fill="#aebdb3" stroke="none"/></g></svg><span>N</span></div><small class="map-hint" data-hint></small><div class="popup" hidden><button data-node>◉ node追加</button><button data-way>⬠ way追加</button><button data-insert hidden>＋ 頂点追加</button><button data-delete hidden>− 頂点削除</button><button data-to-node hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>nodeに変換</button><button data-convert hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 21 10 17.5 21H6.5L3 10Z"/></svg>wayに変換</button><button data-discard hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>編集を破棄</button><button data-close-menu><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m18 6-12 12M6 6l12 12"/></svg>閉じる</button></div></div></div>';

const $=s=>root.querySelector(s),c=$('canvas'),g=c.getContext('2d'),copy=x=>JSON.parse(JSON.stringify(x));
let menuLevel=null,levelHold=null,skipClick=null;
let diagnostic=null,recording=false;
let data=copy(sample),view='ALL',edit=null,active=null,next=Math.max(0,...sample.map(d=>/^draft\/(\d+)$/.test(String(d.id))?Number(String(d.id).split('/')[1]):0))+1,anchor=null,vertex=-1,three=initialThree,W=320,H=320,zoom=1,angle=0,pan=[0,0],guides=[];
const history=createFloorHistory(baseline,sample),selections=new Map();
const nodeRegions=createNodeRegionDisplay(buildTenantLayout);
const current=()=>data.find(d=>d.id===active),visible=()=>data.filter(d=>view==='ALL'||splitLevel(d.level).includes(view)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
const bw=Math.max(1,Math.max(...xs)-Math.min(...xs)),bh=Math.max(1,Math.max(...ys)-Math.min(...ys));
const scale=()=>Math.max(.0001,Math.min(Math.max(1,W-44)/bw,Math.max(1,H-44)/bh))*zoom;
function screen(p){let x=(p[0]-cx)*scale(),y=(p[1]-cy)*scale();return[W/2+pan[0]+x*Math.cos(angle)-y*Math.sin(angle),H/2+pan[1]+x*Math.sin(angle)+y*Math.cos(angle)]}
function world(p){let x=p[0]-W/2-pan[0],y=p[1]-H/2-pan[1];return[(x*Math.cos(angle)+y*Math.sin(angle))/scale()+cx,(-x*Math.sin(angle)+y*Math.cos(angle))/scale()+cy]}
function path(ps,closed){g.beginPath();ps.forEach((p,i)=>{let q=screen(p);i?g.lineTo(...q):g.moveTo(...q)});if(closed)g.closePath()}
function draw(){$('[data-needle]').setAttribute('transform','rotate('+(angle*180/Math.PI)+' 16 16)');g.clearRect(0,0,W,H);if(three){if(embedded)return;g.fillStyle='#000';g.fillRect(0,0,W,H);g.fillStyle='#a6b8aa';g.textAlign='center';g.fillText('3D描画なし',W/2,H/2);return}
g.strokeStyle='#ffffff0d';g.lineWidth=1;for(let x=0;x<W;x+=20){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}for(let y=0;y<H;y+=20){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
for(const region of nodeRegions(outline,visible(),view)){
 g.save();g.fillStyle='#d9b36e18';g.strokeStyle='#d9b36e';g.lineWidth=1.5;
 g.beginPath();for(const poly of region.pieces){poly.forEach((p,i)=>i?g.lineTo(...screen(p)):g.moveTo(...screen(p)));g.closePath()}g.fill();
 g.setLineDash([5,3]);for(const segment of region.boundary){path(segment,false);g.stroke()}g.restore();
}
path(outline,true);g.strokeStyle='#a4afa7';g.lineWidth=1.5;g.stroke();
for(const d of visible()){let a=edit===view&&active===d.id;g.strokeStyle=d.color;g.fillStyle=d.color+'22';g.lineWidth=a?2:1.5;
if(d.t==='Way'){path(d.p,d.closed);if(d.closed)g.fill();g.stroke()}
if(a||d.t==='Node'||edit===view&&d.t==='Way'&&d.closed)d.p.forEach((p,i)=>{g.beginPath();g.arc(...screen(p),a&&i===vertex?6:4.5,0,Math.PI*2);g.fillStyle=a&&i===vertex&&(guides.length>0)?'#24ae70':d.color;g.fill();g.strokeStyle='#eee';g.stroke()});
if(draftLabel(d)&&d.p.length){const anchor=view!=='ALL'&&d.t==='Way'&&d.closed?regionLabelPoint([d.p]):null;let p=anchor||d.p.reduce((a,b)=>[a[0]+b[0]/d.p.length,a[1]+b[1]/d.p.length],[0,0]),q=screen(p);g.save();g.font='12px system-ui';g.textAlign='center';g.fillStyle=d.color;if(anchor)g.textBaseline='middle';g.fillText(draftLabel(d),q[0],q[1]+(!anchor&&d.t==='Node'?16:0));if(view==='ALL')g.fillText('level='+d.level,q[0],q[1]+(d.t==='Node'?29:13));g.restore()}
}
// Draw guides above the blue edges, using the exact snapped line geometry.
if(guides.length){g.save();g.strokeStyle='#24ae70';g.lineWidth=1.3;g.setLineDash([5,4]);const span=(W+H+Math.abs(pan[0])+Math.abs(pan[1]))/scale()+bw+bh;for(const {a,u} of guides){path([[a[0]-u[0]*span,a[1]-u[1]*span],[a[0]+u[0]*span,a[1]+u[1]*span]],false);g.stroke()}g.restore();const d=current();if(d&&vertex>=0&&d.p[vertex]){g.beginPath();g.arc(...screen(d.p[vertex]),6,0,Math.PI*2);g.fillStyle='#24ae70';g.fill();g.strokeStyle='#eee';g.stroke()}}
}
function resize(){if(root.hidden)return;if(menuLevel!==null||!$('.popup').hidden)hide();let r=c.getBoundingClientRect(),d=devicePixelRatio||1;W=r.width;H=r.height;c.width=Math.round(W*d);c.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);draw()}
function cancelLevelHold(){if(levelHold){clearTimeout(levelHold.timer);levelHold=null}}
function hide(){guides=[];anchor=null;menuLevel=null;$('.popup').hidden=true;clearTimeout(holdTimer);cancelLevelHold()}
// Temporary opt-in floor geometry diagnostics. No network or persistent storage.
function diagnosticCapture(reason,detail=null){
 if(!recording||!diagnostic)return;
 try{
  const all=visible(),input=all.filter(t=>t.t==='Node'||t.closed).map(t=>t.t==='Node'?{key:String(t.id),type:'node',point:t.p[0]}:{key:String(t.id),type:'way',polygon:t.p});
  const area=p=>{const o=p[0];return o?Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])},0)/2):0};
  const total=ps=>(ps||[]).reduce((s,p)=>s+area(p),0);
  const layout=view!=='ALL'&&typeof buildTenantLayout==='function'?buildTenantLayout(outline,input):null;
  const shown=nodeRegions(outline,all,view);
  const regions=layout?.regions?.map(r=>({...r,area:total(r.pieces)}))||[];
  const outlineArea=area(outline),assigned=regions.reduce((s,r)=>s+r.area,0);
  const event=copy({reason,at:new Date().toISOString(),level:view,active,detail,tenants:all,input,layout:layout?{ok:layout.ok,reason:layout.reason,axes:layout.axes,regions,unassigned:layout.unassigned,outlineArea,assignedArea:assigned,unassignedArea:total(layout.unassigned),areaDifference:outlineArea-assigned}:null,display:shown.map(r=>({...r,screenBoundary:r.boundary.map(seg=>seg.map(screen)),screenPieces:r.pieces.map(poly=>poly.map(screen))})),canvas:{width:W,height:H,devicePixelRatio:devicePixelRatio||1,zoom,angle,pan,scale:scale(),screenOutline:outline.map(screen)}});
  // Keep the starting snapshot and the most recent 80 events; no per-frame capture.
  if(diagnostic.events.length>=81){diagnostic.events.splice(1,1);diagnostic.dropped++}
  diagnostic.events.push(event);
 }catch(error){diagnostic.errors.push({reason,message:String(error)});if(diagnostic.errors.length>20)diagnostic.errors.shift()}
}
const logStart=$('[data-diagnostic-start]'),logCopy=$('[data-diagnostic-copy]');
logStart.onclick=()=>{
 if(recording){diagnosticCapture('stop');recording=false;logStart.textContent='診断ログ開始';logStart.setAttribute('aria-pressed','false');return}
 diagnostic={schema:'komorebi-floor-diagnostic-v1',startedAt:new Date().toISOString(),outline:copy(outline),initialTenants:copy(data),events:[],errors:[],dropped:0};
 recording=true;logStart.textContent='診断ログ停止';logStart.setAttribute('aria-pressed','true');logCopy.disabled=false;logCopy.textContent='コピー';diagnosticCapture('start');
};
logCopy.onclick=async()=>{
 if(!diagnostic)return;
 diagnosticCapture('copy');
 const value=JSON.stringify(diagnostic);
 try{await navigator.clipboard.writeText(value);logCopy.textContent='コピー済み'}catch{
  const a=document.createElement('textarea');a.value=value;a.readOnly=true;a.style.cssText='position:fixed;top:10%;left:5%;width:90%;height:55%;z-index:2147483647;user-select:text;-webkit-user-select:text;background:#fff;color:#111;font-size:16px';
  const close=document.createElement('button');close.type='button';close.textContent='閉じる';close.style.cssText='position:fixed;top:66%;left:5%;z-index:2147483647';
  document.body.append(a,close);a.focus();a.select();a.setSelectionRange(0,a.value.length);
  close.onclick=()=>{a.remove();close.remove()};
 }
};
function syncDraftFrame(){root.classList.toggle('has-draft',history.hasChanges(data))}
function emitDraft(){syncDraftFrame();onDraftChange(copy(data))}
function snapshot(){history.record(view,data);emitDraft();diagnosticCapture('edit')}
function start(id){edit=view;active=id;selections.set(view,id);vertex=-1;hide()}
function selectLevel(level){if(level===view)return;resetGesture();view=level;active=selections.get(level)??null;if(!current())active=null;edit=active!==null?level:null;vertex=-1;render();diagnosticCapture('level')}
const levelButtons=new Map();
for(const level of ['ALL',...new Set(floorTabs.filter(level=>level!=='ALL').sort((a,b)=>Number(a)-Number(b)))]){
 const b=level==='ALL'?$('[data-all]'):document.createElement('button');b.type='button';b.onclick=e=>{if(skipClick===level){skipClick=null;return}if(level===view)hide();else selectLevel(level)};
 if(level!=='ALL'){
  b.addEventListener('pointerdown',e=>{skipClick=null;hide();if(three||!e.isPrimary||e.button!==0||!history.dirty(level,data))return;const hold={id:e.pointerId,x:e.clientX,y:e.clientY,scroll:$('.level-scroll').scrollLeft};levelHold=hold;hold.timer=setTimeout(()=>{if(levelHold!==hold)return;levelHold=null;skipClick=level;menuLevel=level;showMenu(b.getBoundingClientRect(),'floor')},500)});
  b.addEventListener('pointermove',e=>{if(levelHold?.id===e.pointerId&&Math.hypot(e.clientX-levelHold.x,e.clientY-levelHold.y)>7)cancelLevelHold()});
  for(const event of ['pointerup','pointercancel','pointerleave'])b.addEventListener(event,cancelLevelHold);
 }
 const pencil=document.createElement('span');pencil.className='level-pencil';pencil.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21.174 6.812a2.82 2.82 0 0 0-3.986-3.987L4 16l-1 5 5-1Z"/><path d="m15 5 4 4"/></svg>';pencil.hidden=true;b.replaceChildren(pencil,document.createTextNode(level));
 if(level!=='ALL')$('.level-scroll').append(b);levelButtons.set(level,{b,pencil});
}
function render(){syncDraftFrame();if(embedded||sheetMode){$('.field').hidden=three;$('.levels').hidden=three;if(!sheetMode)$('[data-back]').hidden=three||edit===null;}for(const [level,{b,pencil}] of levelButtons){const dirty=history.dirty(level,data);b.className=(view===level?'selected ':'')+(dirty?'editing':'');pencil.hidden=!dirty;b.setAttribute('aria-pressed',String(view===level));}
$('.map-controls').hidden=three;$('.map-compass').hidden=three;let allowed=!three&&view!=='ALL',d=current();$('[data-undo]').disabled=!allowed||!history.canUndo(view,data);$('[data-redo]').disabled=!allowed||!history.canRedo(view,data);

$('[data-hint]').textContent=three?'':view==='ALL'?'全level表示':allowed&&d?.t==='Way'&&!d.closed?'タップで頂点追加':'';
$('[data-three]').classList.toggle('selected',three);$('[data-plan]').classList.toggle('selected',!three);draw()}
function convertiblePolygon(){const d=current();if(view==='ALL'||d?.t!=='Node'||splitLevel(d.level).length!==1)return null;return regionWayPolygon(nodeRegions(outline,visible(),view).find(r=>r.key===String(d.id)))}
function showMenu(rect,kind){
 const m=$('.popup'),bounds=$('.sheet').getBoundingClientRect(),r=root.getBoundingClientRect();
 // Overlay is a direct child of the editor root, not of the clipped canvas or scrolling tabs.
 for(const key of ['node','way'])$('[data-'+key+']').hidden=kind!=='new';
 for(const key of ['insert','delete'])$('[data-'+key+']').hidden=kind!=='vertex';
 $('[data-to-node]').hidden=kind!=='way';
 $('[data-to-node]').disabled=kind==='way'&&(splitLevel(current()?.level).length!==1||typeof buildTenantLayout!=='function');
 $('[data-convert]').hidden=kind!=='node';
 $('[data-convert]').disabled=kind==='node'&&!convertiblePolygon();
 $('[data-discard]').hidden=kind!=='floor';
 $('[data-discard]').disabled=kind==='floor'&&!history.canDiscard(menuLevel,data);
 $('[data-delete]').disabled=(current()?.p.length||0)<=3;
 m.hidden=false;
 const left=Math.max(bounds.left,r.left)+2,right=Math.min(bounds.right,r.right)-2,top=Math.max(bounds.top,r.top)+2,bottom=Math.min(bounds.bottom,r.bottom)-2;
 const gap=7,w=m.offsetWidth,h=m.offsetHeight;
 let x=rect.left-gap-w;if(x<left)x=rect.right+gap;
 x=Math.max(left,Math.min(right-w,x));
 let y=(rect.top+rect.bottom-h)/2;y=Math.max(top,Math.min(bottom-h,y));
 m.style.left=(x-r.left)+'px';m.style.top=(y-r.top)+'px';
}
function menu(p,kind='new'){anchor=kind==='new'?world(p):null;const r=c.getBoundingClientRect(),x=r.left+p[0],y=r.top+p[1];showMenu({left:x-5,right:x+5,top:y-5,bottom:y+5},kind)}
root.append($('.popup'));
root.addEventListener('pointerdown',e=>{if(!$('.popup').hidden&&!$('.popup').contains(e.target)&&!$('.levels').contains(e.target))hide()});
$('.level-scroll').addEventListener('scroll',()=>{cancelLevelHold();if(menuLevel!==null)hide()},{passive:true});
$('[data-close-menu]').onclick=()=>{hide();draw()};
$('[data-to-node]').onclick=()=>{if(three||gesture||edit!==view)return;const d=current();if(d?.t!=='Way'||!d.closed)return;diagnosticCapture('way-to-node:before',{id:d.id});const result=findWayNodePoint(buildTenantLayout,outline,visible(),d.id);if(!result){diagnosticCapture('way-to-node:failed',{id:d.id});$('[data-to-node]').disabled=true;return}d.t='Node';d.p=[result.point];d.closed=false;vertex=-1;hide();history.record(view,data);emitDraft();render();diagnosticCapture('way-to-node:after',{id:d.id,fit:result})};
$('[data-convert]').onclick=()=>{if(three||gesture||edit!==view)return;const d=current();diagnosticCapture('node-to-way:before',{id:d?.id});const polygon=convertiblePolygon();if(!polygon){diagnosticCapture('node-to-way:failed',{id:d?.id});return}d.t='Way';d.p=polygon;d.closed=true;vertex=-1;hide();history.record(view,data);emitDraft();render();diagnosticCapture('node-to-way:after',{id:d.id})};
$('[data-discard]').onclick=()=>{const level=menuLevel;if(level===null||gesture)return;const result=history.discard(level,data);hide();if(!result)return;data=result;selections.delete(level);if(view===level||!current()){active=null;edit=null;vertex=-1}emitDraft();render();diagnosticCapture('discard',{level:level})};

function project(p,a,b){let dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return[a[0]+t*dx,a[1]+t*dy]}
function snap(p,exclude=-1,show=false){
 const d=current(),hit=snapFloorPoint(p,{outline,others:visible().filter(v=>v.id!==active),points:d?.t==='Way'?d.p:[],exclude,closed:d?.closed||false,externalTolerance:12/scale(),ownTolerance:12/scale()});
 if(show)guides=hit.guides;
 return hit.point;
}
function add(t){if(!anchor||view==='ALL'||edit!==null&&edit!==view||current()?.t==='Way'&&!current().closed)return;let p=anchor,id=allocateDraftId?allocateDraftId():'draft/'+next++;start(id);data.push({id,level:edit,t,p:[snap(p)],closed:false,n:'',color:'#5398df'});snapshot();render()}
$('[data-node]').onclick=()=>add('Node');$('[data-way]').onclick=()=>add('Way');
function inside(p,ps){let v=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){let a=ps[i],b=ps[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])v=!v}return v}
function hitVertex(q){
 let best=null,min=14;
 for(const d of visible()){
  if(d.t!=='Node'&&!(d.t==='Way'&&d.closed))continue;
  d.p.forEach((v,i)=>{const distance=dist(screen(v),q);if(distance<min||distance===min&&d.id===active){min=distance;best={d,i}}});
 }
 return best;
}
function tap(q){if(three||view==='ALL'||edit!==null&&view!==edit)return;let p=world(q),d=current();
if(edit!==null&&d?.t==='Way'&&!d.closed){if(d.p.length>=3&&dist(q,screen(d.p[0]))<14)d.closed=true;else d.p.push(snap(p));snapshot();render();return}
let ds=visible(),found=hitVertex(q)?.d||ds.find(d=>d.t==='Way'&&d.closed&&(inside(p,d.p)||d.p.some((a,i)=>dist(p,project(p,a,d.p[(i+1)%d.p.length]))*scale()<8)));if(found){start(found.id);render()}else menu(q)}
const pointers=new Map();let gesture=null,holdTimer=null;
const pt=e=>{let r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
// Suppress native iOS selection/callout only inside the floor editor.
const preventNative=e=>{if(e.cancelable)e.preventDefault();};
const preventCanvasTouch=e=>{if(e.cancelable)e.preventDefault();};
root.addEventListener('contextmenu',preventNative);
root.addEventListener('selectstart',preventNative);
root.addEventListener('dragstart',preventNative);
// Safari may start text selection before Pointer Events deliver the hold.
// Keep the non-passive guard on the drawing surface, not floor buttons or the sheet.
c.addEventListener('touchstart',preventCanvasTouch,{passive:false});
c.addEventListener('touchmove',preventCanvasTouch,{passive:false});
function resetGesture(){if(gesture?.kind==='vertex'&&gesture.moved)snapshot();const ids=[...pointers.keys()];pointers.clear();gesture=null;hide();for(const id of ids)if(c.hasPointerCapture?.(id))c.releasePointerCapture(id)}
c.onpointerdown=e=>{if(three)return;if(e.cancelable)e.preventDefault();if(e.isPrimary&&pointers.size)resetGesture();hide();let p=pt(e);c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,p);if(pointers.size===2){if(gesture?.kind==='vertex'&&gesture.moved){snapshot()}let[a,b]=[...pointers.values()],m=mid(a,b);gesture={kind:'pinch',d:dist(a,b),r:Math.atan2(b[1]-a[1],b[0]-a[0]),z:zoom,a:angle,focus:world(m)};hide();return}if(pointers.size>2)return;let d=current(),i=-1;if(view!=='ALL'&&(edit===null||edit===view)&&!(edit!==null&&d?.t==='Way'&&!d.closed)){const hit=hitVertex(p);if(hit){if(edit!==view||active!==hit.d.id)start(hit.d.id);d=hit.d;i=hit.i}}gesture={kind:i>=0?'vertex':'pan',p,last:p,i,moved:false};if(i>=0){vertex=i;render();if(d.t==='Node'||d.t==='Way'&&d.closed){const h=gesture;holdTimer=setTimeout(()=>{if(gesture!==h||h.moved||pointers.size!==1||edit!==view||current()!==d)return;h.kind='hold';menu(screen(d.p[i]),d.t==='Node'?'node':'vertex')},500)}}else if(view!=='ALL'&&!(d?.t==='Way'&&!d.closed)){const target=visible().find(v=>v.t==='Way'&&v.closed&&inside(world(p),v.p));if(target){const h=gesture;holdTimer=setTimeout(()=>{if(gesture!==h||h.moved||pointers.size!==1)return;start(target.id);h.kind='hold';render();menu(p,'way')},500)}}};
c.onpointermove=e=>{if(!pointers.has(e.pointerId)||!gesture)return;let p=pt(e);pointers.set(e.pointerId,p);if(gesture.kind==='pinch'){if(pointers.size!==2)return;let[a,b]=[...pointers.values()];zoom=Math.max(.5,Math.min(8,gesture.z*dist(a,b)/Math.max(1,gesture.d)));angle=gesture.a+Math.atan2(b[1]-a[1],b[0]-a[0])-gesture.r;let m=mid(a,b),s=screen(gesture.focus);pan[0]+=m[0]-s[0];pan[1]+=m[1]-s[1];draw();return}if(gesture.kind==='hold')return;if(dist(p,gesture.p)>4){gesture.moved=true;clearTimeout(holdTimer)}if(gesture.moved){hide();if(gesture.kind==='vertex'&&current()){current().p[gesture.i]=snap(world(p),gesture.i,true);emitDraft()}else{pan[0]+=p[0]-gesture.last[0];pan[1]+=p[1]-gesture.last[1]}draw()}gesture.last=p};
c.onpointerup=e=>{if(!pointers.has(e.pointerId))return;clearTimeout(holdTimer);pointers.delete(e.pointerId);if(!gesture)return;if(pointers.size){if(gesture.kind==='pinch'&&pointers.size===1){const p=[...pointers.values()][0];gesture={kind:'pan',p,last:p,moved:true};}return}let h=gesture;gesture=null;guides=[];if(h.kind==='vertex'){if(h.moved)snapshot();render()}else if(h.kind==='pan'&&!h.moved)tap(pt(e))};
c.onpointercancel=e=>{if(!pointers.has(e.pointerId))return;resetGesture();render()};
c.onlostpointercapture=e=>{if(!pointers.has(e.pointerId))return;resetGesture();render()};
const onBlur=()=>{if(pointers.size)resetGesture()};
const onVisibility=()=>{if(document.hidden)onBlur()};
window.addEventListener('blur',onBlur);document.addEventListener('visibilitychange',onVisibility);
c.onwheel=e=>{if(three)return;e.preventDefault();let p=pt(e),focus=world(p);zoom=Math.max(.5,Math.min(8,zoom*Math.exp(-e.deltaY*.001)));let q=screen(focus);pan[0]+=p[0]-q[0];pan[1]+=p[1]-q[1];draw()};
$('[data-insert]').onclick=()=>{let d=current();if(edit!==view||three||d?.t!=='Way'||!d.closed||vertex<0)return;let a=d.p[vertex],b=d.p[(vertex+1)%d.p.length];d.p.splice(vertex+1,0,mid(a,b));vertex++;hide();snapshot();render()};$('[data-delete]').onclick=()=>{let d=current();if(edit===view&&!three&&d?.t==='Way'&&d.closed&&d.p.length>3&&vertex>=0){d.p.splice(vertex,1);vertex=-1;hide();snapshot();render()}};
function restoreHistory(direction){hide();if(three||view==='ALL'||gesture)return;const nextData=history[direction](view,data);if(!nextData)return;data=nextData;active=selections.get(view)??null;if(!current())active=null;edit=active!==null?view:null;vertex=-1;emitDraft();render();diagnosticCapture(direction)}
function undo(){restoreHistory('undo')}
function redo(){restoreHistory('redo')}
$('[data-undo]').onclick=undo;$('[data-redo]').onclick=redo;
function changeView(z,a){hide();zoom=Math.max(.5,Math.min(8,z));angle=a;draw()}
$('[data-zoom-in]').onclick=()=>changeView(zoom*1.25,angle);
$('[data-zoom-out]').onclick=()=>changeView(zoom/1.25,angle);
$('[data-rotate-back]').onclick=()=>changeView(zoom,angle-Math.PI/12);
$('[data-rotate]').onclick=()=>changeView(zoom,angle+Math.PI/12);
$('[data-view-reset]').onclick=()=>{pan=[0,0];changeView(1,0)};
const keydown=e=>{if(root.hidden||three)return;if(e.key==='Escape'&&!$('.popup').hidden){hide();draw();return}if(!(e.ctrlKey||e.metaKey))return;if(e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if(e.key.toLowerCase()==='y'){e.preventDefault();redo()}};document.addEventListener('keydown',keydown);
$('[data-back]').onclick=()=>{hide();if(edit!==null){let d=current();if(d?.t==='Way'&&!d.closed){data=data.filter(x=>x.id!==d.id);snapshot()}selections.delete(view);edit=null;active=null;vertex=-1;render()}else onExit()};
$('[data-three]').onclick=()=>{resetGesture();three=true;hide();render();onTab(true)};$('[data-plan]').onclick=()=>{three=false;render();onTab(false);resize()};

for(const button of root.querySelectorAll('button'))button.type='button';
if(sheetMode){
 root.style.cssText='position:relative;width:100%;padding:0;display:flex;flex:1 1 0;min-height:0;align-items:stretch;justify-content:stretch;background:transparent';
 const sheet=$('.sheet');sheet.style.cssText='width:100%;min-height:0;max-height:none;display:flex;flex-direction:column;overflow:hidden;padding:6px;border-radius:8px';
 const rows=sheet.querySelectorAll('.row');
 $('[data-back]').remove();
 rows[0].querySelector('strong').textContent='平面図編集';
 rows[1].hidden=true;
 rows[0].style.flexShrink='0';
 $('.levels').style.cssText='flex:none;min-width:0;margin-bottom:6px';
 $('.field').style.cssText='flex:1 1 0;min-height:0;touch-action:none';
}else if(embedded){
 root.style.cssText='position:absolute;inset:0;z-index:1;display:flex;align-items:stretch;justify-content:stretch;padding:0;background:transparent;pointer-events:none';
 const sheet=$('.sheet');sheet.style.cssText='width:100%;height:100%;max-height:none;display:flex;flex-direction:column;overflow:hidden;border:0;border-radius:0;padding:4px;background:transparent;pointer-events:none';
 const rows=sheet.querySelectorAll('.row');rows[0].querySelector('strong').hidden=true;rows[0].style.cssText='position:absolute;top:4px;left:4px;z-index:3;pointer-events:auto';rows[1].style.cssText='flex:none;margin:0 0 4px 28px;pointer-events:auto';
 $('.levels').style.cssText='flex:none;min-width:0;pointer-events:auto;margin-bottom:4px';
 $('.field').style.cssText='flex:1;min-height:0;pointer-events:auto';
}else{root.style.cssText='position:fixed;inset:0;z-index:9999';$('.field').style.height='min(48vh,420px)';}
const observer=new ResizeObserver(resize);observer.observe(c);render();resize();
return {setVisible(value){root.hidden=!value;if(value){render();resize();}else resetGesture();},destroy(){resetGesture();window.removeEventListener('blur',onBlur);document.removeEventListener('visibilitychange',onVisibility);observer.disconnect();document.removeEventListener('keydown',keydown);for(const type of ['contextmenu','selectstart','dragstart'])root.removeEventListener(type,preventNative);for(const type of ['touchstart','touchmove'])c.removeEventListener(type,preventCanvasTouch);pointers.clear();gesture=null;root.replaceChildren();},getDraft:()=>copy(data)};
}
