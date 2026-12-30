// Transparent title plates at delivery resolution using the same two typefaces as the game.
import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const root=resolve(process.env.OUT||'../private/trailer','plates');
await mkdir(root,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true});
try{
  const page=await browser.newPage();
  const faces=[];
  for(const [name,variant,style] of [['Newsreader','standard','normal'],['Newsreader','standard','italic'],['Manrope','wght','normal']]){
    const face=name.toLowerCase();
    const data=await readFile('node_modules/@fontsource-variable/'+face+'/files/'+face+'-latin-'+variant+'-'+style+'.woff2');
    faces.push([name,style,data.toString('base64')]);
  }
  await page.evaluate(async faces=>{
    for(const [name,style,source] of faces){
      const font=new FontFace(name,'url(data:font/woff2;base64,'+source+')',{style,weight:'200 800'});
      document.fonts.add(await font.load());
    }
    window.renderTitle=id=>{
      const c=document.createElement('canvas');
      const w=c.width=3840,h=c.height=2160,x=w/2;
      const g=c.getContext('2d'),cream='#fff8ed';
      function gradient(list,rgba){
        const l=g.createLinearGradient(0,0,0,h);
        for(const [v,a] of list)l.addColorStop(v,'rgba('+rgba+','+a+')');
        g.fillStyle=l;g.fillRect(0,0,w,h);
      }
      function letters(text,left,y,weight,size,spacing=0,color=cream,face='Manrope',italic=false){
        g.font=(italic?'italic ':'')+weight+' '+size+'px '+face;
        g.fillStyle=color;g.letterSpacing=spacing+'px';
        const width=g.measureText(text).width;
        g.fillText(text,left??(x-width/2),y);
        return width;
      }
      function serif(a,b,left,y,size){
        const run=(s,x,italic=false)=>letters(s,x,y,395,size,-size*.031,cream,'Newsreader',italic);
        const pre=run(a,-4000),post=run(b,-4000,true);
        const origin=left??x-(pre+post)/2;
        run(a,origin);run(b,origin+pre,true);
      }
      g.shadowBlur=17;g.shadowColor='#00000098';g.shadowOffsetY=4;
      switch(id){
        case 'wake': {
          g.shadowColor='transparent';
          gradient([[0,0],[.63,0],[.8,.16],[.9,.31],[1,.38]],'19,14,12');
          g.shadowColor='#00000096';
          serif('You wake up ','in orbit.',245,1874,126);
          break;
        }
        case 'sky': {
          g.shadowColor='transparent';
          gradient([[0,0],[.46,0],[.55,.035],[.65,.18],[.77,.35],[1,.5]],'8,19,25');
          break;
        }
        case 'title': {
          serif('The World ','Above',null,1616,190);
          break;
        }
        case 'join': {
          letters('spacecity.world-execute.chatgpt.site',null,1752,570,59,.75);
          letters('Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo',null,2060,500,32,.5,'#d9dddc');
          break;
        }
      }
      return c.toDataURL().split(',')[1];
    };
  },faces);
  for(const id of ['wake','sky','title','join']){
    const image=await page.evaluate(id=>window.renderTitle(id),id);
    await writeFile(resolve(root,id+'.png'),Buffer.from(image,'base64'));
  }
}finally{await browser.close()}
