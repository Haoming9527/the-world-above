import {side,tau,half,wood,paint,glaze,tin,ink,cloth,lime,oak,ash,walnut,ebony,ivory,pitch,brass,black,silver} from './bench.js';
import {casework,wall,shelf,plinth,picture,tag,slip,ledger,riser} from './joinery.js';

const green=wood(0x354e41),pear=wood(0xc4844e),clay=lime(0xa55637);
function twigs(d,x,y,z,amount,length,olive=false){
  const {at,peg,ell,rand,tube,choose}=d;
  const leaf=[0x66733b,0x8e9855,0x738344,0xb0ad69,0x7c844b];
  for(let i=0;i<amount;i++){
    const a=tau*i/amount,r=rand(.007,.045),h=length*rand(.753,1.135);
    at(x+Math.sin(a)*r,y,z+Math.cos(a)*r,a,()=>{
      const bow=rand(.082,olive?.281:.159);
      let old=[0,0,0],dx=0;
      for(let j=1;j<=6;j++){
        const p=j/6,p2=Math.max(0,(p-.22)/.78),x=dx+rand(-.016,.016)*p2;
        const end=[x,h*p,p2*(bow+rand(-.01,.01))];
        const stem=choose([0x68442d,0x785437,0x6e4c35,0x59472c]);
        peg(stem,old,end,.0047-.00221*p,6,.00455-.00234*p);
        if(j>1){
          const dir=(i+j)%2?1:-1;
          const tip=[x+dir*rand(.031,.1),h*p+rand(.037,.148),end[2]+rand(.012,.058)];
          peg(stem,end,tip,.0026,5,.0014);
          if(olive)for(let b=0;b<4;b++){
            const t=.23*b+.25,s=b%2?1:-1;
            at(x+(tip[0]-x)*t,h*p+(tip[1]-h*p)*t,end[2]+(tip[2]-end[2])*t,
              [rand(.123,1.7),rand(-.56,.67),s*rand(.59,1.17)],()=>{
                const l=rand(.027,.046);
                ell(choose(leaf),0,l,0,.0092,l,.0021,5,3);
              });
          }else{
            ell(0xad6a3c,...tip,.0038,.007,.0037,6,4);
            ell(0x83683a,...end,.006,.008,.0042,5,3);
          }
          if(olive&&rand()<.26)ell(choose([0x33312c,0x5b612a]),...end,.012,.021,.011,8,5);
        }
        old=end;dx=x;
      }
    });
  }
}

