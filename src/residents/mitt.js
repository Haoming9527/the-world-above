// Local quadratic pattern for the separate thumb insert. For each
// direction the blocks multiply (x,y,z), (xy,xz,yz) and (xx,yy,zz)
// about the proximal joint. Fit in mm against edges in both poses.
export const thumbCourses=[
  [[.609,.9457,-.1208],[.03,-.0168,-.0078],[-.0287,-.0042,-.0147]],
  [[-.3143,0,1.2905],[.0238,.0372,-.0206],[.0102,.0061,-.0066]]
];
const courseTerms=thumbCourses.map(([linear,cross,squares])=>
  `dot(t,vec3(${linear}))+dot(crossTerms,vec3(${cross}))+dot(t*t,vec3(${squares}))`);

// Material coordinates in millimetres on the fitted hand, before flexion.
// Reuse the rider's fibre field for variations in yarn twist and hide grain.
export const mitt=/*glsl*/`
  float hand=sign(vFabric.z);
  float y=vFabric.z-256.*hand,z=vFabric.y-4.*hand;
  float x=vFabric.x+74.-.44*z;
  vec2 cloth=vec2(x+.21*z-.12*y,z+.25*y-.13*x);
  float pixel=max(.06,max(fwidth(cloth.x),fwidth(cloth.y)));
  float fine=1.-smoothstep(.61,2.48,pixel);
  // Turn the grain with the pattern around the lower thumb. A single
  // projection would stretch the pores into streaks on the return.
  float returnPanel=(1.-smoothstep(52.,78.,x))*(1.-smoothstep(4.,39.,y));
  vec2 chart=mix(vec2(x-.38*y+.23*z,z+.54*y),
    vec2(33.+.84*y+.26*x,z-.42*x+27.),returnPanel);
  vec4 grain=texture(uFibre,chart/39.)-.5;
  vec2 dye=texture(uFibre,chart/277.).rg-.5;
  float vein=texture(uFibre,chart/vec2(94.,27.)).g-.5;
  // Cut the two pieces from different positions on the saddle hide.
  // Bind-space millimetres follow the stitched panels through the reach.
  float pore=0.,oil=0.;
  #ifdef RIDING_HIDE
    vec2 piece=(chart-vec2(48.,-37.))*vec2(.0054*hand,.0058)+vec2(.5,.46);
    vec2 uv=(vec2(780.)+232.*clamp(piece,.02,.98))/1024.;
    float resolve=1.-smoothstep(1.38,4.45,pixel);
    pore=resolve*(texture(uHideColour,uv).r-.703);
    oil=resolve*(texture(uHideFinish,uv).g-.487);
  #endif
  // The heel strap and thumb gusset are doubled leather, with a turned
  // edge. The binding returns around the thumb rather than cutting it off
  // in a plane. Perforations are punched before the strap is stitched.
  float reach=hand>0.?uLeftCuff.x:0.;
  float load=hand>0.?uLeftCuff.y:0.;
  // Vent in the back of the mitt. Use the pattern of the rolled lip
  // in tailor.js. Cut and stitch it before the hand takes the load.
  float off=x-94.;
  vec2 cut=vec2(.58*off,z+70.+off*(.135+.011*off));
  float openingD=length(cut)-6.94;
  float back=smoothstep(29.,39.,y);
  float key=back*(1.-smoothstep(-.4,.53+.16*pixel,openingD));
  float strainGate=smoothstep(-11.,16.,y)*(1.-smoothstep(87.,117.,x));
  float hem=z+.16*y+.12*(x-74.)+68.-.0016*(x-74.)*(x-74.)+.48*sin(.26*x)+.42*dye.g;
  float web=x+.27*y+.29*z-44.+2.2*hand+.51*sin(.23*z);
  float edge=min(min(hem,web),mix(100.,openingD-3.89,back));
  float welt=1.-smoothstep(.3,1.65+.28*pixel,abs(edge));
  float lip=1.-smoothstep(.22,1.54+.27*pixel,abs(edge-1.35));
  float fabric=smoothstep(.7,2.4+.33*pixel,edge)*smoothstep(6.,20.,y+.12*z);
  // The cotton insert follows the back of the thumb to the turned
  // leather edge. Stitch along the bias so the gusset can open without
  // taking all the slack from the wrist strap.
  float thumbBack=48.1-.021*y-x-.009*(z+56.)*(z+56.);
  float root=min(z+67.3-.16*y,-y+.7-.14*(z+53.));
  float insert=min(.5*(root+thumbBack-length(vec2(root-thumbBack,6.))),-z-37.);
  float thumbKnit=smoothstep(-.02,1.28+.17*pixel,insert);
  fabric=max(fabric,thumbKnit);
  float crossSeam=abs(edge+2.95);
  float along=edge==hem?cloth.x:edge==web?cloth.y:atan(cut.y,cut.x)*11.73;
  float pitch=along/3.51+.076*sin(.47*along)+.12*dye.g;
  float hole=smoothstep(.22,.46,abs(fract(pitch)-.5));
  float thread=(1.-smoothstep(.103,.45+.18*pixel,crossSeam))*(1.-hole)*fine;
  float pierce=hole*(1.-smoothstep(.12,.68+.12*pixel,crossSeam))*fine;
  vec2 punch=abs(fract(vec2(cloth.x,hem)/5.1)-.5);
  float vent=(1.-smoothstep(.11,.19+.045*pixel,length(punch)))*fine*
    smoothstep(5.,8.,-edge)*(1.-smoothstep(21.,25.,-edge))*smoothstep(30.,45.,y);
  // Two creases meet the curved binding where the thumb opens. The
  // main valley is modelled in the mitt, fine puckering sits on it.
  float bias=z+73.+.61*(x-73.)+1.14*sin(.14*x)+.6*vein;
  float strain=sin(.72*bias-.18*x+.009*(x-65.)*(x-65.)+.61*dye.g+reach);
  float gather=strainGate*smoothstep(-122.,-95.,z)*(1.-smoothstep(-47.,-27.,z));
  float line=1.-smoothstep(.0,2.56+.52*pixel,abs(bias+1.4*(1.-reach)));
  float groove=(1.-smoothstep(.0,5.14,abs(bias)))*gather*reach;
  // The folded edge stiffens the leather by the gusset. It cannot
  // bunch into the same narrow folds as the loose hide at the wrist.
  float reinforced=smoothstep(34.,53.,x)*(1.-smoothstep(71.,91.,x))*
    (1.-smoothstep(13.,34.,y));
  float crease=gather*(pow(max(.0,strain),4.)*(.34+.49*reach)+.62*line)*(1.-.61*reinforced);
  float cuff=smoothstep(25.,54.,y)*smoothstep(88.,113.,-z-.17*(x-90.));
  // The seam of the glove disappears under the sleeve. Its visible
  // solid angle falls off over the width of the small gap to the cloth.
  float gap=z+88.-.39*(x-100.)+4.*reach;
  float overhang=smoothstep(36.,57.,y)*smoothstep(66.,86.,x)*(1.-smoothstep(-4.,17.,gap));
  float shiny=1.-smoothstep(53.,92.,y-.41*z);
  vec3 hide=vec3(.104,.041,.019)*(1.+.20*grain.y+.32*dye.g+.09*grain.r+.16*vein+1.68*pore);
  hide*=1.+.098*welt-.21*lip-.16*crease-.16*groove-.59*vent-.31*pierce;
  hide*=mix(vec3(1.),vec3(.64,.521,.39),.91*cuff+.18*shiny);
  hide=mix(hide,vec3(.384,.254,.143),.74*thread);
  hide*=1.-.37*overhang;
  // Open cotton crochet. A strand loops past its neighbour and returns
  // under the next row. Retire the holes as they become sub-pixel.
  // Separate cuts. Never interpolate courses between the two pattern
  // pieces or the stitches get squeezed into a line at the thumb web.
  vec2 course=cloth;
  if(insert> -1.){
    // Unroll the curved panel in millimetres. Quadratic fit to link
    // lengths on the bound and pressed meshes, origin at the joint.
    vec3 t=vec3(x-40.,y+21.,z+53.);
    vec3 crossTerms=t.xxy*t.yzz;
    course=vec2(${courseTerms.join(',')});
  }
  vec2 loop=course/vec2(4.34,3.89);
  // Average the yarn lobes as their cross sections go below two
  // samples. A strand should darken into the weave, never sparkle.
  loop.x+=.21*sin(loop.y*3.14159)+.19*dye.g+.15*vein;
  loop.y+=.17*sin(.18*cloth.x+.092*cloth.y)+.185*dye.r;
  vec2 du=dFdx(loop),dv=dFdy(loop);
  float yarnWidth=sqrt(max(dot(du,du),dot(dv,dv)));
  float loops=1.-smoothstep(.22,.59,yarnWidth);
  float fibres=1.-smoothstep(.085,.31,yarnWidth);
  vec2 stitch=abs(fract(loop)-.5);
  // Integrate the opening over four positions on the projected yarn
  // instead of snapping its dark centre to a single screen pixel.
  vec2 a=.375*du+.125*dv,b=.375*dv-.125*du;
  vec4 u=fract(loop.x+vec4(a.x,b.x,-a.x,-b.x))-.5;
  vec4 v=fract(loop.y+vec4(a.y,b.y,-a.y,-b.y))-.5;
  vec4 slot=sqrt(1.513*u*u+.78*v*v);
  float aperture=1.-.25*dot(vec4(1.),smoothstep(vec4(.119),vec4(.284),slot));
  float braid=cos(12.566*(loop.x-.155*cos(6.283*loop.y)))*
      (1.-smoothstep(.22,.57,stitch.x));
  float twist=cos(12.566*(loop.y+.16*cos(6.283*loop.x)));
  float valleys=cos(6.283*loop.x)*cos(6.283*loop.y);
  float strand=1.+.14*dye.r+.116*grain.r+.19*grain.y+
      fibres*(.09*twist+.09*braid)-loops*.135*valleys;
  vec3 knit=mix(vec3(.465,.378,.27)*strand,vec3(.081,.036,.021),mix(.138,aperture,loops));
  knit*=1.-.36*lip-.16*groove-.075*crease-.41*(1.-smoothstep(.4,2.35,insert))*thumbKnit;
  // The thumb pad rubs the leather grip on every reach. Transferred
  // dye follows the outside courses, darkest beside the binding.
  float rub=smoothstep(-26.,-2.,y)+.45*(1.-smoothstep(.2,3.9,insert));
  knit*=1.-vec3(.27,.345,.418)*thumbKnit*(1.+.25*grain.b+.35*clamp(rub,0.,1.4));
  // Distal skin, slight warmth over the interphalangeal joint, and the
  // curved nail plate. Finger pads have a broader lobe than the nail.
  float thumb=(1.-smoothstep(56.,65.,x))*(1.-smoothstep(-18.,-8.,z));
  float side=y-3.+.28*(z+44.)-2.*hand;
  float base=-z-65.2+.14*(y+28.);
  float opening=.5*(side+base+length(vec2(side-base,5.)));
  float cover=mix(smoothstep(-16.,-10.,y+.165*(z+4.*hand)),
      smoothstep(-17.6,-16.2,opening),thumb);
  float piping=(1.-smoothstep(.17,1.51+.22*pixel,abs(opening+15.5)))*thumb;
  float seamDots=(1.-smoothstep(.14,.46+.2*pixel,abs(opening+13.)))*thumb*
      smoothstep(-.49,.49,cos(1.84*(x+(base>side?y:.87*z))))*fine;
  float tuckEdge=1.-smoothstep(.43,1.37+.31*pixel,abs(insert+.4));
  float tack=1.-smoothstep(.16,.54+.13*pixel,abs(insert+2.52));
  tack*=smoothstep(-.72,.43,cos(1.78*(y+.34*z-.17*x)))*fine;
  fabric*=1.-thumb*(1.-smoothstep(-14.8,-12.8,opening));
  vec3 yarn=mix(hide,knit,fabric);
  yarn*=1.-.38*piping;
  yarn*=1.-.28*tuckEdge;
  yarn=mix(yarn,vec3(.348,.215,.122),(.76*seamDots+.53*tack)*(1.-fabric));
  // Bound saddle-cut gusset. The grain runs across the thumb root,
  // changing direction at the corded join. A pair of short, bent
  // folds open as the pad pushes the striker away from the grip.
  float gusset=smoothstep(-33.,-15.,y)*(1.-smoothstep(23.,44.,y))*
    smoothstep(-92.,-77.,z)*(1.-smoothstep(-57.,-28.,z))*(1.-fabric);
  float arch=x-52.-.012*(y+1.)*(y+1.)+.11*(z+66.);
  float gussetLip=1.-smoothstep(.29,1.52+.28*pixel,abs(arch));
  float stitchAlong=y+.39*z;
  float stitchWidth=fwidth(stitchAlong);
  float saddleThread=(1.-smoothstep(.24,.57+.18*pixel,abs(arch+2.44)))*
    mix(smoothstep(-.66,.04,cos(1.76*stitchAlong)),.58,smoothstep(.7,2.02,stitchWidth))*fine;
  float rootFold=y-7.+.35*(x-52.)+.19*(z+67.)+.8*vein;
  float buckle=min(abs(rootFold+2.*load),abs(rootFold-6.+.25*arch-1.7*load));
  float wrinkle=gusset*(1.-smoothstep(.24,2.+.34*pixel,buckle))*(.34+.67*reach);
  float roll=gusset*gussetLip;
  yarn*=1.-.21*roll-.18*wrinkle;
  float draw=(.34*reach+.66*load)*smoothstep(1.,21.,y)*(1.-smoothstep(77.,94.,x))*
    smoothstep(36.,54.,x)*(1.-fabric);
  float crimp=z+67.+.36*(x-57.)+.12*(y-24.)+.49*vein;
  float stack=draw*(1.-smoothstep(.21,3.79+.32*pixel,abs(crimp)));
  float weltPull=draw*(1.-smoothstep(.48,5.81,abs(crimp+7.66)));
  yarn*=1.-.24*stack+.073*weltPull;
  yarn*=mix(vec3(1.),vec3(.69,.62,.54)*(1.+.18*grain.b),gusset*smoothstep(-.62,.58,-arch));
  yarn=mix(yarn,vec3(.321,.203,.115),.75*gusset*saddleThread);
  vec2 bed=vec2(y+32.9+.18*(z+29.),z+29.5);
  float nailD=length(max(abs(bed)-vec2(2.6-.13*bed.y,2.4),0.))-3.77;
  float plate=thumb*(1.-smoothstep(43.,45.,x));
  float nail=(1.-smoothstep(-.42,.42,nailD))*plate;
  float cuticle=plate*(1.-smoothstep(.0,.98+.12*pixel,abs(nailD-.21)));
  float tip=smoothstep(4.,5.22,bed.y+.034*bed.x*bed.x);
  float lunula=1.-smoothstep(6.22,7.1,length(bed+vec2(0.,10.6)));
  float fold=z+41.-.15*(y+28.)+.38*dye.r+.72*sin(.33*y);
  float joint=thumb*(1.-smoothstep(.08,1.17,min(abs(fold),abs(fold+2.12+.7*sin(y)))))*fine;
  float knuckle=thumb*(1.-smoothstep(.5,6.75,abs(fold)));
  float pinch=thumb*(1.-smoothstep(.0,4.4,abs(opening+16.)));
  vec3 skin=diffuseColor.rgb*(1.+.135*grain.r+.21*dye.g+.115*vein-.185*joint-.26*cuticle-.36*pinch);
  skin*=mix(vec3(1.),vec3(.78,.622,.529)-vec3(.015,.117,.079)*knuckle,thumb);
  vec3 polish=skin*vec3(1.05,.86,1.12)+vec3(.051,.017,.014);
  polish=mix(polish,vec3(.659,.423,.32),.32*lunula+.69*tip);
  // Pressure pushes colour out of the distal nail bed first.
  float pressure=load*(1.-smoothstep(2.26,7.03,length(bed-vec2(.85,2.1))));
  polish=mix(polish,vec3(.707,.476,.361),.51*pressure);
  skin=mix(skin,polish,nail);
  // The 20 mm button screens the underside of the tip. Let the
  // contact darken over the pressure stroke without covering the nail.
  float padRadius=length(vec2(x-43.3,z+25.3));
  float occluded=thumb*smoothstep(34.,43.,-y)*(1.-smoothstep(4.,12.,padRadius));
  skin*=1.-(.31*reach+.28*load)*occluded;
  float inset=1.-smoothstep(.16,3.9,-openingD);
  float tendon=sin(.39*x+.083*z+.13*vein+.8*reach);
  float vessel=1.-smoothstep(.22,1.89,abs(x-90.+.40*cut.y+.74*sin(.48*z)));
  // The edge sits over the skin. Opening the hand draws a tendon
  // across it and flattens the loose skin on the side facing the wrist.
  float shade=1.-smoothstep(.2,2.62,-openingD);
  float dimple=sin(.83*z+.29*x+.84*vein+reach)*(.5-.4*reach);
  skin*=1.-key*(.16*inset+.30*shade+.084*tendon+.115+.074*dimple+
      vessel*vec3(.16,.075,.021)-.37*grain.r);
  cover*=1.-key;
  diffuseColor.rgb=mix(skin,yarn,cover);
  garmentRough=mix(.554-.234*nail,mix(.545+.115*dye.g+.058*vein+.86*oil-.115*shiny+
    .065*crease+.086*cuff,.814,fabric),cover);
  garmentHeight=mix(-.155*joint+.26*nail-.146*cuticle+.31*knuckle+.028*grain.g,
    .42*welt-.29*lip+.26*thread-.16*pierce-.28*vent-.38*crease+.11*grain.y+.092*vein+
    .19*piping+.18*seamDots-.32*tuckEdge+.183*tack+.56*pore*(1.-fabric)+
    fabric*((.051*twist+.057*braid)*fibres-(.185*aperture+.052*valleys)*loops),cover);
  garmentHeight+=.42*cover+key*(.18*vessel-.27*tendon-.106*dimple-.21*shade)+
    .24*weltPull-.27*stack+
    cover*(.36*roll+.135*gusset*saddleThread-.26*wrinkle);
  exposed=1.-cover;
`;

