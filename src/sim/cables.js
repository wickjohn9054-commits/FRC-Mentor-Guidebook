// The sample wires and cables in the "Wires and cables" lesson. No three.js in here so the engine can run in Node.
import {CABLE_KINDS, speed} from './data.js';

const kind = (fam, k) => {
  const c = CABLE_KINDS[fam][k];
  return {name: c.name, about: c.note, spec: fam === 'can' ? null : ['Data speed', c.gbps ? `Up to ${speed(c.gbps)}` : 'None']};
};
const plugs = (a, b) => [
  {text: a, at: [-0.9, 0.3, 2.3]},
  {text: b, at: [0.9, 0.3, 2.3]},
];

// In board order, six to a row
export const CABLE_SAMPLES = {
  s_gauge: {
    name: 'Wire gauges, 4 to 28 AWG',
    tag: 'Gauges',
    about:
      'A smaller number means a thicker wire. Every 3 steps down in number doubles the copper, so 12 AWG has about twice the metal of 15 AWG.',
    tips: [
      '40 A breaker: 12 AWG or thicker. 30 A: 14 AWG. 20 A: 18 AWG.',
      'Battery and main breaker: 6 AWG or thicker.',
      'Always check the wire table in this season’s game manual.',
    ],
    use: 'Choosing wire for a breaker',
    tags: [
      {text: '4 AWG', at: [-1.95, 0.35, 0.9]},
      {text: '12 AWG', at: [-0.1, 0.2, 0.9]},
      {text: '28 AWG', at: [1.98, 0.12, 0.9]},
    ],
  },
  s_ins: {
    name: 'Insulation types',
    tag: 'Insulation',
    about: 'The jacket decides how hot a wire can get and how well it bends. The copper inside can be the same.',
    tips: [
      'Silicone bends easily, so use it on arms, elevators and turrets.',
      'ETFE is thin, light and tough.',
      'Copper-clad aluminium looks like copper but loses about 60% more voltage. Scrape the end: silver inside means aluminium.',
    ],
    use: 'Heat and bending',
    tags: ['PVC', 'Silicone', 'ETFE', 'XLPE', 'CCA'].map((text, i) => ({text, at: [-1.6 + i * 0.8, 0.25, 0.9]})),
  },
  s_bond: {
    name: 'Bonded red and black pair, 12 AWG',
    tag: 'Motor power',
    about: 'Two wires joined side by side, so + and − always travel together. This is what feeds a Kraken from a 40 A channel.',
    tips: [
      'Red is +, black is −. Swapping them destroys most motor controllers.',
      'Pull the pair apart only as far as you need at each end.',
    ],
    use: 'Motors on a 40 A breaker',
    tags: plugs('Ring terminals', 'Stripped ends'),
  },
  s_batt: {
    name: 'Battery lead, 6 AWG with SB50',
    tag: 'Battery lead',
    about: 'The thickest wire on the robot. It carries everything, often more than 200 A for a moment.',
    tips: [
      'Crimp the lugs with a proper hydraulic or hammer crimper, then tug hard.',
      'Cover bare lugs. A spanner across them welds itself in place.',
    ],
    use: 'Battery, main breaker and power hub',
    tags: [
      {text: 'SB50 connector', at: [0, 0.6, 1.9]},
      {text: 'Ring lugs', at: [0.55, 0.3, -1.9]},
    ],
  },
  s_ferr: {
    name: 'Ferrules and terminals',
    tag: 'Wire ends',
    about: 'A ferrule is a small tube crimped over loose strands, so they slide into a push-in connector without splaying.',
    tips: [
      'Weidmuller, WAGO and screw terminals: ferrule. Bolts and Krakens: ring terminal.',
      'Match the colour to the wire size, and use a ferrule crimper.',
    ],
    use: 'Push-in and bolted connections',
    tags: [
      {text: 'Ferrules', at: [-1.1, 0.2, 0.7]},
      {text: 'Ring terminals', at: [1.35, 0.2, 0.7]},
    ],
  },
  s_dc: {
    name: 'DC barrel lead',
    tag: 'Barrel lead',
    about: 'Feeds a Jetson from its boost converter. The centre pin is positive on the Jetson.',
    tips: ['The Jetson takes a 5.5 × 2.5 mm plug. A 2.1 mm plug looks the same and does not fit.', 'It has no latch, so tie it down.'],
    use: 'Jetson power',
    tags: plugs('5.5 × 2.5 mm plug', 'Stripped ends'),
  },
  s_can: {
    ...kind('can', 'pvc'),
    tag: 'CAN',
    tips: [
      'Yellow is CANH, green is CANL.',
      'Daisy-chain from device to device. No long side branches.',
      'Put 120 Ω at both ends of the chain.',
    ],
    use: 'Motors and sensors on a CAN bus',
    tags: plugs('CANH and CANL', 'CANH and CANL'),
  },
  s_canfd: {
    ...kind('can', 'etfe'),
    tag: 'CAN, ETFE',
    tips: [
      'Each wire is only 1.1 mm across, so it needs contacts and strain relief that fit thin wire.',
      'Use a sharp stripper. The jacket is slippery and tough.',
    ],
    use: 'CAN FD, and tight spaces',
    tags: plugs('CANH and CANL', 'CANH and CANL'),
  },
  s_flat: {
    ...kind('can', 'flat'),
    name: 'Untwisted pair (avoid for CAN)',
    tag: 'Untwisted',
    tips: ['Twist it yourself with a drill if it is all you have.'],
    use: 'Not for CAN',
    tags: plugs('No twist', 'No twist'),
  },
  s_sig: {
    name: '3-wire sensor cable, 22 AWG',
    tag: '3-wire',
    about:
      'White signal, red power and black ground in one flat cable, with a 3-pin plug at each end. It fits the PWM and DIO pins on a roboRIO.',
    tips: ['Black goes towards the edge of the roboRIO on DIO and PWM.', 'The plug has no latch, so add a clip or a dab of hot glue.'],
    use: 'Limit switches, Hall sensors, servos',
    tags: plugs('3-pin socket', '3-pin socket'),
  },
  s_led: {
    name: '3-wire LED lead',
    tag: 'LED lead',
    about: 'Carries 5 V, ground and data to an addressable LED strip.',
    tips: [
      'Data only flows one way, so plug into the end the arrows point away from.',
      'A 5 V strip burns on 12 V. Check the strip before you wire it.',
    ],
    use: 'CANdle and LED strips',
    tags: plugs('3-pin JST', 'Stripped ends'),
  },
  s_rib: {
    name: '10-pin ribbon cable, 30 AWG',
    tag: 'Ribbon',
    about:
      'Ten thin wires side by side with a tiny 2 × 5 plug on each end. It connects encoders to the data port on some motor controllers.',
    tips: ['Pin 1 is the edge with the red stripe.', 'It tears easily, so keep it away from anything that moves.'],
    use: 'Motor controller data ports',
    tags: plugs('2 × 5 plug', '2 × 5 plug'),
  },
  s_cat5e: {
    ...kind('eth', 'cat5e'),
    tag: 'Cat5e',
    tips: [
      'Any colour works. Pick one colour for each job and you will find faults faster.',
      'If the clip breaks off, throw the cable away.',
    ],
    use: 'Controller to radio',
    tags: plugs('RJ45', 'RJ45'),
  },
  s_cat6: {
    ...kind('eth', 'cat6'),
    tag: 'Cat6',
    tips: ['Do not bend it tighter than about four times its width.'],
    use: 'Controller to radio',
    tags: plugs('RJ45', 'RJ45'),
  },
  s_cat6a: {
    ...kind('eth', 'cat6a'),
    tag: 'Cat6A shielded',
    tips: ['Good in a building with long runs. A robot has a metre at most.'],
    use: 'Pit network, not the robot',
    tags: plugs('Metal RJ45', 'Metal RJ45'),
  },
  s_slim: {
    ...kind('eth', 'slim'),
    tag: 'Slim Cat6',
    tips: ['Good choice for a camera on an arm or turret.'],
    use: 'Ethernet across a moving joint',
    tags: plugs('RJ45', 'RJ45'),
  },
  s_solid: {
    ...kind('eth', 'solid'),
    tag: 'Solid core',
    tips: ['Bend the end: if it stays bent like a paper clip, it is solid core.'],
    use: 'Building walls, not robots',
    tags: plugs('RJ45', 'RJ45'),
  },
  s_poe: {
    name: 'Radio power injector cable (PoE)',
    tag: 'PoE injector',
    about:
      'Feeds 12 V into the Ethernet cable, so one plug gives a radio both power and data. REV sells this one for the older OM5P radio.',
    tips: [
      'Plug the powered end into the radio only. REV warns that 12 V on Ethernet can destroy a roboRIO.',
      'REV lists it as legal only with OM5P radios for 2026, not with the VH-109.',
    ],
    use: 'Older OM5P radios',
    tags: [
      {text: 'To the radio', at: [-0.9, 0.3, 2.3]},
      {text: 'To the controller', at: [0.9, 0.3, 2.3]},
      {text: '12 V in', at: [0, 0.25, 2.1]},
    ],
  },
  s_lock2: {
    ...kind('usb', 'lock2'),
    tag: 'USB 2.0 locking',
    tips: ['Tighten the thumb screws with your fingers only.', 'Tie the cable down within a few inches of the camera.'],
    use: 'Thriftiest Cam to Jetson',
    tags: plugs('USB-A (white tongue)', 'USB-C with thumb screws'),
  },
  s_lock3: {
    ...kind('usb', 'lock3'),
    tag: 'USB 3.0 locking',
    tips: ['Use one USB 3.0 port for each camera.', 'ThriftyBot also sells one with a 90° plug for tight spaces.'],
    use: 'ThriftyCam to Jetson',
    tags: plugs('USB-A (blue tongue)', 'USB-C with thumb screws'),
  },
  s_lockc: {
    ...kind('usb', 'lockc'),
    tag: 'USB-C to USB-C',
    tips: [
      'ThriftyBot’s version carries 10 Gbps and up to 100 W.',
      'The Jetson’s USB-C port is data only, so it cannot power the board this way.',
    ],
    use: 'Coprocessors with a USB-C data port',
    tags: plugs('USB-C, screws', 'USB-C, screws'),
  },
  s_usb2: {
    ...kind('usb', 'usb2'),
    tag: 'USB 2.0 braided',
    tips: ['Handy in the pit for updating motor controllers from a laptop.'],
    use: 'CANivore, and setting up devices',
    tags: plugs('USB-A', 'USB-C'),
  },
  s_charge: {
    ...kind('usb', 'charge'),
    tag: 'Charge only',
    tips: [
      'If a device lights up but never shows on the computer, swap the cable first.',
      'Mark these with tape so they stay out of the robot kit.',
    ],
    use: 'Phone chargers only',
    tags: plugs('USB-A', 'USB-C'),
  },
  s_usbb: {
    name: 'USB 2.0, A to B',
    tag: 'USB A to B',
    about: 'The square-ended printer cable. It connects a laptop to the roboRIO for imaging and for loading code without the radio.',
    tips: ['Leave a short one on the roboRIO as a port saver, tied down.'],
    use: 'Laptop to roboRIO',
    spec: ['Data speed', 'Up to 480 Mbps'],
    tags: plugs('USB-A', 'USB-B'),
  },
};

