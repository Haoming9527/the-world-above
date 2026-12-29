import {S,swatch,tone,cut,X,Y,Z,sides,TAU,shift} from './shop.js';

export const civicTap=Object.freeze({
  press:[0,.997,.180],outlet:[0,.948,.124],drain:[0,.599,.14],duration:4.2
});
const glaze=swatch('glaze',0x397473),sky=swatch('glaze',0x92bcb6);
const honed=swatch('stone',0xd9dad1),grout=swatch('stone',0x8c8174);
const bronze=swatch('brass',0x977851),oxide=swatch('brass',0x61735b);
const aged=swatch('brass',0x755749),satin=swatch('brass',0xe1bd8c);

function masonry(g){
  const low=cut(honed,.417,.261,.556,.544),lid=cut(S.stone,.129,.144,.695,.477);
  g.section('plinth');
  g.box(tone(low,.70),[0,.036,-.214],[.689,.072,.373],.012);
  g.box(low,[0,.088,-.214],[.671,.038,.357],.009);
  g.box(grout,[0,.102,-.247],[.594,.027,.249],.003);
  g.section('pier');
  g.box(cut(honed,.285,.119,.631,.554),[0,.325,-.246],[.568,.42,.234],.006);
  g.box(grout,[0,.532,-.246],[.55,.021,.223],.003);
  g.box(cut(S.stone,.018,0,.782,1),[0,.917,-.246],[.568,.75,.234],.006);
  g.box(low,[0,1.302,-.246],[.588,.033,.252],.005);
  g.box(lid,[0,1.339,-.243],[.625,.052,.296],.009);
  if(!g.far){
    g.section('service panel');
    g.box(S.lock,[0,.303,-.363],[.332,.247,.004],.0017);
    g.box(S.gun,[0,.303,-.366],[.324,.238,.006],.0025);
    for(const i of sides)for(const j of sides)
      g.screw([.138*i,.303+.099*j,-.369],[0,0,-1],.007,S.brassDark);
    g.tag(S.works,[0,.302,-.3692],[-.188,0,0],[0,.048,0]);
    g.section('tile bed');
    g.box(grout,[0,.932,-.126],[.40,.531,.008],.003);
    for(let i=-1;i<=1;i++)for(let j=0;j<4;j++){
      const index=3*j+i;
      const s=tone(index===4?sky:glaze,.91+.104*Math.cos(422*index));
      const tile=cut(s,(.17*(index+1))%.276,(.391*(index+1))%.243,.696,.739);
      g.box(tile,[.131*i,.735+.131*j,-.116],[.127,.127,.0136],.0042);
    }
    g.section('water plaque');
    const p=[0,1.244,-.129];
    g.box(bronze,p,[.296,.077,.011],.0042);
    g.tag(S.water,shift(p,0,0,.0057),[.268,0,0],[0,.064,0]);
    for(const side of sides)g.screw(shift(p,.14*side,0,.0055),Z,.0038,S.brass);
  }else{
    g.box(glaze,[0,.932,-.119],[.393,.522,.024]);
    g.tag(S.water,[0,1.244,-.1292],[.268,0,0],[0,.064,0]);
  }
  g.section('corbels');
  for(const side of sides){
    const x=.152*side;
    g.rail(low,[x,.334,-.151],[x,.538,.131],.099,.081,.009);
    g.box(lid,[x,.562,.008],[.111,.066,.322],.008);
  }
  g.section('drain line');
  g.barrel(oxide,[0,.397,-.128],Z,.059,.021,g.steps(28,14,8));
  if(g.far){
    g.pipe(bronze,[0,.397,-.126],[0,.397,.14],.026,5);
    g.pipe(bronze,[0,.397,.14],[0,.566,.14],.026,5);
  }else{
    g.wire(bronze,[[0,.397,-.13],[0,.397,.06],[0,.402,.10],[0,.423,.13],[0,.456,.14],[0,.547,.14]],
      .027,g.near?24:12,g.near?18:9);
    g.barrel(S.brassDark,[0,.396,-.097],Z,.038,.031,g.near?20:9);
    g.barrel(S.brassDark,[0,.517,.14],Y,.039,.035,8);
  }
}

