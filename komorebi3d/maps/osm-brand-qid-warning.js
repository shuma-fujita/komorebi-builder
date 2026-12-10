// OSM brand:wikidata data-quality warning; never edits or sends tags.
export const FAMILY_MART_COMPANY_QID='Q1191685';
export const FAMILY_MART_BRAND_QID='Q11247682';
export function familyMartBrandQidWarning(tags={}){
 return String(tags['brand:wikidata']??'').trim()===FAMILY_MART_COMPANY_QID;
}
export function syncBrandQidTagRowWarning(row){
 const key=row.children[0]?.value?.trim(),value=row.children[1]?.value?.trim();
 const warn=key==='brand:wikidata'&&value===FAMILY_MART_COMPANY_QID;
 row.classList.toggle('komo-brand-qid-row',warn);
 let note=row.querySelector('.komo-brand-qid-warning');
 if(!warn){note?.remove();return;}
 if(!note){
  note=document.createElement('div');note.className='komo-brand-qid-warning';
  note.style.cssText='grid-column:1/-1;width:100%;min-width:0;overflow-x:auto;margin-top:5px;color:#b76516;font:12px/1.5 system-ui,-apple-system,sans-serif;';
  const intro=document.createElement('div');intro.textContent='⚠ ブランドQID要確認（OSMへの自動変更はしません）';
  intro.style.cssText='font-weight:700;margin-bottom:5px';
  const table=document.createElement('table');table.style.cssText='width:100%;border-collapse:collapse;font:inherit;text-align:left';
  const data=[
   ['QID','Wikidata上の意味','brand:wikidata'],
   [FAMILY_MART_COMPANY_QID,'株式会社ファミリーマート（企業）','⚠ 要修正'],
   [FAMILY_MART_BRAND_QID,'ファミリーマートのコンビニチェーン','✓ 適切']
  ];
  for(const [i,values] of data.entries()){
   const tr=document.createElement('tr');
   for(const [j,v] of values.entries()){
    const cell=document.createElement(i===0?'th':'td');cell.textContent=v;
    cell.style.cssText='padding:5px 6px;border-bottom:1px solid #b6a17d;vertical-align:top;overflow-wrap:anywhere;'+(i===0?'font-weight:700;':'')+(j===2&&i===1?'color:#9c4c16;font-weight:700;':j===2&&i===2?'color:#267044;font-weight:700;':'');
    tr.appendChild(cell);
   }
   table.appendChild(tr);
  }
  note.append(intro,table);row.appendChild(note);
 }
}
