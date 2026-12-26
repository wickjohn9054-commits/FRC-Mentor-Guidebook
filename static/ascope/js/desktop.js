// The practice "computer": windows, menus and dialogs. AdvantageScope's real
// windows run in iframes; everything Windows would normally draw is drawn here.
// Coordinates are in desktop pixels, before the page scales the desktop to fit.

export const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(node.dataset, v);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v);
  }
  node.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return node;
};

export const desk = {root: null, layer: null, width: 1280, height: 760, scale: 1, windows: [], onFrame: null, onChange: null};

export function mountDesktop(root) {
  desk.root = root;
  desk.layer = root.querySelector('.desk-windows');
  root.querySelector('.desk-block').addEventListener('pointerdown', closeMenus);
}

export function resizeDesktop(width, height, scale) {
  desk.width = width;
  desk.height = height;
  desk.scale = scale;
  for (const w of desk.windows) if (w.maximized) w.fill();
}

// ---------------------------------------------------------------- windows

let top = 10;
const TITLE = 32;

export class Win {
  /**
   * @param o {name, title, url, width, height ("auto" sizes to the page), x, y, minWidth, minHeight,
   *   hub (draws its own title bar), resizable, parent (blocks it), onMessage(message, win), onLoad(win), onClose(win) => false to refuse}
   */
  constructor(o) {
    this.o = o;
    this.name = o.name;
    this.hub = !!o.hub;
    this.bar = this.hub ? 0 : TITLE;
    this.auto = o.height === 'auto';
    this.port = null;
    this.queue = [];
    this.zoom = 1;
    this.closed = false;
    this.w = Math.min(o.width, desk.width - 8);
    this.h = this.auto ? 100 : Math.min(o.height + this.bar, desk.height - 8);
    const p = o.parent;
    const cx = p && !p.minimized ? p.x + p.w / 2 : desk.width / 2;
    const cy = p && !p.minimized ? p.y + p.h / 2 : desk.height / 2;
    this.x = o.x ?? cx - this.w / 2;
    this.y = o.y ?? cy - this.h / 2;

    const button = (cls, label, fn) =>
      el('button', {class: 'cap ' + cls, 'aria-label': label, tabindex: -1, onclick: (e) => (e.stopPropagation(), fn())});
    this.titleEl = el('span', {class: 'win-title'}, o.title ?? '');
    this.caps = el(
      'div',
      {class: 'win-caps'},
      !o.modal && button('min', 'Minimize', () => this.minimize()),
      o.resizable !== false && button('max', 'Maximize', () => this.toggleMax()),
      button('x', 'Close', () => this.close())
    );
    this.barEl = el('div', {class: 'win-bar'}, el('img', {src: 'app/icons/window-icon.png', alt: ''}), this.titleEl);
    this.frame = o.url ? el('iframe', {class: 'win-frame', title: o.title ?? o.name}) : null;
    this.body = el('div', {class: 'win-body'}, this.frame ?? o.body);
    this.shade = el('div', {class: 'win-shade', hidden: ''});
    this.shade.addEventListener('pointerdown', () => this.blockedBy?.flash());
    this.el = el(
      'section',
      {class: 'win' + (this.hub ? ' win-hub' : ''), data: {win: o.name}, 'aria-label': o.title ?? o.name},
      this.barEl,
      this.body,
      this.caps,
      this.shade
    );
    if (o.resizable !== false) for (const d of ['e', 's', 'se']) this.el.append(this.grip(d));
    this.el.addEventListener('pointerdown', () => this.focus(), true);
    this.drag(this.barEl);
    if (this.hub) {
      // The app's own title bar is the drag handle, so a strip beside its menus and buttons moves the window.
      this.barEl.remove();
      this.maximized = o.maximized ?? false;
    }
    if (p && o.modal) p.block(this);
    this.place();
    if (this.maximized) this.fill();
    desk.layer.append(this.el);
    desk.windows.push(this);

    if (this.frame) {
      this.el.style.visibility = this.auto || this.hub ? 'hidden' : '';
      this.frame.addEventListener('load', () => this.loaded());
      this.frame.src = o.url;
    }
    this.focus();
  }

  get win() {
    return this.frame?.contentWindow;
  }
  get doc() {
    return this.frame?.contentDocument;
  }

