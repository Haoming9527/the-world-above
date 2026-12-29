import {R} from '../base/space.js'
import {flight} from './dynamics.js'
import {BAR,BALL} from './measure.js'
import {directions,half,tau} from './forge.js'
import {plate,legend} from './labels.js'

const {hit}=flight
export const chime={
  x:(R-BAR.h)*Math.sin((BAR.s-BALL.s)/R),
  y:R-(R-BAR.h)*Math.cos((BAR.s-BALL.s)/R),
  z:BAR.z-BALL.z
}
export const strike=[chime.x+.5*BAR.thickness,chime.y+BAR.length*(BAR.impact-.5),chime.z]
export const gear={x:hit.x,y:1.824,z:.658,r:.072,n:18}
gear.pitch=gear.r*tau/gear.n

export function drive(k){
  const p=k.p
  // The load path is the rear box girder and the two bright wear rails.
  // A self-powered carriage runs on enclosed bus strips to its right.
  k.box(p.split,-.914,8.456,1.043,1.061,15.913,.264,{step:.64})
  k.box(p.dark,-1.034,8.983,.887,.20,14.921,.052,{step:.42})
  for(const x of [-1.316,-.526]){
    k.box(p.dark,x,8.97,.871,.108,14.97,.084,{step:.41})
    k.box(p.rail,x,8.97,.794,.076,14.97,.078,{step:.677})
    k.box(p.oil,x,8.97,.75,.022,14.97,.011,{step:.6})
    k.rim(p.bronze,x,1.508,.797,.152,.072,.216,.005)
    k.rim(p.oil,x,1.622,.796,.118,.159,.132,.006)
    k.detail(1,()=>{
      for(let j=0;j<16;j++)for(const a of directions){
        k.rod(p.nickel,[x+.061*a,1.734+.94*j,.849],[x+.061*a,1.734+.94*j,.832],
          .009,{seg:6})
      }
    })
  }
  for(const x of [-.739,-.682]){
    k.box(p.rubber,x,8.997,.842,.043,14.865,.114)
    k.box(p.bronze,x,8.997,.781,.023,14.86,.008)
  }
  const {x,y,z,pitch,r}=gear
  k.box(p.oil,x-r-.038,8.981,z,.058,14.79,.082,{step:.513})
  // One rectangular pitch per contact. Matching root clearance and a
  // narrow land on each flank keeps a visible gap around the turning pinion.
  k.detail(2,()=>{
    for(let i=-7;i<578;i++){
      const a=y+(i+.5)*pitch
      k.box(p.nickel,x-r-.001,a,z,.018,pitch*.387,.074)
    }
  })
}

// Free bar on small cord loops through the first bending-mode nodes.
// The upper screen is sealed. A baffled, dry acoustic opening at the foot
// lets the note radiate to the court without exposing the striker.
export function instrument(k){
  const p=k.p
  const {x,y,z}=chime
  const {length:L,thickness:t,width:b}=BAR
  k.rim(p.gold,x,y,z,t,L,b,.0013,{step:.109})
  for(const s of directions){
    const yn=y+L*(.5-BAR.node)*s
    k.rod(p.cord,[x,yn,z-.053],[x,yn,z+.053],.0031,{seg:7})
    for(const a of directions){
      const tx=x-.15,ty=yn+.091*s
      k.rod(p.cord,[x,yn,z+.053*a],[tx,ty,z+.071*a],.0031,{seg:7})
      k.pin(p.worn,tx,ty,z+.071*a,.012,.037,{seg:10})
      k.rod(p.bronze,[tx,ty,z+.071*a],[x-.222,ty,z],.012,{seg:9})
      k.detail(2,()=>{
        k.ring(p.warm,x,yn,z+a*(b/2+.0004),.004,.0009,{seg:12,cross:4})
      })
    }
  }
  k.rim(p.oxide,x-.223,y,z,.067,1.557,.132,.006)
  k.rim(p.bronze,x-.223,y+.782,z,.088,.03,.153,.005)
  k.rim(p.bronze,x-.223,.537,z,.126,.117,.176,.006)
  k.rim(p.oxide,x-.12,.673,z-.392,.366,.291,.055,.004)
  plate(k,'service',x-.12,.685,z-.437,.304,{nails:34,r:.0047})

  const [sx,sy,sz]=strike
  k.rim(p.oxide,sx+.269,sy-.306,sz,.054,.717,.053,.005)
  k.rim(p.patina,sx+.269,sy,sz,.203,.082,.103,.007)
  for(let j=0;j<2;j++){
    const q=sx+.159+j*.208
    k.rod(p.bronze,[q,sy,sz],[q+.023,sy,sz],.033,{seg:14})
    k.rod(p.oil,[q-.002,sy,sz],[q+.003,sy,sz],.018,{seg:14})
  }
  // External cam line links the directional valve to the hammer spring.
  k.tube(p.warm,[[sx+.314,sy+.041,sz],[sx+.315,sy+.113,sz],
    [sx+.447,sy+.126,sz],[sx+.535,sy+.044,sz],[sx+.539,.835,-.163],[sx+.56,.759,-.04]],
    .0071,{seg:7,segs:24})
}