// Measured along the sleeve in millimetres. Share the same bias cut
// between the displaced surface, its shadow and the weave in each trough.
export const slack=/*glsl*/`
  vec3 rise=vec3(22.,-14.,17.);
  vec3 bias=vec3(7.,8.,-6.);
  vec3 widthMM=vec3(10.,12.,11.);
  vec3 offset=vec3(72.,115.,157.)+rise*foldBend+bias*foldFace+
    vec3(5.,-1.6,1.2)*uLeftCuff.y+vec3(0.,-5.,4.)*uLeftCuff.z;
  vec3 crest=(foldT+offset)/widthMM;
  vec3 trough=crest+vec3(1.32,1.15,1.19);
`;

// The buttoned overshirt has a double seam where the sleeve gathers into
// its cuff. Measure sewing pitch before the elbow and wrist are bent.
export const sleeve=/*glsl*/`
  vec2 cloth=vSurface.wz-vec2(0.,320.);
  vec2 width=fwidth(cloth);
  float close=1.-smoothstep(.74,2.44,max(width.x,width.y));
  float hem=cloth.y+34.-.058*cloth.x;
  float lap=smoothstep(-1.,.18,hem);
  float seam=abs(hem+1.);
  float wristSide=vCoveredUv.x<0.?-1.:1.;
  float tip=21.-9.*sin(cloth.x/37.*wristSide-.61)-cloth.y;
  float endSeam=abs(tip-7.7);
  float binding=1.-smoothstep(.3,2.42+.32*width.y,abs(tip-2.3));
  float leaf=1.-smoothstep(.44,2.92+.26*width.y,abs(tip-5.2));
  float pitch=cos(1.94*cloth.x);
  float thread=(1.-smoothstep(.08,.53+.24*width.y,min(abs(seam-2.6),endSeam)))*
    smoothstep(-.77,-.25,pitch)*close;
  float tension=1.-smoothstep(.25,1.63+.24*width.y,seam);
  // Folded placket with lockstitch and a four-hole horn fastener.
  // Coordinates follow the original panel as it wrinkles on the arm.
  float overlap=cloth.x+22.+.089*hem;
  float returnFold=smoothstep(-53.,-13.,hem);
  float foldBack=returnFold*(1.-smoothstep(.24,1.78,abs(overlap)));
  float placket=returnFold*smoothstep(-.66,1.,overlap);
  thread+=returnFold*(1.-smoothstep(.06,.48+.19*width.x,abs(overlap-2.)))*close*
    smoothstep(-.83,-.2,cos(2.17*hem));
  vec3 dye=texture(uFibre,cloth/vec2(39.,86.)).rgb-.5;
  vec3 twill=texture(uFibre,cloth/vec2(73.,27.)).rgb-.5;
  // A cotton herringbone reverses its diagonal every few yarns.
  // The cuff was cut crosswise. Wash and abrasion lift dye from the
  // outer fold and the edges of the doubled cloth around the button.
  vec2 cut=mix(cloth,cloth.yx,lap);
  float nap=2.*abs(fract((cut.x+.081*dye.g)/10.2)-.5);
  float threadAngle=5.31*(cut.y+4.27*nap+.22*twill.r)+.14*dye.x;
  float resolve=1.-smoothstep(.84,3.68,fwidth(threadAngle));
  float tuft=sin(threadAngle)*resolve;
  float warp=texture(uFibre,cloth/vec2(18.,125.)).r-.5;
  float worn=1.-smoothstep(.21,1.93+width.x*.24,abs(overlap-1.3));
  float light=1.+.34*dye.x+.29*dye.y+.27*twill.r+.19*twill.g+.29*warp;
  diffuseColor.rgb*=light*(1.-.48*tension+.069*lap+.77*thread-.48*foldBack+
    .042*placket+.14*tuft+.15*worn*returnFold+.096*binding-.23*leaf);
  // The raised threads have a pitch of 1.18 mm. Only their exposed
  // crowns clear the interlaced fabric. Steep normals in the hollow of
  // a fold otherwise catch spots of direct sun through the adjacent yarn.
  garmentHeight=.89*lap+.26*thread-.34*tension+.072*dye.g+.055*twill.g+.023*tuft+
    .047*warp+.72*placket-.36*foldBack+.31*binding-.15*leaf;
  garmentRough+=.056*warp-.094*lap-.046*tuft;
  // Fine folds of the inner forearm close against the larger ridges
  // modelled in tailor.js. A short diagonal re-forms above the cuff as
  // the wrist turns. Let the self-shadow follow the pressure, not UVs.
  float rib=cloth.x/37.,along=cloth.y;
  float inside=sin(rib),outside=cos(rib),side=vCoveredUv.x<0.?-1.:1.;
  // Keep the fold axis independent of individual yarns. The height
  // derivative must not differentiate a pixel-footprint estimate a
  // second time at the silhouette or in the bottom of a crease.
  float soft=smoothstep(-314.,-285.,along)*(1.-smoothstep(-57.,-35.,along))*
    (1.-smoothstep(2.,4.1,length(vViewPosition)));
  float room=smoothstep(-.5,.77,outside);
  vec4 tuck=vec4(along+106.+13.*inside-16.*outside,
                 along+151.+34.*inside-4.*outside*side,
                 along+221.+38.*inside*side-12.*outside,
                 along+264.+31.*inside*side-19.*outside);
  vec4 thin=vec4(4.1,5.8,5.05,5.63);
  vec4 reach=vec4(.73-.26*inside,.29+.42*outside,.76+.18*inside,.78-.22*inside);
  vec4 seamValley=tuck/thin;
  vec4 seamRidge=seamValley-1.25;
  float pressed=soft*room*dot(exp(-seamValley*seamValley),reach);
  float lifted=soft*room*dot(exp(-seamRidge*seamRidge),reach);
  if(side>0.&&uLeftCuff.z>0.){
    float foldT=along,foldBend=inside,foldFace=outside;
    ${slack}
    vec3 depth=vec3(1.,.68,.46)*soft*room*uLeftCuff.z;
    pressed+=dot(depth,exp(-5.7*trough*trough));
    lifted+=dot(depth,exp(-2.8*(crest+.56)*(crest+.56)));
  }
  diffuseColor.rgb*=1.-.29*min(1.37,pressed)+.076*lifted;
  garmentHeight+=1.16*lifted-1.65*pressed;
  // Fine puckering where the stitched placket takes the weight of the sleeve.
  float tucks=exp(-abs(overlap)*.052)*returnFold*close;
  float threadPull=sin(hem*1.05+.25*abs(overlap)+.7*twill.g);
  float diagonal=cloth.y+64.+.61*cloth.x+1.4*sin(.15*cloth.x);
  float pinch=exp(-.033*diagonal*diagonal)*(1.-smoothstep(15.,47.,abs(cloth.x+11.)));
  garmentHeight+=.167*tucks*threadPull-.81*pinch;
  diffuseColor.rgb*=1.+.062*tucks*threadPull-.13*pinch;
  vec2 stud=vec2(overlap-10.,hem-16.);
  float radius=length(stud);
  float button=close*(1.-smoothstep(4.96,5.37+.16*width.x,radius));
  float contact=close*(1.-smoothstep(5.,8.44,radius));
  float rolled=smoothstep(3.84,4.46,radius)*(1.-smoothstep(4.48,5.15,radius));
  float holes=1.-smoothstep(.43,.94,length(abs(stud)-1.36));
  float stitch=(1.-smoothstep(.17,.47,abs(abs(stud.y)-1.36)))*(1.-smoothstep(1.21,1.45,abs(stud.x)));
  vec3 horn=vec3(.054,.035,.021)*(1.+.44*dye.g+.39*twill.r+.28*rolled-.8*holes);
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.43*contact),mix(horn,vec3(.31,.278,.193),stitch),button);
  garmentHeight+=button*(1.81+.47*rolled-.42*holes+.4*stitch)-.59*contact;
  garmentRough=mix(garmentRough,.356+.125*twill.r+.38*stitch,button);
`;

