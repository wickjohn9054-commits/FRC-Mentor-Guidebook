// Mechanisms page: the swerve project generator and the elevator generator.
import {defaults, MODULE_TYPES} from './data.js';
import {h, icon} from './dom.js';
import {ELEV, MODS, MOD_NAME} from './sim.js';

const wrap = (a) => a - Math.round(a);
export const freshSwerve = () => ({step: 'create', o: {radius: 0, lr: 0, fb: 0, type: 'Custom', drive: 0, steer: 0}, sel: 'FL', gyro: null, m: Object.fromEntries(MODS.map((m) => [m, {enc: null, steer: null, drive: null, off: null, ok: false}])), steer: null, drive: null, run: null});
export const freshElev = () => ({step: 0, type: 'Single', drum: 0, ratio: 1, num: -1, lead: null, follow: null, cal: null, page: 0, lim: {Lower: lim0(), Upper: lim0()}, tab: 'setpoints', tut: false, g: {kP: 4, kD: 0, kS: 0.2, kV: 0.12, kA: 0, kG: 0}, p: {MotionMagicCruiseVelocity: 80, MotionMagicAcceleration: 400}, sp: [['Ground', 0], ['Middle', 5], ['Top', 10]], target: null, path: '', gen: false, lang: 'Java'});
const lim0 = () => ({auto: false, on: false, id: 0, src: 'Disabled', type: 'NormallyOpen', ok: false, msg: ''});

