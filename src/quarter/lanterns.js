import {shz} from './paving.js';

// As-built survey, intrinsic metres, yaw into the public right of way,
// then pole height. See scripts/quarter/lighting.py for the setbacks.
export const lines=[
  [-73.6440,-103.0000,1.570796,3.857], // The Landing
  [-69.0880,-74.0000,-1.570796,3.857], // The Landing
  [-170.6220,-104.0000,-1.570796,4.422], // Cistern Green
  [-176.6580,-77.0000,1.570796,4.422], // Cistern Green
  [-122.1670,-60.0000,1.570796,3.857], // Cistern Green
  [78.8497,-105.0000,1.570796,4.422], // Spindle Walk
  [78.8497,-80.0000,1.570796,4.422], // Spindle Walk
  [78.8497,-63.0000,1.570796,4.422], // Spindle Walk
  [86.4837,-28.0000,-1.570796,4.422], // Spindle Walk
  [78.8497,-2.0000,1.570796,4.422], // Spindle Walk
  [78.8497,24.0000,1.570796,4.422], // Spindle Walk
  [78.8497,51.0000,1.570796,4.422], // Spindle Walk
  [149.0000,-52.0226,-0.174177,3.857], // Viaduct Gardens
  [100.0000,6.5570,3.141593,3.857], // The Lido
  [102.6203,55.9683,0.181876,4.422], // Ferry Road
  [126.4894,51.5786,0.181876,4.422], // Ferry Road
  [-32.8200,-19.0000,-1.570796,3.857], // Tamarind Court
  [-38.6680,7.9570,1.570796,3.857], // Tamarind Court
  [32.8200,-19.0000,1.570796,3.857], // Tamarind Court
  [32.8200,6.0000,1.570796,3.857], // Tamarind Court
  [-15.0000,12.4580,0,3.857], // Tamarind Court
  [15.0000,18.5060,3.141593,3.857], // Tamarind Court
  [57.0000,0.8165,0,4.422], // Elm Street
  [-197.0000,0.8165,0,4.422], // Elm Street
  [-170.0430,7.1835,3.141593,4.422], // Elm Street
  [-145.0000,0.8165,0,4.422], // Elm Street
  [-115.7240,7.1835,3.141593,4.422], // Elm Street
  [-91.0000,7.1835,3.141593,4.422], // Elm Street
  [-63.0000,7.1835,3.141593,4.422], // Elm Street
  [-176.2850,-29.0000,1.570796,3.857], // Cistern Green
  [-170.9950,23.0000,-1.570796,3.857], // Cistern Green
  [-176.2850,47.0000,1.570796,3.857], // Cistern Green
  [-121.2390,-25.0000,1.570796,3.857], // Elm Street
  [-116.6850,26.0000,-1.570796,3.857], // Elm Street
  [-116.6850,51.0000,-1.570796,3.857], // Elm Street
  [-74.2135,-24.0000,1.570796,3.857], // Willow Street
  [-68.5185,21.0000,-1.570796,3.857], // Willow Street
  [-74.2135,46.0000,1.570796,3.857], // Willow Street
  [58.5410,-20.0000,1.570796,3.857], // Cedar Passage
  [8.0130,34.0000,-1.570796,4.422], // South Slope
  [-177.3190,58.9270,0,4.422], // The Long Garden
  [-151.0000,66.9650,3.141593,4.422], // The Long Garden
  [-125.0000,58.9270,0,4.422], // The Long Garden
  [-99.0000,66.9650,3.141593,4.422], // The Long Garden
  [-73.0000,66.9650,3.141593,4.422], // The Long Garden
  [-47.0000,66.9650,3.141593,4.422], // The Long Garden
  [-21.0000,58.9270,0,4.422], // The Long Garden
  [8.1900,66.9650,3.141593,4.422], // The Long Garden
  [31.3190,58.9270,0,4.422], // The Long Garden
  [57.0000,66.9650,3.141593,4.422], // The Long Garden
  [-191.0000,-90.7565,0,3.302], // Clock Court
  [-218.1330,-71.9227,1.570796,3.302], // Clock Court
  [-214.6490,-27.0000,1.570796,3.302], // Pine Prospect
  [-214.6711,18.9644,1.545507,3.302], // Pine Prospect
  [-205.3005,51.8751,-0.863366,3.302], // Pine Prospect
  [-147.0000,-18.0585,3.141593,3.302], // The Dye Yards
  [-96.2520,-22.3190,1.570796,3.302], // Pollen Close
  [-146.0000,30.9435,0,3.302], // The Cottages
  [-95.3190,33.4280,3.141593,3.302], // The Upper Courts
  [-43.1865,38.0000,1.570796,3.302], // Willow Street
  [106.0000,-95.9200,0,3.302], // Cedar Passage
  [114.2590,-71.0000,1.570796,3.302], // Cedar Passage
  [42.0000,37.3045,3.141593,3.302], // Kite Street
  [66.0000,35.0975,0,3.302], // Kite Street
  [-75.1380,83.0000,-1.570796,3.302], // South Slope
  [-52.0000,95.6690,0,3.302], // South Slope
  [-15.3130,121.0000,1.570796,3.302], // South Slope
  [7.1032,80.4883,-1.723845,3.857], // South Slope
  [-0.8644,109.5148,1.758328,3.857], // South Slope
  [2.6818,136.4324,1.550380,3.857], // South Slope
  [45.0000,95.9170,3.141593,3.302], // Linden Green
  [70.0000,92.3750,0,3.302], // Linden Green
  [103.8450,85.8882,-1.570796,3.302], // The Rain Walk
];
export function atGrade(ways,x,z,a){
  for(const r of ways.patches){
    if(x<r.a||x>r.b||z<r.c||z>r.d)continue;
    const y=r.grade(x,z);
    if(Number.isFinite(y))return shz(x,z,a,y);
  }
  throw Error('No street under '+[x,z]);
}
export function lanterns({ways,set}){
  for(const [x,z,a,h] of lines)set.lamp(atGrade(ways,x,z,a),h);
}
