// A small independent press on East Bank. Design coordinates in print pixels.
function makeInks(){
  const size=1024;
  const paper=document.createElement('canvas');
  paper.width=paper.height=size;
  const g=paper.getContext('2d',{willReadFrequently:true});
  let seed=8;
  const rnd=(a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  };
  const tau=2*Math.PI,black='#192321',cream='#e4d9bb',vermilion='#b34b2f';
  const sans="'Liberation Sans', sans-serif",serif="'Liberation Serif', serif",mono="'Liberation Mono', monospace";
  const fill=(x,y,w,h,ink)=>{g.fillStyle=ink;g.fillRect(x,y,w,h)};
  const disk=(x,y,r,ink)=>{
    g.fillStyle=ink;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  };
  const label=(str,x,y,f,ink,align='left',face=sans,weight='400')=>{
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=ink;
    g.font=weight+' '+f+'px '+face;g.fillText(str,x,y);
  };
  // Bleed the substrate into each atlas gutter for stable mips.
  const section=(x,y,w,h,ink,cb)=>{
    g.save();g.translate(x,y);fill(-7,-7,w+14,h+14,ink);
    g.beginPath();g.rect(0,0,w,h);g.clip();cb(w,h);g.restore();
  };
  fill(0,0,size,size,'#bea87c');
  const stem=(x,y,n,ang,len,ink)=>{
    const b=x+Math.cos(ang)*len, c=y+Math.sin(ang)*len;
    g.lineWidth=Math.max(.6,len*.085);
    g.strokeStyle=ink;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+b)*.5+rnd(-2,2),(y+c)*.5,b,c);
    g.stroke();
    if(n===0){
      for(let i=-1;i<=1;i++){
        g.save();g.translate(b,c);g.rotate(ang+i*.96);
        const e=rnd(6,15);
        g.fillStyle=ink;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.6*e,5,e,0);
        g.quadraticCurveTo(.34*e,-5,0,0);g.fill();g.restore();
      }
      if(rnd()<.26)disk(b,c+9,rnd(2,4),'#c19557');
      return;
    }
    for(let i=-1;i<=1;i+=2){
      stem(b,c,n-1,ang+i*rnd(.25,.72),len*rnd(.58,.88),ink);
    }
  };
  section(8,8,496,496,'#173136',()=>{
    const moon='#dba561';
    fill(0,0,496,4,cream);
    disk(254,190,136,moon);
    for(let i=0;i<32;i++){
      const y=80+i*7;
      fill(97,y,316,rnd(.4,.9),'#17313626');
    }
    for(let i=0;i<120;i++){
      const x=rnd(0,496),y=rnd(0,244);
      if(Math.hypot(x-254,y-190)>139)disk(x,y,rnd(.3,1.3),cream);
    }
    // A printmaker's view of fields climbing one side of the shell.
    for(let layer=0;layer<4;layer++){
      const ink=['#a45738','#a84e33','#816244','#456052'][layer];
      g.fillStyle=ink;g.beginPath();g.moveTo(0,382);
      for(let x=0;x<=496;x+=4){
        const y=254+layer*27+Math.sin(x/54+layer*4)*13-Math.pow((x-180)/306,2)*(132-layer*24);
        g.lineTo(x,y+rnd(-1.3,1.3));
      }
      g.lineTo(496,390);g.fill();
    }
    for(let i=0;i<18;i++){
      stem(6+i*29,371,4,-1.54+rnd(-.2,.2),rnd(16,31),'#284741');
    }
    for(const [x,dy,h] of [[32,-.18,55],[150,.29,72],[345,-.22,51],[459,-.27,68]])
      stem(x,387,5,-1.57+dy,h,'#112e2e');
    fill(0,350,496,146,'#112e2e');
    label('FIELD RECORDINGS    /    EAST BANK',24,29,14,cream,'left',mono);
    label('07',470,28,16,cream,'right',mono,'bold');
    label('Orchard at Night',244,388,55,cream,'center',serif,'italic');
    fill(36,429,424,1,moon);
    label('TAMARIND  •  COMMUNITY ARCHIVE',37,455,15,cream,'left',sans,'600');
    label('6327',458,455,20,moon,'right',mono);
    // Tiny loss of ink concentrated on the card's outside fold.
    for(let i=0;i<860;i++){
      const a=rnd(),b=rnd();
      fill(a<.5?rnd(6):496-rnd(6),496*b,rnd(.25,1.3),rnd(.6,4),rnd()<.65?'#ad88684e':'#f4c57155');
    }
  });
  section(520,8,496,496,'#e6e0c6',()=>{
    g.translate(248,248);
    for(let i=0;i<60;i++){
      g.save();g.rotate(i*tau/60);
      if(i%5===0)fill(-4.1,-225,8.2,24,i===0?vermilion:black);
      else fill(-1.3,-225,2.6,10,black);
      g.restore();
    }
    for(const [str,x,y] of [['12',0,-165],['3',169,0],['6',0,169],['9',-169,0]])
      label(str,x,y,44,black,'center',sans,'bold');
    label('E A S T   B A N K',0,-84,17,black,'center',sans,'bold');
    label('QUAY  •  VIII',0,94,14,black,'center',mono);
    // Calibration emblem stamped at acquisition.
    g.lineWidth=3;g.strokeStyle=vermilion;g.beginPath();g.arc(0,61,13,0,tau);g.stroke();
    fill(-16,59,32,3,vermilion);disk(0,61,6,vermilion);
  });
  function spine(x,y,h,fibre,ink,title,mark,number){
    section(x,y,688,h,fibre,()=>{
      for(const x of [53,59,590])fill(x,0,1.5,h,ink);
      label(title,84,h*.52,Math.round(h*.49),ink,'left',serif);
      label(mark,557,h*.54,17,ink,'right',mono);label(number,639,h*.52,21,ink,'center',mono);
      for(let i=0;i<510;i++)fill(rnd(0,686),rnd(0,h),rnd(.3,1.4),rnd(.5,2),rnd()<.5?'#977e6c2c':'#e1c4aa28');
    });
  }
  spine(8,520,77,'#80402a','#eacc99','The Upper River','B. AO','I');
  spine(8,614,85,'#254541','#c3b49b','Garden ledgers','6319–6328','03');
  spine(8,716,67,'#c1af91','#4e4237','The old roads','E. KIM','27');
  section(8,800,688,120,'#d6c8a9',()=>{
    for(let y=0;y<120;y++){
      fill(0,y,688,1,'rgba(78,52,24,'+rnd(0,.26)+')');
      fill(rnd(0,550),y,rnd(12,137),1,'rgba(93,57,31,'+rnd(0,.13)+')');
    }
  });
  section(8,938,354,75,'#c5a16a',()=>{
    label('ASTER',24,40,35,black,'left',sans,'bold');
    label('F I E L D   3',329,40,24,black,'right',sans);
  });
  section(380,938,316,75,'#1f302e',()=>{
    label('ARCHIVE',158,20,21,cream,'center',mono);
    for(let i=0;i<25;i++){
      const h=i%4?9:20;
      fill(25+i*11,42,2.5,h,i===12?'#ed9032':cream);
    }
  });
  section(716,520,300,148,'#d6c7a7',()=>{
    label('EAST BANK',17,30,26,black,'left',serif,'bold');
    label('TAMARIND   /   REPAIR   2',18,60,17,black,'left',mono);
    fill(18,77,262,1,black);
    label('6322   •   No.  0007',18,105,20,vermilion,'left',mono);
  });
  section(716,688,300,326,'#c1af91',()=>{
    label('The old roads',153,72,38,black,'center',serif,'italic');
    for(let i=0;i<10;i++){
      g.lineWidth=2;g.strokeStyle=vermilion;g.beginPath();
      const x=44+i*8;
      g.moveTo(x,240);g.bezierCurveTo(x+14,197,150,205,194+i*8,131);
      g.stroke();
    }
    label('E .   K I M',150,281,16,black,'center',sans,'bold');
  });
  const pixels=g.getImageData(0,0,size,size);
  for(let i=0;i<pixels.data.length;i+=4){
    const rough=(rnd()+rnd()+rnd()-1.5)*(i%4096<2048?7:3);
    for(let j=0;j<3;j++)pixels.data[i+j]+=rough;
  }
  g.putImageData(pixels,0,0);
  return paper.toDataURL('image/webp',.88);
}

