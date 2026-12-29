import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {groundSkin} from '../src/land/soil.js';
import {cropsGLSL} from '../src/land/crops.js';

// Compare earlier revisions by loading their two shader chunks in Node.
// This preserves the current camera, DEM, lighting, weather and sky.
export async function revisions(roots={}){
  const versions={base:{groundSkin,cropsGLSL}};
  for(const [id,root] of Object.entries(roots)){
    if(root==='full'){
      // Keep the original material samples even when their coefficients
      // are zero. This costs more but should give the same visible light.
      const dense=groundSkin.replace('if(soil<1.){','{').replaceAll('if(d<129.)gritN=','gritN=');
      const plots=cropsGLSL.replace('if(!rows&&d<=14.)return base;','');
      if(dense===groundSkin||plots===cropsGLSL)throw Error('Ground comparison needs updating');
      versions[id]={groundSkin:dense,cropsGLSL:plots};
      continue;
    }
    const get=f=>import(pathToFileURL(resolve(root,f)).href);
    const [soil,crops]=await Promise.all([get('soil.js'),get('crops.js')]);
    if(!soil.groundSkin||!crops.cropsGLSL)throw Error('No ground materials in '+root);
    versions[id]={groundSkin:soil.groundSkin,cropsGLSL:crops.cropsGLSL};
  }
  return versions;
}

export const shoreline={
  boat:{pose:[[-135,-1.29,-222],-.6317549476927588,.012412557524018208],hour:8.35},
  shelf:{pose:[[-77,-2.20,-322],.4050105012253741,-.033894074070298146],hour:9.9},
  board:{pose:[[18.52,-2.19,-329.92],-.1996016805769364,-.02200824907923271],hour:10.22},
  amber:{pose:[[-158,.005,-335.41],-1.8994675178430243,-.12295067701723757],hour:16.73},
  balcony:{pose:[[-.20,53.9905,-4.73],-.074,.17562],hour:6.30142},
};

export const channel={
  ...shoreline,
  pier:{pose:[[-.14,.119,-128],0,-.221],hour:6.3},
  arch:{pose:[[82.14,2,-250],2.081,-.665],hour:9.25},
  bend:{pose:[[-222,3,-329],-1.972,-.546],hour:10.1},
  night:{pose:[[-146,1.51,-312],.762,-.629],hour:18.72},
  shallow:{pose:[[-253,-2.32,-340],-.376,-.646],hour:9.25},
  mast:{pose:[[0,224,-5],.32,-.946],hour:14.21},
  distant:{pose:[[21,714,-182],1.602,-.241],hour:17.1}
};
export const motion={
  boat:channel.boat,shelf:channel.shelf,board:channel.board,amber:channel.amber,
  pier:channel.pier,balcony:channel.balcony,arch:channel.arch,cab:channel.mast
};
