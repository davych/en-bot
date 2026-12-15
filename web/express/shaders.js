const camera = `#version 300 es
precision highp float;
uniform mat3 frame;
uniform vec2 lens;
uniform vec2 shift;
uniform vec3 eye;
`;

export const skyVertex = camera + `
out vec3 ray;
void main() {
  vec2 xy = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  ray = frame * vec3((xy - shift) / lens, -1.);
  gl_Position = vec4(xy, 0., 1.);
}`;

// The sky and lake share one ray per pixel. Water writes depth so the piers
// and hills meet the surface even when the camera turns to face the bridge.
export const skyFragment = camera + `
uniform float time;
in vec3 ray;
out vec4 pixel;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}

vec3 sky(vec2 uv) {
  float h = uv.y;
  vec3 col = mix(vec3(.48,.33,.72), vec3(.075,.118,.365), smoothstep(-.02,.12,h));
  col = mix(col, vec3(.018,.025,.136), smoothstep(.07,.34,h));
  float u = uv.x + .07*sin(4.*uv.x + time*.2);
  float fold = h - .144 - .066*sin(7.*u) - .028*sin(15.*u - .5);
  float curtain = smoothstep(-.017,.018,fold)*exp(-max(0.,fold)*12.);
  float band = .7 + .16*sin(109.*u) + .12*sin(56.*u) + .05*sin(520.*u);
  col += mix(vec3(.075,.88,.76), vec3(.47,.14,.93), smoothstep(-.025,.085,fold)) *
    curtain * band * (.46+.26*cos(9.*u)) + .035*exp(-abs(fold)*16.);

  vec2 cell = uv*vec2(75.,68.);
  float seed = hash(floor(cell));
  vec2 d = fract(cell) - .15 - .7*vec2(seed, fract(seed*159.));
  float star = max(0.,1.-length(d)*mix(19.,6.,seed));
  col += vec3(.76,.9,1.)*star*seed*(.85+.15*sin(seed*30.+time*2.));

  // A tilted ring crosses in front of the planet on its near side.
  vec2 p = (uv - vec2(-.255,.165))/.051;
  float r = length(p);
  col += vec3(.25,.34,.64)*exp(-r*1.4);
  vec2 q = mat2(.949,.315,-.315,.949)*p;
  float orbit = length(q*vec2(1.,4.7));
  float ring = smoothstep(1.27,1.36,orbit)*(1.-smoothstep(1.84,1.92,orbit));
  vec3 planet = mix(vec3(.33,.38,.82), vec3(.98,.94,.84),
    smoothstep(-.95,.7, -.6*p.x+.52*p.y + .44*sqrt(max(0.,1.-r*r))+.04*sin(q.y*18.)));
  col = mix(col, planet, 1.-smoothstep(.973,1.01,r));
  if (q.y < 0. || r > .99) col = mix(col, vec3(.79,.88,1.), ring*(.53+.25*sin(32.*orbit)));
  return col;
}

void main() {
  vec3 dir = normalize(ray);
  float azimuth = atan(dir.x,-dir.z);
  float depth = (eye.y+6.) / max(.0001,-ray.y);
  vec3 color;
  if (depth < 250.) {
    vec2 point = eye.xz + ray.xz*depth;
    float ripple = hash(floor(vec2(azimuth*21.+sin(point.y*15.), length(point-eye.xz)*6.+time*.7)));
    float reflection = exp(-abs(azimuth+.255)*9.) * ripple;
    color = mix(vec3(.024,.085,.215), vec3(.19,.43,.72), exp(dir.y*3.5));
    color += vec3(.23,.42,.58) * (reflection*.57 + ripple*.09);
    color = mix(color,vec3(.28,.30,.58),smoothstep(88.,235.,depth));
    gl_FragDepth = 1.0005 - .18/depth;
  } else {
    color = sky(vec2(azimuth,dir.y));
    gl_FragDepth = 1.;
  }
  pixel = vec4(color,1.);
}`;

export const objectVertex = camera + `
in vec3 position;
in vec3 normal;
in vec4 paint;
uniform mat3 axes;
uniform vec3 origin;
uniform vec4 effect;
out vec3 rgb;
out vec2 uv;

void main() {
  vec3 relative = axes*position + origin - eye;
  vec3 view = relative * frame;
  gl_Position = vec4(view.xy*lens - shift*view.z, -view.z*1.001-.36, -view.z);
  uv = position.xy;
  if (effect.a > 0.) {
    rgb = effect.rgb;
    return;
  }
  vec3 n = normalize(axes*normal);
  vec3 v = normalize(-relative);
  if (dot(n,v)<0.) n = -n;
  vec3 key = normalize(vec3(.63,.79,.23));
  float diffuse = max(dot(n,key),0.);
  float rim = pow(1.-clamp(dot(n,v),0.,1.), 3.);
  float specular = pow(max(0.,dot(n,normalize(key+v))), 27.);
  vec3 light = vec3(.43,.48,.68) + diffuse*vec3(.67,.61,.49) + n.y*.12;
  vec3 shaded = paint.rgb * light * mix(vec3(1.),vec3(.51,.65,.82), smoothstep(16.,52.,length(relative))) + vec3(.07,.19,.28)*rim + specular*vec3(.19,.16,.12);
  vec3 color = mix(shaded, paint.rgb, paint.a);
  float fog = smoothstep(16.,135.,length(relative));
  rgb = mix(color,vec3(.165,.21,.53),fog*.93);
}`;

export const objectFragment = `#version 300 es
precision highp float;
in vec3 rgb;
in vec2 uv;
uniform vec4 effect;
uniform float opacity;
out vec4 pixel;
void main() {
  // Opaque geometry, then premultiplied steam and additive halos.
  if (effect.a == 0.) {
    pixel = vec4(rgb,1.);
    return;
  }
  float r = length(uv);
  if (effect.a == 2.) {
    float a = (1.-smoothstep(.2,1.,r))*.32*opacity;
    pixel = vec4(rgb*a,a);
  } else if (effect.a == 4.) {
    float along = .5 + .5*uv.x;
    float cone = 1.-smoothstep(0.,.18+.82*along,abs(uv.y));
    pixel = vec4(rgb * cone * .48 * (1.-along)*(1.-along),0.);
  } else {
    float glow = pow(max(0.,1.-r),3.);
    if (effect.a == 3.) {
      vec2 streak = exp(-abs(uv)*vec2(5.,48.));
      glow += streak.x*streak.y;
    }
    pixel = vec4(rgb * glow * opacity,0.);
  }
}`;