export const SAMPLE_PARTS = Object.fromEntries(
  Object.entries(CABLE_SAMPLES).map(([id, d]) => [
    id,
    {...d, short: d.tag, cat: 'Cables', sample: true, passive: true, size: [4.6, 0.7, 4.8], ports: [], slots: []},
  ]),
);

// Questions for the lesson. `find` lists every sample that counts as right
export const CABLE_QUIZ = [
  {
    t: 'Find the Thriftiest Cam’s cable',
    why: 'It is a USB 2.0 camera, and vibration must not shake the plug out. Which cable comes in its box?',
    find: ['s_lock2'],
    yes: 'USB 2.0 is all this camera needs, and the thumb screws lock the USB-C plug.',
  },
  {
    t: 'Find a cable for a ThriftyCam',
    why: 'This camera sends bigger pictures over USB 3.0. Which USB-A cable keeps full speed and locks?',
    find: ['s_lock3'],
    yes: 'The blue tongue means USB 3.0, and the thumb screws lock it.',
  },
  {
    t: 'Find the USB-C cable that fools people',
    why: 'The device lights up, but the computer never sees it.',
    find: ['s_charge'],
    yes: 'It has only the two power wires inside, so no data can pass.',
  },
  {
    t: 'Find Ethernet for a moving arm',
    why: 'The cable has to bend thousands of times without cracking or pulling on the socket.',
    find: ['s_slim'],
    yes: 'Thin stranded wires bend easily. Shielded and solid-core cables do not.',
  },
  {
    t: 'Find a cable from controller to radio',
    why: 'It stays still on the belly pan and carries 1 Gbps at most.',
    find: ['s_cat5e', 's_cat6', 's_slim'],
    yes: 'Any stranded Cat5e or Cat6 patch cable is right here.',
  },
  {
    t: 'Find wire for a Kraken',
    why: 'It sits behind a 40 A breaker, and + and − should stay together.',
    find: ['s_bond'],
    yes: 'A 40 A breaker needs 12 AWG or thicker, and the bonded pair keeps red and black together.',
  },
  {
    t: 'Find wire for the CAN bus',
    why: 'Motors make a lot of electrical noise. Which pair cancels it?',
    find: ['s_can', 's_canfd'],
    yes: 'Twisting the yellow and green wires makes noise hit both equally, so it cancels.',
  },
  {
    t: 'Find a cable for a limit switch',
    why: 'It plugs onto the three DIO pins of a roboRIO.',
    find: ['s_sig'],
    yes: 'Signal, power and ground in one cable, with a 3-pin plug.',
  },
  {
    t: 'Find the cable that loads code by USB',
    why: 'The radio is off and you need to reach the roboRIO from a laptop.',
    find: ['s_usbb'],
    yes: 'The roboRIO’s programming port is the square USB-B.',
  },
];
