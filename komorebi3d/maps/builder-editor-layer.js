// Owns a single Builder label/editor layer, independently of map rendering.
export function createBuilderEditorLayer(createLabels){
 let current=null;
 function detach(){
  if(!current)return;
  const previous=current;current=null;
  previous.dispose();
 }
 return {
  get current(){return current;},
  attach(host,options){
   detach();
   current=createLabels(host,options);
   return current;
  },
  detach
 };
}
