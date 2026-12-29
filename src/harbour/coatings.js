// The gangway and pontoons carry open-grain timber and grit, whereas the
// covered seats and soffits use the interior finish. Share their measured
// colour and normals. Independent roughness *factors* multiply the survey
// maps. Three clamps the final roughness to one after sampling the map.
function deckSkin(m,k,metalness=m.metalness){
  const copy=m.clone();
  copy.roughness=k;
  copy.metalness=metalness;
  return copy;
}

export function mooringFinishes(m){
  const metal=deckSkin(m.rail,1.39);
  // Atmospheric exposure dulls the extruded water-side brass. The
  // sheltered trim and brass bands on each coupling stay brighter.
  const cap=deckSkin(m.champagne,1.205),grip=deckSkin(m.champagne,1.66,.76);
  // Enamel and powder paint cover the substrate. Exposed fastenings stay steel.
  const outer={...m,rail:metal,champagne:cap,grip,
    powder:deckSkin(m.powder,.588,0),steelBlue:deckSkin(m.steelBlue,.511,0),
    ochre:deckSkin(m.ochre,.661,0),ribbed:deckSkin(m.ribbed,1.49,0),
    oil:deckSkin(m.oil,.502,.24)};
  const oak=deckSkin(m.oak,1.584),fumed=deckSkin(m.fumed,1.584);
  return {outer,wet:{...outer,oak,fumed,tread:deckSkin(m.tread,1.756),
    limestone:deckSkin(m.limestone,1.341),ribbed:deckSkin(m.ribbed,1.961)}};
}

