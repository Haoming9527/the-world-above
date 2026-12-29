import {group} from '../base/form.js';
import {finishes} from './fabrication.js';
import {cabinet} from './cabinet.js';
import {scroll,shelf} from './display.js';
import {volumes,journal} from './paper.js';
import {brushes,tools} from './specimens.js';
import {light} from './loupe.js';

// Static assembly in metres. Place the local origin against the wall with +Z
// toward the user. All opaque pieces participate in the room transport solve.
export async function createAtelier(assets,shared){
  const g=group(null,'Amberfall · Lian’s workbench');
  const m=finishes(assets,shared);
  cabinet(g,m);
  scroll(g,m);shelf(g,m);
  volumes(g,m);journal(g,m);
  tools(g,m);brushes(g,m);light(g,m);
  g.userData.diary=[-.295,.923,.396];
  g.userData.plate=[-.466,1.668,.032];
  return g;
}
