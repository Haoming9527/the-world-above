// Above an angular threshold, integrate the narrow joints over the area
// of the pixel. At close range retain all three-dimensional bevels and
// the actual gap. The bake, room survey and shadow camera always see the
// full profiles, including the tongue under each edge.
export const seams=[.00058,.00051];
export const roundover=.00052;

export function finishBoards(shader){
  const shared=/*glsl*/`
    varying highp vec4 jointDistance;
    varying highp float jointAmount;
  `;
  shader.vertexShader=shared+'attribute vec4 jointBounds;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',/*glsl*/`
    #include <begin_vertex>
    vec2 lower=jointBounds.xz,upper=jointBounds.yw;
    vec2 side=step((lower+upper)*.5,position.xz);
    float angleScale=max(0.,cameraPosition.y-54.)/projectionMatrix[1][1];
    jointAmount=smoothstep(.183,.453,angleScale);
    // Both staves use the same exact boundary, including staggered ends.
    // The upper ring becomes continuous as it falls below resolution.
    if(position.y>=-${roundover+.000008}){
      transformed.xz=mix(position.xz,mix(lower,upper,side),jointAmount);
    }
    jointDistance=vec4(transformed.xz-lower,upper-transformed.xz);
  `);
  shader.fragmentShader=shared+/*glsl*/`
    float cutCoverage(vec2 halfWidth){
      vec2 distanceToCut=max(vec2(0.),min(jointDistance.xy,jointDistance.zw));
      // Project the pixel onto each local axis. The convolution of two
      // uniform intervals is a trapezoid with a finite central plateau.
      vec2 a=abs(dFdx(jointDistance.xy)),b=abs(dFdy(jointDistance.xy));
      vec2 line=max(max(a,b),vec2(.000001));
      vec2 slope=max(min(a,b),.0001*line);
      vec2 radius=(line+slope)*.5,shoulder=radius-slope;
      vec2 hi=distanceToCut+halfWidth,lo=distanceToCut-halfWidth;
      vec2 tail=clamp(radius-hi,vec2(0.),slope);
      vec2 top=min(hi,shoulder)/line+(slope*slope-tail*tail)/max(vec2(1.e-15),2.*slope*line);
      vec2 t=clamp(radius-abs(lo),vec2(0.),slope);
      vec2 bottom=min(abs(lo),shoulder)/line+(slope*slope-t*t)/max(vec2(1.e-15),2.*slope*line);
      vec2 coverage=clamp(top-sign(lo)*bottom,0.,1.);
      return 1.-(1.-coverage.x)*(1.-coverage.y);
    }
  `+shader.fragmentShader.replace('applyVeil(reflectedLight,',/*glsl*/`
    vec2 grooveWidth=vec2(${seams[0]/2},${seams[1]/2});
    float opening=cutCoverage(grooveWidth);
    float edge=max(0.,cutCoverage(grooveWidth+vec2(${roundover}))-opening);
    float shut=jointAmount;
    // The recessed wood returns a little warm diffuse light. Its bevel
    // sees part of the aperture but loses most of the mirror response.
    reflectedLight.directDiffuse*=1.-shut*(.94*opening+.33*edge);
    reflectedLight.directSpecular*=1.-shut*(.99*opening+.85*edge);
    reflectedLight.indirectDiffuse*=1.-shut*(.75*opening+.21*edge);
    reflectedLight.indirectSpecular*=1.-shut*(.96*opening+.63*edge);
    applyVeil(reflectedLight,`);
}
