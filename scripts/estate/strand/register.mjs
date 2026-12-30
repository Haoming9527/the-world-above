// Read the production parcel texture, after reflected volumes, lease
// apertures, city courts and bank return lighting have been attached.
import assert from 'node:assert/strict';
import {reach} from '../../../src/land/estate/yards/strand/boundary.js';
import {columns,rows,width,casterBits} from '../../../src/land/estate/yards/strand/page.js';

export async function register(page){
  const report=await page.evaluate(({cells,tile,casterBits,boundary})=>{
    const {land,renderer}=app;
    const {parcel,riverFront}=land.city,gl=renderer.getContext();
    const uniforms=land.ground.parts[0].mesh.material.uniforms;
    const {image}=parcel.u.uLots.value,{data,width,height}=image;
    const {x:bank,y:header}=uniforms.uStrand.value;
    const {x:courts,z:items}=uniforms.uCourt.value;
    const basin=4*uniforms.uBasin.value;
    const lots=parcel.u.uLotBegin.value;
    const mirrors=4*parcel.u.uMirrorBegin.value;
    function verify(value,reason){
      if(!value)throw Error(reason);
    }
    verify(image===uniforms.uLots.value.image,'Divergent survey maps');
    function links(base,begin,limit){
      let highest=0,entries=0;
      for(let i=0;i<512*640;i++){
        const id=data[base+i];
        if(id===0)continue;
        const count=id&63;
        verify(id<1<<24&&count>0&&id>>6===entries,'Lost cadastral header');
        highest=Math.max(highest,count);
        entries+=count;
      }
      verify(entries<(1<<18)&&limit-begin-entries<4&&begin+entries<=limit,'Cadastral list overflow');
      return {entries,highest,spare:(1<<18)-entries};
    }
    const leases=links(0,lots,mirrors),yards=links(courts,items,bank);
    verify(header===bank+cells&&bank%4===0&&bank>items,'Upland partition');
    let tail=header+cells,pages=0,peak=0,references=0,maximum=0;
    for(let i=0;i<cells;i++){
      const addr=data[bank+i];
      if(!addr)continue;
      verify(addr===tail&&addr<1<<24,'Broken stone chart');
      tail+=tile;
      pages++;
    }
    for(let i=0;i<cells;i++){
      const id=data[header+i];
      if(!id)continue;
      const count=id&((1<<casterBits)-1);
      const addr=bank+4*(id>>casterBits);
      verify(id<1<<24&&count>0&&addr===tail,'Broken caster header');
      maximum=Math.max(maximum,id);
      peak=Math.max(peak,count);
      references+=count;
      tail+=8*count;
    }
    verify(tail<=basin&&basin-tail<=4&&basin<data.length,'Basin map overlapped');
    const spare=data.length-basin-boundary;
    verify(spare>=0&&spare<=4099,'Truncated or misaligned basin field');
    verify(pages===riverFront.stats.cells&&references===riverFront.stats.shadowReferences,'Caster count mismatch');
    return {width,height,maxTexture:gl.getParameter(gl.MAX_TEXTURE_SIZE),words:data.length,
      bank,header,basin,boundary,spare,pages,leases,yards,references,peak,maximum,
      relative:tail-bank,relativeLimit:4*(1<<(24-casterBits)),absoluteRemaining:(1<<24)-tail};
  },{cells:columns*rows,tile:2*width*width+2,casterBits,boundary:2*reach.width*reach.height});
  assert.ok(report.maxTexture>=Math.max(report.width,report.height));
  assert.ok(report.peak>=16&&report.peak<(1<<casterBits));
  assert.ok(report.relative<report.relativeLimit&&report.absoluteRemaining>0);
  return report;
}
