const shapes={
  pin:'<path d="M19 10c0 5.1-7 11-7 11s-7-5.9-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.45"/>',
  instrument:'<path d="M3 8h5m4 0h9M3 16h9m4 0h5"/><circle cx="10" cy="8" r="2.1"/><circle cx="14" cy="16" r="2.1"/>',
  sound:'<path d="M4 9h3l5-4v14l-5-4H4zM15.5 8.75a4.6 4.6 0 0 1 0 6.5M18.3 5.8a8.6 8.6 0 0 1 0 12.4"/>',
  mute:'<path d="M4 9h3l5-4v14l-5-4H4zM16.5 9.5l5 5m0-5l-5 5"/>',
  dawn:'<path d="M2 17h20M6.5 20h11M5 13h-2m16 0h2M12 5V2M5.2 6.3 7 8.1m10 0 1.8-1.8"/><path d="M7 16.8a5.5 5.5 0 1 1 10 0"/>',
  day:'<circle cx="12" cy="12" r="4.5"/><path d="M12 1.65V4m0 16v2.35M1.65 12H4m16 0h2.35M4.7 4.7l1.64 1.64m11.32 11.32 1.64 1.64m0-14.6-1.64 1.64M6.34 17.66 4.7 19.3"/>',
  dusk:'<path d="M2 13h20M6 20h12M3.5 16.5h17M6.2 12.9a5.8 5.8 0 0 1 11.6 0M4 5l1 1m14 0 1-1M12 2v1.5"/>',
  night:'<path d="M13.5 2.65A9.34 9.34 0 1 0 21.3 16 8.4 8.4 0 0 1 13.5 2.65Z"/><path d="M19 4v4m-2-2h4"/>',
  full:'<path d="M8.5 4H4v4.5M15.5 4H20v4.5M4 15.5V20h4.5M20 15.5V20h-4.5"/>',
  shrink:'<path d="M3.5 8H8V3.5M16 3.5V8h4.5M3.5 16H8v4.5m8 0V16h4.5"/>',
  fly:'<path d="M2.2 5.8c4 0 6.9 1 9.8 4.7 2.9-3.7 5.8-4.7 9.8-4.7-2 1.7-3 3.6-3.9 6a9 9 0 0 1-4.3 4.2L12 19.2l-1.6-3.2a9 9 0 0 1-4.3-4.2c-.9-2.4-1.9-4.3-3.9-6Z"/>',
  walk:'<path d="m4.2 12 2.6-4.1 4.8-1 3.3 4 4 .6M12 7.8l-2 5.1 4.3 2.5L16 21m-6-8.1-.5 4.5L5 21"/><circle cx="13" cy="3.3" r="1.65"/>',
  home:'<path d="M3 10 12 3l9 7m-15-2v12h5v-6h3v6h4V8"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  hand:'<path d="M6.2 13V5.7c0-2.3 3-2.3 3 0v6-8.3c0-2.25 3-2.25 3 0v8-7.2c0-1.95 3-1.95 3 0v7.5-5.2c0-2.05 3-2.05 3 0V15a6.8 6.8 0 0 1-6.8 7c-2.2 0-4.4-1.2-5.8-3.4L2 13.2c-.98-1.82 1.22-3.17 2.6-1.8L6.2 13Z"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  play:'<path d="M7 4v16l13-8z"/>',
  eye:'<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
  keys:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.3m3.4 0h.3m3.5 0h.3m3.6 0h.3M6 12h.3m3.4 0h.3m3.5 0h.3m3.6 0h.3M9 15h6"/>',
  rays:'<path d="M2 17h20M5 21h14M12 2v3M5 7l-2-2m16 2 2-2M8 17a5 5 0 1 1 8 0M2 12h2m16 0h2"/>'
};
export const icon=(name,cls='')=>`<svg class="glyph ${cls}" aria-hidden="true" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" stroke="currentColor" fill="none">${shapes[name]||''}</svg>`;