// Cast bowl, glazed on the inside. Keep the drain circular and broaden the
// upper section laterally until the front lip remains clear of the backsplash.
function basin(g){
  const z=civicTap.drain[2],n=g.steps(64,30,16);
  const profile=(s,rows)=>{
    g.patch(s,n,rows.length-1,(u,_v,i,j)=>{
      const [h,r,a=1]=rows[j],t=u*TAU+Math.PI;
      const scale=1-.231*Math.min(1,Math.max(0,(r-.06)/.238));
      const stain=h<.655&&r>.07?.966+.025*Math.cos(t*5):1;
      return [r*Math.sin(t),h,z+scale*r*Math.cos(t),a*stain];
    },{wrapU:true,tex:(u,v,i,j)=>{
      if(s!==glaze)return [u,.159+.458*v];
      const r=rows[j][1]*1.584,t=u*TAU+Math.PI;
      return [.5+r*Math.sin(t),.5-r*Math.cos(t)];
    }});
  };
  g.section('basin');
  const outside=g.near?[[.531,.046,.49],[.542,.059,.67],[.549,.108,.70],[.558,.158,.78],[.571,.207,.84],
    [.596,.254,.88],[.626,.291],[.663,.319],[.685,.328],[.688,.342],[.696,.346],[.71,.346],
    [.718,.341],[.720,.326],[.719,.311],[.716,.306],[.711,.305,.86]]:
    [[.531,.046],[.552,.128],[.59,.251],[.667,.319],[.692,.346],[.718,.338],[.713,.305]];
  profile(S.stone,outside);
  g.barrel(bronze,[0,.531,z],Y,.048,.008,g.steps(28,12,6));
  g.section('liner');
  const inside=g.near?[[.711,.305,.89],[.698,.302],[.669,.289],[.638,.252],[.620,.203,.91],
    [.613,.147,.81],[.606,.093,.69],[.604,.062,.79],[.602,.054,.67],[.599,.051,.57]]:
    [[.713,.305],[.638,.258],[.609,.149],[.599,.051]];
  profile(glaze,inside);
  g.section('drain');
  const c=[0,.599,z];
  g.turn(S.brassDark,c,Y,[[0,.052],[.0025,.05],[.0025,.042],[0,.038],[-.01,.038,.55]],g.steps(32,16,8));
  g.disc(S.cove,shift(c,0,-.009),Y,.039,g.steps(32,16,8));
  if(!g.far)for(let i=-2;i<=2;i++){
    const x=i*.0134,d=Math.sqrt(.0395**2-x*x);
    g.pipe(S.brassDark,[x,.596,z-d],[x,.596,z+d],.0029,g.near?8:4);
  }
}

function tap(g){
  const c=[0,civicTap.press[1],0],n=g.steps(40,20,10);
  g.section('tap');
  g.turn(oxide,c,Z,[[-.114,.061,.44],[-.105,.06,.81],[-.099,.054],[-.098,.036]],n);
  if(!g.far){
    g.barrel(bronze,shift(c,0,0,-.092),Z,.038,.029,8);
    g.turn(aged,c,Z,[[-.087,.027],[-.068,.028],[-.063,.031],[-.055,.031],[-.049,.026],[.006,.026],
      [.094,.026],[.111,.028],[.142,.028],[.151,.027]],n);
    g.turn(satin,c,Z,[[.147,.027],[.151,.029],[.157,.029],[.160,.026],[.160,.020],[.157,.020]],n);
    g.barrel(S.lock,shift(c,0,0,.155),Z,.024,.009,n);
    const neck=[0,.963,.124];
    g.turn(satin,neck,Y,[[-.018,.014],[-.016,.016],[-.014,.017],[.001,.017],[.003,.019],[.022,.019]],n);
    g.turn(bronze,neck,Y,[[-.015,.009,.6],[-.018,.010],[-.018,.014]],n);
    g.disc(S.gun,shift(neck,0,-.015),[0,-1,0],.011,g.steps(32,14));
    if(g.near){
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        g.disc(S.cove,shift(neck,.007*Math.cos(a),-.0152,.007*Math.sin(a)),[0,-1,0],.00135,6);
      }
      for(const side of sides)g.screw(shift(c,.048*side,0,-.099),Z,.0039,S.brass);
    }
  }else{
    g.barrel(S.brassDark,shift(c,0,0,.02),Z,.028,.279,n);
    g.barrel(S.brass,[0,.964,.124],Y,.016,.038,6);
  }
}

export function valve(g){
  g.section('push');
  const n=g.steps(28,14,6);
  const p=civicTap.press;
  if(g.far)g.barrel(S.brass,shift(p,0,0,-.013),Z,.018,.026,n);
  else{
    g.turn(satin,p,Z,[[-.026,.017],[-.011,.017],[-.009,.019],[-.004,.019],[-.001,.017],[0,.012]],n);
    g.disc(satin,p,Z,.012,n);
    g.disc(S.green,shift(p,0,0,.00014),Z,.005,g.near?20:8);
  }
}
export function fountain(g){masonry(g);basin(g);tap(g);}