export function mechPages(T) {
  const w = T.w;
  T.resetPages = () => {
    T.sw = freshSwerve();
    T.ev = freshElev();
    T.mechTab = 'swerve';
    T.tl?.();
  };
  T.sw ||= freshSwerve();
  T.ev ||= freshElev();
  T.mechTab ||= 'swerve';
  const by = (k) => (k ? w.get(k) : null);

  // Swerve ------------------------------------------------------------------------------------------------
  const checks = () => {
    const n = (m) => w.devices.filter((d) => d.model === m && d.bus === 'Drivetrain').length;
    return [
      ['>= 8 TalonFX', w.online && n('Talon FX') >= 8],
      ['>= 4 CANcoders', w.online && n('CANcoder') >= 4],
      ['>= 1 Pigeon 2.0', w.online && n('Pigeon 2') >= 1],
      ['Server Version >= 2027', w.online],
    ];
  };
  function create() {
    const s = T.sw,
      o = s.o,
      kind = MODULE_TYPES[o.type],
      num = (k, label, tip) => h('div', {c: 'fl', title: tip}, h('label', {}, label), T.input('sw-' + k, o[k], (v) => ((o[k] = v), T.log('sw-' + k), T.draw()), {num: 1, w: 120, label}));
    return h(
      'div',
      {c: 'swc'},
      h('div', {c: 'panel'}, h('div', {c: 'row'}, h('h3', {}, 'Pre-Check'), h('i', {c: 'sp'}), T.ic('sw-check', 'refresh', () => (T.log('sw-check'), T.toast('Pre-check refreshed.'), T.draw()), 'Refresh')), checks().map(([k, ok]) => h('div', {c: 'li row'}, k, h('i', {c: 'sp'}), h('b', {c: ok ? 'good' : 'warn'}, ok ? '✓' : '✕')))),
      h(
        'div',
        {c: 'panel'},
        h('h3', {}, 'Create Project'),
        num('radius', 'Wheel Radius (inches)', 'Measure the width of the wheel and divide it by 2.'),
        num('lr', 'FL to FR distance (inches)', 'Between the centres of the two front wheels.'),
        num('fb', 'FL to BL distance (inches)', 'Between the centres of the two left wheels.'),
        h('div', {c: 'fl'}, h('label', {}, 'Module Type'), T.dd('sw-type', o.type, [...Object.keys(MODULE_TYPES), 'Custom'], (v) => {
          o.type = v;
          // A listed module brings its steer ratio with it. Its drive ratio still has to be chosen
          o.drive = 0;
          o.steer = MODULE_TYPES[v]?.steer || 0;
          T.log('sw-type', v);
          T.draw();
        }, {w: 170})),
        kind
          ? h('div', {c: 'fl', title: 'Motor turns for one wheel turn.'}, h('label', {}, 'Drive Ratio (X:1)'), T.dd('sw-ratio', o.drive || null, Object.entries(kind.drive).map(([n, v]) => [v, `${v} (${n})`]), (v) => ((o.drive = v), T.log('sw-ratio', v), T.draw()), {w: 170, ph: 'Select...'}))
          : [num('drive', 'Drive Ratio (X:1)', 'Motor turns for one wheel turn.'), num('steer', 'Steer Ratio (X:1)', 'Motor turns for one full turn of the module.')],
        kind ? h('p', {c: 'dim'}, `Steer ratio ${kind.steer}, set by the module.`) : '',
        /^SDS/.test(o.type) && o.type !== 'SDS_MK4n' ? h('p', {c: 'warntext', t: 'sw-other'}, 'The practice robot has MK4n modules. Your numbers go into the generated code, but the 3D robot stays the same.') : '',
        h('div', {c: 'row'}, T.btn('sw-import', 'Import Project', () => (T.log('sw-import'), T.swSaved ? ((T.sw = JSON.parse(T.swSaved)), T.draw()) : T.toast('Export a project first, or pick one saved earlier.', 1))), T.btn('sw-new', 'New Project', () => {
          if (checks().some((q) => !q[1])) return T.toast('The pre-check has not passed.', 1);
          if (!(o.radius > 0.5 && o.radius < 4 && o.lr > 5 && o.fb > 5 && o.drive > 2 && o.steer > 2)) return T.toast('Fill in every measurement first.', 1);
          s.step = 'modules';
          T.log('sw-new');
          T.view('top');
          T.draw();
        }, 'lime')),
      ),
      h('div', {c: 'panel map'}, kind?.pic ? h('img', {src: T.o.pic(kind.pic), alt: o.type.replace('_', ' '), c: 'typepic', draggable: false}) : '', chassis(null)),
    );
  }
  // Chassis seen from above. The live wheel angles come from the 3D robot
  function chassis(sel, big) {
    const s = big ? 270 : 132,
      e = h('div', {c: 'chs' + (big ? ' big' : ''), style: {width: s + 'px', height: s + 'px'}}, h('span', {}, 'FRONT'));
    MODS.forEach((m) => {
      const whl = h('i', {c: 'whl'}, h('u'));
      T.live.push(() => (whl.style.transform = `rotate(${-w.swerve.angle(m) * 360}deg)`));
      e.append(h('button', {c: `md ${m} ${T.sw.m[m].ok ? 'ok' : ''} ${sel === m ? 'on' : ''}`, t: 'mod-' + m, 'aria-label': MOD_NAME[m], onclick: () => ((T.sw.sel = m), T.log('mod', m), T.view('m' + m), T.draw())}, whl));
    });
    return e;
  }
  const corner = () => h('div', {c: 'corner'}, T.ic('sw-factory', 'factory', () => { w.devices.filter((d) => d.bus === 'Drivetrain').forEach((d) => (d.cfg = defaults(d.model))); T.log('sw-factory'); T.toast('Every drivetrain device is back to factory defaults.'); T.draw(); }, 'Factory default all devices'), T.ic('sw-gear', 'settings', () => T.pop(() => T.box('Swerve Settings', 'sg-x', Object.entries({radius: 'Wheel Radius (inches)', lr: 'FL to FR distance (inches)', fb: 'FL to BL distance (inches)', drive: 'Drive Ratio', steer: 'Steer Ratio'}).map(([k, l]) => h('div', {c: 'fl'}, h('label', {}, l), T.input('sg-' + k, T.sw.o[k], (v) => (T.sw.o[k] = v), {num: 1, w: 110, label: l}))))), 'Swerve settings'), T.ic('sw-save', 'save', () => ((T.swSaved = JSON.stringify({...T.sw, run: null})), T.download('swerve-project.json', T.swSaved), T.log('sw-save'), T.toast('Project saved to swerve-project.json')), 'Export project'), T.ic('sw-close', 'x', () => ((T.sw = freshSwerve()), T.log('sw-close'), T.draw()), 'Exit project'));
  function modules() {
    const s = T.sw,
      m = s.sel,
      q = s.m[m],
      used = (k) => MODS.some((n) => n !== m && Object.values(s.m[n]).includes(k)),
      devs = (model) => w.devices.filter((d) => d.model === model && d.bus === 'Drivetrain').map((d) => [d.key, d.name]),
      pick = (f, model, t, label) =>
        h('div', {c: 'row'}, T.dd(t, q[f], devs(model), (v) => ((q[f] = v), (q.ok = false), T.log(t, v), T.draw()), {ph: 'Select…', w: 170, label}), h('button', {c: 'ic' + (used(q[f]) ? ' warn' : ''), t: t + '-blink', 'aria-label': 'Blink', title: used(q[f]) ? 'Already assigned to another module' : 'Blink', onclick: () => q[f] && T.blink(by(q[f]))}, used(q[f]) ? '⚠' : icon('bulb', 20)));
    const ready = q.enc && q.steer && q.drive,
      left = MODS.filter((n) => !s.m[n].ok);
    return h(
      'div',
      {c: 'swm'},
      corner(),
      h(
        'div',
        {c: 'c1'},
        chassis(m),
        h('div', {c: 'panel'}, h('b', {}, 'Selected Module'), T.dd('sw-mod', m, MODS.map((n) => [n, MOD_NAME[n]]), (v) => ((s.sel = v), T.log('mod', v), T.view('m' + v), T.draw()), {c: 'full'})),
        h('div', {c: 'panel'}, h('b', {}, 'Selected Gyro'), T.dd('sw-gyro', s.gyro, devs('Pigeon 2'), (v) => ((s.gyro = v), T.log('gyro'), T.draw()), {c: 'full', ph: 'Select…'})),
        h('div', {c: 'panel', t: 'sw-left'}, h('b', {}, 'Incomplete Modules'), left.map((n) => h('div', {}, MOD_NAME[n])), left.length ? '' : h('div', {c: 'good'}, 'None')),
      ),
      h('div', {c: 'c2'}, h('div', {c: 'panel enc'}, h('b', {}, 'Select Encoder'), pick('enc', 'CANcoder', 'sw-enc', 'Encoder')), h('img', {src: T.o.pic(MODULE_TYPES[T.sw.o.type]?.pic || 'module'), alt: 'Swerve module', c: 'modpic', draggable: false}), h('div', {c: 'panel mot'}, h('b', {}, 'Select Motors'), h('small', {}, 'Turning Motor'), pick('steer', 'Talon FX', 'sw-steerm', 'Turning motor'), h('small', {}, 'Drive Motor'), pick('drive', 'Talon FX', 'sw-drivem', 'Drive motor'))),
      h(
        'div',
        {c: 'c3'},
        h('div', {c: 'panel'}, h('b', {}, 'Module Checklist'), [['Select Encoder', q.enc], ['Select Turning Motor', q.steer], ['Select Drive Motor', q.drive], ['Perform Swerve Calibration', q.ok]].map(([k, ok], i) => h('div', {c: ok ? 'good' : ''}, `${i + 1}. ${k}${ok ? ' ✓' : ''}`))),
        ready ? T.btn('sw-cal', 'Encoder Calibration', () => calibrate(), 'full' + (q.ok ? '' : ' gold')) : '',
        left.length || !s.gyro
          ? h('div', {c: 'panel goldbox'}, left.length ? 'Swerve modules have not been configured.' : 'Select a gyro.')
          : T.btn('sw-done', 'Configuration Completed!', () => {
              s.step = 'verify';
              for (const d of w.devices) if (d.bus === 'Drivetrain') d.cfg = defaults(d.model);
              for (const n of MODS) by(s.m[n].enc).cfg['Magnet Sensor'].MagnetOffset = s.m[n].off;
              s.steer = s.drive = null;
              T.log('sw-done');
              T.view('wheels');
              T.draw();
            }, 'lime full'),
      ),
    );
  }
  function calibrate() {
    const s = T.sw,
      q = s.m[s.sel],
      enc = by(q.enc);
    T.log('sw-cal');
    T.view('m' + s.sel);
    T.pop(() =>
      T.box(
        'Encoder Calibration',
        'sc-x',
        h('p', {}, `Module: ${MOD_NAME[s.sel]}`),
        h('ol', {}, h('li', {}, 'Turn the wheel by hand until it points straight ahead. Use a straight edge or the locking pin.'), h('li', {}, 'Check that the bevel gear faces the vertical centre line of the robot.'), h('li', {}, 'Press Calibrate.')),
        h('p', {}, 'Encoder now: ', T.text(() => enc.signal('AbsolutePosition').toFixed(4) + ' rotations', 'b')),
        T.btn('sc-go', 'Calibrate', () => {
          if (Object.keys(w.swerve.hand).length) return T.toast('Wait until the wheel stops moving.', 1);
          const raw = w.swerve.angle(enc.mod) + enc.magnet;
          q.off = +wrap(-raw).toFixed(6);
          enc.cfg['Magnet Sensor'].MagnetOffset = q.off;
          q.at = w.swerve.angle(s.sel);
          q.ok = true;
          T.log('calibrated', s.sel);
          const next = MODS.find((n) => !s.m[n].ok);
          T.toast(`${MOD_NAME[s.sel]} offset: ${q.off.toFixed(4)} rotations`);
          if (next) s.sel = next;
          T.shut();
        }, 'lime'),
      ),
    );
  }
  function verify() {
    const s = T.sw,
      row = (k, l) => h('div', {c: 'li row'}, l, h('i', {c: 'sp'}), T.btn('v-' + k, s[k] === 'ok' ? 'Completed' : 'Incomplete', () => runTest(k), s[k] === 'ok' ? 'good' : 'warn'));
    const both = s.steer === 'ok' && s.drive === 'ok',
      gen = (only) => (both ? project(only) : T.toast('Both verification tests must pass first.', 1));
    return h(
      'div',
      {c: 'swv'},
      corner(),
      h('div', {}, h('button', {c: 'lk row', t: 'v-back', onclick: () => ((s.step = 'modules'), T.log('v-back'), T.draw())}, icon('back', 16), 'Modules'), chassis(null, 1)),
      h(
        'div',
        {c: 'vr'},
        h('h3', {}, 'Verification'),
        h('p', {}, '1. Ensure the chassis is placed on blocks and that the modules are able to spin and rotate freely.'),
        h('p', {}, '2. Driver Station MUST be enabled for all verification tests.'),
        h('p', {}, '3. Verification tests are not skippable. This is to ensure that inverts are correctly identified, as this is a common source of error.'),
        row('steer', 'Verify Steer'),
        row('drive', 'Verify Drive'),
        h('div', {c: 'row'}, T.btn('sw-gen', 'Generate Project', () => gen(false), both ? 'lime' : ''), T.btn('sw-gen-only', 'Generate only TunerConstants', () => gen(true))),
        T.sw.code ? h('pre', {c: 'code', t: 'sw-code'}, T.sw.code) : '',
      ),
    );
  }
  function runTest(k) {
    const s = T.sw,
      drive = k === 'drive';
    if (drive && s.steer !== 'ok') return T.toast('Verify Steer first.', 1);
    const st = {on: false, asked: false, msg: ''};
    T.view(drive ? 'wheels' : 'top');
    T.log('v-open', k);
    const mot = (f) => MODS.map((m) => by(s.m[m][f])),
      stop = () => {
        st.on = false;
        for (const d of [...mot('steer'), ...mot('drive')]) d.enable(false);
      },
      start = () => {
        if (!w.ds.enabled) return T.toast('Nothing moves: enable the robot in the Driver Station.', 1);
        st.on = true;
        st.asked = false;
        st.msg = '';
        T.log('v-start', k);
        const spin = () => {
          if (!st.on) return;
          mot(drive ? 'drive' : 'steer').forEach((d, i) => {
            if (drive) d.set('Motor Output', 'Inverted', (MODS[i][1] === 'R') !== !!s.flip ? 'Clockwise_Positive' : 'CounterClockwise_Positive');
            d.set('Motor Output', 'NeutralMode', 'Brake');
            d.control('DutyCycleOut', drive ? 0.1 : 0.08, {EnableFOC: true});
            d.enable(true);
          });
          T.later(2.6, () => {
            if (!st.on) return;
            stop();
            st.asked = true;
            st.msg = '';
            T.log('v-asked', k);
            T.draw();
          });
        };
        if (drive) {
          // Every module first turns to encoder position 0
          MODS.forEach((m) => { const e = by(s.m[m].enc); w.swerve.turn(e.mod, -e.magnet - e.cfg['Magnet Sensor'].MagnetOffset); });
          st.msg = 'Turning every module to position 0…';
          T.later(1.6, () => ((st.msg = 'Driving at 10%…'), spin(), T.draw()));
        } else spin();
        T.draw();
      },
      answer = (yes) => {
        if (!drive) {
          // Uninverted steer motors turn the modules clockwise, because one gear stage reverses them
          s.steer = 'ok';
          s.steerInv = yes ? false : true;
          mot('steer').forEach((d) => d.set('Motor Output', 'Inverted', s.steerInv ? 'Clockwise_Positive' : 'CounterClockwise_Positive'));
          T.log('v-steer', s.steerInv);
          return T.shut();
        }
        const good = MODS.filter((m) => w.swerve.aligned(m)),
          crooked = MODS.some((m) => Math.abs(wrap(w.swerve.angle(m) * 2)) > 0.024),
          mix = crooked || good.length % 4 !== 0 || MODS.some((m) => by(s.m[m].enc).mod !== m || s.m[m].drive !== 'd' + m || s.m[m].steer !== 's' + m);
        if (!s.steerInv) st.msg = 'The modules did not settle at position 0. Run Verify Steer again and watch which way they turn.';
        else if (mix) st.msg = `The wheels did not all roll the same way. Go back to Modules and repeat Encoder Calibration on: ${MODS.filter((m) => !good.includes(m)).map((m) => MOD_NAME[m]).join(', ') || 'the modules whose devices are mixed up'}. The bevel gear must face the centre line.`;
        else if (!yes) {
          s.flip = !s.flip;
          st.msg = 'Drive inverts flipped. Run the test again.';
        } else {
          s.drive = 'ok';
          T.log('v-drive');
          return T.shut();
        }
        st.asked = false;
        T.log('v-fail', st.msg);
        T.draw();
      };
    T.pop(() =>
      h(
        'div',
        {c: 'dlg wide', role: 'dialog', 'aria-label': drive ? 'Verify Drive' : 'Verify Steer'},
        h('header', {}, h('b', {}, drive ? 'Verify Drive' : 'Verify Steer'), T.ic('vt-x', 'x', () => (stop(), T.shut()), 'Close')),
        h('div', {c: 'three'}, (drive ? ['The modules turn to position 0.', 'The drive motors run at about 10%.', 'You say if the robot would have moved forward.'] : ['Put the robot on blocks.', 'All modules rotate slowly.', 'You say which way they turned, seen from above.']).map((q, i) => h('div', {c: 'panel'}, h('b', {}, i + 1), h('p', {}, q)))),
        drive ? h('p', {c: 'dim'}, 'Forward means the wheels turn clockwise when you look at the robot from its right side.') : '',
        st.msg ? h('p', {c: 'warntext', t: 'vt-msg'}, st.msg) : '',
        st.asked
          ? h('div', {c: 'row'}, h('b', {}, drive ? 'Did the wheels roll forward?' : 'Which way did the modules rotate?'), h('i', {c: 'sp'}), T.btn('vt-yes', drive ? 'Yes' : 'Counter-clockwise', () => answer(true)), T.btn('vt-no', drive ? 'No' : 'Clockwise', () => answer(false)))
          : T.btn('vt-go', st.on ? 'STOP' : 'START', () => (st.on ? (stop(), T.draw()) : start()), st.on ? 'red full' : 'lime full'),
      ),
    );
  }
  function project(only) {
    const st = {team: w.team, lang: 'Java', dir: 'C:\\Users\\Public\\FRC', fresh: true, name: 'SwerveExample'};
    T.log('gen-open');
    T.pop(() =>
      T.box(
        only ? 'Generate TunerConstants' : 'Generate Example Project',
        'gp-x',
        h('div', {c: 'fl'}, h('label', {}, 'Team number'), T.input('gp-team', st.team, (v) => (st.team = v), {num: 1, w: 120, label: 'Team number'})),
        h('div', {c: 'fl'}, h('label', {}, 'Language'), T.dd('gp-lang', st.lang, ['Java', 'Java Commands v3', 'C++', 'Python'], (v) => ((st.lang = v), T.log('gp-lang', v), T.draw()), {w: 190})),
        h('div', {c: 'fl'}, h('label', {}, 'Folder'), h('span', {c: 'grow'}, st.dir), T.btn('gp-browse', 'Browse…', () => T.toast('This would open a folder picker.'))),
        h('label', {c: 'row'}, T.check('gp-new', st.fresh, (v) => ((st.fresh = v), T.draw()), 'Create a new folder'), 'Create a new folder'),
        st.fresh ? h('div', {c: 'fl'}, h('label', {}, 'Folder name'), T.input('gp-name', st.name, (v) => ((st.name = v), T.draw()), {w: 190, label: 'Folder name'})) : '',
        h('small', {}, `Generated in: ${st.dir}${st.fresh ? '\\' + st.name : ''}`),
        h('div', {c: 'row'}, h('i', {c: 'sp'}), T.btn('gp-cancel', 'Cancel', () => T.shut()), T.btn('gp-go', 'Generate', () => {
          T.sw.code = constants(T.sw, w, st.lang);
          T.sw.gen = true;
          T.log('generated', only ? 'constants' : 'project');
          T.shut();
          T.toast(only ? 'TunerConstants written.' : `Project written to ${st.name}.`);
        }, 'lime')),
      ),
    );
  }

  // Elevator ----------------------------------------------------------------------------------------------
  const STEPS = ['Setup', 'Calibration/Limits', 'Tuning', 'Generation'];
  const L = () => by(T.ev.lead),
    R = () => by(T.ev.follow);
  const canGo = (i) => {
    const e = T.ev;
    if (i > 0 && !(e.drum > 0 && e.ratio > 1 && e.num > 0 && e.lead && (e.num < 2 || (e.follow && e.follow !== e.lead)))) return 'Fill in the drum radius, gear ratio, motor count and motors first.';
    if (i > 1 && !e.cal) return 'Run the calibration wizard first.';
    return '';
  };
  const setup = () => {
    const e = T.ev,
      pic = (k) => h('button', {c: 'gb' + (e.type === k ? ' on' : ''), t: 'ev-' + k, role: 'radio', 'aria-checked': String(e.type === k), onclick: () => ((e.type = k), T.log('ev-type', k), T.draw())}, h('i'), h('div', {}, Array.from({length: k === 'Single' ? 1 : 2}, () => [T.img('Talon FX', 54), T.img('Talon FX', 54)]).flat()), `${k} Gearbox`);
    const n = (k, label, bad) => h('div', {}, h('label', {}, label, bad ? h('span', {c: 'warn'}, ' ⚠') : ''), T.input('ev-' + k, e[k], (v) => ((e[k] = v), T.log('ev-' + k), T.draw()), {num: 1, w: 110, label}));
    const m = w.devices.filter((d) => d.model === 'Talon FX' && d.bus !== 'Drivetrain').map((d) => [d.key, d.name]);
    return h('div', {c: 'ev1'}, h('div', {c: 'panel ctr'}, h('img', {src: T.o.pic('elevator'), alt: 'Elevator', c: 'evpic', draggable: false})), h('div', {}, h('div', {c: 'panel'}, h('h3', {}, 'Gearbox Type'), h('div', {c: 'row'}, pic('Single'), pic('Dual'))), h('div', {c: 'panel'}, h('div', {c: 'row'}, h('h3', {}, 'Configuration'), h('i', {c: 'sp'}), T.ic('ev-refresh', 'refresh', () => (T.log('ev-refresh'), T.draw()), 'Refresh')), h('div', {c: 'row nums'}, n('drum', 'Drum Radius (in)', !(e.drum > 0)), n('ratio', 'Gear Ratio', !(e.ratio > 1)), n('num', 'Num Motors', !(e.num > 0))), h('h4', {}, 'Motor Controllers on Gearbox 1', e.lead ? '' : h('span', {c: 'warn'}, ' ⚠')), Array.from({length: Math.max(0, Math.min(2, e.num))}, (_, i) => h('div', {c: 'fl'}, h('label', {}, i ? 'Follower' : 'Leader'), T.dd('ev-m' + i, i ? e.follow : e.lead, m, (v) => ((e[i ? 'follow' : 'lead'] = v), T.log('ev-m' + i), T.draw()), {ph: 'Select…', w: 220}))))));
  };
  const units = () => T.ev.ratio / (2 * Math.PI * T.ev.drum);
  function wizard() {
    const e = T.ev;
    e.page = 0;
    T.log('ev-wizard');
    T.view('lift');
    let zero = false;
    for (const d of [L(), R()].filter(Boolean)) {
      d.enable(false);
      d.cfg = defaults('Talon FX');
      d.set('Feedback', 'SensorToMechanismRatio', units());
    }
    T.pop(() =>
      T.box(
        'Elevator Calibration',
        'ew-x',
        h('div', {c: 'panel goldbox'}, 'Important: this overwrites the configs on the selected motors. Keep hands clear of pinch points.'),
        e.page === 0
          ? [h('p', {}, 'Bring the elevator to its lowest position by hand. Then press Zero Elevator.'), T.btn('ew-zero', 'Zero Elevator', () => {
              if (w.elev.y > 0.25) return T.toast('It is not at the bottom yet.', 1);
              for (const d of [L(), R()].filter(Boolean)) d.setPosition(0);
              zero = true;
              T.log('ew-zero');
              T.toast('Zeroed.');
              T.draw();
            }, zero ? 'good' : 'lime')]
          : [h('p', {}, 'Raise the elevator to its highest position by hand. Then press Stop Tracking.'), T.btn('ew-stop', 'Stop Tracking', () => {
              if (w.elev.y < ELEV.travel - 0.4) return T.toast('It is not at the top yet.', 1);
              const p = L().mpos;
              if (p < 0) {
                for (const d of [L(), R()].filter(Boolean)) {
                  const at = -d.mpos;
                  d.set('Motor Output', 'Inverted', 'Clockwise_Positive');
                  d.setPosition(at);
                }
              }
              e.cal = {top: +Math.abs(p).toFixed(2), inv: L().cfg['Motor Output'].Inverted};
              for (const d of [L(), R()].filter(Boolean)) d.set('Motor Output', 'NeutralMode', 'Brake');
              T.log('ew-stop');
              T.toast('Travel measured: ' + e.cal.top + ' in');
              T.draw();
            }, e.cal ? 'good' : 'lime')],
        h('p', {}, 'Position: ', T.text(() => L().mpos.toFixed(2) + ' in', 'b')),
        h('div', {c: 'row'}, e.page ? T.ic('ew-prev', 'back', () => ((e.page = 0), T.draw()), 'Previous') : '', h('i', {c: 'sp'}), e.page ? '' : T.ic('ew-next', 'next', () => (zero ? ((e.page = 1), T.log('ew-next'), T.draw()) : T.toast('Zero the elevator first.', 1)), 'Next')),
      ),
    );
  }
  const limits = () => {
    const e = T.ev,
      rng = w.get('range');
    const check = (k) => {
      const q = e.lim[k],
        at = (y) => (y + 2.2) * 0.0254 < rng.cfg['Proximity Params'].ProximityThreshold;
      q.ok = false;
      if (!q.on) {
        // Without a switch, the measured travel becomes a soft limit
        q.ok = true;
        q.msg = 'No sensor. The calibrated position is used as a soft limit.';
      } else if (q.src !== 'RemoteCANrange' || q.id !== rng.id) q.msg = 'No limit found on that source and ID.';
      else if (k === 'Upper') q.msg = 'This sensor looks at the bottom. It never closes at the top.';
      else if (at(4)) q.msg = `The limit is already closed 4 in above the bottom. Lower ProximityThreshold on the CANrange (now ${rng.cfg['Proximity Params'].ProximityThreshold} m).`;
      else if (!at(0)) q.msg = 'The limit does not close at the bottom. Raise ProximityThreshold on the CANrange.';
      else {
        q.ok = true;
        q.msg = 'Verified: closed at the bottom, open above it.';
      }
      if (q.ok)
        for (const d of [L(), R()].filter(Boolean)) {
          const n = k === 'Lower' ? 'Reverse' : 'Forward';
          if (q.on) {
            d.set('Hardware Limit Switch', n + 'LimitSource', q.src);
            d.set('Hardware Limit Switch', n + 'LimitRemoteSensorID', q.id);
            d.set('Hardware Limit Switch', n + 'LimitAutosetPositionEnable', q.auto);
          }
          d.set('Software Limit Switch', n + 'SoftLimitEnable', !q.on);
          d.set('Software Limit Switch', n + 'SoftLimitThreshold', k === 'Lower' ? 0 : e.cal?.top ?? 0);
        }
      T.log('lim-' + k, q.ok);
      T.toast(q.ok ? k + ' limit verified.' : 'Not verified. Read the message.', !q.ok);
      T.draw();
    };
    const box = (k) => {
      const q = e.lim[k],
        p = 'l' + k[0].toLowerCase() + '-';
      return h('div', {c: 'panel'}, h('b', {}, k + ' Limit'), h('div', {c: 'fl'}, h('label', {}, 'Autoset Position Enable'), T.toggle(p + 'auto', q.auto, (v) => ((q.auto = v), T.draw()), 'Autoset position')), h('div', {c: 'fl'}, h('label', {}, 'Enable'), T.toggle(p + 'on', q.on, (v) => ((q.on = v), (q.ok = false), T.draw()), 'Enable')), h('div', {c: 'fl'}, h('label', {}, 'Remote SensorID'), T.input(p + 'id', q.id, (v) => ((q.id = v), T.draw()), {num: 1, w: 90, label: 'Remote sensor ID'})), h('div', {c: 'fl'}, h('label', {}, 'Source'), T.dd(p + 'src', q.src, ['Disabled', 'LimitSwitchPin', 'RemoteTalonFX', 'RemoteCANrange', 'RemoteCANdiS1', 'RemoteCANdiS2'], (v) => ((q.src = v), T.draw()), {w: 150})), h('div', {c: 'fl'}, h('label', {}, 'Type'), T.dd(p + 'type', q.type, ['NormallyOpen', 'NormallyClosed'], (v) => ((q.type = v), T.draw()), {w: 150})), T.btn(p + 'verify', `Verify ${k} Limit`, () => (e.cal ? check(k) : T.toast('Run the wizard first.', 1)), q.ok ? 'good full' : 'full'), h('small', {c: q.ok ? 'good' : 'warn'}, q.msg || `Limit configuration will not apply until "Verify ${k} Limit" is pressed.`));
    };
    return h('div', {c: 'ev2'}, h('div', {}, h('div', {c: 'panel'}, h('h3', {}, 'Calibration'), h('p', {}, 'Find the zero, the travel and the motor inverts.'), T.btn('ev-wiz', 'Open Wizard', () => wizard(), 'lime')), h('div', {c: 'panel', t: 'ev-results'}, h('h3', {}, 'Calibration Results'), h('table', {c: 'dg'}, h('tr', {}, ['Device Name', 'Device Type', 'Inverted', 'Alignment'].map((q) => h('th', {}, q))), e.cal ? [[L(), 'Leader', e.cal.inv, '--'], e.num > 1 ? [R(), 'Follower', '--', 'Aligned'] : null].filter(Boolean).map((r) => h('tr', {}, h('td', {}, r[0].name), r.slice(1).map((q) => h('td', {}, q)))) : ''), e.cal ? h('p', {}, `Travel: 0 to ${e.cal.top} in`) : h('p', {c: 'dim'}, 'Not calibrated yet.'))), h('div', {}, h('h3', {}, 'Homing and Limit Configurations'), h('div', {c: 'two'}, box('Lower'), box('Upper'))));
  };
  const arm = () => {
    const a = L(),
      b = R();
    if (b && (b.req.mode !== 'Follower' || b.req.val !== a.id)) b.control('Follower', a.id);
    b?.enable(a.on);
  };
  const goTo = (v) => {
    const e = T.ev;
    e.target = v;
    L().control('MotionMagicVoltage', v, {EnableFOC: true});
    arm();
    T.log('setpoint', v);
    if (!w.ds.enabled || !L().on) T.toast('Nothing moves: enable here and in the Driver Station.', 1);
    T.draw();
  };
  const tuning = () => {
    const e = T.ev,
      top = e.cal.top;
    const f = (o, k, t) => h('div', {c: 'fl'}, h('label', {}, k.replace('MotionMagic', 'Motion Magic ').replace('Cruise', 'Cruise ')), T.input(t, o[k], (v) => ((o[k] = v), (e.dirty = true), T.log('gain', k), T.draw()), {num: 1, w: 56, label: k}));
    const hnd = h('i', {c: 'hnd', t: 'ev-handle'}),
      now = h('i', {c: 'now'}),
      track = h('div', {c: 'trk', t: 'ev-track', onpointerdown: (q) => { const r = track.getBoundingClientRect(); goTo(+(Math.max(0, Math.min(1, 1 - (q.clientY - r.top) / r.height)) * top).toFixed(1)); }}, now, hnd);
    T.live.push(() => ((now.style.bottom = `${Math.max(0, Math.min(1, L().mpos / top)) * 100}%`), (hnd.style.bottom = `${((e.target ?? L().mpos) / top) * 100}%`)));
    if (!T.plot.items.some((q) => q.dev === L())) {
      const g = {id: T.plot.groups.length + 1, name: 'Position'};
      T.plot.groups.push(g);
      T.plot.add(L(), 'ClosedLoopReference').group = g.id;
      T.plot.add(L(), 'Position').group = g.id;
    }
    return h(
      'div',
      {c: 'ev3'},
      h('div', {c: 'panel'}, h('div', {c: 'row'}, h('b', {}, 'Gains'), h('i', {c: 'sp'}), T.btn('ev-tut', 'Tutorial?', () => ((e.tut = !e.tut), T.log('ev-tut'), T.draw()), 'sm')), Object.keys(e.g).map((k) => f(e.g, k, 'g-' + k)), h('b', {}, 'Profile Settings'), f(e.p, 'MotionMagicCruiseVelocity', 'g-cruise'), f(e.p, 'MotionMagicAcceleration', 'g-accel'), h('i', {c: 'sp'}), T.btn('g-apply', 'Apply', () => {
        for (const d of [L(), R()].filter(Boolean)) {
          for (const [k, v] of Object.entries(e.g)) d.set('Slot 0', k, v);
          for (const [k, v] of Object.entries(e.p)) d.set('Motion Magic', k, v);
        }
        e.dirty = false;
        e.applied = true;
        T.log('ev-apply');
        T.toast('Gains applied.');
        T.draw();
      }, 'full' + (e.dirty ? ' hot' : ''))),
      h(
        'div',
        {c: 'panel'},
        T.tabs([['setpoints', 'Setpoints', null, 'ev-sp'], ['signals', 'Signals', null, 'ev-sig']], e.tab, (k) => ((e.tab = k), T.draw())),
        e.tab === 'signals'
          ? h('div', {c: 'scroll', style: {flex: 1}}, T.signalList(L(), 'e-'))
          : [
              h('div', {c: 'row'}, h('i', {c: 'sp'}), T.ic('sp-add', 'plus', () => (e.sp.push(['Setpoint' + (e.sp.length + 1), 20]), T.log('sp-add'), T.draw()), 'Add a setpoint')),
              e.sp.map((q, i) => h('div', {c: 'row sp1'}, e.edit === i ? T.input('sp-name' + i, q[0], (v) => ((q[0] = v.replace(/\W/g, '') || q[0]), (e.edit = null), T.log('sp-name', q[0]), T.draw()), {w: 72, label: 'Setpoint name'}) : h('span', {}, q[0]), T.input('sp-val' + i, q[1], (v) => ((q[1] = Math.max(0, Math.min(top, v))), T.log('sp-val'), T.draw()), {num: 1, w: 42, label: q[0] + ' height'}), h('button', {c: 'ic sm', t: 'sp-edit' + i, 'aria-label': 'Rename ' + q[0], onclick: () => ((e.edit = e.edit === i ? null : i), T.draw())}, icon('edit', 14)), h('button', {c: 'ic sm', t: 'sp-play' + i, 'aria-label': 'Run ' + q[0], onclick: () => goTo(q[1])}, icon('play', 13)), h('button', {c: 'ic sm', t: 'sp-del' + i, 'aria-label': 'Delete ' + q[0], onclick: () => (e.sp.splice(i, 1), T.log('sp-del'), T.draw())}, icon('trash', 14)))),
              h('div', {c: 'trkbox'}, track),
            ],
        h('button', {c: 'enable ' + (L().on ? 'on' : ''), t: 'enable', onclick: () => (L().enable(!L().on), L().on && L().req.mode !== 'MotionMagicVoltage' && L().control('MotionMagicVoltage', +L().mpos.toFixed(2)), arm(), T.log('enabled'), T.draw())}, L().on ? 'ENABLED' : 'DISABLED'),
      ),
      h('div', {c: 'evp'}, e.tut ? h('div', {c: 'panel tut'}, h('b', {}, 'Tuning tutorial'), h('ol', {}, ['Set every gain to 0. Raise kG until the elevator holds still by itself.', 'Raise kS until it is just about to creep, then take a little off.', 'Set kV so Position lies on top of ClosedLoopReference while it moves.', 'Raise kP until it lands on target. If it shakes, back off or add a little kD.'].map((q) => h('li', {}, q)))) : '', T.plotPanel(), h('div', {c: 'low sub'}, T.enabled())),
    );
  };
  const generation = () => {
    const e = T.ev;
    const json = JSON.stringify({DrumRadius: e.drum, GearRatio: e.ratio, NumMotors: e.num, CANBus: L().bus, LeaderID: L().id, FollowerIDs: e.num > 1 ? [R().id] : [], Inverted: e.cal.inv, Gains: e.g, Profile: e.p, TopLimit: e.cal.top, Setpoints: Object.fromEntries(e.sp)}, null, 2);
    const mid = e.sp[1]?.[0] || e.sp[0]?.[0] || 'Middle',
      use = {
        Java: `private final Elevator m_elevatorSubsystem = new Elevator();\n\njoystick.povLeft().onTrue(\n    m_elevatorSubsystem.goToSetpoint(() -> Elevator.Setpoint.${mid}));`,
        'C++ Source': `joystick.POVLeft().OnTrue(\n    m_elevatorSubsystem.GoToSetpoint([] { return Elevator::Setpoint::${mid}; }));`,
        'C++ Header': '#include "subsystems/Elevator.h"\n\nElevator m_elevatorSubsystem;',
        Python: `self._elevator = Elevator()\n\nself._joystick.povLeft().onTrue(\n    self._elevator.go_to_setpoint(lambda: Elevator.Setpoint.${mid}))`,
      };
    return h('div', {c: 'ev4'}, h('div', {c: 'panel'}, h('h3', {}, 'Elevator settings'), h('pre', {c: 'code'}, json)), h('div', {}, h('div', {c: 'panel'}, h('h3', {}, 'Select Existing Robot Project'), h('div', {c: 'row'}, h('span', {c: 'in grow'}, e.path || 'No folder selected'), T.btn('ev-browse', 'Browse', () => ((e.path = 'C:\\Users\\Public\\FRC\\SwerveExample'), T.log('ev-browse'), T.draw()))), T.btn('ev-gen', 'Generate', () => {
      if (!e.path) return T.toast('Browse to the root folder of a robot project first.', 1);
      if (new Set(e.sp.map((q) => q[0])).size < e.sp.length) return T.toast('Two setpoints share a name. The code would not compile.', 1);
      e.gen = true;
      T.log('ev-gen');
      T.toast('Elevator subsystem written to the project.');
      T.draw();
    }, 'lime'), e.gen ? h('p', {c: 'good'}, 'Elevator subsystem written to ' + e.path) : ''), h('div', {c: 'panel'}, h('h3', {}, 'Example Usage'), T.tabs(Object.keys(use).map((k) => [k, k, null, 'use-' + k]), e.lang, (k) => ((e.lang = k), T.log('use', k), T.draw())), h('pre', {c: 'code'}, use[e.lang]))));
  };
  const elevator = () => {
    const e = T.ev;
    return h(
      'div',
      {c: 'ev'},
      h('div', {c: 'row steps'}, STEPS.map((k, i) => [i ? icon('next', 18) : '', h('button', {c: i === e.step ? 'on' : canGo(i) ? 'dim' : '', t: 'ev-step' + i, onclick: () => { const no = canGo(i); if (no) return T.toast(no, 1); e.step = i; T.log('ev-step', i); T.view(i === 0 ? 'gearbox' : 'lift'); T.draw(); }}, k)]).flat(), h('i', {c: 'sp'}), T.btn('ev-open', 'Open', () => { if (!T.evSaved) return T.toast('Save a project first.', 1); T.ev = JSON.parse(T.evSaved); T.log('ev-open'); T.draw(); }, 'sm', 'open'), T.btn('ev-save', 'Save', () => ((T.evSaved = JSON.stringify(e)), T.download('elevator-project.json', T.evSaved), T.log('ev-save'), T.toast('Saved elevator-project.json')), 'sm', 'save')),
      [setup, limits, tuning, generation][e.step](),
    );
  };
  return {
    mech: () =>
      w.online
        ? h('div', {c: 'mech'}, h('div', {c: 'mtabs'}, [['swerve', 'Swerve'], ['elevator', 'Elevator']].map(([k, l]) => h('button', {c: T.mechTab === k ? 'on' : '', t: 'mech-' + k, onclick: () => ((T.mechTab = k), T.log('mech-' + k), T.view(k === 'swerve' ? 'robot' : 'gearbox'), T.draw())}, l))), T.mechTab === 'swerve' ? {create, modules, verify}[T.sw.step]() : elevator())
        : T.offline(),
  };
}

