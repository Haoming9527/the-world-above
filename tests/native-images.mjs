// Rebuild the current scene with ordinary Three image loading. This keeps
// the current idle scheduler, lighting, compressed packets and test route.
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'vite';

const outDir=resolve(process.argv[2]||'../private/checks/native-image-control');
if(existsSync(outDir))throw Error('Choose a new control directory: '+outDir);
let changed=false;
await build({
  build:{outDir,emptyOutDir:false},
  plugins:[{
    name:'native-image-control',
    enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/src/base/loader.js'))return;
      const first=code.indexOf('const opening='),end=code.indexOf('const advances=');
      if(first<0||end<first)throw Error('Review the loader selectors before creating a control');
      changed=true;
      return code.slice(0,first)+'const opening={test:()=>false},delayed=opening,transfer=opening;\n'+code.slice(end);
    }
  }]
});
if(!changed)throw Error('Loader was not reached');
