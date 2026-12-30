// One bank of filter beds. Levels refer to the inscription datum,
// not radius. Each fill and draw are half cosines so there is no
// step in flow when the night shift opens the header.
export const pool={floor:.348,area:152.4,low:1.281,high:1.892,delivery:5.5,rest:10.25,charge:19};
export function sight(hour){
  const {area,low,high,delivery,rest,charge}=pool;
  const t=hour-24*Math.floor(hour/24);
  const full=t>=charge||t<delivery;
  const angle=full?Math.PI*((t>=charge?t:t+24)-charge)/(24+delivery-charge):
    Math.PI*Math.min(1,(t-delivery)/(rest-delivery));
  const top=full?.5-.5*Math.cos(angle):.5+.5*Math.cos(angle);
  const span=full?24+delivery-charge:rest-delivery;
  const rate=(high-low)*area*.5*Math.PI*Math.sin(angle)/(3600*span);
  return {level:low+(high-low)*top,fill:full?rate:0,draw:full?0:rate};
}
