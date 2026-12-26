// What Phoenix Tuner X shows for each CTRE device: config groups, control requests and signals.
// Names and defaults follow the Phoenix 6 docs. The `tip` texts are ours.

const n = (k, def, tip, o = {}) => ({k, type: 'num', def, tip, ...o});
const b = (k, def, tip) => ({k, type: 'bool', def, tip});
const e = (k, opts, tip, def = opts[0]) => ({k, type: 'enum', opts, def, tip});
export const words = (k) => k.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2');

const slot = (i) => ({
  name: `Slot ${i}`,
  sum: 'Gains for the specified slot.',
  fields: [
    n('kP', 0, 'Output per unit of error. The spring that pulls towards the target.'),
    n('kI', 0, 'Output per unit of error, added up over time. Most FRC mechanisms leave this at 0.'),
    n('kD', 0, 'Output per unit of error change. The damper that stops overshoot.'),
    n('kS', 0, 'Constant output to beat static friction.'),
    n('kV', 0, 'Output per unit of target velocity. About 0.12 V per rps for a Kraken X60 at 1:1.'),
    n('kA', 0, 'Output per unit of target acceleration.'),
    n('kG', 0, 'Output that holds the mechanism up against gravity.'),
    n('IntegrAdaptScalar', 0, 'New in 2027, Pro only. How strongly kI adapts to a sudden load, from 0 to 1.'),
    n('IntegrAdaptRampTime', 0, 'New in 2027, Pro only. How quickly it ramps up, from 0 to 1 s.', {u: 's'}),
    e('GravityType', ['Elevator_Static', 'Arm_Cosine'], 'Elevator: kG is constant. Arm: kG is scaled by the cosine of the angle.'),
    e('StaticFeedforwardSign', ['UseVelocitySign', 'UseClosedLoopSign'], 'Which sign kS follows: the target velocity, or the error.'),
  ],
});
const limit = (d) => [
  b(`${d}LimitEnable`, true, 'Stop the motor when this limit is closed.'),
  e(`${d}LimitType`, ['NormallyOpen', 'NormallyClosed'], 'How the switch behaves when nothing touches it.'),
  e(
    `${d}LimitSource`,
    ['LimitSwitchPin', 'RemoteTalonFX', 'RemoteCANcoder', 'RemoteCANrange', 'RemoteCANdiS1', 'RemoteCANdiS2', 'Disabled'],
    'Which device reports the limit. The Kraken X60 has no switch pins, so it needs a remote source.',
  ),
  n(`${d}LimitRemoteSensorID`, 0, 'CAN ID of the remote limit device.', {int: true}),
  b(`${d}LimitAutosetPositionEnable`, false, 'Set the position to a known value whenever this limit closes.'),
  n(`${d}LimitAutosetPositionValue`, 0, 'The position to set, in mechanism rotations.'),
];

