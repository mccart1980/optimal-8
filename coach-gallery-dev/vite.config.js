// Development-only build of the Coach Mode screen gallery. It is never part
// of the app bundle: the app's own build reads the root index.html only.
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({root:fileURLToPath(new URL('.',import.meta.url)),base:'./',plugins:[react()],define:{__BUILD__:JSON.stringify({sha:'gallery',at:''})},
 // The live scenes reach the synthetic stand-in service through this page's own address.
 preview:{proxy:process.env.COACH_GALLERY_SERVICE?{'/v1':{target:process.env.COACH_GALLERY_SERVICE}}:{}},
 build:{outDir:process.env.COACH_GALLERY_OUT||fileURLToPath(new URL('../dev-dist/coach-gallery',import.meta.url)),emptyOutDir:true}});