  loaded() {
    if (this.closed || !this.doc?.body || this.win.location.href === 'about:blank') return;
    const channel = new MessageChannel();
    this.port = channel.port2;
    this.port.onmessage = (e) => !this.closed && this.o.onMessage?.(e.data, this);
    this.win.postMessage('port', '*', [channel.port1]);
    this.win.addEventListener('pointerdown', () => (closeMenus(), this.focus()), true);
    this.win.addEventListener('keydown', (e) => desk.onKey?.(e, this), true);
    this.win.addEventListener('contextmenu', (e) => e.preventDefault());
    const t = this.doc.querySelector('title');
    const sync = () => t?.textContent && ((this.titleEl.textContent = t.textContent), this.el.setAttribute('aria-label', t.textContent));
    if (t) {
      new MutationObserver(sync).observe(t, {childList: true, characterData: true, subtree: true});
      sync();
    }
    if (this.auto) {
      const fit = () => {
        const h = Math.ceil(this.doc.body.getBoundingClientRect().height);
        if (h > 0 && !this.closed) this.setSize(this.w, Math.min(h, desk.height * 0.85) + this.bar, true);
      };
      (this.doc.fonts?.ready ?? Promise.resolve()).then(() => {
        setTimeout(() => {
          if (this.closed || !this.doc?.body) return;
          fit();
          new ResizeObserver(fit).observe(this.doc.body);
          this.el.style.visibility = '';
          this.ready = true;
          this.win.focus();
          desk.onChange?.();
        }, 60);
      });
    } else {
      this.ready = !this.hub;
    }
    this.o.onLoad?.(this);
    for (const [n, d] of this.queue.splice(0)) this.send(n, d);
    desk.onChange?.();
  }

  show() {
    this.el.style.visibility = '';
    this.ready = true;
    desk.onChange?.();
  }

  /** Sends a named message, as Electron's main process does. */
  send(name, data) {
    if (!this.port) return void this.queue.push([name, data]);
    if (!this.closed) this.port.postMessage({name, data});
  }
  post(data) {
    this.port?.postMessage(data);
  }

  place() {
    const s = this.el.style;
    s.left = Math.round(this.x) + 'px';
    s.top = Math.round(this.y) + 'px';
    s.width = Math.round(this.w) + 'px';
    s.height = Math.round(this.h) + 'px';
  }
  fill() {
    Object.assign(this, {x: 0, y: 0, w: desk.width, h: desk.height});
    this.place();
  }
  toggleMax() {
    if (this.maximized) {
      this.maximized = false;
      const w = this.old?.w ?? Math.min(1050, desk.width * 0.86);
      const h = this.old?.h ?? Math.min(650, desk.height * 0.86);
      Object.assign(this, {w, h, x: this.old?.x ?? (desk.width - w) / 2, y: this.old?.y ?? (desk.height - h) / 2});
      this.place();
    } else {
      this.old = {x: this.x, y: this.y, w: this.w, h: this.h};
      this.maximized = true;
      this.fill();
    }
    this.el.classList.toggle('is-max', this.maximized);
  }
  setSize(w, h, centre) {
    if (centre) {
      this.x += (this.w - w) / 2;
      this.y += (this.h - h) / 2;
    }
    this.w = Math.max(this.o.minWidth ?? 0, Math.min(w, desk.width - 8));
    this.h = Math.max(this.o.minHeight ?? 0, Math.min(h, desk.height - 8));
    this.x = Math.max(0, Math.min(this.x, desk.width - this.w));
    this.y = Math.max(0, Math.min(this.y, desk.height - this.h));
    this.place();
  }
  minimize() {
    this.minimized = true;
    this.el.hidden = true;
    const next = desk.windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
    next?.focus();
    desk.onChange?.();
  }
  focus() {
    if (this.closed) return;
    if (this.minimized) {
      this.minimized = false;
      this.el.hidden = false;
    }
    if (this.blockedBy) return void this.blockedBy.focus();
    const was = desk.windows.find((w) => w.focused);
    if (was === this) return;
    this.z = ++top;
    this.el.style.zIndex = this.z;
    for (const w of desk.windows) {
      const now = w === this;
      if (w.focused !== now) {
        w.focused = now;
        w.el.classList.toggle('is-front', now);
        w.o.onFocus?.(now, w);
      }
    }
    if (this.auto || this.frame) this.win?.focus?.();
    desk.onChange?.();
  }
  block(child) {
    this.blockedBy = child;
    this.shade.hidden = false;
  }
  flash() {
    this.el.classList.remove('flash');
    void this.el.offsetWidth;
    this.el.classList.add('flash');
  }
  async close(force = false) {
    if (this.closed) return;
    if (!force && this.o.onClose && (await this.o.onClose(this)) === false) return;
    this.closed = true;
    this.port?.close();
    this.el.remove();
    desk.windows.splice(desk.windows.indexOf(this), 1);
    if (this.o.parent?.blockedBy === this) {
      this.o.parent.blockedBy = null;
      this.o.parent.shade.hidden = true;
    }
    this.o.onClosed?.(this);
    const next = this.o.parent && !this.o.parent.closed ? this.o.parent : desk.windows.slice().sort((a, b) => b.z - a.z)[0];
    next?.focus();
    desk.onChange?.();
  }
  setZoom(z) {
    this.zoom = Math.max(0.5, Math.min(2, z));
    if (this.doc) this.doc.documentElement.style.zoom = this.zoom;
  }

