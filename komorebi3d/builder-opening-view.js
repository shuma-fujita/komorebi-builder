// Restore the old Komorebi Ueno Station opening in Builder's orbit convention.
export function uenoOpeningPose(map,coordinates){
 const building=map?.elements?.find(e=>e.type==='way'&&String(e.id)==='175223851'&&e.geometry?.length);
 if(!building)return null;
 const points=building.geometry;
 const lat=points.reduce((sum,p)=>sum+p.lat,0)/points.length;
 const lon=points.reduce((sum,p)=>sum+p.lon,0)/points.length;
 const [x,z]=coordinates.xy({lat,lon});
 const [targetX,targetZ]=coordinates.xy({lat:35.7088,lon:139.7744});
 if(![x,z,targetX,targetZ].every(Number.isFinite))return null;
 // Builder's camera eye lies along +yaw from the orbit target, opposite
 // the forward viewing vector. Positive pitch places the eye above it.
 return {x,z,altitude:200,distance:160,yaw:Math.atan2(x-targetX,z-targetZ),pitch:.32};
}