export const CONFIGS = {
  'Talon FX': [
    {
      name: 'Motor Output',
      sum: 'Configs that directly affect motor output.',
      fields: [
        n('ControlTimesyncFreqHz', 0, 'Rate for control requests that use timesync.'),
        n('DutyCycleNeutralDeadband', 0, 'Duty cycle below this counts as zero.'),
        e('Inverted', ['CounterClockwise_Positive', 'Clockwise_Positive'], 'Which way the shaft turns for positive output, looking at the face of the motor.'),
        e('NeutralMode', ['Coast', 'Brake'], 'What the motor does at zero output. Brake shorts the windings so it slows quickly.'),
        n('PeakForwardDutyCycle', 1, 'Largest forward duty cycle.'),
        n('PeakReverseDutyCycle', -1, 'Largest reverse duty cycle.'),
      ],
    },
    {
      name: 'Current Limits',
      sum: 'Configs that directly affect current limiting features.',
      fields: [
        n('StatorCurrentLimit', 120, 'Limits current in the windings, so it limits torque, heat and wheel slip.', {u: 'A'}),
        b('StatorCurrentLimitEnable', true, 'Turn the stator limit on.'),
        n('SupplyCurrentLimit', 70, 'Limits current pulled from the battery, which prevents brownouts.', {u: 'A'}),
        b('SupplyCurrentLimitEnable', true, 'Turn the supply limit on.'),
        n('SupplyCurrentLowerLimit', 40, 'The lower limit used after SupplyCurrentLowerTime.', {u: 'A'}),
        n('SupplyCurrentLowerTime', 1, 'How long the full supply limit is allowed before it drops to the lower limit.', {u: 's'}),
      ],
    },
    {
      name: 'Closed Loop General',
      sum: 'Configs that affect general behavior during closed-looping.',
      fields: [
        b('ContinuousWrap', false, 'Take the short way round. Used for swerve steering.'),
        b('DifferentialContinuousWrap', false, 'The same, for differential mechanisms.'),
        n('GainSchedErrorThreshold', 0, 'Error band used by gain scheduling.'),
      ],
    },
    slot(0),
    slot(1),
    slot(2),
    {
      name: 'Voltage',
      sum: 'Configs that affect Voltage control types.',
      fields: [
        n('PeakForwardVoltage', 16, 'Largest forward voltage.', {u: 'V'}),
        n('PeakReverseVoltage', -16, 'Largest reverse voltage.', {u: 'V'}),
        n('SupplyVoltageTimeConstant', 0, 'Smoothing on the measured battery voltage.', {u: 's'}),
      ],
    },
    {
      name: 'Feedback',
      sum: 'Configs that affect the feedback of this motor controller.',
      fields: [
        e('FeedbackSensorSource', ['RotorSensor', 'RemoteCANcoder', 'FusedCANcoder', 'SyncCANcoder'], 'Where position comes from. Fused and Sync need Phoenix Pro.'),
        n('FeedbackRemoteSensorID', 0, 'CAN ID of the CANcoder to use.', {int: true}),
        n('FeedbackRotorOffset', 0, 'Offset added to the rotor position.', {u: 'rot'}),
        n('RotorToSensorRatio', 1, 'Motor turns for one turn of the remote sensor.'),
        n('SensorToMechanismRatio', 1, 'Sensor turns for one turn of the mechanism. Set it and every signal is in mechanism units.'),
        n('VelocityFilterTimeConstant', 0, 'Smoothing on velocity.', {u: 's'}),
      ],
    },
    {
      name: 'Differential Sensors',
      sum: 'Configs related to sensors used for differential control of a mechanism.',
      fields: [
        e('DifferentialSensorSource', ['Disabled', 'RemoteTalonFX_HalfDiff', 'RemotePigeon2Yaw', 'RemoteCANcoder'], 'Second sensor for a mechanism with two sides.'),
        n('DifferentialTalonFXSensorID', 0, 'CAN ID of the other Talon FX.', {int: true}),
        n('DifferentialRemoteSensorID', 0, 'CAN ID of the remote sensor.', {int: true}),
        n('SensorToDifferentialRatio', 1, 'Ratio for the difference axis.'),
      ],
    },
    {
      name: 'Differential Constants',
      sum: 'Configs related to constants used for differential control of a mechanism.',
      fields: [
        n('PeakDifferentialDutyCycle', 2, 'Largest difference in duty cycle.'),
        n('PeakDifferentialVoltage', 32, 'Largest difference in voltage.', {u: 'V'}),
        n('PeakDifferentialTorqueCurrent', 1600, 'Largest difference in torque current.', {u: 'A'}),
      ],
    },
    {
      name: 'Open Loop Ramps',
      sum: 'Configs that affect the open-loop control of this motor controller.',
      fields: [
        n('DutyCycleOpenLoopRampPeriod', 0, 'Seconds from 0 to full duty cycle.', {u: 's'}),
        n('VoltageOpenLoopRampPeriod', 0, 'Seconds from 0 to 12 V.', {u: 's'}),
        n('TorqueOpenLoopRampPeriod', 0, 'Seconds from 0 to 300 A.', {u: 's'}),
      ],
    },
    {
      name: 'Closed Loop Ramps',
      sum: 'Configs that affect the closed-loop control of this motor controller.',
      fields: [
        n('DutyCycleClosedLoopRampPeriod', 0, 'Seconds from 0 to full duty cycle.', {u: 's'}),
        n('VoltageClosedLoopRampPeriod', 0, 'Seconds from 0 to 12 V.', {u: 's'}),
        n('TorqueClosedLoopRampPeriod', 0, 'Seconds from 0 to 300 A.', {u: 's'}),
      ],
    },
    {name: 'Hardware Limit Switch', sum: 'Configs that change how the motor controller behaves under different limit switch states.', fields: [...limit('Forward'), ...limit('Reverse')]},
    {
      name: 'Audio',
      sum: 'Configs that affect audible components of the device.',
      fields: [
        b('BeepOnBoot', true, 'Beep when the motor powers up.'),
        b('BeepOnConfig', true, 'Beep when a config is applied.'),
        b('AllowMusicDurDisable', false, 'Allow Orchestra music while the robot is disabled.'),
      ],
    },
    {
      name: 'Software Limit Switch',
      sum: 'Configs that affect how software-limit switches behave.',
      fields: [
        b('ForwardSoftLimitEnable', false, 'Refuse to drive forward past the threshold.'),
        n('ForwardSoftLimitThreshold', 0, 'In mechanism rotations.', {u: 'rot'}),
        b('ReverseSoftLimitEnable', false, 'Refuse to drive backward past the threshold.'),
        n('ReverseSoftLimitThreshold', 0, 'In mechanism rotations.', {u: 'rot'}),
      ],
    },
    {
      name: 'Motion Magic',
      sum: 'Configs for Motion Magic®.',
      fields: [
        n('MotionMagicCruiseVelocity', 0, 'Top speed of the profile.', {u: 'rps'}),
        n('MotionMagicAcceleration', 0, 'How fast the profile speeds up and slows down.', {u: 'rps/s'}),
        n('MotionMagicJerk', 0, 'Rounds the corners of the profile. 0 gives a plain trapezoid.', {u: 'rps/s²'}),
        n('MotionMagicExpo_kV', 0.12, 'Expo profile: volts per rps. Higher is slower.', {u: 'V/rps'}),
        n('MotionMagicExpo_kA', 0.1, 'Expo profile: volts per rps/s. Higher is gentler.', {u: 'V/(rps/s)'}),
      ],
    },
    {
      name: 'Torque Current',
      sum: 'Configs that affect Torque Current control types.',
      fields: [
        n('PeakForwardTorqueCurrent', 800, 'Largest forward torque current.', {u: 'A'}),
        n('PeakReverseTorqueCurrent', -800, 'Largest reverse torque current.', {u: 'A'}),
        n('TorqueNeutralDeadband', 0, 'Requests below this count as zero.', {u: 'A'}),
      ],
    },
    {name: 'Custom Params', sum: 'Custom Params.', fields: [n('CustomParam0', 0, 'Free for your own use.', {int: true}), n('CustomParam1', 0, 'Free for your own use.', {int: true})]},
  ],
  CANcoder: [
    {
      name: 'Magnet Sensor',
      sum: 'Configs that affect the magnet sensor and how to interpret it.',
      fields: [
        n('AbsoluteSensorDiscontinuityPoint', 0.5, 'Where the absolute position wraps. 0.5 gives −0.5 to 0.5.', {u: 'rot'}),
        n('MagnetOffset', 0, 'Added to the raw reading so straight ahead reads 0. The swerve generator fills this in.', {u: 'rot'}),
        e('SensorDirection', ['CounterClockwise_Positive', 'Clockwise_Positive'], 'Which way counts up, looking at the LED side.'),
      ],
    },
    {name: 'Custom Params', sum: 'Custom Params.', fields: [n('CustomParam0', 0, 'Free for your own use.', {int: true})]},
  ],
  'Pigeon 2': [
    {
      name: 'Mount Pose',
      sum: 'Configs for Pigeon 2’s Mount Pose configuration.',
      fields: [
        n('MountPoseYaw', 0, 'How the case is turned on the robot.', {u: '°'}),
        n('MountPosePitch', 0, 'Filled in by mount calibration.', {u: '°'}),
        n('MountPoseRoll', 0, 'Filled in by mount calibration.', {u: '°'}),
      ],
    },
    {
      name: 'Gyro Trim',
      sum: 'Configs to trim the Pigeon2’s gyroscope.',
      fields: [n('GyroScalarX', 0, 'Correction per rotation.', {u: '°/rot'}), n('GyroScalarY', 0, 'Correction per rotation.', {u: '°/rot'}), n('GyroScalarZ', 0, 'Correction per rotation of the robot.', {u: '°/rot'})],
    },
    {
      name: 'Pigeon2 Features',
      sum: 'Configs to enable/disable various features of the Pigeon2.',
      fields: [b('EnableCompass', false, 'Use the magnetometer.'), b('DisableTemperatureCompensation', false, 'Leave this off.'), b('DisableNoMotionCalibration', false, 'Leave this off.')],
    },
  ],
  CANrange: [
    {
      name: 'ToF Params',
      sum: 'Configs that affect the ToF sensor.',
      fields: [e('UpdateMode', ['ShortRange100Hz', 'ShortRangeUserFreq', 'LongRangeUserFreq'], 'Range against speed.'), n('UpdateFrequency', 50, 'For the UserFreq modes.', {u: 'Hz'})],
    },
    {
      name: 'Proximity Params',
      sum: 'Configs that affect the ToF Proximity detection.',
      fields: [
        n('ProximityThreshold', 0.4, 'Closer than this counts as detected.', {u: 'm'}),
        n('ProximityHysteresis', 0.01, 'Extra distance before it lets go.', {u: 'm'}),
        n('MinSignalStrengthForValidMeasurement', 2500, 'Weaker readings are ignored.'),
      ],
    },
    {name: 'FOV Params', sum: 'Configs that affect the ToF Field of View.', fields: [n('FOVCenterX', 0, 'Aim, left and right.', {u: '°'}), n('FOVCenterY', 0, 'Aim, up and down.', {u: '°'}), n('FOVRangeX', 27, 'Width of view.', {u: '°'}), n('FOVRangeY', 27, 'Height of view.', {u: '°'})]},
  ],
  CANdle: [
    {
      name: 'LED Features',
      sum: 'Configs related to CANdle LED features.',
      fields: [
        e('StripType', ['GRB', 'RGB', 'BRG', 'GRBW', 'RGBW'], 'Order of the colours on your strip. Change it if red shows as green.'),
        n('BrightnessScalar', 1, 'Dims everything. 0 to 1.'),
        e('LossOfSignalBehavior', ['KeepRunning', 'DisableLEDs'], 'What happens if CAN drops out.'),
      ],
    },
    {name: 'CANdle Features', sum: 'Configs related to general CANdle features.', fields: [e('Enable5VRail', ['Enabled', 'Disabled'], 'Power for the strip.'), e('StatusLedWhenActive', ['Enabled', 'Disabled'], 'Keep the status LED on while animating.')]},
  ],
};
export const defaults = (model) => Object.fromEntries((CONFIGS[model] || []).map((g) => [g.name, Object.fromEntries(g.fields.map((f) => [f.k, f.def]))]));

