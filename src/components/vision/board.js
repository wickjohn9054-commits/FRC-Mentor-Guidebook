// Geometry for the animated ChArUco board: a pinhole camera with lens distortion, drawn as SVG paths.
// The marker patterns are the first 32 of OpenCV's 4x4 dictionary, as on PhotonVision's 8x8 board.
const BITS = '1011010100110010 0000111110011010 0011001100101101 1001100101000110 0101010010011110 0111100111001101 1001111000101110 1100010011110010 1111111011011010 1100111101010110 1111100110010001 0001000110100111 0000111010110111 0010101000001111 0010010010110001 0010011000111110 0100011001100101 0110011000000000 0110110001011110 0111011010101111 1000011010001011 1011000000101011 1100110011010101 1101110110000010 1111111001000111 1001010001110001 1010110011100100 1010010101010100 0010000100100011 0011010001101111 0100010000010101 0101011110110010'.split(' ');
export const N = 8;

/** Projects camera-frame points to pixels. k1 is the barrel distortion (0 = a perfect lens). */
export function lens({cx, cy, f, k1 = -0.18}) {
  return ([x, y, z]) => {
    const a = x / z, b = y / z, s = 1 + k1 * Math.min(a * a + b * b, 1.8);
    return [cx + f * a * s, cy + f * b * s];
  };
}

/** Pose: board centre (x, y, z) in squares, tilts rx/ry and spin rz in degrees. */
function place({x = 0, y = 0, z = 16, rx = 0, ry = 0, rz = 0}) {
  const d = Math.PI / 180;
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(rx * d), Math.cos(rx * d), Math.sin(ry * d), Math.cos(ry * d), Math.sin(rz * d), Math.cos(rz * d)];
  return (u, v) => {
    const px = u - N / 2, py = v - N / 2;
    const x1 = cc * px - sc * py, y1 = sc * px + cc * py;
    const x2 = cb * x1, z2 = -sb * x1;
    return [x + x2, y + ca * y1 - sa * z2, z + sa * y1 + ca * z2];
  };
}

const quad = (P, u, v, w, h = w) => {
  const q = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]].map(([a, b]) => P(a, b));
  return `M${q.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')}Z`;
};

/** Returns SVG path strings for the paper, the black areas and the white marker bits, plus the 49 inner corners. */
export function boardPaths(pose, project) {
  const at = place(pose);
  const P = (u, v) => project(at(u, v));
  let black = '', white = '', id = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if ((r + c) % 2 === 0) {black += quad(P, c, r, 1); continue;}
      black += quad(P, c + 0.125, r + 0.125, 0.75);
      const bits = BITS[id++];
      for (let k = 0; k < 16; k++) if (bits[k] === '1') white += quad(P, c + 0.25 + 0.125 * (k % 4), r + 0.25 + 0.125 * Math.floor(k / 4), 0.128);
    }
  }
  const corners = [];
  for (let r = 1; r < N; r++) for (let c = 1; c < N; c++) corners.push(P(c, r));
  return {paper: quad(P, -0.45, -0.45, N + 0.9), black, white, corners};
}

/** The straight lines of a wall, bent by the lens. */
export function wallPaths(project, {step = 3, depth = 16, w = 18, h = 12} = {}) {
  const line = (f) => {
    const p = [];
    for (let s = -1; s <= 1.001; s += 0.1) p.push(project(f(s)).map((n) => n.toFixed(1)).join(' '));
    return `M${p.join('L')}`;
  };
  let d = '';
  for (let x = -w; x <= w; x += step) d += line((s) => [x, s * h, depth]);
  for (let y = -h; y <= h; y += step) d += line((s) => [s * w, y, depth]);
  return d;
}

export const inFrame = ([x, y], w, h, m = 3) => x > m && y > m && x < w - m && y < h - m;

/** Which cells of an nx × ny grid contain at least one corner. */
export function cellsOf(corners, w, h, nx = 8, ny = 5) {
  const s = new Set();
  corners.filter((c) => inFrame(c, w, h)).forEach(([x, y]) => s.add(Math.floor((y / h) * ny) * nx + Math.floor((x / w) * nx)));
  return [...s];
}
