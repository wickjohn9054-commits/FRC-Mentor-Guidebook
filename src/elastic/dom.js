// Tiny DOM helper. `t` marks an element so lessons can point at it.
export function h(tag, p, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(p || {})) {
    if (v == null || v === false) continue;
    if (k === 't') e.dataset.t = v;
    else if (k === 'c') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e[k] = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((q) => q != null && q !== false));
  return e;
}
const WORDS = /(\/\/[^\n]*|"[^"\n]*")|\b(public|private|void|new|if|else|return|class|extends|final|double|boolean|import|int|var|static|true|false)\b|\b([A-Z][A-Za-z0-9]+)\b|\b(\d+(?:\.\d+)?)\b/g;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Java with a little colour
export const java = (s) => {
  let out = '',
    i = 0;
  for (const m of s.matchAll(WORDS)) {
    out += esc(s.slice(i, m.index)) + `<i class="${m[1] ? (m[1][0] === '/' ? 'jc' : 'js') : m[2] ? 'jk' : m[3] ? 'jt' : 'jn'}">${esc(m[0])}</i>`;
    i = m.index + m[0].length;
  }
  return out + esc(s.slice(i));
};