export function mallet(k){
  const p=k.p
  const r=BAR.capRadius
  // Local zero is the leading point of the maple striker, in the bar
  // face at the strike instant. The cap has the true contact curvature.
  k.orb(p.wood,r,0,0,r,{seg:14,rows:8,tone:1.33})
  k.rod(p.bronze,[.023,0,0],[.056,0,0],.019,{seg:14})
  k.rod(p.gold,[.03,0,0],[.035,0,0],.0198,{seg:16})
  k.rod(p.rail,[.056,0,0],[.411,0,0],.0068,{seg:10})
  k.rod(p.oil,[.411,0,0],[.436,0,0],.013,{seg:10})
}

export function cushion(k){
  const p=k.p
  k.set(hit.x,hit.y,0,0,0,hit.tilt,()=>{
    // Long oil dashpot with the lower end anchored inside the curb.
    k.turn(p.oil,0,0,0,[[.118,-1.595],[.118,-1.032],[.111,-1.006],
      [.083,-.985],[.053,-.985],[.053,-1.495]],36)
    for(const y of [-1.25,-1.105]){
      k.pin(p.bronze,0,y,0,.123,.031,{seg:28})
      k.box(p.oxide,0,y,.145,.161,.066,.207)
    }
    k.turn(p.bronze,0,0,0,[[.092,-1.01],[.093,-.983],[.084,-.974],[.048,-.974],[.047,-.99]],32)
    k.ring(p.rubber,0,-.976,0,.051,.0059,{rot:[half,0,0],seg:28})
    for(const side of directions){
      k.tube(p.dark,[[side*.106,-1.121,0],[side*.177,-1.121,.067],
        [side*.198,-1.204,.231],[side*.097,-1.282,.306],[side*.097,-1.676,.348]],.016)
    }
  })
  k.rim(p.oxide,-1.093,.712,.314,.354,.684,.11,.005)
  k.rim(p.bronze,-1.093,1.036,.314,.39,.055,.13,.006)

  // A registered rule under the plumb and the centre of first impact.
  const width=-hit.x*2032/1704
  const mid=hit.x*.5
  k.rim(p.dark,mid,.694,-.755,width+.036,.154,.062,.007)
  plate(k,'track',mid,.694,-.802,width,{bronze:false,nails:51,r:.0052})
  for(const x of [0,hit.x]){
    k.rim(p.bronze,x,.585,-.705,.041,.261,.071,.003)
    k.rim(p.gold,x,.784,-.756,.008,.031,.103,.001)
  }
}

