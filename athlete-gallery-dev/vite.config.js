// Development-only build of the Athlete screen gallery. It is never part
// of the app bundle: the app's own build reads the root index.html only.
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({root:fileURLToPath(new URL('.',import.meta.url)),base:'./',plugins:[react()],define:{__BUILD__:JSON.stringify({sha:'gallery',at:''})},
 build:{outDir:process.env.ATHLETE_GALLERY_OUT||fileURLToPath(new URL('../dev-dist/athlete-gallery',import.meta.url)),emptyOutDir:true}});
