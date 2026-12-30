import {CatmullRomCurve3,Vector3} from 'three';

// Marks on the grass bench. Each pair gives -z then distance inland
// along decreasing s, or an absolute s for an existing path junction.
const alignments=[
  [15,[
    [625.93,-479.7],[625.93,58.1],[630.1,54.4],[631.2,51.77],[627.3,49.2],
    [616.9,46.8],[612.4,43.2],[613.7,40.1],[625.5,34.5],[633.1,30.4],[636.8,24.7],
    [641.4,18.2],[644.2,14.3],[649.5,11.6],
    [671.2,9.5],[685.4,9.9],[701.2,10.6],[727,15.1],[742.2,13.7],
    [757,12.6],[774.7,14.5],[786.5,21.8],[791.8,28.2],[797.91,-365.73],[799.84,-368.99]
  ]],
  [12,[
    [674.5,-424.1],[668.2,30.8],[657.8,27.8],[649.1,24.7],[639,22.24]
  ]],
  [19,[
    [1056.6667,-280],[1067,18.2],[1081.1,15.5],[1104,15.6],[1118.4,12.7],
    [1134,11.8],[1147.4,11.7],[1163.7,13.6],[1188.5,14.4],[1208.7,13.1],
    [1218.8,9.35],[1227,8.1],[1237.7,11.36],[1252,15.6],[1279.4,15.2],
    [1303.9,17.8],[1318.4,15.4],[1337,11.4],[1357.2,13.7],[1366.5,17.4],
    [1369.27,24.8],[1366.6667,-205.3333]
  ]],
  // Foot-worn spurs to the exposed shingle. Leave the last wet metre
  // unpaved so the strand line carries right through the approaches.
  [9,[[754,12.76],[758.4,10.65],[763.4,8.75],[767.1,6.9],[770.4,5.3],[774,3.83]]],
  [11,[[1190.4,14.42],[1189,10.2],[1185.3,7.67],[1180.3,5.91],[1176.6,3.82],[1174.1,2.24]]]
];
export function trace(site){
  const paths=[];
  for(let [width,list] of alignments){
    const curve=new CatmullRomCurve3(list.map(([at,run])=>new Vector3(run<0?run:site.edge(-at)-run,0,-at)));
    const count=Math.ceil(curve.getLength()/3.8),points=curve.getSpacedPoints(count);
    const cut=x=>Math.round(x*50)/50;
    const pos=p=>[cut(p.x),cut(p.z)];
    for(let i=1;i<points.length;i++)paths.push([...pos(points[i-1]),...pos(points[i]),width,0]);
  }
  return paths;
}

export function clearance(paths,s,z){
  let clear=Infinity;
  for(const [x,y,a,b,w] of paths){
    const dx=a-x,dy=b-y;
    const f=Math.max(0,Math.min(1,((s-x)*dx+(z-y)*dy)/(dx*dx+dy*dy)));
    clear=Math.min(clear,Math.hypot(s-x-f*dx,z-y-f*dy)-w*.05);
  }
  return clear;
}
