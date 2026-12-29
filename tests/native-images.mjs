// Rebuild this scene with ordinary Three image loading and the same district
// schedule. Changing the requested textures or the schedule in the control
// would make GL allocation and mip counts incomparable during the walk.
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {build} from 'vite';

const outDir=resolve(process.argv[2]||'../private/checks/native-image-control');
if(existsSync(outDir))throw Error('Choose a new control directory: '+outDir);
let loader=false,district=false;
await build({
  build:{outDir,emptyOutDir:false},
  plugins:[{
    name:'native-image-control',
    enforce:'pre',
    transform(code,id){
      if(id.endsWith('/src/base/loader.js')){
        const first=code.indexOf('  load(url,ok,progress,fail){',code.indexOf('class AdvanceLoader'));
        const end=code.indexOf('\n  }\n}',first);
        if(first<0||end<first)throw Error('Review the loader selectors before creating a control');
        // The negative fixture deliberately blocks the register download
        // and both types of archive bitmap. The candidate will bind these
        // on demand. Keep the control's resident set in step with it.
        const queue=process.env.REJECT_BITMAP==='1'
          ?"!url.endsWith('/register.webp')&&!url.startsWith('/archive/')&&":'';
        loader=true;
        return code.slice(0,first)+[
          '  load(url,ok,progress,fail){',
          '    const t=super.load(url,ok,progress,fail);',
          '    if(this.early&&!this.compact&&'+queue+'(delayed.test(url)||transfer.test(url)))this.district.push(t);',
          '    return t;'
        ].join('\n')+code.slice(end);
      }
      if(id.endsWith('/src/view/preflight.js')){
        const first=code.indexOf('function districtTransfers(');
        const end=code.indexOf('export function streetTransfers(',first);
        if(first<0||end<first)throw Error('Review the street scheduler before creating a control');
        district=true;
        return code.slice(0,first)+code.slice(first,end).replaceAll('ImageBitmap','HTMLImageElement')+code.slice(end);
      }
    }
  }]
});
if(!loader||!district)throw Error('Image paths were not reached');
