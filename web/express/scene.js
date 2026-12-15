import { createRenderer } from './renderer.js';

const views = [
  { name: 'Follow', yaw: .7, pitch: .093 },
  { name: 'Side', yaw: .035, pitch: .16 },
  { name: 'Aerial', yaw: -.35, pitch: .54 }
];
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const ease = t => t*t*(3-2*t);
const mix = (from, to, t) => from + (to-from)*t;

export function openScene(root, progress, stops) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, depth: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return;
  const stage = root.querySelector('.express-scene');
  const orbit = root.querySelector('.express-orbit');
  const camera = root.querySelector('.express-camera');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const state = { progress, stops, time: 0, burst: 0, speed: 0, yaw: views[0].yaw, pitch: views[0].pitch };
  let render, observer, flight, pan, drag, framing;
  let activeView = 0, request = 0, idleAt = 0, previousTime = 0, visible = true, needsPaint = true;

  function dispose() {
    if (options.signal.aborted) return;
    listeners.abort();
    cancelAnimationFrame(request);
    observer?.disconnect();
    visibility?.disconnect();
    camera.hidden = true;
    root.classList.remove('has-3d');
    orbit.removeAttribute('tabindex');
    orbit.removeAttribute('role');
    orbit.removeAttribute('aria-label');
    orbit.replaceChildren();
    canvas.remove();
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  function resize() {
    const rect = stage.getBoundingClientRect(), box = orbit.getBoundingClientRect();
    if (!rect.width || !rect.height || !box.height || !box.width) return;
    // Limit the backing surface on Retina phones and large monitors.
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(1600000 / (rect.width*rect.height)));
    const width = Math.round(rect.width*ratio), height = Math.round(rect.height*ratio);
    const resized = canvas.width !== width || canvas.height !== height;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const next = {
      width: box.width / rect.width, height: box.height / rect.height, aspect: box.width / box.height,
      shift: [(box.left + box.right - 2*rect.left) / rect.width - 1, 1 - (box.top + box.bottom - 2*rect.top) / rect.height]
    };
    // Reframe gently as the answer replaces the clue, but fit a rotated phone immediately.
    if (state.viewport && !resized && !motion.matches) {
      framing = { start: performance.now(), from: state.viewport, to: next };
    } else {
      framing = null;
      state.viewport = next;
    }
    wake();
  }

  function update(now) {
    const elapsed = motion.matches ? 0 : clamp(now - previousTime, 0, 60);
    state.time += elapsed / 1000;
    previousTime = now;
    if (framing) {
      const { start, from, to } = framing;
      const t = motion.matches ? 1 : ease(clamp((now-start)/360, 0, 1));
      state.viewport = {
        width: mix(from.width, to.width, t), height: mix(from.height, to.height, t),
        aspect: mix(from.aspect, to.aspect, t),
        shift: from.shift.map((value, i) => mix(value, to.shift[i], t))
      };
      if (t === 1) framing = null;
    }
    if (flight) {
      const t = motion.matches ? 1 : clamp((now - flight.start) / flight.duration, 0, 1);
      state.progress = mix(flight.from, flight.to, ease(t));
      state.speed = 4*t*(1-t);
      state.burst = flight.star ? clamp((t-.58)/.42,0,1) : 0;
      if (t === 1) flight = null;
    }
    if (pan) {
      const t = motion.matches ? 1 : clamp((now - pan.start) / pan.duration, 0, 1);
      state.yaw = mix(pan.yaw, views[activeView].yaw, ease(t));
      state.pitch = mix(pan.pitch, views[activeView].pitch, ease(t));
      if (t === 1) pan = null;
    }
  }

  function paint(now) {
    request = 0;
    if (!state.viewport || !visible || document.hidden || options.signal.aborted) return;
    // Only camera and rail motion need full frame rate. Settle to a still
    // scene after a few seconds so reading an explanation costs no frames.
    if (needsPaint || flight || pan || framing || now - previousTime >= 40) {
      needsPaint = false;
      update(now);
      render(state);
    }
    if (!motion.matches && now < idleAt) request = requestAnimationFrame(paint);
  }

  function wake() {
    if (options.signal.aborted) return;
    idleAt = performance.now() + 3900;
    needsPaint = true;
    if (!request && visible && !document.hidden) request = requestAnimationFrame(paint);
  }

  function travel(next, count, star) {
    if (options.signal.aborted || (state.stops === count && (flight?.to ?? state.progress) === next)) return;
    state.stops = count;
    const duration = clamp(440 + (next-state.progress)*6000, 540, 1850);
    flight = { start: performance.now(), from: state.progress, to: next, duration, star };
    if (next === 0) {
      flight = null;
      state.progress = state.speed = state.burst = 0;
    }
    wake();
  }

  function labelCamera() {
    const name = views[activeView]?.name ?? 'Free';
    camera.querySelector('span').textContent = name;
    camera.title = name + ' view. Switch camera';
    camera.setAttribute('aria-label', camera.title);
  }

  function switchView() {
    activeView = (activeView + 1) % views.length;
    pan = { start: performance.now(), duration: 650, yaw: state.yaw, pitch: state.pitch };
    labelCamera();
    wake();
  }

  function rotate(yaw, pitch) {
    pan = null;
    if (activeView !== -1) {
      activeView = -1;
      labelCamera();
    }
    state.yaw = clamp(yaw, -.86, 1.31);
    state.pitch = clamp(pitch, .035, .82);
    wake();
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  try {
    render = createRenderer(gl);
    if (!motion.matches && progress === 0) {
      state.yaw = .31;
      state.pitch = .3;
      pan = { start: performance.now(), duration: 1450, yaw: state.yaw, pitch: state.pitch };
    }
    stage.append(canvas);
    camera.hidden = false;
    labelCamera();
    resize();
    if (state.viewport) render(state);
    if (gl.getError() !== gl.NO_ERROR) throw new Error('The 3D scene could not initialize');
    root.classList.add('has-3d');
    orbit.tabIndex = 0;
    orbit.setAttribute('role', 'group');
    orbit.setAttribute('aria-label', 'Drag or use arrow keys to orbit the train. Press Enter to change the camera.');
    orbit.innerHTML = '<span>Drag to orbit</span>';
    observer = new ResizeObserver(resize);
    observer.observe(stage);
    observer.observe(orbit);
    visibility.observe(stage);
    document.addEventListener('visibilitychange', wake, options);
    motion.addEventListener('change', wake, options);
    canvas.addEventListener('webglcontextlost', dispose, options);
    camera.addEventListener('click', switchView, options);
    orbit.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      orbit.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: state.yaw, pitch: state.pitch };
    }, options);
    orbit.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      rotate(drag.yaw + (drag.x - event.clientX)*.006, drag.pitch + (event.clientY - drag.y)*.004);
    }, options);
    orbit.addEventListener('lostpointercapture', () => { drag = null; }, options);
    orbit.addEventListener('keydown', event => {
      const direction = { ArrowRight: [.14,0], ArrowLeft: [-.14,0], ArrowUp: [0,.09], ArrowDown: [0,-.09] }[event.key];
      if (event.key === 'Enter') switchView();
      if (!direction) return;
      event.preventDefault();
      rotate(state.yaw + direction[0], state.pitch + direction[1]);
    }, options);
    return { travel, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