// What the generator writes, shortened to the lines that came from the wizard
function constants(s, w, lang) {
  const o = s.o,
    id = (k) => w.get(k).id,
    v = ((6000 / 60 / o.drive) * 2 * Math.PI * o.radius * 0.0254 * 0.98).toFixed(2),
    names = {FL: 'FrontLeft', FR: 'FrontRight', BL: 'BackLeft', BR: 'BackRight'};
  const val = MODS.map((m) => ({n: names[m], d: id(s.m[m].drive), s: id(s.m[m].steer), e: id(s.m[m].enc), off: s.m[m].off, x: ((m[0] === 'F' ? 1 : -1) * o.fb) / 2, y: ((m[1] === 'L' ? 1 : -1) * o.lr) / 2}));
  if (lang === 'Python') {
    const sn = (q) => q.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
    return `class TunerConstants:\n    # Shortened. The real file also holds gains and the drivetrain factory.\n    canbus = CANBus("${w.get('pigeon').bus}")\n    speed_at_12_volts: units.meters_per_second = ${v}\n    _drive_gear_ratio = ${o.drive}\n    _steer_gear_ratio = ${o.steer}\n    _wheel_radius: units.meter = inchesToMeters(${o.radius})\n    _invert_left_side = ${s.flip ? 'True' : 'False'}\n    _invert_right_side = ${s.flip ? 'False' : 'True'}\n    _pigeon_id = ${id(s.gyro)}\n` + val.map((q) => `\n    # ${q.n}\n    _${sn(q.n)}_drive_motor_id = ${q.d}\n    _${sn(q.n)}_steer_motor_id = ${q.s}\n    _${sn(q.n)}_encoder_id = ${q.e}\n    _${sn(q.n)}_encoder_offset: units.rotation = ${q.off}\n    _${sn(q.n)}_steer_motor_inverted = ${s.steerInv ? 'True' : 'False'}\n    _${sn(q.n)}_x_pos: units.meter = inchesToMeters(${q.x})\n    _${sn(q.n)}_y_pos: units.meter = inchesToMeters(${q.y})\n`).join('');
  }
  const cpp = lang === 'C++',
    c = (t, k, q) => (cpp ? `    static constexpr ${t.cpp} ${k} = ${q.cpp ?? q};` : `    private static final ${t.java} ${k} = ${q.java ?? q};`),
    I = {java: 'int', cpp: 'int'},
    B = {java: 'boolean', cpp: 'bool'},
    D = {java: 'double', cpp: 'units::scalar_t'},
    A = {java: 'Angle', cpp: 'units::turn_t'},
    M = {java: 'Distance', cpp: 'units::inch_t'},
    inch = (q) => ({java: `Inches.of(${q})`, cpp: `${q}_in`});
  return `public class TunerConstants {
    // Shortened. The real file also holds gains and the drivetrain factory.
    public static final CANBus kCANBus = new CANBus("${w.get('pigeon').bus}", "./logs/example.hoot");
    public static final LinearVelocity kSpeedAt12Volts = MetersPerSecond.of(${v});
${[c(D, 'kDriveGearRatio', o.drive), c(D, 'kSteerGearRatio', o.steer), c(M, 'kWheelRadius', inch(o.radius)), c(B, 'kInvertLeftSide', !!s.flip), c(B, 'kInvertRightSide', !s.flip), c(I, 'kPigeonId', id(s.gyro))].join('\n')}
${val.map((q) => `
    // ${q.n.replace(/([a-z])([A-Z])/, '$1 $2')}
${[c(I, `k${q.n}DriveMotorId`, q.d), c(I, `k${q.n}SteerMotorId`, q.s), c(I, `k${q.n}EncoderId`, q.e), c(A, `k${q.n}EncoderOffset`, {java: `Rotations.of(${q.off})`, cpp: `${q.off}_tr`}), c(B, `k${q.n}SteerMotorInverted`, !!s.steerInv), c(M, `k${q.n}XPos`, inch(q.x)), c(M, `k${q.n}YPos`, inch(q.y))].join('\n')}`).join('\n')}
}`
    .replace(cpp ? 'public class TunerConstants {' : '\u0000', 'class TunerConstants {\npublic:')
    .replace(cpp ? /public static final CANBus kCANBus = new CANBus\((".*?").*\);/ : '\u0000', 'static constexpr std::string_view kCANBusName = $1;')
    .replace(cpp ? /public static final LinearVelocity kSpeedAt12Volts = MetersPerSecond.of\((.*)\);/ : '\u0000', 'static constexpr units::meters_per_second_t kSpeedAt12Volts = $1_mps;')
    .replace(cpp ? /\n}$/ : '\u0000', '\n};');
}
