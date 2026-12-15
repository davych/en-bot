import { Mesh, basis, offset, scale } from './geometry.js';
import { buildEngine, buildCoach, buildWheel } from './train.js';
import { buildBridge, buildSignal, buildStar, track } from './railway.js';
import { buildValley } from './valley.js';

const routeLength = 100;
const origin = [0,0,0];

function buildLandscape(mesh) {
  buildValley(mesh);
  buildBridge(mesh);
}

function buildSprite(mesh) {
  mesh.quad([-1,-1,0], [1,-1,0], [1,1,0], [-1,1,0], 0xffffff);
}

// Reuse one set of geometry across all stops, coaches, wheels and light sources.
export function buildModels(upload) {
  const models = { landscape: buildLandscape, engine: buildEngine, coach: buildCoach, wheel: buildWheel,
    signal: buildSignal, star: buildStar, sprite: buildSprite };
  for (const [name, build] of Object.entries(models)) {
    const mesh = new Mesh();
    build(mesh);
    upload(name, new Float32Array(mesh.vertices));
  }
}

function camera(engine, { aspect, width, height, shift }, yaw, pitch) {
  const angle = yaw - engine.angle*.72;
  const c = Math.cos(angle), s = Math.sin(angle), cos = Math.cos(pitch), sin = Math.sin(pitch);
  const frame = [c,0,-s, -s*sin,cos,-c*sin, s*cos,sin,c*cos];
  const target = offset(engine.center,engine.axes,-1.6,2.27,0);
  const radius = 11.8 * Math.max(1, 2.21 / aspect);
  const eye = offset(target,frame,0,0,radius);
  // Project into the unobstructed part of the play field. The same camera
  // continues rendering the landscape behind the translucent controls.
  const zoom = 2.6;
  return { eye, frame, lens: [zoom * width / aspect, zoom * height], shift };
}

function drawWheels(draw, car, distance, engine) {
  const wheels = engine ? [-2.23,-.78,.67,2.18] : [-2.38,-1.31,1.31,2.38];
  const [x, , z] = car.axes;
  for (const position of wheels) {
    const radius = engine && position < 2 ? .68 : .46;
    const c = Math.cos(-distance/radius), s = Math.sin(-distance/radius);
    const rotation = scale([x*c,s,z*c, -x*s,c,-z*s, -z,0,x], radius);
    for (const side of [-.86,.86]) draw('wheel', offset(car.center,car.axes,position,radius,side), rotation);
  }
}

function drawSignals(draw, lights, stops, distance, time) {
  for (let i = 1; i <= stops; i++) {
    const station = routeLength*i/stops;
    if (Math.abs(station-distance) > 36) continue;
    const rail = track(station + 4.4);
    const base = offset(rail.center,rail.axes,0,0,-2.56);
    draw('signal', base, rail.axes);
    const angle = .36 + .46*Math.sin(time*1.8);
    const c = Math.cos(angle), s = Math.sin(angle);
    const star = offset(base,basis,0,3.58+.1*Math.sin(time*2.6),0);
    draw('star', star, [c,0,-s, 0,1,0, s,0,c]);
    lights.push([star, 2.9, [1,.53,.12]], [offset(base,basis,0,2.54,0), 1.3, [.07,.6,1]]);
  }
}

function exhaust(sprite, engine, time, speed) {
  for (let i = 0; i < 10; i++) {
    const t = (time*.48 + i/10) % 1;
    const x = 2.04 - t*t*(5 + speed*4);
    const p = offset(engine.center,engine.axes,x,3.7 + t*2.25,Math.sin(18*t)*.11);
    sprite(p, .23 + .89*t, [.66,.8,1], 2, 1-t*t);
    if (speed > 0) {
      const ember = offset(engine.center, engine.axes, 2.04 - t*7, 3.7 + t*(1.7 + Math.sin(i*8)), Math.cos(i)*t);
      sprite(ember, .12, [1,.58,.15], 3, speed*(1-t));
    }
  }
}

function sparks(sprite, engine, burst) {
  if (burst <= 0 || burst >= 1) return;
  for (let i = 0; i < 28; i++) {
    const angle = i*2.4, radius = 4.2*burst*(.48 + .12*(i%5));
    const p = offset(engine.center, engine.axes, 2.3 + radius*Math.cos(angle),
      1.3 + radius*Math.sin(angle) + 3.5*burst*(1-burst), 1.3 + (i%3)*burst);
    sprite(p, .08 + .14*(1-burst), [1.4,.94,.42], 3, 1-burst);
  }
}

export function drawWorld({ viewport, progress, stops, yaw, pitch, time, speed, burst }, prepare, draw) {
  const distance = routeLength*progress;
  const engine = track(distance, 4.41);
  const view = camera(engine,viewport,yaw,pitch);
  prepare(view, time);
  draw('landscape',origin,basis);
  const lights = [];
  drawSignals(draw,lights,stops,distance,time);
  for (let i = 0; i < 3; i++) {
    const car = i ? track(distance - i*6.8, 4.76) : engine;
    draw(i ? 'coach' : 'engine',car.center,car.axes);
    drawWheels(draw, car, distance, !i);
    const windows = i ? [-2.25,-1.35,-.45,.45,1.35,2.25] : [-2.53,-1.79];
    for (const x of windows) {
      lights.push([offset(car.center,car.axes,x,i ? 2.11 : 2.62,1.18), 1.17, [.43,.19,.035]]);
    }
  }
  const front = (...xyz) => offset(engine.center,engine.axes,...xyz);
  lights.push([front(3.24,2.08,0), 2.25, [1.5,.91,.25], 3]);
  for (const side of [-1,1]) lights.push([front(3.23,1.25,.94*side), .76, [1,.45,.11]]);
  const sprite = (p, radius, color, kind = 1, opacity = 1) =>
    draw('sprite', p, scale(view.frame,radius), [...color,kind], opacity);
  exhaust(sprite,engine,time,speed);
  const [x, , z] = engine.axes;
  draw('sprite', front(5.66,2.08,0), [2.48*x,0,2.48*z, 0,1.48,0, -z,0,x], [1,.74,.33,4]);
  for (const light of lights) sprite(...light);
  sparks(sprite,engine,burst);
}