// The trousers were dyed after weaving. The blue wears through at the
// high points of the knees while the sheltered side seam stays darker.
export const denim=/*glsl*/`
  vec2 mm=vSurface.wz-vec2(0.,528.);
  float detail=1.-smoothstep(.77,2.2,max(fwidth(mm.x),fwidth(mm.y)));
  vec2 bias=vec2(mm.x+.31*mm.y,mm.y-.43*mm.x);
  vec2 warp=texture(uFibre,bias/vec2(33.,98.)).rg-.5;
  vec2 weft=texture(uFibre,mm/vec2(157.,27.)).rg-.5;
  float knee=1.-smoothstep(.12,1.17,length(mm/vec2(47.,76.))+.057*weft.g);
  float lap=mm.x-49.+1.83*sin(.031*mm.y)+.39*warp.y;
  float edge=1.-smoothstep(.32,1.74,abs(lap));
  float seam=1.-smoothstep(.55,4.5,abs(lap));
  float thread=(1.-smoothstep(.13,.57,abs(abs(lap+2.)-2.6)))*
    smoothstep(-.8,-.21,cos(1.94*mm.y))*detail;
  float cloth=.21*warp.r+.34*warp.g+.22*weft.x+.31*weft.y;
  // The blue warp crosses the pale weft on the diagonal. It runs on
  // the trouser panel through the bend and averages out as it recedes.
  float course=3.69*mm.x-3.37*mm.y+1.08*warp.y+.59*weft.x+.32*sin(.51*mm.y);
  float yarn=cos(course)*(1.-smoothstep(.93,3.25,fwidth(course)))*(1.+.61*warp.r);
  float fade=1.+cloth+.29*thread-.29*edge+.09*seam+.084*yarn;
  diffuseColor.rgb*=fade*mix(vec3(1.),vec3(1.39,1.24,1.14),knee);
  garmentHeight=.17*thread-.46*edge+.47*seam+.109*cloth;
  garmentRough-=.056*knee;
`;

// Differentiate relief on the deformed surface. A skin UV or a flat
// texture projection would drag highlights sideways as the fingers move.
export const relief=/*glsl*/`
  vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
  vec3 a=cross(dy,normal),b=cross(normal,dx);
  float area=dot(dx,a);
  vec3 slope=.001*(a*dFdx(garmentHeight)+b*dFdy(garmentHeight))*sign(area)/max(1e-12,abs(area));
  normal=normalize(normal-slope*inversesqrt(1.+dot(slope,slope)*5.));
`;
