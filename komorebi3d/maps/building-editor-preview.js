// Compatibility entry for already-published clients. The current editor receives the host World directly.
import {createBuildingEditorPreviewTools} from './building-editor-preview-host.js?v=host-world-v1';
import {worldPreview} from './standalone-world-preview.js?v=host-world-v1';
export const {createBuildingEditorPreview,applyBuildingEditorPreviewLogos,buildingEditorCamera}=createBuildingEditorPreviewTools(worldPreview);
