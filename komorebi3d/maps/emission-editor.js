// Presentation-only emission controls; persistence is owned by the building editor.
export function attachEmissionEditor(form,{onChange=()=>{}}={}){
 const doc=form.ownerDocument;
 const make=(tag,text,css='')=>{const el=doc.createElement(tag);if(text)el.textContent=text;if(css)el.style.cssText=css;return el;};
 const section=make('section','','border:1px solid #618c79;border-radius:13px;background:#14352b;padding:12px;margin:14px 0;color:#e9fff1;');
 section.className='komo-emission-settings';
 const summary=make('details');summary.open=true;
 const heading=make('summary','◇ 発光設定','font-weight:700;font-size:15px;cursor:pointer;padding:4px 0;');
 const toggleRow=make('label','','display:flex;align-items:center;gap:9px;margin:10px 0;min-height:40px;');
 const enabled=make('input');enabled.type='checkbox';enabled.checked=false;
 toggleRow.append(enabled,doc.createTextNode('発光を有効にする'));
 const body=make('div');body.hidden=true;
 const field=(title,values)=>{const field=make('fieldset','','border:0;padding:0;margin:10px 0;min-width:0;');field.append(make('legend',title,'font-size:13px;color:#c4e2d4;margin-bottom:5px;'));const select=make('select','','box-sizing:border-box;width:100%;padding:9px;border-radius:8px;background:#f4fff7;color:#16332b;');select.setAttribute('aria-label',title);for(const [value,label] of values){const option=make('option',label);option.value=value;select.append(option);}field.append(select);body.append(field);return select;};
 const mode=field('発光範囲',[['logo','文字・図柄のみ'],['full','看板全体']]);
 const colorMode=field('発光色',[['original','元の色'],['custom','指定色']]);
 const colorRow=make('div','','display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0;');
 const color=make('input');color.type='color';color.value='#bceeff';color.setAttribute('aria-label','発光色');color.style.cssText='width:48px;height:40px;padding:2px;';
 const hex=make('input');hex.type='text';hex.value='#BCEEFF';hex.maxLength=7;hex.setAttribute('aria-label','発光色 HEX');hex.style.cssText='box-sizing:border-box;flex:1;min-width:100px;padding:8px;border-radius:8px;';
 colorRow.append(color,hex);body.append(colorRow);
 const presets=make('div','','display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;');
 for(const value of ['#FFFFFF','#BCEEFF','#0088FF','#FF3333','#FFCC55','#33FF88']){
  const button=make('button','','width:37px;height:35px;border:1px solid #a0c3ae;border-radius:7px;background:'+value+';');button.type='button';button.setAttribute('aria-label',value);button.onclick=()=>{color.value=value;hex.value=value;update();};presets.append(button);
 }
 body.append(presets);
 const strengthLabel=make('label','','display:block;margin:12px 0 4px;');const value=make('strong','1.5','float:right;');strengthLabel.append(doc.createTextNode('発光強度'),value);
 const strength=make('input');strength.type='range';strength.setAttribute('aria-label','発光強度');strength.min='0';strength.max='3';strength.step='0.1';strength.value='1.5';strength.style.cssText='width:100%;accent-color:#a8ef88;';strengthLabel.append(strength);body.append(strengthLabel);
 const ends=make('div','','display:flex;justify-content:space-between;font-size:12px;color:#c4e2d4;');ends.append(make('span','0.0'),make('span','3.0'));body.append(ends);
 summary.append(heading,toggleRow,body);section.append(summary);form.append(section);
 function update(){
  body.hidden=!enabled.checked;colorRow.hidden=colorMode.value!=='custom';presets.hidden=colorMode.value!=='custom';
  colorRow.style.display=colorRow.hidden?'none':'flex';presets.style.display=presets.hidden?'none':'flex';
  const valid=/^#[0-9a-f]{6}$/i.test(hex.value);hex.setAttribute('aria-invalid',String(!valid));hex.style.outline=valid?'':'2px solid #ff9d94';
  value.textContent=Number(strength.value).toFixed(1);
  onChange({enabled:enabled.checked,mode:mode.value,color:colorMode.value==='original'?'original':valid?hex.value.toUpperCase():null,intensity:Number(strength.value)});
 }
 for(const control of [enabled,mode,colorMode,strength])control.addEventListener('input',update);
 color.addEventListener('input',()=>{hex.value=color.value.toUpperCase();update();});
 hex.addEventListener('input',()=>{if(/^#[0-9a-f]{6}$/i.test(hex.value))color.value=hex.value;update();});
 update();return {element:section,setValue(config){
  const v=config||{enabled:false,mode:'logo',color:'original',intensity:1.5};
  enabled.checked=v.enabled;mode.value=v.mode;colorMode.value=v.color==='original'?'original':'custom';
  hex.value=v.color==='original'?'#BCEEFF':v.color;color.value=hex.value;strength.value=String(v.intensity);update();
 }};
}