// Control requests. `out` is the kind of output, `loop` what is being controlled
const P = (k, u, min, max, tip) => ({k, u, min, max, tip});
const POS = P('Position', 'rotations', -50, 50, 'Where to go, in mechanism rotations.'),
  VEL = P('Velocity', 'rotations per second', -100, 100, 'How fast to turn.');
export const CONTROLS = [
  {name: 'DutyCycleOut', sum: 'Request a specified motor duty cycle.', out: 'V', main: P('Output', 'fractional', -1, 1, 'Share of battery voltage, from −1 to 1.')},
  {name: 'VoltageOut', sum: 'Request a specified voltage.', out: 'V', main: P('Output', 'V', -12, 12, 'Volts. Unlike duty cycle, it does not change as the battery sags.')},
  {name: 'TorqueCurrentFOC', sum: 'Request a specified motor current (field oriented control).', out: 'A', pro: true, main: P('Output', 'A', -120, 120, 'Amps of torque current.')},
  {name: 'PositionVoltage', sum: 'Request PID to target position with voltage feedforward.', out: 'V', loop: 'pos', main: POS},
  {name: 'PositionTorqueCurrentFOC', sum: 'Request PID to target position with torque current feedforward.', out: 'A', loop: 'pos', pro: true, main: POS},
  {name: 'VelocityVoltage', sum: 'Request PID to target velocity with voltage feedforward.', out: 'V', loop: 'vel', main: VEL},
  {name: 'VelocityTorqueCurrentFOC', sum: 'Request PID to target velocity with torque current feedforward.', out: 'A', loop: 'vel', pro: true, main: VEL},
  {name: 'MotionMagicVoltage', sum: 'Requests Motion Magic® to target a final position using a motion profile.', out: 'V', loop: 'mm', main: POS},
  {name: 'MotionMagicTorqueCurrentFOC', sum: 'Requests Motion Magic® to target a final position using a motion profile (torque current).', out: 'A', loop: 'mm', pro: true, main: POS},
  {name: 'MotionMagicVelocityVoltage', sum: 'Requests Motion Magic® to target a final velocity using a motion profile.', out: 'V', loop: 'mmv', main: VEL},
  {name: 'MotionMagicExpoVoltage', sum: 'Requests Motion Magic® to target a final position using an exponential motion profile.', out: 'V', loop: 'expo', main: POS},
  {name: 'Follower', sum: 'Follow the motor output of another Talon.', out: 'follow', main: P('LeaderID', 'CAN ID', 0, 62, 'The motor to copy.')},
  {name: 'MusicTone', sum: 'Plays a single tone at the user specified frequency.', out: 'tone', main: P('AudioFrequency', 'Hz', 0, 5000, 'Pitch of the tone.')},
  {name: 'NeutralOut', sum: 'Request neutral output of actuator. The applied brake type is determined by the NeutralMode configuration.', out: 'neutral'},
  {name: 'CoastOut', sum: 'Request coast neutral output of actuator. The bridge is disabled and the rotor is allowed to coast.', out: 'coast'},
  {name: 'StaticBrake', sum: 'Applies full neutral-brake by shorting motor leads together.', out: 'brake'},
];
export const TOGGLES = [
  ['EnableFOC', 'Field oriented control: about 15% more peak power. It only works with Phoenix Pro.'],
  ['OverrideBrakeDurNeutral', 'Brake at zero output, whatever NeutralMode says.'],
  ['LimitForwardMotion', 'Act as if the forward limit is closed.'],
  ['LimitReverseMotion', 'Act as if the reverse limit is closed.'],
  ['IgnoreHardwareLimits', 'Drive even if a limit switch is closed. Used for homing.'],
  ['IgnoreSoftwareLimits', 'Drive past the soft limits.'],
  ['UseTimesync', 'Apply requests at the same instant on every device. Needs Pro and a CANivore.'],
];

