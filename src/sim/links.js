// Where each part really comes from: the maker's or seller's own page, manual, CAD and video.
// `from` says what the 3D shape was matched to. Shapes are redrawn, so no maker files or photos ship with the site.
const CTRE = 'https://store.ctr-electronics.com/products/',
  GUIDE = 'https://ctre.download/files/user-manual/',
  CADS = 'https://github.com/CrossTheRoadElec/Device-CADs',
  SDS = 'https://www.swervedrivespecialties.com/products/',
  YT = 'https://www.youtube.com/watch?v=';

const TB = 'https://www.thethriftybot.com/products/',
  cable = (page) => ({from: 'store photos', page: TB + page});
const kraken = (n, wcp, video) => ({
  from: 'official CAD, drawing and store photos',
  page: CTRE + 'kraken-x' + n,
  manual: 'https://docs.wcproducts.com/welcome/electronics/kraken-x' + n,
  cad: `https://ctre.download/wcp/cad/${wcp}.step`,
  video,
});
const beam = {
  from: 'manual drawing',
  page: 'https://cdn.automationdirect.com/static/specs/cutsheet/BTF1M-TDTL_cutsheet.pdf',
  manual: 'https://cdn.automationdirect.com/static/manuals/btfinstructionmanual.pdf',
};

export const REAL_LINKS = {
  battery: {
    from: 'store photo and listed size',
    page: 'https://andymark.com/products/mk-es17-12-12v-sla-battery-set-of-2',
    manual: 'https://revrobotics.com/content/docs/ES17-12_User_Guide.pdf',
    video: 'https://youtu.be/rbli7fgFqqw',
  },
  breaker: {from: 'official CAD and store photos', page: 'https://www.andymark.com/products/surface-mount-120a-breaker-by-eaton-bussmann'},
  pdh: {
    from: 'dimension drawing and store photos',
    page: 'https://www.revrobotics.com/rev-11-1850/',
    manual: 'https://docs.revrobotics.com/ion-control-system/pdh/overview',
    cad: 'https://cad.onshape.com/documents/7abd9d1f0938c06f65ca7ce7',
  },
  pdp: {from: 'official CAD', page: 'https://www.andymark.com/products/power-distribution-panel', cad: CADS},
  pdp2: {from: 'official CAD', page: CTRE + 'pdp-2', manual: GUIDE + "PDP%202.0%20User's%20Guide.pdf", cad: CADS},
  mpm: {
    from: 'store photos and drawing',
    page: 'https://revrobotics.com/rev-11-1956',
    manual: 'https://docs.revrobotics.com/ion-control-system/mpm/overview',
    drawing: 'https://www.revrobotics.com/content/docs/REV-11-1956-DR.pdf',
  },
  vrm: {
    from: 'official CAD',
    page: CTRE + 'voltage-regulator-module',
    manual: GUIDE + "VRM%20User's%20Guide.pdf",
    cad: CADS,
  },
  systemcore: {
    from: 'official CAD and store photo',
    page: 'https://andymark.com/products/limelight-systemcore',
    manual: 'https://docs.wpilib.org/en/2027/docs/software/systemcore-info/systemcore-introduction.html',
    cad: 'https://downloads.limelightvision.io/cad/SYSTEMCORE_SIMPLIFIED_STEP.step',
  },
  roborio: {
    from: 'official CAD and store photos',
    page: 'https://andymark.com/products/ni-roborio-2-0',
    manual: 'https://www.ni.com/docs/en-US/bundle/roborio-20-specs/page/specs.html',
  },
  radio: {
    from: 'official drawing and store photos',
    page: CTRE + 'frc-radio',
    manual: 'https://frc-radio.vivid-hosting.net/',
    cad: 'https://ctre.download/cad/VH-109.step',
  },
  canivore: {
    from: 'official CAD',
    page: CTRE + 'canivore',
    manual: GUIDE + "CANivore%20User's%20Guide.pdf",
    cad: CADS,
    video: YT + '8nIbw_5fcC4',
  },
  canrange: {
    from: 'official CAD',
    page: CTRE + 'canrange',
    manual: GUIDE + "CANrange%20User's%20Guide.pdf",
    cad: CADS,
    video: YT + 'm3moDLYhKPI',
  },
  candi: {from: 'official CAD', page: CTRE + 'candi', manual: GUIDE + "CANdi%20User's%20Guide.pdf", cad: CADS},
  candle: {
    from: 'official CAD',
    page: CTRE + 'candle',
    manual: GUIDE + "CANdle%20User's%20Guide.pdf",
    cad: CADS,
    video: YT + '3g9qQTNsCpk',
  },
  cancoder: {
    from: 'official CAD, manual and store photos',
    page: CTRE + 'cancoder',
    manual: GUIDE + "CANCoder%20User's%20Guide.pdf",
    cad: 'https://ctre.download/cad/Cancoder_CAD.zip',
    video: YT + '8nIbw_5fcC4',
  },
  x60: kraken(60, 'WCP-0940', 'https://www.youtube.com/shorts/L1ctC4ZPlGE'),
  x44: kraken(44, 'WCP-0941'),
  strip: {page: CTRE + '1m-3-3ft-addressable-led-reel'},
  term: {page: CTRE + '120-ohm-axial-resistors'},
  beamTx: beam,
  beamRx: beam,
  limelight: {
    from: 'official CAD and drawing',
    page: 'https://limelightvision.io/products/limelight-4',
    manual: 'https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4',
    cad: 'https://downloads.limelightvision.io/cad/LIMELIGHT4CAD_STEP.stp',
    video: YT + 'QXU7Co__Xdc',
  },
  thriftiest: {
    from: 'maker’s drawing and photos',
    page: TB + 'thriftiest-cam',
    manual: 'https://docs.thethriftybot.com/electrical/thriftiest-cam/latest/overview',
    drawing: 'https://docs.thethriftybot.com/electrical/thriftiest-cam/latest/mechanical-info',
    cad: 'https://cad.onshape.com/documents/0e12bfffe6d330ffbeb7fa18/w/2a1bb2449fca6b50cf9e6a39/e/667e6084cdb4b90802e59bb9',
  },
  thrifty: {
    from: 'maker’s drawing and photos',
    page: TB + 'thriftycam',
    manual: 'https://docs.thethriftybot.com/electrical/thriftycam/latest/overview',
    drawing: 'https://docs.thethriftybot.com/electrical/thriftycam/latest/mechanical-info',
    cad: 'https://cad.onshape.com/documents/b7d576bbae466bf4f7c4288e/w/22f6662330a8bd0b0954948c/e/a48b35e9f076d05a3210e102',
  },
  jetson: {
    from: 'maker’s hardware layout page',
    page: 'https://docs.nvidia.com/jetson/orin-nano-devkit/user-guide/latest/hardware_layout.html',
  },
  mk4i: {from: 'official CAD and store photos', page: SDS + 'mk4i-swerve-module', video: YT + 'TgZVYqgjRPA'},
  mk4n: {from: 'layout drawing, assembly guide and store photos', page: SDS + 'mk4n-swerve-module'},
  mk5i: {from: 'layout drawing and store photos', page: SDS + 'mk5i-swerve-module', video: YT + 'iAqVKeCJY5Y'},
  mk5n: {from: 'layout drawing and store photos', page: SDS + 'mk5n-swerve-module', video: YT + 's0kIQSpX38E'},
  s_bond: cable('50-feet-bonded-12-awg-flexible-silicone-jacketed-wire'),
  s_can: cable('25-feet-bonded-22-awg-flexible-silicone-jacketed-wire'),
  s_canfd: cable('thrifty-can-wire-2-0'),
  s_sig: cable('3-wire-cable-1-meter-long'),
  s_rib: cable('qty5-ribbon-cable'),
  s_lock2: {page: TB + 'thriftiest-cam'},
  s_lock3: cable('locking-usb-3-0-a-to-c-type-cable'),
  s_lockc: cable('locking-usb-3-1-c-type-cable'),
  s_usb2: cable('thrifty-usb-2-0-cable'),
  s_led: {page: TB + 'lumyn-labs-connectorx-led-cable'},
  s_poe: {
    page: 'https://www.revrobotics.com/rev-11-1210/',
    manual: 'https://docs.revrobotics.com/ion-control-system/accessories/poe-injector-cable',
  },
};

export const LINK_NAMES = {page: 'Product page', manual: 'Manual', drawing: 'Drawing', cad: 'CAD', video: 'Video'};
