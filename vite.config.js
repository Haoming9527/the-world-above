import {defineConfig} from 'vite';
export default defineConfig({
  server:{port:5178,strictPort:true,hmr:false,watch:{ignored:['**/docs/**','**/tests/**']}},
  build:{target:'es2022',assetsInlineLimit:3072,chunkSizeWarningLimit:900},
});
