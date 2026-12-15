// A ring of broken slopes joins the shoreline to a snowline or village plateau.
function terrain(mesh, summit, sample) {
  const ring = Array.from({ length: 14 }, (_, i) => {
    const angle = i * 2 * Math.PI / 14;
    return sample(Math.cos(angle), Math.sin(angle), i);
  });
  ring.forEach(({ base, rim, rock, snow }, i) => {
    const next = ring[(i + 1) % ring.length];
    mesh.tri(base, rim, next.base, rock);
    mesh.tri(next.base, rim, next.rim, next.rock);
    mesh.tri(rim, summit, next.rim, snow);
  });
}

function mountain(mesh, random, x, y, z, distant) {
  const width = 21 + random() * 12;
  const summit = [x + (random() - .5) * 10, y, z];
  const stone = distant ? [0x475186, 0x6883a7] : [0x283967, 0x46618d];
  const ice = distant ? [0x8099c6, 0xb4d3ed] : [0x6288b7, 0xbfeaf5];
  terrain(mesh, summit, (dx, dz, i) => {
    const radius = width * (.77 + random() * .3);
    const base = [x + dx * radius, -7, z + dz * radius * .48];
    const melt = .18 + (i % 2) * .14 + random() * .16;
    const rim = summit.map((value, axis) => value + melt * (base[axis] - value));
    rim[1] += random() * 1.6;
    const light = Number(dx + random() * .65 > .25);
    return { base, rim, rock: stone[light], snow: ice[light] };
  });
}

function spruce(mesh, x, y, z, height, distant) {
  mesh.tube('y', x, y + height * .26, z, height * .58, height * .22, 0, 5, 0x0f2946);
  mesh.tube('y', x, y + height * .56, z, height * .66, height * .18, 0, 5, 0x15425a);
  if (!distant) mesh.tube('y', x, y + height * .78, z, height * .44, height * .12, 0, 5, 0x296079);
}

function chalet(mesh, x, y, z, size, timber) {
  const point = (u, v, w) => [x + u * size, y + v * size, z + w * size];
  const amber = 0xffc16d;
  mesh.box(...point(0, .6, 0), 1.6 * size, 1.2 * size, 2 * size, timber);
  mesh.box(...point(.45, 2, -.44), .24 * size, size, .28 * size, 0x392939);
  mesh.box(...point(0, 1.58, 0), .25 * size, .3 * size, 2.04 * size, amber, 1);
  for (const side of [-1, 1]) {
    const roof = side > 0 ? 0xa9d9ee : 0x55749c;
    mesh.tri(point(-.8, 1.2, side), point(.8, 1.2, side), point(0, 2.4, side), timber);
    const front = point(side, .9, 1.2), back = point(side, .9, -1.2);
    mesh.tri(front, back, point(0, 2.4, 1.2), roof);
    mesh.tri(back, point(0, 2.4, -1.2), point(0, 2.4, 1.2), roof);
    mesh.box(...point(side * .39, .66, 0), .32 * size, .54 * size, 2.04 * size, 0xffda8b, 1);
    mesh.box(...point(0, .66, side * .47), 1.64 * size, .54 * size, .34 * size, amber, 1);
  }
}

function clockTower(mesh, x, y, z) {
  mesh.box(x, y + 2.1, z, 1.45, 4.2, 1.45, 0x778bb1);
  mesh.box(x, y + 4.2, z, 1.72, .22, 1.72, 0x9abedb);
  mesh.tube('y', x, y + 5.78, z, 3, 1.23, 0, 8, 0x203357);
  mesh.tube('y', x, y + 7.28, z, .42, .08, .04, 5, 0xffc263, 1);
  for (const axis of ['x', 'z']) mesh.tube(axis, x, y + 3.44, z, 1.5, .44, .44, 12, 0xffe3a7, 1);
  mesh.box(x, y + 3.59, z, .07, .33, 1.53, 0x172b46);
  mesh.box(x + .1, y + 3.44, z, .26, .07, 1.53, 0x172b46);
  mesh.box(x, y + 1.65, z, .42, .96, 1.5, 0xffb968, 1);
}

function island(mesh, random, x, y, z, width, depth, type) {
  const village = type === 'village' || type === 'church';
  const distant = type === 'foothill';
  const rise = village ? 0 : 1 + random() * 2;
  terrain(mesh, [x, y + rise, z], (dx, dz) => {
    const radius = .84 + random() * .16;
    const base = [x + dx * width * radius, -6.6, z + dz * depth * radius];
    const rim = [x + dx * width * .68, y, z + dz * depth * .68];
    const rock = dx > 0 ? 0x294767 : 0x1c3050;
    return { base, rim, rock, snow: distant ? 0x244363 : 0x7299ba };
  });
  for (let i = 0; i < 16; i++) {
    const angle = (i + random()) * Math.PI / 8;
    const radius = village ? .62 : .18 + random() * .45;
    const dz = Math.sin(angle);
    if (village && dz > .4) continue;
    const ground = y + rise * (1 - radius / .66);
    spruce(mesh, x + Math.cos(angle) * width * radius, ground, z + dz * depth * radius, 1.7 + random() * 3.6, distant);
  }
  if (!village) return;
  if (type === 'church') clockTower(mesh, x - 1.7, y, z - 1.8);
  for (const [u, v] of [[-5, 0], [-2.5, 2], [1, 1.6], [2, -1.8], [5, .2]]) {
    chalet(mesh, x + u, y, z + v, .72 + random() * .55, random() < .5 ? 0x4b3950 : 0x694650);
  }
}

export function buildValley(mesh) {
  let seed = 7216;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  for (let x = -220; x <= 300; x += 19) {
    mountain(mesh, random, x, 12 + random() * 6, -90 + random() * 12, true);
    mountain(mesh, random, x + 9, 8 + random() * 6, -63 + random() * 15, false);
  }
  for (let x = -133; x <= 198; x += 27) {
    island(mesh, random, x, -2 + random() * 4, -43, 22, 11, 'foothill');
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 40 - 64;
    island(mesh, random, x, -1 + random(), -25 - random() * 5, 13, 9, i % 2 ? 'church' : 'village');
    island(mesh, random, x + 20, -5 + random() * 2, -18, 9, 5, 'grove');
  }
}