function flask(d,x,y,z,r,h,color){
  const p=[[0,0],[.64,0],[.69,.012],[.69,.043],[.743,.058],[.845,.132],
    [.928,.269],[.989,.446],[1,.537],[.991,.598],[.961,.656],[.883,.701],
    [.752,.742],[.589,.786],[.521,.814],[.482,.843],[.463,.884],[.472,.931],
    [.5,.962],[.537,.974],[.544,.988],[.533,.997],[.481,1],[.434,.997],
    [.419,.974],[.408,.931],[.397,.884],[.415,.843],[.451,.809],[.516,.781],[.663,.732],[.785,.676],[0,.617]];
  const wheel=(a,t)=>1+.004*Math.cos(3*a+14*t)+.00157*Math.sin(138*t);
  d.turn(glaze(color,.211),x,y,z,p.map(([u,v])=>[u*r,h*v]),48,1,wheel);
  for(const [k,t] of [[.473,.907],[.476,.92],[.873,.158]]){
    d.decal(()=>d.turn(glaze(0xb59554,.375),x,y,z,[[r*k,h*t],[r*(k+.003),h*t+.004]],48));
  }
}
function grafts(d,x,y,z){
  const {at,box,peg,cyl,ell,rand,tube,choose,panel}=d;
  at(x,y,z,.016,()=>{
    const w=1.123;
    box(walnut,0,.627,-.191,w,1.254,.049,.091);
    box(ebony,0,.278,-.029,w,.556,.297,.091);
    for(const s of side){
      const u=(w-.03)*s/2;
      box(pear,u,.767,-.08,.032,1.471,.237,.116);
      box(pear,u,.277,.139,.032,.524,.212,.091);
      at(u,.543,.198,[-.181,0,0],()=>box(pear,0,-.245,0,.034,.496,.069,.101));
    }
    box(pear,0,.023,.048,w+.042,.046,.534,.097);
    box(pear,0,.547,-.011,w+.035,.048,.408,.084);
    // Removable trays for rooted grafts. A sunk glass panel, raised lip,
    // inset registration ticket and brass finger cup for each cultivar.
    for(let j=0;j<3;j++)for(let i=0;i<5;i++){
      const key=[12,13,14,15][(j*3+i)%4],u=(i-2)*.21,v=.126+j*.159,t=.299-.181*v;
      at(u,v,t,[-.179,0,0],()=>{
        box(choose([pear,oak,wood(0xbc814c)]),0,0,-.041,.206,.156,.081);
        box(ebony,0,.021,.001,.161,.087,.004);
        box(glaze(choose([0x363731,0x222c28,0x464833])),0,.022,.004,.153,.08,.003);
        // An old brass pivot at the centre of each dark drawer.
        box(brass,0,.014,.009,.062,.013,.007);
        for(const q of side)box(brass,.029*q,.014,.006,.006,.012,.011);
        panel(ink(key),0,-.046,.002,.121,.038);
        peg(brass,[.076,-.049,.001],[.076,-.049,.016],.006,8);
        peg(brass,[.076,-.049,.013],[.076,-.049,.021],.013,9);
      });
    }
    box(pear,0,1.495,-.077,w+.036,.043,.313,.084);
    for(let j=0;j<3;j++){
      const level=.572+j*.301,front=.115-j*.012;
      box(pear,0,level-.015,-.026,w,.031,.309,.072);
      box(pear,0,level+.036,front,w,.074,.022,.097);
      for(let k=-3;k<4;k++){
        if(rand()<.14)continue;
        const u=k*.141;
        at(u,level+.006,front-.021,[rand(-.335,-.208),0,rand(-.027,.038)],()=>{
          const H=rand(.189,.241);
          box(choose([cloth(0xb19570),cloth(0xd5b78d),cloth(0xceb588)]),0,H*.5,0,.126,H,.019);
          box(0x967554,0,H-.019,.011,.124,.003,.002);
          panel(ink(12+((k+3+j)%4)),0,H*.61,.0101,.104,H*.501);
        });
      }
    }
  });
}
export function scions(d){
  const {at,turn,peg,cyl,ell,rand,tube,box,panel}=d;
  const base=.477;
  casework(d,base,lime(0xb5ad92),green,oak,0);
  grafts(d,-.89,base,-.866);
  picture(d,9,.434,1.581,.76,1.044,green);
  shelf(d,.402,.946,.843,.258,walnut);
  for(let i=0;i<4;i++){
    const x=.103+i*.193,y=.947,z=-1.039;
    turn(glaze(i===2?0x595830:0x53422c,.191),x,y,z,[[0,0],[.055,0],[.058,.016],[.06,.119],[.057,.133],[.041,.149],[.041,.17],[0,.17]],18);
    cyl(0xa2835a,x,y+.169,z,.043,.023,14);
    d.band(12+i,x,y+.076,z,.0607,.058);
  }
  const back=-.785;
  flask(d,1.117,base,back,.191,.593,0x214840);
  twigs(d,1.117,base+.518,back,12,.846);
  at(1.053,base+.383,-.586,[-.282,-.187,.123],()=>{
    box(ivory,0,0,0,.142,.081,.002);
    panel(ink(16),0,0,.00116,.139,.077);
  });
  tube(0x9c7247,[[1.037,base+.56,back],[1.048,base+.527,-.684],[1.074,base+.418,-.596]],.0028,5,5);
  ledger(d,green,.281,base,-.68,.601,.048,.386,-.029);
  ledger(d,walnut,.245,base+.048,-.681,.558,.039,.347,.101);
  // Tied dormant cuttings awaiting an exchange. The buds, cut ends and
  // double loop of binding are visible from just outside the glass.
  at(.257,base+.0865,-.667,.053,()=>{
    for(let i=0;i<11;i++){
      const z=rand(-.067,.067),y=rand(.009,.043),l=rand(.168,.246);
      peg(i%2?0x735139:0x54422d,[-l,y,z],[l,y+.013,z+.015],.007,8,.0055);
      peg(0xdfb16b,[l-.002,y+.013,z+.015],[l+.001,y+.013,z+.015],.005,7);
      for(let j=0;j<4;j++)ell(0x837043,-l+(j+.35)*.102,y+.009,z+.006,.009,.006,.004,5,3);
    }
    for(const s of side)at(.105*s,.036,0,[0,0,half],()=>{
      turn(cloth(0xab7c4a),0,-.009,0,[[.033,0],[.034,.018]],18,2.36);
    });
  });
  tag(d,16,-.131,base,-.392,.362,.187,-.112);
  tag(d,15,.762,base,-.394,.216,.12,.134);
}

