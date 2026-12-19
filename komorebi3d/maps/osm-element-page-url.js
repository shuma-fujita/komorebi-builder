export function osmElementPageUrl(source,target){
 if(source!=='production')return null;
 const type=target?.type,id=String(target?.id??'');
 if(!['node','way','relation'].includes(type)||!/^[1-9]\d*$/.test(id))return null;
 return 'https://www.openstreetmap.org/'+type+'/'+id;
}
