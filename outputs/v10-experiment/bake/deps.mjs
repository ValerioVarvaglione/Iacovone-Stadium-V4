// resolves the viewer's node_modules (gltf-transform, meshoptimizer, sharp) for scripts that live outside the viewer folder
import {createRequire} from 'node:module';
const req = createRequire('/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/package.json');
export const core = req('@gltf-transform/core'), ext = req('@gltf-transform/extensions'), fns = req('@gltf-transform/functions'), meshopt = req('meshoptimizer'), sharp = req('sharp');
export const VIEWER = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/';
