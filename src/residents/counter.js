import * as T from 'three';
import {smooth} from '../base/space.js';

// The 6×3 responses are in the fitted actor's coordinates. The last
// channel stores the interpolation plane's height, saving uniforms on
// small devices. Only fixed stations use this lookup.
export function counterProbe(header,rig){
  const {counter:f}=header;
  const stations=header.stations??[3,5].map(id=>({id,gain:1.07,base:.268,levels:[.69,1.12,1.55]}));
  const lookup=new Map(stations.map(({id},i)=>[id,(i+1)/16]));
  const rows=stations.length*3+(header.arms?4:0);
  const values=new Float32Array(rows*6*4);
  const texture=new T.DataTexture(values,6,rows,T.RGBAFormat,T.FloatType);
  texture.name='Tamarind • interior irradiance at occupied seats';
  const reading=new Float32Array(60);
  const shelf=stations.findIndex(({id})=>id===56);
  const tones=['r','g','b'];
  const {uniforms:u}=rig;
  let lastHour=-1,lastSun=-1;
  function update(){
    const hour=u.uHour.value,solar=rig.solar??1;
    if(lastHour===hour&&lastSun===solar)return;
    lastHour=hour;lastSun=solar;
    const a=smooth(6.3,7.93,hour),b=smooth(7.93,11.8,hour),c=smooth(12.4,17.7,hour);
    const sky=u.uSkylight.value,key=u.uFlux.value;
    function level(source,index,channel,gain,lamp){
      const j=index*18+channel;
      const beam=source[j+3]*(1-a)+source[j+9]*(a-b)+source[j+12]*(b-c)+source[j+15]*c;
      return gain*source[j]*sky[tones[channel]]+beam*solar*key[tones[channel]]+lamp*source[j+6];
    }
    for(let k=0;k<stations.length;k++){
      const {gain,base,levels}=stations[k];
      const lamp=base+(1-base)*u.uNight.value;
      for(let l=0;l<18;l++){
        const i=18*k+l;
        for(let channel=0;channel<3;channel++){
          values[i*4+channel]=level(f,i,channel,gain,lamp);
        }
        values[i*4+3]=levels[Math.floor(l/6)];
      }
    }
    if(shelf>=0){
      const {base,gain}=stations[shelf],lamp=base+(1-base)*u.uNight.value;
      if(header.arms)for(let i=0;i<24;i++)for(let ch=0;ch<3;ch++){
        values[(stations.length*18+i)*4+ch]=level(header.arms,i,ch,gain,lamp);
      }
      for(let i=0;i<20;i++)for(let ch=0;ch<3;ch++){
        const k=(shelf*18+1)*4+ch;
        reading[3*i+ch]=header.paper?level(header.paper,i,ch,gain,lamp):(10*values[k]+26*values[k+24])/36;
      }
    }
    texture.needsUpdate=true;
  }
  function code(actor){
    if(!actor.matrix||actor.carriage!==false)return 0;
    return lookup.get(actor.id)??0;
  }
  return {texture,update,code,reading};
}