// Signals: [name, unit]. Entries with children open like a folder
const s = (name, u = '', kids) => ({name, u, kids});
const PID = (p, u) => [s(`${p}_Output`, u), s(`${p}_ProportionalOutput`, u), s(`${p}_IntegratedOutput`, u), s(`${p}_DerivativeOutput`, u), s(`${p}_FeedForward`, u)];
const FAULTS = ['Hardware', 'ProcTemp', 'DeviceTemp', 'Undervoltage', 'BootDuringEnable', 'UnlicensedFeatureInUse', 'BridgeBrownout', 'RemoteSensorReset', 'ForwardHardLimit', 'ReverseHardLimit', 'ForwardSoftLimit', 'ReverseSoftLimit', 'StatorCurrLimit', 'SupplyCurrLimit', 'FollowerMissingLeader'];
export const SIGNALS = {
  'Talon FX': [
    s('Acceleration', 'rotations per second²'),
    s('AppliedRotorPolarity'),
    s('BridgeOutput'),
    s('ClosedLoop', '', [s('ClosedLoopReference', 'rotations'), s('ClosedLoopReferenceSlope', 'rotations per second'), s('ClosedLoopError', 'rotations'), ...PID('PIDMotorVoltage', 'V')]),
    s('ConnectedMotor'),
    s('ControlMode'),
    s('DeviceEnable'),
    s('DeviceTemp', '°C'),
    s('DutyCycle', 'fractional'),
    s('Fault', '', FAULTS.map((f) => s(`Fault_${f}`))),
    s('ForwardLimit'),
    s('IsProLicensed'),
    s('MotionMagicAtTarget'),
    s('MotionMagicIsRunning'),
    s('MotorKT', 'Nm/A'),
    s('MotorKV', 'RPM/V'),
    s('MotorOutputStatus'),
    s('MotorStallCurrent', 'A'),
    s('MotorVoltage', 'V'),
    s('Position', 'rotations'),
    s('ProcessorTemp', '°C'),
    s('ReverseLimit'),
    s('RobotEnable'),
    s('RotorPosition', 'rotations'),
    s('RotorVelocity', 'rotations per second'),
    s('StatorCurrent', 'A'),
    s('StickyFault', '', FAULTS.map((f) => s(`StickyFault_${f}`))),
    s('SupplyCurrent', 'A'),
    s('SupplyVoltage', 'V'),
    s('TorqueCurrent', 'A'),
    s('Velocity', 'rotations per second'),
  ],
  CANcoder: [s('AbsolutePosition', 'rotations'), s('MagnetHealth'), s('Position', 'rotations'), s('SupplyVoltage', 'V'), s('Velocity', 'rotations per second')],
  'Pigeon 2': [s('AccelerationX', 'g'), s('AccelerationY', 'g'), s('AccelerationZ', 'g'), s('AngularVelocityZWorld', '°/s'), s('Pitch', '°'), s('Roll', '°'), s('SupplyVoltage', 'V'), s('Temperature', '°C'), s('Yaw', '°')],
  CANrange: [s('AmbientSignal'), s('Distance', 'm'), s('DistanceStdDev', 'm'), s('IsDetected'), s('SignalStrength'), s('SupplyVoltage', 'V')],
  CANdle: [s('DeviceTemp', '°C'), s('FiveVRailVoltage', 'V'), s('OutputCurrent', 'A'), s('SupplyVoltage', 'V')],
};
export {FAULTS};

