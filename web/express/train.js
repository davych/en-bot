const navy = 0x112340, steel = 0x476689, silver = 0xbad4df;
const enamel = 0x156379, teal = 0x2693a0, copper = 0xce7134, brass = 0xffbf61;
const red = 0xe24432, amber = 0xffbd59, ice = 0x82f3ff;

function buildRoof(mesh, x, y, length) {
  mesh.box(x, y, 0, length, .12, 2.38, navy);
  mesh.box(x, y + .09, 0, length - .08, .08, 2.12, teal);
  mesh.box(x, y + .17, 0, length - .24, .12, 1.78, steel);
  mesh.box(x, y + .24, 0, length - .48, .08, 1.12, navy);
}

export function buildEngine(mesh) {
  // The inset chassis leaves room for the driving wheels under the running boards.
  mesh.box(-.12, 1, 0, 6.04, .64, 1.32, navy);
  mesh.box(-.15, 1.46, 0, 6.04, .15, 2.34, steel);
  mesh.box(-.15, 1.49, 0, 6.08, .045, 2.38, brass);
  mesh.box(-3.17, .74, 0, .46, .17, .42, steel);
  mesh.box(-2.17, 2.36, 0, 1.88, 1.68, 2.04, enamel);
  buildRoof(mesh, -2.17, 3.23, 2.26);
  for (const side of [-1, 1]) {
    mesh.box(-2.17, 1.89, side * 1.03, 1.81, .51, .06, navy);
    mesh.box(-2.17, 2.19, side * 1.04, 1.96, .07, .11, brass);
    mesh.box(-2.17, 1.89, side * 1.07, 1.7, .045, .04, ice, 1);
    mesh.tube('z', -2.17, 1.89, side * 1.1, .07, .22, .22, 8, brass);
    mesh.tube('z', -2.17, 1.89, side * 1.14, .03, .14, .14, 8, copper);
    for (const x of [-2.53, -1.79]) {
      mesh.box(x, 2.62, side * 1.02, .68, .83, .06, navy);
      mesh.box(x, 2.62, side * 1.05, .55, .68, .02, amber, 1);
      mesh.box(x, 2.78, side * 1.07, .57, .045, .04, copper);
    }
    mesh.box(-1.22, 2.72, side * .72, .06, .58, .38, amber, 1);
    mesh.box(-3.11, 2.62, side * .48, .04, .68, .7, amber, 1);
    mesh.box(-3.04, 2.38, side * 1.04, .07, 1.56, .07, copper);
  }

  // Banded pressure vessel, smokebox and concentric headlamp bezel.
  mesh.tube('x', .57, 2.08, 0, 3.68, .8, .8, 16, enamel);
  for (const x of [-1.04, -.08, .94, 1.71]) {
    mesh.tube('x', x, 2.08, 0, .085, .823, .823, 16, copper);
  }
  mesh.tube('x', 2.54, 2.08, 0, .58, .835, .835, 16, navy);
  mesh.tube('x', 2.86, 2.08, 0, .12, .85, .78, 16, brass);
  mesh.tube('x', 2.96, 2.08, 0, .13, .74, .63, 16, steel);
  mesh.tube('x', 3.04, 2.08, 0, .1, .45, .39, 12, copper);
  mesh.tube('x', 3.1, 2.08, 0, .08, .38, .34, 12, brass);
  mesh.tube('x', 3.15, 2.08, 0, .04, .3, .3, 12, 0xfff4cf, 1);
  for (let bolt = 0; bolt < 8; bolt++) {
    const angle = bolt * Math.PI / 4;
    mesh.box(3.04, 2.08 + .54 * Math.cos(angle), .54 * Math.sin(angle), .05, .07, .07, brass);
  }

  // Flared stack, steam dome and whistle.
  mesh.tube('y', 2.04, 3, 0, .42, .34, .2, 12, navy);
  mesh.tube('y', 2.04, 3.16, 0, .09, .25, .25, 12, brass);
  mesh.tube('y', 2.04, 3.4, 0, .41, .2, .35, 12, steel);
  mesh.tube('y', 2.04, 3.63, 0, .12, .38, .38, 12, copper);
  mesh.tube('y', 2.04, 3.69, 0, .02, .3, .3, 12, navy);
  mesh.tube('y', -.54, 3, 0, .47, .33, .31, 12, teal);
  mesh.tube('y', -.54, 3.24, 0, .14, .32, .19, 12, brass);
  mesh.tube('y', .54, 3.04, 0, .44, .08, .08, 8, copper);
  mesh.tube('y', .54, 3.27, 0, .11, .09, .16, 8, brass);

  mesh.box(2.96, 1.13, 0, .26, .44, 2.34, red);
  mesh.box(3.32, .29, 0, .14, .14, 2.36, navy);
  for (let bar = -4; bar <= 4; bar++) {
    mesh.beam([3.02, .98, bar * .24], [3.32, .28, bar * .28], .09, steel);
  }
  for (const side of [-1, 1]) {
    mesh.box(.65, 2.06, side * .826, 3.77, .055, .045, ice, 1);
    mesh.tube('x', .72, 1.72, side * .89, 3.95, .065, .065, 8, copper);
    for (const x of [-.08, 1.71, 2.64]) mesh.box(x, 1.72, side * .79, .08, .1, .29, brass);
    mesh.tube('x', 3.1, 1.25, side * .94, .1, .15, .15, 8, navy);
    mesh.tube('x', 3.15, 1.25, side * .94, .02, .1, .1, 8, amber, 1);
    mesh.tube('x', 1.74, 1.13, side * .98, .89, .18, .18, 10, steel);
    mesh.tube('x', 2.17, 1.13, side * .98, .1, .2, .2, 10, copper);
    mesh.box(-.78, .68, side * 1.08, 3.02, .12, .09, silver);
    mesh.beam([.67, .68, side * 1.09], [1.43, 1.13, side * 1.09], .11, brass);
    for (const x of [-2.23, -.78, .67]) {
      mesh.tube('z', x, .68, side * 1.13, .08, .14, .14, 8, copper);
    }
  }
}