function oilBottle(d,x,y,z,r,h,k){
  const {turn,cyl,at,panel,rand}=d;
  const c=glaze(k%2?0x454925:0x323720,.142);
  at(x,y,z,rand(-.16,.24),()=>{
  turn(c,0,0,0,[[0,0],[r*.788,0],[r,.012],[r,h*.668],[r*.958,h*.725],[r*.411,h*.799],
    [r*.375,h*.841],[r*.399,h-.016],[r*.455,h-.015],[r*.456,h-.006],[0,h-.006]],18);
  cyl(k%3?brass:black,0,h-.022,0,.443*r,.028,12);
  d.band(17+k%2,0,.353*h,0,r+.0005,h*.337,18);
  });
}
export function oil(d){
  const {box,peg,cyl,rand,at,choose,turn,panel}=d;
  const base=.538;
  casework(d,base,lime(0xa65b42),wood(0x803f2f),lime(0xcf8b60),3);
  plinth(d,clay,.566,base,-.79,1.597,.194,.64);
  plinth(d,lime(0xc57145),.633,base+.194,-.892,1.402,.232,.372);
  shelf(d,.51,1.476,1.738,.261,ash,true);
  shelf(d,.683,1.912,1.395,.242,ash,true);
  for(let j=0;j<3;j++){
    const y=[base+.426,1.476,1.912][j],z=[-.914,-1.04,-1.057][j],x=[.64,.52,.678][j];
    const n=j===0?8:10;
    for(let i=0;i<n;i++){
      if((i===4||i===5)&&j===0||i===8&&j===1||i===0&&j===2)continue;
      const u=x+(i-(n-1)/2)*[.158,.159,.131][j];
      oilBottle(d,u,y,z+rand(-.025,.031),[.061,.049,.045][j],[.381,.304,.277][j],Math.floor(i/3)+j);
    }
  }
  const soap=[0xb8a972,0xe5d6b0,0x869163,0xbb8d58];
  for(let i=0;i<9;i++)for(let j=0;j<1+(i+1)%3;j++){
    at(-.102+i*.172,base+.194+.049*j,-.566,[0,rand(-.076,.062),0],()=>{
      box(lime(soap[Math.floor(i/3)]),0,.024,0,.143,.048,.092);
      box(ivory,0,.024,0,.071,.05,.095);
      panel(ink(i%2?17:18),0,.024,.048,.061,.036);
    });
  }
  picture(d,7,-1.197,1.712,.487,.737,wood(0xd3a16d));
  flask(d,-.814,base,-.742,.237,.831,0xc9b779);
  twigs(d,-.816,base+.76,-.742,8,.805,true);
  for(const s of side)d.tube(glaze(0xc5af69),[
    [-.814+s*.121,base+.718,-.742],[-.814+s*.218,base+.731,-.742],
    [-.814+s*.271,base+.635,-.742],[-.814+s*.224,base+.517,-.742]],.019,9,16);
  oilBottle(d,-.452,base,-.538,.073,.446,2);
  tag(d,19,-.912,base,-.399,.327,.167,-.144);
  tag(d,20,.557,base,-.342,.239,.13,.095);
}

