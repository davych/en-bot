// Columns of each local frame are right, up and forward in world space.
export const basis = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const scale = (v, s) => v.map(x => x * s);
export const unit = v => scale(v, 1 / (Math.hypot(...v) || 1));
const cross = ([x, y, z], [a, b, c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
const difference = (a, b) => a.map((value, i) => value - b[i]);

export function offset(origin, axes, x, y, z) {
  return origin.map((value, i) => value + x*axes[i] + y*axes[i+3] + z*axes[i+6]);
}

export class Mesh {
  // Interleaved positions, face normals, sRGB colors and emission.
  vertices = [];

  tri(a, b, c, color, glow = 0) {
    const n = unit(cross(difference(b, a), difference(c, a)));
    const r = (color >> 16) / 255, g = (color >> 8 & 255) / 255, blue = (color & 255) / 255;
    for (const p of [a, b, c]) this.vertices.push(...p, ...n, r, g, blue, glow);
  }

  quad(a, b, c, d, color, glow) {
    this.tri(a, b, c, color, glow);
    this.tri(c, d, a, color, glow);
  }

  block(center, axes, width, height, depth, color, glow) {
    const ends = [-1, 1].map(side => [[-1,-1], [1,-1], [1,1], [-1,1]].map(([x, y]) =>
      offset(center, axes, x * width / 2, y * height / 2, side * depth / 2)));
    for (const end of ends) this.quad(...end, color, glow);
    const [a, b] = ends;
    for (let i = 0; i < 4; i++) {
      const j = (i+1) % 4;
      this.quad(a[i], a[j], b[j], b[i], color, glow);
    }
  }

  box(x, y, z, width, height, depth, color, glow) {
    this.block([x, y, z], basis, width, height, depth, color, glow);
  }

  beam(a, b, width, color, glow) {
    const direction = difference(b, a);
    const along = unit(direction);
    const side = unit(cross(along, Math.abs(along[1]) > .99 ? [1,0,0] : [0,1,0]));
    const center = a.map((v, i) => (v + b[i]) / 2);
    this.block(center, [...side, ...cross(along, side), ...along], width, width, Math.hypot(...direction), color, glow);
  }

  tube(axis, x, y, z, length, radiusA, radiusB, sides, color, glow) {
    const axes = { x: [0,1,0, 0,0,1, 1,0,0], y: [0,0,1, 1,0,0, 0,1,0], z: basis }[axis];
    const a = offset([x,y,z], axes, 0, 0, -length/2);
    const b = offset([x,y,z], axes, 0, 0, length/2);
    const rim = (center, r, angle) => offset(center, axes, r*Math.cos(angle), r*Math.sin(angle), 0);
    let prevA = rim(a, radiusA, 0), prevB = rim(b, radiusB, 0);
    for (let i = 1; i <= sides; i++) {
      const angle = 2*Math.PI*i / sides;
      const nextA = rim(a, radiusA, angle), nextB = rim(b, radiusB, angle);
      if (radiusA) {
        this.tri(a, prevA, nextA, color, glow);
        this.tri(prevA, nextA, prevB, color, glow);
      }
      if (radiusB) {
        this.tri(b, prevB, nextB, color, glow);
        this.tri(prevB, nextB, nextA, color, glow);
      }
      prevA = nextA;
      prevB = nextB;
    }
  }
}
