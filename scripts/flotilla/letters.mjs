// Rasterise the livery using the site's two bundled OFL typefaces.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const root=new URL('../../',import.meta.url),out=new URL('public/flotilla/',root);
await mkdir(out,{recursive:true});
const font=async name=>(await readFile(new URL('node_modules/@fontsource-variable/'+name+
  '/files/'+name+'-latin-wght-normal.woff2',root))).toString('base64');
const fonts=await Promise.all(['manrope','newsreader'].map(font));
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true});
try{
  const page=await browser.newPage();
  const data=await page.evaluate(async ([sans,serif])=>{
    for(const [f,src] of [['Manrope',sans],['Newsreader',serif]]){
      const face=new FontFace(f,'url(data:font/woff2;base64,'+src+')',{weight:'200 800'});
      document.fonts.add(await face.load());
    }
    const c=document.createElement('canvas');
    const d=c.getContext('2d');
    const n=1536,h=n/8;
    c.width=n;c.height=n*2;
    d.fillStyle='#000';d.fillRect(0,0,n,n*2);
    d.fillStyle=d.strokeStyle='#fff';d.textAlign='center';d.textBaseline='middle';
    function print(i,text,font,spacing,x=n/2,scale=1){
      d.save();d.translate(x,(i+.5)*h);d.scale(scale,1);
      d.font=font;d.letterSpacing=spacing+'px';
      d.fillText(text,0,7,1416);d.restore();
    }
    // A small group of reeds leaning into the wind off the channel.
    d.lineWidth=11;d.lineCap='round';
    for(let i=0;i<3;i++){
      const x=53+i*38;
      d.beginPath();d.moveTo(x,159);d.quadraticCurveTo(x-4,85,x+21,42+i*8);d.stroke();
      d.beginPath();d.moveTo(x+17,61+i*8);d.lineTo(x+26,31+i*8);d.lineWidth=16;d.stroke();d.lineWidth=11;
    }
    print(0,'REED LINE','690 148px Manrope',47,869);
    print(1,'GANNET','590 153px Newsreader',81);
    print(2,'HERON','590 153px Newsreader',93);
    print(3,'INTAKE    ·    W 07','740 127px Manrope',24);
    print(4,'EGRET','590 153px Newsreader',93);
    print(5,'PILOT    ·    W 15','740 127px Manrope',24);
    print(6,'IBIS','590 153px Newsreader',125);
    print(7,'KEEP   CLEAR','695 126px Manrope',35);
    print(8,'PILOT    ·    W 19','740 127px Manrope',24);
    print(9,'TERN','590 153px Newsreader',117);
    print(10,'SALOON','670 128px Manrope',56);
    print(11,'MAIN  DECK','650 126px Manrope',38);
    print(12,'AUTOMATIC  DOOR','650 111px Manrope',19);
    print(13,'EMERGENCY   RELEASE','770 97px Manrope',14);
    print(14,'RATED   LOAD     450 kg','720 103px Manrope',15);
    print(15,'FIRE   POINT','680 122px Manrope',36);
    return c.toDataURL('image/webp',.97).split(',')[1];
  },fonts);
  await writeFile(new URL('letters.webp',out),Buffer.from(data,'base64'));
}finally{await browser.close()}
