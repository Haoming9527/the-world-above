// Run alongside Vite. Set CHROME and BASE_URL if different.
import {mkdir,writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const base=process.env.BASE_URL||'http://127.0.0.1:5178';
const out=resolve(process.argv[2]||'public/atelier');
const {browser,page,errors}=await launch({url:base+'/scripts/atelier/print.html',wait:false});
try {
  await page.waitForFunction(()=>!!window.printCanvas);
  const compressed=await page.evaluate(()=>window.printCanvas.toDataURL('image/webp',.84).split(',')[1]);
  const b=Buffer.from(compressed,'base64');
  if(!b.subarray(8,12).equals(Buffer.from('WEBP'))||errors.length)throw Error(String(errors));
  await mkdir(out,{recursive:true});
  await writeFile(resolve(out,'print.webp'),b);
  console.log('Atelier print atlas',b.length,'bytes',createHash('sha256').update(b).digest('hex'),await browser.version());
}finally{await browser.close()}
