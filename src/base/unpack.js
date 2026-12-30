import {transfer} from './transfer.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';

// Only a failed source read can start a second transfer. In particular,
// a corrupt archive may cause the inflater to cancel a healthy source.
function watch(body,interrupted){
  const reader=body.getReader();
  return new ReadableStream({
    async pull(output){
      const {done,value}=await reader.read().catch(interrupted);
      if(done)output.close();
      else output.enqueue(value);
    },
    cancel(reason){return reader.cancel(reason)}
  });
}

// The file is a gzip payload inside an octet stream. HTTP content decoding
// has already happened when fetch returns its Response. Older WebViews
// have no native stream decoder. Use the same decoder as the forest there.
export async function unpack(source,interrupted){
  const r=source instanceof Response?source:new Response(source);
  if(r.body&&typeof DecompressionStream==='function'){
    const body=interrupted?watch(r.body,interrupted):r.body;
    const plain=body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(plain).arrayBuffer());
  }
  const bytes=gunzipSync(new Uint8Array(await r.arrayBuffer().catch(interrupted)));
  // Geometry readers make typed views starting at byte 0 of the buffer.
  return bytes.byteOffset||bytes.buffer.byteLength!==bytes.byteLength?bytes.slice():bytes;
}

export const assetGzip=(url,options)=>transfer(url,unpack,options);
