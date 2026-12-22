const paths={
  cup:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H3v2q0 5 4 5M18 5h3v2q0 5-4 5M12 16v4m-5 1h10',
  help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M9 9a3.1 3.1 0 1 1 4.3 2.8Q12 12.5 12 14m0 3v.1',
  gear:'m10 2-.65 2.4L7 5.3 4.8 4 2 9l2.1 1.5v3L2 15l2.8 5L7 18.7l2.35.9L10 22h4l.65-2.4 2.35-.9 2.2 1.3 2.8-5-2.1-1.5v-3L22 9l-2.8-5L17 5.3l-2.35-.9L14 2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  muted:'M3 9h4l5-5v16l-5-5H3zm13 1 5 5m-5 0 5-5',
  sound:'M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q6 7 0 14',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  collapse:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
  pause:'M8 5v14M16 5v14',camera:'M4 6h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  route:'m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zm6-3v15m8-12v15',
  rotate:'M6 9c-7 .8-6 7 5 7 12 0 14-6 6-7M8 12l3 4-3 4M9 5h6',
  change:'M5 6h14M5 12h14M5 18h14M8 4v4m8 2v4m-6 2v4',
  flag:'M4 3v18m0-17C10 0 13 8 21 4v11c-8 4-11-4-17 0M9 4v10m6-9v10M5 9c5-3 9 4 16 1',
  close:'M5 5l14 14M5 19 19 5',
  jump:'M4 12l8-8 8 8M4 20l8-8 8 8',
  reset:'M3 4v6h6m-5 0a8.4 8.4 0 1 1 .6 6',
  cell:'M12 2 21 7v10l-9 5-9-5V7zm2 5-5 6h6l-5 5',
  boost:'M12 2c-4 3-5 7-5 12h10c0-5-1-9-5-12ZM7 9l-4 4v5l4-2m10-7 4 4v5l-4-2M9 17l1 3m5-3-1 3m-2-3v5',
  pulse:'M2 12l6-2-2-5 5 3 2-6 1 7 7-2-4 5 5 4-8-1-1 7-3-6-5 3 2-5zm10 0v.12',
  slip:'M12 2 3 6v6q1 7 9 10 8-3 9-10V6zm0 5 5 2v3m-8 3 3 2',
  check:'m4 12 5 5 11-11',
  s0:'M20 5C11 0 1 6 2 9c2 4 19 2 20-2 .5-2-7-3-13 1m-5 5c4 3 13 1 14 0M7 17c4 2 10-1 10-1m-6 4 3 1',
  s1:'M3 4 14 8l-5 2q4 4 12 5Q6 18 3 4ZM21 4 10 8l5 2q-3 5-12 6Q17 19 21 4ZM8 17l4 5 4-5',
  s2:'M12 2c0 7-7 6-6 13-2-1-2-4-2-4-4 12 14 16 16 5q1-6-3-9c0 3-1 4-2 5 2-6-3-10-3-10Zm-2 19q-2-5 2-8c0 2 6 4 2 8',
  s3:'M19 2 5 12h6L6 22l14-12h-7ZM4 6l5-3m7 17 5-4',
  s4:'M12 2v20M2 12h20M4 4l16 16M4 20 20 4M12 5l6 1 1 6-1 6-6 1-6-1-1-6 1-6zm0 4 3 1 1 2-1 3-3 1-3-1-1-3 1-2Z',
  s5:'M11 4l4-2 7 7-3 4-2 1-8-8zM5 9l2-2 9 9-2 2zm7 5-8 8-2-2 8-8M16 22l-1-2m7-2-3-1m2 5-3-3'
}
export function icon(id){
 return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="'+(id==='pause'?4:id[0]==='s'?1.72:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
}
export function icons(root=document){
 for(const el of root.querySelectorAll('[data-ico]'))el.innerHTML=icon(el.dataset.ico)
}
