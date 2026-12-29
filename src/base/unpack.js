import {gunzipSync} from 'three/addons/libs/fflate.module.js';

// The file is a gzip payload inside an octet stream. HTTP content decoding
// has already happened when fetch returns its Response. Older WebViews
// have no native stream decoder. Use the same decoder as the forest there.
export async function unpack(source){
  const r=source instanceof Response?source:new Response(source);
  if(r.body&&typeof DecompressionStream==='function'){
    const plain=r.body.pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(plain).arrayBuffer());
  }
  const bytes=gunzipSync(new Uint8Array(await r.arrayBuffer()));
  // Geometry readers make typed views starting at byte 0 of the buffer.
  return bytes.byteOffset||bytes.buffer.byteLength!==bytes.byteLength?bytes.slice():bytes;
}
