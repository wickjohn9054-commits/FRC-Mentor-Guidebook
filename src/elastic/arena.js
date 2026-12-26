// Where things stand on the 2026 REBUILT field, in inches from its centre. Positions were read off the field picture that
// Elastic uses, and the main sizes follow the game manual. x runs from the red wall (-) to the blue wall (+).
export const IN = 39.3701;
export const HALF_L = 325.5,
  HALF_W = 158.85,
  HUB = 143.5,
  BUMP = {z0: 22, z1: 97, half: 22.2, top: 6.5};
export const BALL = 2.95;

// How high the ground is under a point, for robots that drive over the bumps
export function ground(x, z) {
  const dx = Math.abs(Math.abs(x) - HUB),
    az = Math.abs(z);
  return dx < BUMP.half && az > BUMP.z0 && az < BUMP.z1 ? (1 - dx / BUMP.half) * BUMP.top : 0;
}
// Solid things a robot cannot pass: [x, z, half length, half width]
export const SOLID = [];
for (const s of [-1, 1]) {
  SOLID.push([s * HUB, 0, 23.5, 23.5]);
  SOLID.push([s * 305, s * -12, 21, 19]);
  for (const k of [-1, 1]) SOLID.push([s * HUB, k * 102.7, 23.5, 5.6]);
}
