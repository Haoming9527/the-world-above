// iPadOS can report a Macintosh user agent and a desktop-sized viewport.
// Touch controls and graphics memory are independent of window width.
export function appleDevice(n=globalThis.navigator){
  const ua=n?.userAgent||'';
  const handheld=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&n.maxTouchPoints>1);
  const safari=/AppleWebKit/.test(ua)&&/Version\/.*Safari/.test(ua)&&!/Chrome|Chromium|Android/.test(ua);
  return {handheld,safari};
}
export function leanStart(){
  const {handheld,safari}=appleDevice();
  return handheld||safari||new URLSearchParams(globalThis.location?.search).has('safe');
}
