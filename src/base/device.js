import {appleDevice} from './budget.js';

// Keep narrow desktop windows and touchscreen laptops playable. iPad can
// identify as a Mac, and some Android browsers can request desktop sites.
export function handheld(n=globalThis.navigator,screen=globalThis.screen,media=globalThis.matchMedia){
  const ua=n?.userAgent||'',hints=n?.userAgentData;
  if(appleDevice(n).handheld||hints?.mobile||hints?.platform==='Android'||
     /Android|Mobile|iPhone|iPod|iPad|Silk\/|Kindle|webOS|IEMobile|Opera Mini|Tablet/i.test(ua))return true;
  if(n?.platform==='MacIntel'&&n.maxTouchPoints>1)return true;
  if(/Windows NT|CrOS/i.test(ua))return false;
  return !!(n?.maxTouchPoints&&screen&&Math.min(screen.width,screen.height)<=1024&&
    media?.('(pointer: coarse)').matches&&!media?.('(any-pointer: fine)').matches);
}
