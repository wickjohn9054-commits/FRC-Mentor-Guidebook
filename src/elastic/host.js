// Everything the practice copy of Elastic finds outside itself: the network, the camera feeds, the laptop's files and its window.
import {RADIO_IP} from './robot.js';

const VERSION = '2027.0.0-beta1';
export const TARGET = {'5810': 'nt', '6810': 'sys'};

export class Host {
  constructor(robot, o = {}) {
    Object.assign(this, {robot, sockets: new Set(), files: {}, picture: null, dsApp: true, ...o});
    this.log = [];
  }
  // Which addresses answer right now?
  answers(host) {
    const r = this.robot;
    if (host === 'localhost' || host === '127.0.0.1') return r.simOn;
    return r.power && !r.simOn && [RADIO_IP, 'robot.local', '172.30.0.1'].includes(host);
  }
  // Runs inside the app's own page before anything else, so all its network traffic comes here
  attach(win) {
    this.pane = win;
    const host = this;
    win.WebSocket = class extends win.EventTarget {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      constructor(url, protocols = []) {
        super();
        Object.assign(this, {url: String(url), readyState: 0, protocol: '', extensions: '', bufferedAmount: 0, binaryType: 'blob', win});
        this.asked = [].concat(protocols);
        const u = new URL(this.url.replace(/^ws/, 'http'));
        this.addr = u.hostname;
        this.port = u.port;
        host.sockets.add(this);
        win.setTimeout(() => host.connect(this), 25);
      }
      send(data) {
        if (this.readyState !== 1) return;
        const copy = typeof data === 'string' ? data : new Uint8Array(data.buffer ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) : data.slice(0));
        // A few milliseconds each way, like a robot radio
        setTimeout(() => this.input?.(copy), 1 + Math.random() * 2);
      }
      give(data) {
        if (this.readyState !== 1) return;
        let d = data;
        if (typeof d !== 'string') {
          const u = new win.Uint8Array(d.length);
          u.set(d);
          d = this.binaryType === 'arraybuffer' ? u.buffer : new win.Blob([u]);
        }
        this.fire(new win.MessageEvent('message', {data: d}));
      }
      fire(e) {
        this['on' + e.type]?.(e);
        this.dispatchEvent(e);
      }
      close(code = 1000) {
        if (this.readyState > 1) return;
        this.readyState = 3;
        host.sockets.delete(this);
        this.bye?.();
        win.setTimeout(() => this.fire(new win.CloseEvent('close', {code, wasClean: code === 1000})), 0);
      }
    };
    for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) win.WebSocket.prototype[k] = win.WebSocket[k];
    // Remember Elastic's end of a WebRTC stream, see whep()
    const Peer = win.RTCPeerConnection;
    if (Peer)
      win.RTCPeerConnection = class extends Peer {
        constructor(...o) {
          super(...o);
          host.viewer = this;
        }
      };
    const real = win.fetch.bind(win);
    win.fetch = (input, init) => {
      const url = String(input?.url || input);
      return this.http(url, init, input) || real(input, init);
    };
    win.elasticHost = this;
  }
  connect(s) {
    const {pane: win} = this,
      fail = () => {
        s.readyState = 3;
        this.sockets.delete(s);
        s.fire(new win.Event('error'));
        s.fire(new win.CloseEvent('close', {code: 1006}));
      },
      open = (protocol = '') => {
        s.readyState = 1;
        s.protocol = protocol;
        s.fire(new win.Event('open'));
      };
    if (s.readyState !== 0) return;
    if (s.port === '6768') {
      // Driver Station, running on the same laptop
      if (!this.dsApp) return fail();
      open();
      s.ds = true;
      return void setTimeout(() => this.dsSay(s), 30);
    }
    const srv = this.robot[TARGET[s.port]];
    if (!srv || !this.answers(s.addr)) return void setTimeout(fail, 200);
    if (s.asked.includes('rtt.networktables.first.wpi.edu')) {
      open('rtt.networktables.first.wpi.edu');
      const c = srv.join((d) => s.give(d));
      srv.clients.delete(c); // only answers time questions
      s.input = (d) => c.read(d);
      return;
    }
    open('v4.1.networktables.first.wpi.edu');
    const c = srv.join((d) => s.give(d));
    s.input = (d) => c.read(d);
    s.bye = () => srv.leave(c);
  }
  dsSay(s) {
    const r = this.robot;
    s.give(JSON.stringify({robotIp: r.power && !r.simOn ? RADIO_IP : r.simOn ? '127.0.0.1' : '0.0.0.0', dockedHeight: Math.round(r.dock)}));
  }
  // The network changed: sockets to anything that no longer answers are cut
  refresh() {
    for (const s of [...this.sockets]) {
      if (s.ds) this.dsApp ? this.dsSay(s) : s.close(1001);
      else if (s.readyState === 1 && !this.answers(s.addr)) s.close(1006);
    }
  }
  close() {
    for (const s of [...this.sockets]) {
      s.bye?.();
      s.readyState = 3;
    }
    this.sockets.clear();
  }

  // Web requests ------------------------------------------------------------------------------------------
  http(url, init, input) {
    let u;
    try {
      u = new URL(url, this.pane.location.href);
    } catch {
      return null;
    }
    const {pane: win} = this,
      json = (x, status = 200) => Promise.resolve(new win.Response(typeof x === 'string' ? x : JSON.stringify(x), {status, headers: {'content-type': 'application/json'}}));
    if (u.hostname === 'api.github.com') this.checked = true;
    if (u.hostname === 'api.github.com') return json(u.pathname.endsWith('/releases') && !(+u.searchParams.get('page') > 1) ? [{id: 1, tag_name: 'v' + (this.latest || VERSION), name: this.latest || VERSION, draft: false, prerelease: true}] : []);
    const lan = this.answers(u.hostname) || /^(10\.|172\.30\.|robot\.local$|127\.0\.0\.1$|localhost$)/.test(u.hostname) && u.port !== win.location.port;
    if (!lan) return null;
    const lost = () => Promise.reject(new win.TypeError('Failed to fetch'));
    if (!this.answers(u.hostname)) return lost();
    if (u.port === '5800') {
      const files = this.robot.files;
      if (u.searchParams.get('format') === 'json') return json({files: Object.keys(files).map((name) => ({name, size: JSON.stringify(files[name]).length}))});
      const f = files[decodeURIComponent(u.pathname.slice(1))];
      return f ? json(f) : json({error: 'not found'}, 404);
    }
    if (u.port === '1181' || u.port === '1182') return this.robot.camera ? this.mjpeg(u, init?.signal || input?.signal) : lost();
    if (u.port === '8889') return this.whep(u, init, input);
    return lost();
  }
  mjpeg(u, signal) {
    const {pane: win} = this,
      [w, h] = (u.searchParams.get('resolution') || '640x480').split('x').map(Number),
      fps = Math.min(30, Math.max(1, +(u.searchParams.get('fps') || 15))),
      q = u.searchParams.has('compression') ? Math.min(100, Math.max(1, +u.searchParams.get('compression'))) : 60,
      cam = u.port === '1182' ? 'hopper' : 'front';
    let timer = 0,
      off = false,
      busy = false;
    const stop = () => {
      off = true;
      clearInterval(timer);
      this.streams?.delete(stop);
    };
    (this.streams ||= new Set()).add(stop);
    this.stream = {cam, w, h, fps, q};
    signal?.addEventListener('abort', stop);
    const body = new win.ReadableStream({
      start: (c) => {
        const next = async () => {
          if (off || busy) return;
          if (!this.robot.camera || !this.answers(u.hostname)) {
            stop();
            try {
              c.close();
            } catch {}
            return;
          }
          busy = true;
          const jpg = await this.picture?.(cam, w, h, q / 100);
          busy = false;
          if (!jpg || off) return;
          const b = new win.Uint8Array(jpg.length);
          b.set(jpg);
          try {
            c.enqueue(b);
          } catch {
            stop();
          }
        };
        next();
        timer = setInterval(next, 1000 / fps);
      },
      cancel: stop,
    });
    return Promise.resolve(new win.Response(body, {status: 200, headers: {'content-type': 'multipart/x-mixed-replace; boundary=frame'}}));
  }
  // WebRTC: a second peer on this page plays the robot's video server
  async whep(u, init, input) {
    const {pane: win} = this;
    if ((init?.method || input?.method) === 'DELETE') {
      this.peer?.close();
      this.peer = null;
      return new win.Response('', {status: 200});
    }
    const video = this.video?.();
    if (!video || !this.robot.camera) throw new win.TypeError('Failed to fetch');
    const offer = typeof init?.body === 'string' ? init.body : init?.body ? new TextDecoder().decode(init.body) : await input.text();
    this.peer?.close();
    const pc = (this.peer = new RTCPeerConnection());
    for (const t of video.getTracks()) pc.addTrack(t, video);
    // On a slow computer the addresses come after the answer, so pass them on as they are found
    const viewer = this.viewer,
      ready = new Promise((ok) => viewer.addEventListener('signalingstatechange', () => viewer.signalingState === 'stable' && ok())),
      pass = (to) => (e) => e.candidate && to.addIceCandidate(e.candidate.toJSON()).catch(() => {});
    pc.addEventListener('icecandidate', (e) => ready.then(() => pass(viewer)(e)));
    await pc.setRemoteDescription({type: 'offer', sdp: offer});
    viewer.addEventListener('icecandidate', pass(pc));
    await pc.setLocalDescription(await pc.createAnswer());
    // One address is enough, because both ends are on this laptop
    if (!/a=candidate/.test(pc.localDescription.sdp))
      await new Promise((ok) => {
        pc.addEventListener('icecandidate', () => setTimeout(ok, 30));
        setTimeout(ok, 800);
      });
    return new win.Response(pc.localDescription.sdp, {status: 201, headers: {'content-type': 'application/sdp', location: u.pathname + '/1'}});
  }
}