// Talon FX status lights, from the Talon FX hardware reference
export const LED_CODES = {
  noCan: {a: 'red', b: 'red', alt: true, t: 0.3, text: 'Blinking alternating red: no valid CAN or PWM signal.'},
  noServer: {a: 'orange', b: 'orange', alt: true, t: 0.3, text: 'Blinking alternating orange: CAN is good, but Phoenix is not running on the robot controller.'},
  disabled: {a: 'orange', b: 'orange', t: 0.288, text: 'Blinking simultaneous orange: CAN is good and the device is disabled.'},
  neutral: {a: 'orange', b: 'orange', solid: true, text: 'Both solid orange: enabled with neutral output.'},
  forward: {a: 'green', b: 'green', rate: true, text: 'Blinking simultaneous green: driving forward. The faster the blink, the higher the duty cycle.'},
  reverse: {a: 'red', b: 'red', rate: true, text: 'Blinking simultaneous red: driving in reverse. The faster the blink, the higher the duty cycle.'},
  limit: {a: 'red', b: 'off', walk: true, t: 0.12, text: 'Offset alternating red and off: stopped by a limit. The pattern moves towards the limit that is closed.'},
  thermal: {a: 'orange', b: 'off', walk: true, t: 0.12, text: 'Offset orange and off: thermal cutoff. Let it cool.'},
  unlicensed: {a: 'red', b: 'green', swap: true, t: 0.25, text: 'Alternating red and green: a Pro-only request was sent, but the device is not licensed.'},
  boot: {a: 'green', b: 'off', boot: true, t: 0.2, text: 'One LED alternating green and orange: the device is in its bootloader.'},
  blink: {a: 'orange', b: 'orange', t: 0.05, text: 'Rapid flashing: someone pressed Blink in Tuner X.'},
  calOk: {a: 'green', b: 'green', t: 0.05, text: 'Rapid green: mount calibration finished.'},
  sensor: {a: 'green', b: 'green', t: 0.16, text: 'Rapid bright green: CAN is healthy and the sensor has a good reading.'},
};
export const YEAR = 27,
  LATEST = '27.0.0.0',
  TUNER = '2027.0.0.0';
