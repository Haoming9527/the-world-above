import {launch} from './browser.mjs';
const {browser,page,errors}=await launch({width:1400,height:800,debug:true});
const at=()=>page.evaluate(()=>{let {p,eye,forward}=app.user;return {p:p.toArray(),eye,dir:forward.toArray(),slide:app.home.state.slide,calls:app.renderer.info.render.calls}});
try{
 console.log(await at());
 await page.keyboard.down('w');await page.waitForFunction(()=>app.user.p.z<-5.86);await page.keyboard.up('w');await page.waitForTimeout(450);
 console.log(await at());
 await page.mouse.move(880,300);await page.mouse.down();await page.mouse.move(795,396);await page.mouse.up();
 console.log(await at());
 await page.keyboard.down('s');await page.waitForFunction(()=>app.user.p.z>.6);await page.keyboard.up('s');await page.waitForTimeout(350);
 console.log(await at(),errors);
} finally{await browser.close()}