// The grill's over-under weave. Generate height and albedo from one fibre model.
function makeGrille(){
  const n=256, rgb=document.createElement('canvas'), normals=document.createElement('canvas');
  rgb.width=rgb.height=normals.width=normals.height=n;
  const g=rgb.getContext('2d'),h=normals.getContext('2d');
  const colors=g.createImageData(n,n),norm=h.createImageData(n,n);
  const heights=new Float32Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/16-.5,v=y/16-.5,U=Math.round(u),V=Math.round(v);
    const warp=((U+V)%2===0?1:-1);
    const a=Math.max(0,1-Math.pow((u-U)/.352,2)),b=Math.max(0,1-Math.pow((v-V)/.298,2));
    const ha=(.4+.15*warp*Math.cos(Math.PI*(v-V)))*Math.sqrt(a);
    const hb=(.38-.15*warp*Math.cos(Math.PI*(u-U)))*Math.sqrt(b);
    const ink=ha>hb?(U%4===1?[164,122,66]:[104,86,58]):[73,65,47];
    const i=y*n+x;
    heights[i]=Math.max(ha,hb);
    for(let k=0;k<3;k++)colors.data[4*i+k]=ha+hb>0?ink[k]*(1+.09*Math.sin(ha>hb?8*u+v:9*v+u)):[32,29,25][k];
    colors.data[4*i+3]=255;
  }
  const read=(x,y)=>heights[((y+n)%n)*n+((x+n)%n)];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(read(x-1,y)-read(x+1,y))*2.55;
    const dy=(read(x,y+1)-read(x,y-1))*2.55;
    const scale=127.5/Math.hypot(dx,dy,1);
    const i=(y*n+x)*4;
    norm.data[i]=127.5+dx*scale;norm.data[i+1]=127.5+dy*scale;
    norm.data[i+2]=127.5+scale;norm.data[i+3]=255;
  }
  g.putImageData(colors,0,0);h.putImageData(norm,0,0);
  return [rgb,normals].map(c=>c.toDataURL('image/webp',1));
}
