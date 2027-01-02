import {createBuilderEditorLayer} from './builder-editor-layer.js';
import {createBuilderEditorPreview} from './builder-editor-preview-session.js?v=lazy-floor-20261220';
import {mountBuilderTap} from './builder-tap.js?v=tenant-count-orange-20270102';

// Builder-owned connection. The host must permit disposal only while idle.
export function mountBuilderEditor({createLabels,previewOptions,tapOptions,canDetach}){
 const layers={A:createBuilderEditorLayer(createLabels),B:createBuilderEditorLayer(createLabels)};
 const preview=createBuilderEditorPreview(previewOptions);
 let tap;
 try{tap=mountBuilderTap(tapOptions);}catch(error){preview.dispose();throw error;}
 let disposed=false;
 return {
  layers,preview,
  clearTap(){if(!disposed)tap.clear();},
  dispose(){
   if(disposed)return true;
   if(tapOptions.isEditorOpen()||!canDetach()||Object.values(layers).some(layer=>layer.current?.canDispose?.()===false))return false;
   disposed=true;
   tap.dispose();
   for(const layer of Object.values(layers))layer.detach();
   preview.dispose();
   return true;
  }
 };
}
