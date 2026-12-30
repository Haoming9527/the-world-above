import {smooth} from '../base/space.js';

// The regular school, market and delivery circuits keep their own clock.
// These additional departures serve the early ferry and the first shifts
// over the bridge. Each entry gives a station in metres, hours of passage
// (local minutes) and, for companions, their separation across the deck.
const departures={
  Spindle:[
    [18.5,324,578],[74,361,772],[121,311,659,.87],[146.8,344,886],
    [169,297,564],[173,347,726,.83],[196.3,363,661],[228,359,510,.92],
    [235.3,368,651],[253.7,312,911],[278.6,333,713],[294.1,302,503,.89],
    [298.5,365,639],[315,368,634,.85],[331.1,351,701],[360,285,535],
    [394.6,359,592],[419.2,349,702,.95],[424.1,351,1176],[438.3,336,874],
    [462.8,332,917,.92],[491.8,367,828],[519.1,279,480],[545.2,310,597,.86],
    [553,340,654],[590.6,368,592],[671.6,292,825],[716,336,807]
  ],
  Promenade:[
    [101.4,349,539],[138.22,364,704],[140.2,364,704],[198.73,310,641],
    [237.9,326,780],[243.4,338,724],[305,315,676],[316.28,339,681],
    [317.63,339,681],[360.28,347,626],[362.11,347,626],[389.66,303,574]
  ],
  'Reed Line':[
    [2.18,366,632],[4.2,366,632],[20,325,792],[37.7,337,684],
    [51.96,362,473],[53.57,362,473],[78.12,334,720],[87.23,318,492],
    [105.93,340,598],[120.2,362,674],[138.73,357,599],[150.6,320,512],
    [165.31,355,726],[176.41,371,682],[178.07,371,682],[202.79,357,712],
    [31.77,512,1062],[97.81,647,1222],[155.32,676,1109],[194.48,843,1159]
  ],
  Doors:[[59.83,317,655],[67.6,353,878],[95.83,299,738]],
  'Market morning':[[83.6,296,616],[98.41,321,720]],
  'Terrace green':[
    [4.21,351,644],[5.64,351,644],[28.71,328,637],[44.4,363,940],
    [76.5,316,706],[99.43,323,917],[102.15,358,773],[131.45,337,556],
    [148.02,373,575],[156.4,654,1112],[71.1,705,1213],[38.5,818,1365]
  ]
};

// On a narrow approach, two travelling together walk in file. In the
// clear 5.64 m section they can fall into step, then merge before the
// garden and its crossing. Both transitions take several complete strides.
// The crossing stations, pace control and contact tests all use the same
// parameter as the leader. Feet are advanced by actual ground travel.
export function alongside(path,offset){
  let room=1;
  function adjust(d,user,h,dt,reset){
    // Draw into file before a visitor reaches the pair. An independent
    // swerve by each companion could otherwise crowd the outside walker.
    const p=path.at(d,a);
    const r=Math.abs(h-user.y)>1.89?1:smooth(5.427,9.31,Math.hypot(p.x-user.x,p.z-user.z));
    room=reset?r:room+Math.min(.762*dt,Math.max(-.919*dt,r-room));
  }
  const pos=(d,out)=>{
    const p=path.at(d,out);
    const f=room*smooth(134,145,-p.z)*(1-smooth(319,331,-p.z));
    if(f>0){
      path.at(d+f*1.006,p);
      p.x-=p.tz*offset*f;p.z+=p.tx*offset*f;
    }
    return p;
  };
  const a={},b={};
  function at(d,p={}){
    pos(d,p);
    if(p.z< -133&&p.z> -333){
      pos(d-.19,a);pos(d+.19,b);
      const r=1/Math.hypot(b.x-a.x,b.z-a.z);
      p.tx=(b.x-a.x)*r;p.tz=(b.z-a.z)*r;
    }
    return p;
  }
  return {name:path.name,length:path.length,at,pos,source:path,adjust};
}

export function additionalShifts(run){
  let id=82000;
  for(const [name,entries] of Object.entries(departures)){
    for(const [station,begin,end,pair] of entries){
      const span=[begin,end];
      run(id++,name,station,span);
      if(pair)run(id++,name,station-1.282,span,pair);
    }
  }
}

// The routes wind through the narrow towpaths on either side of the
// landing. Pairs here use the same line with room for an entire stride.
const riverside={
  'Mill gardens':[93.61,196.72,211.84,255.7,257.33,317.62,351.8,406.32,408.01,539.72],
  'Net makers':[3.04,29.98,31.63,39.41,40.77,49.2,67.1,68.42,70.14,89.77,106.34,108.16,176.05,177.77,189.31,207.47,209.32],
  'Flood doors':[4.31,6.14,16.2,17.77,23.61,25.44,49.17,51.22,63.5,85.7,112.43,217.8,404.88]
};
export function riverShifts(jobs,rand){
  let id=82100;
  for(const {name,slots,schedule,length} of jobs){
    for(const station of riverside[name]||[]){
      slots.push([id++,station/length]);
      schedule.push([rand(308,373),rand(522,881)]);
    }
  }
  return jobs;
}
