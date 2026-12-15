import { offset, unit } from './geometry.js';

// Sample by rail distance so couplers stay together and wheels roll at a
// constant rate around bends. Consecutive samples are one unit apart.
const first = -56, last = 158;
const bend = distance => 4.6 * Math.sin(.085 * distance);
const line = [[first, 0, bend(first)]];
for (let i = first + 1; i <= last; i++) {
  const [x, , z] = line.at(-1);
  const nextZ = bend(i);
  line.push([x + Math.sqrt(1 - (nextZ - z) ** 2), 0, nextZ]);
}

function point(distance) {
  const index = Math.floor(distance) - first;
  const t = distance - Math.floor(distance);
  return line[index].map((value, i) => value + t * (line[index+1][i] - value));
}

export function track(distance, span = 1) {
  const a = point(distance - span/2), b = point(distance + span/2);
  const [x, , z] = unit([b[0]-a[0], 0, b[2]-a[2]]);
  return {
    center: [(a[0]+b[0])/2, 0, (a[2]+b[2])/2],
    axes: [x,0,z, 0,1,0, -z,0,x],
    angle: Math.atan2(z,x)
  };
}

export function buildBridge(mesh) {
  const navy = 0x101c36, steel = 0x38527a;
  for (let d = -48; d < 148; d += 2) {
    const { center, axes } = track(d, 2);
    const local = (...coords) => offset(center, axes, ...coords);
    mesh.block(local(0,-.48,0), axes, 2.14,.51,3.54, navy);
    for (const x of [-.66,0,.66]) mesh.block(local(x,-.19,0), axes, .25,.12,2.68, steel);
    for (const side of [-1,1]) {
      mesh.block(local(0,-.065,.86*side), axes, 2.1,.13,.12, 0x90a8c8);
      mesh.block(local(0,-.36,1.775*side), axes, 2.07,.055,.04, 0x47c5fa, 1);
      mesh.block(local(0,-.2,1.52*side), axes, .26,.09,.18, 0xbaf5ff, 1);
    }
    if (d % 8) continue;
    mesh.block(local(0,-4,0), axes, 1.05,6.8,2.74, navy);
    mesh.block(local(0,-1,0), axes, 1.72,.68,3.26, steel);
    for (const side of [-1,1]) {
      mesh.beam(local(.4,-3.3,side), local(3.4,-.7,side), .42, steel);
      mesh.beam(local(-.4,-3.3,side), local(-3.4,-.7,side), .42, steel);
      mesh.block(local(0,-3.2,1.38*side), axes, .12,3.4,.04, 0x255da6, 1);
    }
  }
}

export function buildSignal(mesh) {
  mesh.box(0,-.39,1.12, 1.26,.48,2.4,0x28405a);
  mesh.tube('y',0,1,0, 2.5,.34,.19,8,0x1e3257);
  for (const y of [.4,1.85,2.15]) mesh.tube('y',0,y,0,.11,.3,.3,8,0xffc45a,1);
  mesh.tube('y',0,2.35,0,.22,.25,.57,8,0x879cc5);
  mesh.tube('y',0,2.5,0,.1,.57,.57,8,0x77f6ff,1);
}

export function buildStar(mesh) {
  const tip = i => {
    const r = i % 2 ? .34 : .76;
    return [r * Math.sin(i*Math.PI/5), r * Math.cos(i*Math.PI/5), 0];
  };
  for (let i = 0; i < 10; i++) {
    for (const z of [-.24,.24]) mesh.tri([0,0,z],tip(i),tip(i+1),i%2 ? 0xffa32e : 0xfff6a5,.86);
  }
}
