import { skyVertex, skyFragment, objectVertex, objectFragment } from './shaders.js';
import { buildModels, drawWorld } from './world.js';

function program(gl, vertex, fragment, uniforms) {
  const id = gl.createProgram();
  if (!id) throw new Error('Could not allocate a WebGL program');
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Could not allocate a WebGL shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(id, 0, 'position');
  gl.bindAttribLocation(id, 1, 'normal');
  gl.bindAttribLocation(id, 2, 'paint');
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
  const locations = { id };
  for (const name of ['frame', 'eye', 'lens', 'shift', ...uniforms]) locations[name] = gl.getUniformLocation(id, name);
  return locations;
}

export function createRenderer(gl) {
  const sky = program(gl, skyVertex, skyFragment, ['time']);
  const objects = program(gl, objectVertex, objectFragment, ['origin', 'axes', 'effect', 'opacity']);
  const models = {};
  const stride = 10 * Float32Array.BYTES_PER_ELEMENT;
  buildModels((name, vertices) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    if (!vao || !buffer) throw new Error('Could not allocate a model buffer');
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
    models[name] = { vao, count: vertices.byteLength / stride };
  });
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function camera(program, view) {
    gl.useProgram(program.id);
    gl.uniformMatrix3fv(program.frame, false, view.frame);
    gl.uniform3fv(program.eye, view.eye);
    gl.uniform2fv(program.lens, view.lens);
    gl.uniform2fv(program.shift, view.shift);
  }

  let current;
  function prepare(view, time) {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(null);
    current = null;
    camera(sky, view);
    gl.uniform1f(sky.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    camera(objects, view);
  }

  const solid = [0,0,0,0];
  function draw(name, origin, axes, effect = solid, opacity = 1) {
    const model = models[name];
    if (model !== current) {
      current = model;
      gl.bindVertexArray(model.vao);
      if (name === 'sprite') {
        gl.enable(gl.BLEND);
        gl.depthMask(false);
      }
    }
    gl.uniform3fv(objects.origin, origin);
    gl.uniformMatrix3fv(objects.axes, false, axes);
    gl.uniform4fv(objects.effect, effect);
    gl.uniform1f(objects.opacity, opacity);
    gl.drawArrays(gl.TRIANGLES, 0, model.count);
  }

  return state => drawWorld(state, prepare, draw);
}