export function cradle(k){
  const p=k.p
  // The socket only makes contact at the 155 mm pole. Its lip flares
  // outside a matching sphere so the ball can depart vertically.
  k.pin(p.rail,0,-.694,0,.046,.876,{seg:24})
  k.turn(p.patina,0,0,0,[[.044,-.274],[.073,-.274],[.086,-.226],
    [.119,-.21],[.162,-.154],[.184,-.08],[.182,-.054],[.167,-.054],
    [.139,-.098],[.119,-.147],[0,-.189]],30)
  k.turn(p.worn,0,0,0,[[.17,-.118],[.184,-.092],[.187,-.073],
    [.184,-.069]],32)
  k.turn(p.rubber,0,0,0,[[.179,-.07],[.179,-.044],[.171,-.038],
    [.155,-.04],[.135,-.087],[.102,-.123],[.073,-.141],[.03,-.154],[.012,-.155],[0,-.155]],32)
  k.turn(p.oil,0,0,0,[[.046,-.303],[.062,-.303],[.063,-.283],[.058,-.274]],20)
}

export function carriage(k){
  const p=k.p
  // The drive wheel axle points to the front. A bearing saddle links both
  // rear ways and feeds the short horizontal magnet slide.
  k.rim(p.oxide,-.916,0,.486,1.042,.216,.247,.018)
  k.rim(p.dark,-.916,0,.337,1.066,.126,.072,.009)
  for(const x of [-1.316,-.526]){
    k.rim(p.warm,x,0,.679,.159,.33,.143,.007)
    for(const j of directions)for(const t of directions){
      k.rim(p.dark,x+.055*t,j*.086,.77,.029,.122,.059,.004)
      k.rod(p.nickel,[x+.057*t,j*.086,.767],[x+.066*t,j*.086,.767],.032,{seg:12})
    }
  }
  for(const x of [-.739,-.682])k.box(p.bronze,x,0,.698,.016,.101,.17)
  k.rod(p.oil,[hit.x,0,.37],[hit.x,0,.17],.094,{seg:24})
  k.rod(p.bronze,[hit.x,0,.17],[hit.x,0,.143],.079,{seg:20})
  for(const x of [-1.2,-.346])k.rim(p.warm,x,0,.218,.079,.104,.21,.007)
  k.rim(p.paint,-.512,0,.119,1.511,.098,.061,.01)
  for(const y of [-.052,.052]){
    k.rod(p.nickel,[-1.179,y,.045],[.179,y,.045],.012,{seg:9})
    for(const x of [-1.164,.168])k.rim(p.bronze,x,0,.049,.03,.166,.081,.003)
  }
}

export function wheel(k){
  const p=k.p,{n,r}=gear
  k.rod(p.warm,[0,0,-.036],[0,0,.036],r-.009,{seg:30})
  k.rod(p.rail,[0,0,-.078],[0,0,.043],.024,{seg:18})
  for(let i=0;i<n;i++){
    const a=tau*i/n
    k.box(p.oil,r*Math.cos(a),r*Math.sin(a),0,.018,.0098,.069,{rot:[0,0,a]})
  }
}

export function slide(k){
  const p=k.p
  // A field shoe in a softly recessed pole face carries the hollow
  // ferromagnetic shell. Its inner contour follows the 155 mm radius.
  k.rim(p.patina,0,.333,.008,.181,.149,.157,.011)
  k.rim(p.bronze,0,.317,-.063,.132,.075,.026,.003)
  k.turn(p.oil,0,0,0,[[.066,.143],[.084,.143],[.088,.155],[.081,.177],
    [.081,.205],[.094,.222],[.089,.252],[.054,.265],[0,.265]],28)
  k.turn(p.dark,0,0,0,[[0,.155],[.012,.155],[.033,.15275],[.056,.14625],[.07,.141],
    [.077,.145],[.082,.158]],28)
  k.pin(p.bronze,0,.224,0,.097,.018,{seg:28})
  k.pin(p.rail,0,.195,0,.082,.007,{seg:28})
  for(const s of directions)k.rod(p.gold,[s*.044,.317,-.081],[s*.044,.317,-.071],.009,{seg:6})
}
export function orb(k){
  const p=k.p,r=BALL.radius
  k.orb(p.glint,0,0,0,r,{seg:56,rows:40})
  // Narrow seam of the two spun halves. The working poles are smooth.
  k.ring(p.solid(0x885632,.36,.85),0,0,0,r-.00017,.00048,{seg:72,cross:5,rot:[half,0,0]})
}
