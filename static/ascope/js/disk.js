// The practice computer's disk: a flat map of Windows paths. File contents are
// made the first time they are read, so nothing large is downloaded or stored.
const HOME = 'C:\\Users\\Student';
export const LOGS = HOME + '\\Documents\\Robot Logs';
export const DOCS = HOME + '\\Documents';
export const DOWNLOADS = HOME + '\\Downloads';
export const VIDEOS = HOME + '\\Videos';
export const ASSETS = HOME + '\\AppData\\Roaming\\AdvantageScope\\userAssets';
export const CUSTOM = DOCS + '\\Team 9609 Assets';

export class Disk {
  constructor() {
    this.files = new Map();
    this.folders = new Set([LOGS, DOCS, DOWNLOADS, VIDEOS, ASSETS, CUSTOM]);
    this.places = [
      {name: 'Robot Logs', icon: '📈', path: LOGS},
      {name: 'Documents', icon: '📄', path: DOCS},
      {name: 'Downloads', icon: '⬇️', path: DOWNLOADS},
      {name: 'Videos', icon: '🎬', path: VIDEOS},
    ];
  }
  /** make: bytes, or a function returning bytes (or a promise of them). */
  add(path, make, {size, date = '26/12/2026 14:32'} = {}) {
    this.files.set(path, {make, size: size ?? make.length, date});
    this.folders.add(path.slice(0, path.lastIndexOf('\\')));
  }
  addReal(file) {
    const path = `${DOWNLOADS}\\${file.name}`;
    this.files.set(path, {make: async () => new Uint8Array(await file.arrayBuffer()), size: file.size, date: 'your file', real: file});
    return path;
  }
  has(path) {
    return this.files.has(path);
  }
  async read(path) {
    const f = this.files.get(path);
    if (!f) return null;
    if (typeof f.make === 'function') {
      const data = await f.make();
      if (!f.real) f.make = data;
      f.size = data.length;
      return data.slice();
    }
    return f.make.slice();
  }
  write(path, data) {
    this.add(path, typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data), {date: 'just now'});
    this.onWrite?.(path);
  }
  list(folder) {
    const out = [];
    for (const f of this.folders) if (f.slice(0, f.lastIndexOf('\\')) === folder) out.push({name: f.split('\\').pop(), path: f, folder: true});
    for (const [p, f] of this.files) if (p.slice(0, p.lastIndexOf('\\')) === folder) out.push({name: p.split('\\').pop(), path: p, size: f.size, date: f.date});
    return out.sort((a, b) => (b.folder ? 1 : 0) - (a.folder ? 1 : 0) || a.name.localeCompare(b.name));
  }
  lastFolder(extensions) {
    if (extensions?.includes('mp4')) return VIDEOS;
    if (extensions?.[0] === 'json' || extensions?.[0] === 'txt') return DOCS;
    return LOGS;
  }
  icon(name) {
    const e = name.split('.').pop();
    return {json: '🧩', csv: '📊', mp4: '🎬', txt: '📄'}[e] ?? '📈';
  }
}