function crate(d,x,y,z,fruit){
  const {box,turn,at,ell,peg,choose,rand}=d;
  const w=.593,h=.174,l=.372;
  box(oak,x,y+.012,z,w,.022,l,.15);
  for(const a of side){
    for(const b of side)box(ash,x+a*(w-.076)*.5,y+.085,z+b*(l-.07)*.5,.042,.17,.042);
    for(let j=0;j<3;j++){
      const v=y+.033+j*.056;
      box(ash,x,v,z+a*(l-.018)*.5,w,.042,.018,.161);
      box(oak,x+a*(w-.016)*.5,v,z,.016,.042,l-.036,.16);
    }
  }
  for(let j=0;j<2;j++)for(let i=0;i<5;i++)for(let k=0;k<3;k++){
    if((i===1||i===2)&&k===0&&j===1&&rand()>.44)continue;
    const r=rand(.042,.0476);
    const u=x+.1*(i-2+j*.11),v=y+.022+r+j*.083,t=z+(k-1)*.094;
    at(u,v,t,[rand(-.28,.28),rand(-1.8,1.42),rand(-.24,.31)],()=>{
      const c=choose(fruit);
      turn(paint(c,.618),0,0,0,[[0,-r],[r*.65,-.78*r],[r*.991,-.211*r],[r,.33*r],[r*.74,.809*r],
        [r*.32,.927*r],[0,r*.719]],10,1,a=>1-.094*Math.exp(-36*a*a)-.056*Math.exp(-47*(tau-a)**2));
      if(rand()<.41)peg(0x543725,[0,r*.791,0],[.007,r*1.224,.003],.002,5);
    });
  }
}
export function preserves(d){
  const {rand,choose,turn,cyl,box,panel,at}=d;
  const base=.553;
  casework(d,base,lime(0xd9c4a1),wood(0x794036),walnut,0);
  const apricot=[0xc9762e,0xe28834,0xe69b33,0xd55933],plum=[0x582b35,0x362b35,0x742d33,0x88404f];
  picture(d,11,-.791,1.627,.836,1.129,green);
  for(let j=0;j<3;j++){
    const x=.572+.079*j,y=1.084+j*.395;
    shelf(d,x,y,1.61-.105*j,.259,walnut,j!==0);
    for(let i=0;i<10-j;i++){
      if(i===4&&j!==2||i===6&&j===0)continue;
      const u=x+(i-(9-j)*.5)*.147;
      at(u,y,-1.042+rand(-.032,.024),rand(-.14,.177),()=>{
        const fruit=i<(4+j)?apricot:plum,h=[.17,.155,.199][j];
        turn(glaze(choose(fruit),.169),0,0,0,[[0,0],[.049,0],[.058,.016],[.059,h-.042],[.051,h-.029],[.048,h-.015],[0,h-.015]],18);
        cyl(j%2?green:brass,0,h-.021,0,.055,.022,13);
        d.band(fruit===plum?21:22,0,.465*h,0,.0593,h*.424,18);
      });
    }
  }
  for(let i=0;i<4;i++){
    const x=-1.056+i*.699;
    if(i===1||i===3)riser(d,x,base,-.837,.637,.243,.406,green);
    crate(d,x,base+((i===1||i===3)?.243:0),-.817,i%2?apricot:plum);
    tag(d,i%2?22:21,x,base,-.459,.208,.129,rand(-.091,.149));
  }
}
