export function osmElementPageUrl(source,target){
 if(source!=='production')return null;
 const type=target?.type,id=String(target?.id??'');
 if(!['node','way','relation'].includes(type)||!/^[1-9]\d*$/.test(id))return null;
 return 'https://www.openstreetmap.org/'+type+'/'+id;
}

export function osmChangesetPageUrl(source,id){
 if(source!=='production'||!/^[1-9]\d*$/.test(String(id??'')))return null;
 return 'https://www.openstreetmap.org/changeset/'+id;
}
// Do not expose a real OSM node link until the create response gave an official ID.
export function osmSuccessPageLinks(source,item,latestChangesetId=null){
 const draft=item?.draftNode===true;
 const id=draft?item?.createAttempt?.officialId:item?.osmId;
 const elementUrl=osmElementPageUrl(source,{type:item?.osmType,id});
 const changesetId=draft?item?.createAttempt?.changesetId:(latestChangesetId??item?.osmChangesetId);
 return {elementUrl,changesetUrl:elementUrl?osmChangesetPageUrl(source,changesetId):null};
}
