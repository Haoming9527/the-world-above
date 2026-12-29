// Use the Vite development server to switch off only the refinement
// decision. The deployed scene has no quality controls for diagnostics.
export async function chooseGrade(page,url){
  await page.route(/\/src\/sky\/coverage\.js(\?.*)?$/,async route=>{
    const response=await route.fetch();
    const body=await response.text(),anchor='if(size<.03125)return false;';
    if(!body.includes(anchor))throw Error('Missing coverage module');
    await route.fulfill({response,body:body.replace(anchor,
      'if(window.gradeMode===0)return false; if(window.gradeMode!==undefined)quality=window.gradeMode===2?3:0; '+anchor)});
  });
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.app,null,{timeout:60000});
}
