// Compare the direct, diffuse and silhouette response of both source
// plants, the numeric reach control and the garden crowns in linear HDR.
import {launch} from '../../tests/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const origin=process.env.WORLD_URL||'http://127.0.0.1:5178/'
const {page,browser,errors}=await launch({url:null,width:320,height:240})
try{
  await page.route('**/terrace-probe',route=>route.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin+'terrace-probe')
  const result=await page.evaluate(async()=>{
    const {measureShrubs}=await import('/scripts/grove/terrace-probe.js')
    return measureShrubs()
  })
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(result)+'\n')
  assert.deepEqual(errors,[])
  assert.equal(result.error,0)
  const {rows,passes}=result
  assert(rows.every(r=>r.area>0&&r.area<15500&&r.green>0))
  assert(rows.every(r=>r.level===(r.comparison?2:[2,9,27,268].indexOf(r.d))))
  const fields=['area','red','green','blue','top','shade']
  const mean=(list,key)=>list.reduce((s,r)=>s+(key==='area'?r.area/(r.span*r.span):r[key]/r.area),0)/list.length
  const table=[]
  let angularMin=Infinity,angularMax=0
  for(const quality of [2,0]){
    const active=rows.filter(r=>r.quality===quality)
    const source=active.filter(r=>r.d===2&&r.span===60)
    for(const span of [18,5,2.7])for(const comparison of [false,true]){
      const samples=active.filter(r=>r.d===268&&r.span===span&&r.comparison===comparison)
      assert.equal(samples.length,source.length)
      const ratio=key=>mean(samples,key)/mean(source,key)
      const entry={quality,span,level:samples[0].level}
      for(const key of fields)entry[key]=+ratio(key).toFixed(3)
      table.push(entry)
      if(comparison)continue
      // Guard large area loss, atlas contamination or a missing direct term.
      for(const key of ['area','red','green','blue'])
        assert(Math.abs(ratio(key)-1)<.18,JSON.stringify(entry))
      for(const hour of new Set(samples.map(r=>r.hour))){
        const time=r=>r.hour===hour
        const green=mean(samples.filter(time),'green')/mean(source.filter(time),'green')
        assert(Math.abs(green-1)<.22,'Green transfer at hour '+hour+' is '+green)
        // A swapped side coefficient can disappear in the bearing average.
        for(const axis of new Set(samples.map(r=>r.axis.join(',')))){
          const pose=r=>time(r)&&r.axis.join(',')===axis
          const g=mean(samples.filter(pose),'green')/mean(source.filter(pose),'green')
          angularMin=Math.min(angularMin,g)
          angularMax=Math.max(angularMax,g)
        }
      }
    }
  }
  console.log(result.gpu,rows.length,'angular measurements relative to the 60 px close mesh')
  console.table(table)
  console.log('Per bearing and hour, ratio of average covered green',angularMin,angularMax)
  assert(angularMin>.65&&angularMax<1.35)
  assert.equal(passes.length,8)
  let worstArea=0,worstLight=0
  for(const {frames} of passes){
    assert.equal(frames[0].lod[2],1)
    assert.equal(frames.at(-1).lod[3],1)
    assert(frames.some(f=>f.lod[2]&&f.lod[3]))
    for(let i=1;i<frames.length;i++){
      const current=frames[i],last=frames[i-1]
      worstArea=Math.max(worstArea,Math.abs(current.area/last.area-1))
      worstLight=Math.max(worstLight,Math.abs(current.green/last.green-1))
    }
  }
  console.log(passes.length,'moving handovers, largest adjacent area and integrated green change',worstArea,worstLight)
  assert(worstArea<.08&&worstLight<.15,'The handover loses its silhouette or flashes')
}finally{await browser.close()}
