const paths = {
  renew:'<path d="M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3"/>',
  install:'<path d="M12 3v12M7 10l5 5 5-5M4 15v5h16v-5"/>',
  award:'<path d="M7 14 5 22l7-4 7 4-2-8"/><circle cx="12" cy="9" r="7"/><path d="m9 9 2 2 4-4"/>',
  review:'<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-6 4V5a1 1 0 0 1 1-1zM7 9h10M7 13h6"/>',
  star:'<path d="m12 2.5 2.95 6 6.6.96-4.77 4.65 1.12 6.57L12 17.56l-5.9 3.12 1.12-6.57-4.77-4.65 6.6-.96z"/>',
  person:'<circle cx="12" cy="7.5" r="4.25"/><path d="M3.8 21c0-4.3 3.6-7 8.2-7s8.2 2.7 8.2 7"/>',
  locate:'<path d="M21 3 3 10.4l7.8 2.7 2.8 7.9L21 3Z"/>',
  eye:'<path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="m3 3 18 18M9.8 5.3A10 10 0 0 1 12 5c6.2 0 10 7 10 7a21 21 0 0 1-3.1 3.8m-3 2.2a9.5 9.5 0 0 1-3.9 1C5.8 19 2 12 2 12a20 20 0 0 1 3.9-4.6M10 10a3 3 0 0 0 4 4"/>',
  leave:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  camera:'<path d="M3 6.5h4L9 4h6l2 2.5h4a1.5 1.5 0 0 1 1.5 1.5v10a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2V8A1.5 1.5 0 0 1 3 6.5Z"/><circle cx="12" cy="13" r="4"/><path d="M19 9h.1"/>',
  prev:'<path d="m15 5-7 7 7 7"/>', next:'<path d="m9 5 7 7-7 7"/>',
  search:'<circle cx="10.6" cy="10.6" r="7.5"/><path d="m16 16 5.2 5.2"/>',
  heart:'<path d="M12 20.7 3.9 13C-2 6.4 6.3-.2 12 6.4 17.7-.2 26 6.4 20.1 13Z"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',
  menu:'<path d="M3 5.5h18M3 12h18M3 18.5h18"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  map:'<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zm6-2v15m8-12v15"/>',
  pin:'<path d="M20 10c0 5.2-8 12-8 12S4 15.2 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  quiz:'<path d="M10 3c0 7 3 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 5-1 8-2 8-9Zm9-2v6m-3-3h6m-2 12v5m-2.5-2.5h5"/>',
  random:'<g transform="rotate(-13 12 12)"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><g stroke-width="2.8"><path d="M8 8h.1m3.9 4h.1m3.9 4h.1M8 16h.1m7.9-8h.1"/></g></g>',
  passport:'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="10" r="4.5"/><path d="M8 10h8m-7 8h6M12 6q-3 4 0 8 3-4 0-8"/>',
  visit:'<path d="M7 14c2-1 3-3 2-6a4 4 0 1 1 6 0c-1 3 0 5 2 6h2q2 0 2 4H3q0-4 2-4zm-2 7h14"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  share:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10.5 6-4m-6 7 6 4"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V3H3v13h2"/>',
  telegram:'<path d="M2 11 22 3l-4 18-7-5-4 3v-6Zm5 2 10-6-6 9"/>',
  filters:'<path d="M3 7h6m4 0h8M3 17h9m4 0h5"/><circle cx="11" cy="7" r="2.5"/><circle cx="14" cy="17" r="2.5"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
  route:'<circle cx="5" cy="6" r="3"/><circle cx="19" cy="18" r="3"/><path stroke-dasharray="2 3" d="M8 6h10c5 0 5 6 0 6H6c-5 0-5 6 0 6h10"/>',
  cloche:'<path d="M2 17c0-12 20-12 20 0Zm-1 3h22M12 8V5m-2 0h4M6 14l2-2"/>',
  focus:'<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="4"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>'
};
function icon(k,s=21){return '<svg class="icon '+k+'" aria-hidden="true" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>'}
const underline='<svg viewBox="0 0 315 18" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M3 13Q138 -3 310 7Q139 1 36 15" stroke="currentColor" stroke-linecap="round" stroke-width="2.2"/><path d="M9 10Q105 1 290 9" stroke="currentColor" opacity=".7"/></svg>';
const markAsset=file=>window.MEDIA?.['assets/brand/'+file]||'assets/brand/'+file;
const logoArt='<img width="300" height="288" class="monogram" alt="" src="'+markAsset('gt.webp')+'"><img class="logotype" width="656" height="61" alt="" src="'+markAsset('gastro-times.webp')+'">';
