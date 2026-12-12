// Owns a single Builder label/editor layer, independently of map rendering.
export function createBuilderEditorLayer(createLabels){
 let current=null;
 function detach(){
  if(!current)return true;
  if(current.dispose()===false)return false;
  current=null;
  return true;
 }
 return {
  get current(){return current;},
  attach(host,options){
   if(!detach())throw Error('Editor layer is busy');
   current=createLabels(host,options);
   return current;
  },
  detach
 };
}
