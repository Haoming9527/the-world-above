// Keep the setting-out table in metres. Width and height are fractions of
// a bay, sill is a fraction above its tread, the last entry is recess depth.
const table=Object.freeze({
  lime:[.409,.508,.275,.145], ceramic:[.662,.642,.221,.198],
  tower:[.972,.839,.102,.083], shed:[.768,.303,.513,.129],
  brick:[.458,.579,.244,.172], terrace:[.797,.747,.112,.233],
  shop:[.845,.694,.014,.216], shaft:[.292,.79,.113,.184],
  lantern:[.912,.835,.063,.117],loft:[.71,.593,.231,.155]
});
// Setting out a window by facade family makes every storey compatible
// with the same jamb and sill sections. The narrow openings leave space
// for the paired external shutters. Picture windows have inset blinds.
const family=Object.freeze([
  [.376,.588,.231],[.452,.614,.213],[.491,.553,.257],[.411,.683,.148],
  [.461,.492,.298],[.639,.611,.213],[.428,.639,.176],[.537,.568,.215],
  [.393,.563,.266],[.599,.498,.293],[.841,.789,.037],[.772,.811,.037],
  [.608,.701,.151],[.703,.662,.172],[.783,.569,.232],[.511,.719,.147]
]);
const priorities={0:'lime',1:'ceramic',2:'tower',3:'shed',14:'brick',15:'terrace',16:'shop',17:'shaft',20:'lantern',24:'loft'};
export function estateKey(a,side,col,row,key=a.seed){
  return ((Math.round(Math.fround(key)*16384)*251+col*104827+row*917381+side*359137)&8388607)/16384;
}
// A separate household choice from the fitted room and its interior
// curtain. A 23-bit apartment number follows the same unsigned shuffle on
// CPU and GPU. External shades can stay partly lowered overnight.
export function sunScreen(lease){
  const id=Math.round(lease*16384);
  const n=Math.imul(id^16411,747796405)+2891336453>>>0;
  const k=Math.imul(n^(n>>>(4+(n>>>28))),277803737)>>>0;
  if((k&255)>=81)return 0;
  return .193+(k>>>24)*(.676/255);
}
export const dropGLSL=/*glsl*/`
float screenDrop(uint lease){
  uint n=(lease^16411u)*747796405u+2891336453u;
  uint k=(n^(n>>(4u+(n>>28u))))*277803737u;
  return (k&255u)<81u?.193+float(k>>24u)*(.676/255.):.0;
}
// The pair can be drawn independently or together across the window.
// Both the distant wall and the individual castings use these centres.
vec2 leafCentres(uint lease){
  float drop=screenDrop(lease);
  bool left=drop>.59||drop>.0&&drop<.395;
  return vec2(left?-.252:-.757,drop>=.395?.252:.757);
}
`;

// Keep the active shops on the public approach. Service rooms, rear bays
// and sky bridges have their own interior lighting without a retail fascia.
export function shopFront(a,f,col){
  if(f.kind!==16||f.y>.21)return false;
  if(f.side!==a.door&&!(a.seed>.44&&f.side===((a.door+1)&3)))return false;
  const centre=f.cols>>1;
  return Math.abs(col-centre)<=Math.min(3,Math.ceil(f.cols*.22));
}
export function opening(kind,style,width,height,entry){
  const c=table[priorities[kind]||'lime'];
  if(entry)return {width:Math.min(.77*width,kind===3?3.7:kind===16?2.72:1.48),
    height:Math.min(height*.882,kind===3?3.79:kind===16?3.49:2.428),sill:0.,depth:.18};
  if(kind===3&&height>4.4)return style===10?
    {width:.887*width,height:.291*height,sill:.417*height,depth:.139}:
    {width:.756*width,height:.394*height,sill:.341*height,depth:.129};
  const variant=(kind===0||kind===1||kind===14)&&family[style]||c;
  return {width:variant[0]*width,height:variant[1]*height,sill:variant[2]*height,depth:c[3]};
}
export const openingGLSL=/* glsl */`
vec4 leaseOpening(int kind,float style,vec2 unit,bool door){
  if(door)return vec4(min(.77*unit.x,kind==3?3.7:kind==16?2.72:1.48),
    min(unit.y*.882,kind==3?3.79:kind==16?3.49:2.428),.0,.18);
  vec4 cut=vec4(0.);
  ${Object.entries(priorities).map(([k,id])=>'if(kind=='+k+')cut=vec4('+table[id].map(a=>a.toFixed(4)).join(',')+');').join('\n  ')}
  if(kind==3&&unit.y>4.4)cut=style==10.?vec4(.887,.291,.417,.139):vec4(.756,.394,.341,.129);
  if(kind==0||kind==1||kind==14){
    ${family.map((a,i)=>a?'if(style=='+i+'.)cut.xyz=vec3('+a.join(',')+');':'').join('\n    ')}
  }
  return cut*vec4(unit,unit.y,1.);
}
`;