export const FIRMWARE = {2027: ['27.0.0.0'], 2026: ['26.4.0.0', '26.3.0.0', '26.1.1.0'], 2025: ['25.4.0.0', '25.3.0.0', '25.1.0.0'], 2024: ['24.3.0.0', '24.1.0.0']};

// Modules in the swerve generator: steer ratio, then each drive ratio by the maker's name for it. From the makers' pages and the
// YAGSL reference table. CTRE's documentation shows only the WCP names, so how Tuner spells the SDS ones is a guess
export const MODULE_TYPES = {
  SDS_MK4: {steer: 12.8, drive: {L1: 8.1429, L2: 6.746, L3: 6.1224, L4: 5.1429}},
  SDS_MK4i: {steer: 21.4286, drive: {L1: 8.1429, L2: 6.746, L3: 6.1224}, pic: 'mk4i'},
  SDS_MK4n: {steer: 18.75, drive: {'L1+': 7.125, 'L2+': 5.9028, 'L3+': 5.3571}, pic: 'module'},
  SDS_MK5i: {steer: 26, drive: {R1: 7.03, R2: 6.03, R3: 5.27}, pic: 'mk5i'},
  SDS_MK5n: {steer: 26.0909, drive: {R1: 7.03, R2: 6.03, R3: 5.27}, pic: 'mk5n'},
  WCP_NonFlipped: {steer: 11.3143, drive: {'X1 10T': 7.8462, 'X1 11T': 7.1329, 'X1 12T': 6.5385, 'X2 10T': 6.5571, 'X2 11T': 5.961, 'X2 12T': 5.4643, 'X3 12T': 5.1429, 'X3 13T': 4.7473, 'X3 14T': 4.4082}},
  WCP_FlippedGear: {steer: 13.3714, drive: {'X1 10T': 8.1, 'X1 11T': 7.3636, 'X1 12T': 6.75, 'X2 10T': 6.72, 'X2 11T': 6.1091, 'X2 12T': 5.6, 'X3 10T': 5.5125, 'X3 11T': 5.0114, 'X3 12T': 4.5938}},
};
MODULE_TYPES.WCP_FlippedBelt = MODULE_TYPES.WCP_FlippedGear;
