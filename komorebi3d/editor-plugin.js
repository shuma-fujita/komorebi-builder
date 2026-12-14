// Compatibility entry for previously published Play and Builder clients.
// Current hosts import editor-plugin-host.js and provide their own World operations.
import {mount as mountHost} from './editor-plugin-host.js?v=host-world-v1';
import {worldPreview} from './maps/standalone-world-preview.js?v=host-world-v1';
export {oauthLoginResume,saveOsmLoginResume,captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from './editor-plugin-host.js?v=host-world-v1';
export {buildingEditorCamera} from './maps/building-editor-preview.js?v=saved-overlay-v1';
export function mount(host){return mountHost({...host,worldPreview:host.worldPreview??worldPreview});}
