// The approaching and distant surfaces share the same course marks,
// pigments, roughness and wetting model. The near layer moves those marks
// onto the physical overlap and rolled return of each tile.
export const roofFinish=/*glsl*/`
uniform float uWet;
vec2 panSize(float finish,float lengthwise){
  vec2 target=finish>3.5?vec2(.527,2.671):finish>2.5?vec2(.224,.239):vec2(.213,.325);
  target.y=lengthwise/ceil(lengthwise/target.y);
  return target;
}
void panFinish(vec2 uv,vec2 du,vec2 dv,vec2 pitch,float finish,float key,
    vec3 pointNormal,float dimensional,out vec3 base,out vec3 normal,out float rough,out float ambient){
  bool sheet=finish>3.5,slate=finish>2.5;
  vec2 px=max(vec2(.0001),abs(du)+abs(dv));
  vec2 blur=px/pitch;
  float sharp=1.-smoothstep(.248,1.072,max(blur.x,blur.y));
  vec2 row=uv/pitch+vec2(.5,.0);
  if(slate&&!sheet)row.x+=.5*mod(floor(row.y),2.);
  vec2 panel=fract(row),cell=floor(row);
  vec3 dry=finish<.5?vec3(.337,.119,.062):
    finish<1.5?vec3(.216,.067,.037):
    finish<2.5?vec3(.318,.142,.079):
    finish<3.5?vec3(.066,.078,.093):
    finish<4.5?vec3(.117,.131,.133):vec3(.061,.136,.107);
  float slipTone=leaseRand(vec2(key,56.));
  if(!slate){
    // Reduction firing leaves iron-rich pans between buff and charcoal.
    // Later repairs follow the actual pan rows and their staggered joints.
    float recipe=fract(key*11.831+.159);
    vec3 oxide=recipe<.22?vec3(.087,.079,.071):recipe<.43?vec3(.197,.117,.072):
      recipe<.59?vec3(.338,.194,.101):recipe<.769?vec3(.138,.069,.051):vec3(.323,.096,.043);
    dry=mix(dry,oxide,.744+.212*slipTone);
    vec2 batchCell=floor(row/vec2(11.,4.));
    float salvage=leaseRand(batchCell+vec2(13.38,71.24)*key);
    float renew=smoothstep(.73,.941,salvage)*(.51+.49*sharp);
    dry=mix(dry,vec3(.287,.129,.081),.261*renew);
    dry*=.89+.177*salvage+.163*renew;
  }
  float grain=leaseRand(cell+key*11.);
  float freckles=.5,run=.5,track=.5;
  float imprint=1.-smoothstep(.187,.798,min(px.x,px.y));
  if(imprint>.0){
    freckles=mix(.5,mottling(uv*vec2(1.052,.73)+key*61.),imprint);
    run=mix(.5,mottling(uv*vec2(4.17,.38)+key*45.),imprint);
    track=mix(.5,mottling(uv*vec2(11.54,.761)+key*75.),imprint);
  }
  float stains=.837+.236*freckles+.197*(run-.5)+.093*track;
  float fall=1.-smoothstep(.046,.536+.496*freckles,uv.y);
  float canopy=.5;
  float shadeBand=1.-smoothstep(.521,1.716,min(px.x,px.y));
  if(shadeBand>.0)canopy=mix(.5,mottling(uv*vec2(.258,.54)+key*19.),shadeBand);
  float patina=smoothstep(.496,.821,.746*canopy+.254*run+.236*fall);
  stains*=.793+.395*canopy-.218*patina;
  if(!sheet)dry=mix(dry,vec3(.101,.102,.049),.286*patina*(.416+slipTone));
  float wet=clamp(.394*smoothstep(.548,.881,run)*(.19+.72*track)+uWet*.81,.0,1.);
  vec2 bump=vec2(.0);
  float dirt=.0;
  float detail=1.-smoothstep(.016,.089,length(px));
  if(detail>.0){
    vec2 scale=vec2(.513,.597);
    vec2 weave=uv*scale+vec2(key*41.,key*9.);
    vec3 fleck=textureGrad(uGrit,weave,du*scale,dv*scale).rgb;
    vec2 profile=textureGrad(uGritN,weave,du*scale,dv*scale).rg*2.-1.;
    vec2 diffuse=textureGrad(uOxide,weave,du*scale,dv*scale).rg;
    float textureLevel=sheet?.41*fleck.g/.5+.59*diffuse.g/.077:
      .792*fleck.g/.5+.208*diffuse.r/.258;
    float spores=mottling(uv*vec2(67.,32.)+key*103.);
    float chips=mottling(uv*vec2(424.,278.));
    float fine=1.-smoothstep(.001,.007,length(px));
    dirt=detail*(.732*(textureLevel-.999)+.328*(spores-.5)+.336*fine*(chips-.5));
    bump=detail*profile*(sheet?.091:.514);
  }
  float bed=leaseBand(row.y,sheet?.0017:.015,blur.y);
  float lip=leaseBand(row.y-.02,.011,blur.y);
  float side=leaseBand(row.x,sheet?.01:.016,blur.x);
  float tail=leaseBand(row.x-.019,.011,blur.x);
  float rim=pow(max(.0,panel.y),6.);
  // The body of the pan slopes gently into its well. A standing welt
  // along the right edge locks over the next tile in the course.
  float bend=1.-smoothstep(.0,.187,abs(panel.x-.126));
  float socket=1.-smoothstep(.0,.141,abs(panel.x-.716));
  float S=sheet?1.316:slate?.137:.736;
  float roll=S*(.212*bend-.307*socket);
  float shadow=(1.-.636*bed)*(1.-.439*side);
  float colorShift=(sheet?.264:slate?.426:.365)*(grain-.5);
  vec3 flank=normalize(vec3(roll+.235*(side-tail),.391*(bed-lip)+.031,1.));
  bool upper=pointNormal.z>.36;
  vec3 rib=normalize(mix(flank,pointNormal,dimensional*.82));
  normal=normalize(mix(vec3(0.,0.,1.),rib,sharp)+vec3(bump,.0));
  ambient=(1.-.141*fall-.106*wet)*mix(1.,upper?1.:.653,dimensional);
  base=dry*(.769+.236*slipTone)*stains;
  base*=clamp(1.+dirt,.492,1.66);
  base*=1.-.17*fall-.318*wet;
  base*=1.+sharp*(colorShift-.137*rim-.042*bend*S);
  base*=mix(shadow,upper?.971-.17*side:.678,dimensional);
  // Rolled sheet passivates to a broken oxide skin. Carry the variance
  // of the lock seams, crowns and pans as their individual normals merge.
  float skin=sheet?.524+.087*slipTone:slate?.651:.756;
  float wear=clamp(skin+.171*dirt-.326*wet,.188,.887);
  float slope=sheet?.293:slate?.097:.184;
  rough=sqrt(sqrt(wear*wear*wear*wear+slope*slope*(1.-sharp*sharp)));
}
`;