export function buildCoach(mesh) {
  mesh.box(0, .75, 0, 6.8, .18, .4, steel);
  mesh.box(0, 1.02, 0, 6.26, .18, 2.18, navy);
  mesh.box(0, 1.86, 0, 6.02, 1.62, 2.1, enamel);
  mesh.box(0, 1.12, 0, 6.11, .08, 2.2, copper);
  mesh.box(0, 1.63, 0, 6.13, .08, 2.22, brass);
  mesh.box(0, 2.6, 0, 6.13, .05, 2.22, brass);
  buildRoof(mesh, 0, 2.71, 6.4);
  for (const side of [-1, 1]) {
    mesh.box(side * 1.84, .64, 0, 2.12, .45, 1.38, steel);
    mesh.box(side * 3.04, 1.84, 0, .08, 1.61, .85, navy);
    mesh.box(side * 3.09, 2.11, 0, .03, .64, .58, amber, 1);
    mesh.box(0, 1.37, side * 1.06, 5.94, .05, .04, ice, 1);
    for (const x of [-2.9, 2.9]) mesh.box(x, 1.88, side * 1.07, .08, 1.44, .06, copper);
    for (const x of [-2.25, -1.35, -.45, .45, 1.35, 2.25]) {
      mesh.box(x, 2.11, side * 1.05, .85, .87, .06, navy);
      mesh.box(x, 2.11, side * 1.09, .7, .72, .02, amber, 1);
      mesh.box(x, 2.29, side * 1.11, .73, .035, .04, copper);
    }
  }
}

export function buildWheel(mesh) {
  mesh.tube('z', 0, 0, 0, .24, 1, 1, 16, steel);
  mesh.tube('z', 0, 0, 0, .27, .91, .91, 16, red);
  mesh.tube('z', 0, 0, 0, .32, .29, .29, 8, brass);
  mesh.tube('z', 0, 0, 0, .35, .16, .16, 6, navy);
  mesh.tube('z', 0, -.53, 0, .33, .13, .13, 6, silver);
  // Recesses drawn on both faces leave tapered vermilion spokes between them.
  for (const z of [-.145, .145]) {
    const point = (angle, r) => [r * Math.cos(angle), r * Math.sin(angle), z];
    for (let i = 0; i < 10; i++) {
      const angle = (i + .5) * Math.PI / 5;
      mesh.tri(point(angle, .23), point(angle - .23, .77), point(angle + .23, .77), navy);
    }
  }
}
