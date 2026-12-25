// Tiny DOM helper and the icon set. `t` marks an element so lessons can point at it.
export function h(tag, p, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(p || {})) {
    if (v == null || v === false) continue;
    if (k === 't') e.dataset.t = v;
    else if (k === 'c') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((q) => q != null && q !== false));
  return e;
}
const P = {
  menu: 'M3 6h18M3 12h18M3 18h18',
  device: 'M8 3h8v10H8zM10 13v8M14 13v8',
  canivore: 'M6 4h12v16H6zM9 4v4h6V4M9 16h2M13 16h2',
  history: 'M4 5v5h5M4.5 10A8 8 0 1 1 4 14M12 8v5l3 2',
  mech: 'M9 13a4 4 0 1 1 6-3l5 6M15 19a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M4 20h9v-5H6z',
  signal: 'M3 15l5-6 4 5 4-8 5 9',
  tools: 'M4 20L15 9M14 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM5 5l.6 1.6L7 7l-1.4.6L5 9l-.6-1.4L3 7l1.4-.4z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7',
  docs: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  bulb: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.8.8-1 1.6-1 2.5H9c0-.9-.2-1.7-1-2.5z',
  refresh: 'M20 5v5h-5M4 19v-5h5M5 9a8 8 0 0 1 14 0M19 15a8 8 0 0 1-14 0',
  checks: 'M2 13l4 4L15 7M9 15l2 2L21 7',
  sort: 'M8 4v15M4 15l4 4 4-4M16 20V5M12 9l4-4 4 4',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  up: 'M12 20V5M5 12l7-7 7 7',
  down: 'M12 4v15M5 12l7 7 7-7',
  back: 'M20 12H5M12 5l-7 7 7 7',
  next: 'M4 12h15M12 5l7 7-7 7',
  x: 'M5 5l14 14M19 5L5 19',
  wrench: 'M14 7a4.5 4.5 0 0 1 6-3l-3 3 .5 2.5L20 10l3-3a4.5 4.5 0 0 1-6 5.5L8.5 21a2 2 0 0 1-3-3z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  pad: 'M7 8h10a4 4 0 0 1 4 4l.5 5a2.5 2.5 0 0 1-4.5 1l-1.5-2h-7L7 18a2.5 2.5 0 0 1-4.5-1L3 12a4 4 0 0 1 4-4zM8 11v3M6.5 12.5h3M16 11.5v.5M18 13.5v.5',
  test: 'M4 14l6 6M7 11l6 6M12 4l8 8-5 5-8-8zM15 9l5-5',
  apply: 'M12 3v9M9 9l3 3 3-3M6 14c0 4 2 7 6 7s6-3 6-6v-2',
  dots: 'M12 5v.5M12 12v.5M12 19v.5',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 5v14M16 5v14',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM13 20h7',
  save: 'M4 4h13l3 3v13H4zM8 4v5h7V4M8 20v-6h8v6',
  open: 'M3 6h6l2 2h10v11H3zM3 11h18',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  clip: 'M6 5h12v16H6zM9 3h6v4H9zM9 12h6M9 16h4',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4',
  factory: 'M3 20V10l5 3v-3l5 3v-3l5 3V4h3v16z',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  chev: 'M6 9l6 6 6-6',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  hand: 'M8 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.5-2-7-6 1-1.5 2.5-1.5 4-2z',
};
export const icon = (n, s = 18) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', '0 0 24 24');
  e.setAttribute('width', s);
  e.setAttribute('height', s);
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<path d="${P[n] || ''}" fill="${n === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return e;
};