  drag(handle) {
    handle.addEventListener('pointerdown', (e) => {
      if (e.button || this.maximized) return;
      const start = {x: this.x - e.clientX / desk.scale, y: this.y - e.clientY / desk.scale};
      handle.setPointerCapture(e.pointerId);
      const move = (m) => {
        this.x = Math.max(60 - this.w, Math.min(desk.width - 60, start.x + m.clientX / desk.scale));
        this.y = Math.max(0, Math.min(desk.height - 30, start.y + m.clientY / desk.scale));
        this.place();
      };
      const up = () => (handle.removeEventListener('pointermove', move), handle.removeEventListener('pointerup', up));
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
    handle.addEventListener('dblclick', () => this.o.resizable !== false && this.toggleMax());
  }
  grip(dir) {
    const g = el('div', {class: 'grip grip-' + dir});
    g.addEventListener('pointerdown', (e) => {
      const s = {w: this.w, h: this.h, x: e.clientX, y: e.clientY};
      g.setPointerCapture(e.pointerId);
      const move = (m) => {
        let w = s.w + (dir.includes('e') ? (m.clientX - s.x) / desk.scale : 0);
        let h = s.h + (dir.includes('s') ? (m.clientY - s.y) / desk.scale : 0);
        if (this.aspect) {
          if (dir === 's') w = (h - this.bar) * this.aspect;
          else h = w / this.aspect + this.bar;
        }
        this.w = Math.max(this.o.minWidth ?? 160, Math.min(w, desk.width - this.x));
        this.h = Math.max(this.o.minHeight ?? 100, Math.min(h, desk.height - this.y));
        this.place();
      };
      const up = () => (g.removeEventListener('pointermove', move), g.removeEventListener('pointerup', up));
      g.addEventListener('pointermove', move);
      g.addEventListener('pointerup', up);
    });
    return g;
  }
  /** Where a point inside this window's page sits on the desktop. */
  toDesk(x, y) {
    return [this.x + x * this.zoom, this.y + this.bar + y * this.zoom];
  }
}

// ---------------------------------------------------------------- menus

/** Item: "-" or {label, key, click, checked, enabled, icon (colour), items}. */
let open = [];
let onMenusClosed = null;

export const menuOpen = () => open.length > 0;

export function closeMenus() {
  if (!open.length) return;
  for (const m of open) m.remove();
  open = [];
  desk.root.querySelector('.desk-block').hidden = true;
  const f = onMenusClosed;
  onMenusClosed = null;
  f?.();
}

export function openMenu(items, x, y, {onClose, name} = {}) {
  closeMenus();
  onMenusClosed = onClose ?? null;
  desk.root.querySelector('.desk-block').hidden = false;
  const menu = buildMenu(items, 0);
  if (name) menu.dataset.menu = name;
  put(menu, x, y);
}

function put(menu, x, y, fromRight) {
  desk.root.append(menu);
  open.push(menu);
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  if (x + w > desk.width - 4) x = Math.max(4, fromRight !== undefined ? fromRight - w : x - w);
  if (y + h > desk.height - 4) y = Math.max(4, desk.height - 4 - h);
  menu.style.left = Math.round(x) + 'px';
  menu.style.top = Math.round(y) + 'px';
}

function buildMenu(items, level) {
  const menu = el('div', {class: 'menu', role: 'menu', data: {level}});
  let waiting;
  menu.addEventListener('pointerdown', (e) => e.stopPropagation());
  for (const item of items) {
    if (item === '-') {
      menu.append(el('div', {class: 'menu-line'}));
      continue;
    }
    const row = el(
      'div',
      {
        class: 'menu-row' + (item.enabled === false ? ' off' : '') + (item.items ? ' has-sub' : ''),
        role: item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem',
        'aria-checked': item.checked !== undefined ? String(!!item.checked) : undefined,
        data: {label: item.label},
      },
      el('span', {class: 'menu-tick'}, item.checked ? '✓' : ''),
      item.icon && el('span', {class: 'menu-swatch', style: `background:${item.icon}`}),
      el('span', {class: 'menu-label'}, item.label),
      item.key && el('span', {class: 'menu-key'}, item.key),
      item.items && el('span', {class: 'menu-arrow'}, '›')
    );
    const sub = () => {
      clearTimeout(waiting);
      while (open.length > level + 1) open.pop().remove();
      menu.querySelectorAll('.open').forEach((r) => r.classList.remove('open'));
      if (!item.items || item.enabled === false) return;
      row.classList.add('open');
      const child = buildMenu(item.items, level + 1);
      const left = menu.offsetLeft;
      put(child, left + menu.offsetWidth - 4, menu.offsetTop + row.offsetTop - menu.scrollTop - 5, left + 4);
    };
    // As in Windows, brushing past a row on the way into an open submenu does not close it.
    row.addEventListener('pointerenter', () => {
      clearTimeout(waiting);
      if (row.classList.contains('open')) return;
      if (open.length > level + 1) waiting = setTimeout(() => menu.isConnected && sub(), 300);
      else sub();
    });
    row.addEventListener('pointerleave', () => clearTimeout(waiting));
    row.addEventListener('click', () => {
      if (item.enabled === false) return;
      if (item.items) return void (row.classList.contains('open') || sub());
      closeMenus();
      item.click?.();
    });
    menu.append(row);
  }
  return menu;
}

// ---------------------------------------------------------------- dialogs

/** A Windows message box. Resolves {response: button index, checked}. */
export function messageBox(parent, {type = 'info', title, message, detail, buttons = ['OK'], cancelId, checkbox}) {
  return new Promise((resolve) => {
    const tick = checkbox && el('input', {type: 'checkbox'});
    let answer = {response: cancelId ?? buttons.length - 1, checked: false};
    const box = el(
      'div',
      {class: 'msg'},
      el(
        'div',
        {class: 'msg-top'},
        el('div', {class: 'msg-icon ' + type}, {info: 'i', question: '?', warning: '!', error: '✕'}[type] ?? 'i'),
        el('div', {class: 'msg-text'}, message && el('h3', {}, message), detail && el('p', {}, detail))
      ),
      el(
        'div',
        {class: 'msg-foot'},
        checkbox && el('label', {class: 'msg-check'}, tick, checkbox),
        el('span', {class: 'grow'}),
        ...buttons.map((b, i) =>
          el('button', {class: 'btn' + (i === 0 ? ' main' : ''), data: {label: b}, onclick: () => {
            answer = {response: i, checked: !!tick?.checked};
            win.close(true);
          }}, b)
        )
      )
    );
    const win = new Win({
      name: 'message', title: title ?? 'AdvantageScope', body: box, width: 440, height: 160, parent, modal: true, resizable: false,
      onClosed: () => resolve({...answer, checked: !!tick?.checked}),
    });
    win.setSize(440, box.scrollHeight + TITLE + 2, true);
    win.ready = true;
    desk.onChange?.();
  });
}

const size = (n) => (n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? Math.round(n / 1e3) + ' KB' : n + ' B');

/**
 * Windows' open and save dialogs, over the practice computer's own small disk.
 * mode: "open" | "save" | "folder". Resolves a list of paths, or null if cancelled.
 */
export function fileDialog(parent, disk, {mode, title, extensions, multi, name = '', button, filter}) {
  return new Promise((resolve) => {
    let folder = mode === 'folder' ? 'C:\\Users\\Student\\Documents' : disk.lastFolder(extensions);
    if (name.includes('\\')) {
      folder = name.slice(0, name.lastIndexOf('\\'));
      name = name.slice(folder.length + 1);
    }
    let picked = [];
    let result = null;
    const list = el('div', {class: 'fd-list', role: 'listbox'});
    const path = el('div', {class: 'fd-path'});
    const places = el('div', {class: 'fd-places'});
    const field = el('input', {class: 'fd-name', value: name, spellcheck: 'false', 'aria-label': 'File name'});
    const ok = el('button', {class: 'btn main', data: {label: 'ok'}}, button ?? (mode === 'save' ? 'Save' : mode === 'folder' ? 'Select Folder' : 'Open'));
    const finish = (paths) => ((result = paths), win.close(true));

    const draw = () => {
      path.textContent = folder.replaceAll('\\', '  ›  ');
      places.replaceChildren(
        ...disk.places.map((p) =>
          el('div', {class: 'fd-place' + (p.path === folder ? ' on' : ''), data: {label: p.name}, onclick: () => go(p.path)}, p.icon + ' ' + p.name)
        )
      );
      const rows = disk.list(folder).filter((f) => f.folder || (mode !== 'folder' && (!extensions || extensions.includes(f.name.split('.').pop()))));
      list.replaceChildren(
        ...rows.map((f) => {
          const row = el(
            'div',
            {class: 'fd-row' + (picked.includes(f.path) ? ' on' : ''), role: 'option', data: {label: f.name}},
            el('span', {class: 'fd-icon'}, f.folder ? '📁' : disk.icon(f.name)),
            el('span', {class: 'fd-file'}, f.name),
            el('span', {class: 'fd-date'}, f.date ?? ''),
            el('span', {class: 'fd-size'}, f.folder ? '' : f.size ? size(f.size) : '')
          );
          row.addEventListener('click', (e) => {
            if (f.folder && mode !== 'folder') return void go(f.path);
            if (multi && (e.ctrlKey || e.metaKey || e.shiftKey)) picked = picked.includes(f.path) ? picked.filter((p) => p !== f.path) : [...picked, f.path];
            else picked = [f.path];
            field.value = picked.map((p) => (picked.length > 1 ? `"${p.split('\\').pop()}"` : p.split('\\').pop())).join(' ');
            draw();
          });
          row.addEventListener('dblclick', () => (f.folder ? go(f.path) : mode === 'save' ? null : finish([f.path])));
          return row;
        }),
        ...(rows.length ? [] : [el('div', {class: 'fd-empty'}, 'This folder is empty.')])
      );
    };
    const go = (p) => ((folder = p), (picked = []), mode !== 'save' && (field.value = ''), draw());
    ok.addEventListener('click', async () => {
      if (mode === 'folder') return finish([picked[0] ?? folder]);
      if (mode === 'open') return picked.length && finish(picked);
      let n = field.value.trim();
      if (!n) return;
      if (extensions && !extensions.includes(n.split('.').pop())) n += '.' + extensions[0];
      const full = folder + '\\' + n;
      if (disk.has(full)) {
        const r = await messageBox(win, {type: 'warning', title: 'Confirm Save As', message: `${n} already exists.`, detail: 'Do you want to replace it?', buttons: ['Yes', 'No']});
        if (r.response) return;
      }
      finish([full]);
    });
    const mine =
      mode === 'open' &&
      el('button', {class: 'btn fd-mine', onclick: () => {
        const input = el('input', {type: 'file', accept: (extensions ?? []).map((e) => '.' + e).join(',')});
        input.multiple = !!multi;
        input.onchange = () => input.files.length && finish([...input.files].map((f) => disk.addReal(f)));
        input.click();
      }}, 'Use a file from my own computer…');
    const body = el(
      'div',
      {class: 'fd'},
      path,
      el('div', {class: 'fd-mid'}, places, list),
      el('div', {class: 'fd-foot'}, el('label', {}, mode === 'folder' ? 'Folder:' : 'File name:'), field, el('span', {class: 'fd-filter'}, filter ?? '')),
      el('div', {class: 'fd-foot'}, mine, el('span', {class: 'grow'}), ok, el('button', {class: 'btn', data: {label: 'cancel'}, onclick: () => win.close(true)}, 'Cancel'))
    );
    const win = new Win({name: 'files', title: title ?? 'Open', body, width: 660, height: 400, parent, modal: true, resizable: false, onClosed: () => resolve(result)});
    win.ready = true;
    draw();
    if (mode === 'save') field.select();
    desk.onChange?.();
  });
}

/** A short message in the corner, for things only the practice copy needs to say. */
export function note(text, action) {
  const box = desk.root.querySelector('.desk-notes');
  const n = el('div', {class: 'desk-note', role: 'status'}, el('span', {}, text), action && el('button', {class: 'btn', onclick: () => (action.click(), n.remove())}, action.label), el('button', {class: 'note-x', 'aria-label': 'Dismiss', onclick: () => n.remove()}, '×'));
  box.append(n);
  setTimeout(() => n.remove(), action ? 20000 : 9000);
}
