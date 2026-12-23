/* ============================================================================
   Escena 3D de "Del oro a la joya" — shader WebGL2 propio (sin librerías).

   Dibuja con ray marching: oro pulido con reflejos de estudio, hierro del
   crisol, acero del molde, corcho del pedestal y el metal fundido como luz
   emisiva. Cámara ortográfica inclinada 14°, sombras suaves y oclusión
   ambiental. Si el navegador no tiene WebGL2, `crearEscenaGL` devuelve null y
   el componente usa la versión 2D.
   ========================================================================== */

export interface PepitaGL { x: number; y: number; z: number; r: number; ang: number; eros: number; sem: number }

export interface ParamsGL {
  tiempo: number;
  oscuro: number;
  /** Centro del escenario (px del buffer, origen arriba‑izquierda) y px por unidad. */
  vista: [number, number, number];
  pepitas: PepitaGL[];
  crisol: { px: number; py: number; pz: number; incl: number; nivelY: number; fusion: number; grano: number; vis: number };
  molde: { x: number; y: number; z: number; calor: number; vis: number };
  anillo: { x: number; y: number; z: number; calor: number; m: number[]; vis: number };
  pedestal: { x: number; y: number; z: number; vis: number };
  luces: { x: number; y: number; z: number; i: number }[];
}

export interface EscenaGL {
  render(p: ParamsGL): void;
  resize(w: number, h: number): void;
  destruir(): void;
}

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;

uniform vec2  uRes;
uniform vec3  uView;
uniform float uTime;
uniform float uDark;
uniform vec4  uNug[6];
uniform vec4  uNugP[6];
uniform vec4  uCru;
uniform vec4  uCruS;
uniform vec4  uMol;
uniform vec4  uRing;
uniform mat3  uRingM;
uniform vec4  uPed;
uniform vec4  uLuz[3];
uniform vec4  uVis;

const float FLOOR_Y = -0.765;
const float SP = 0.24192;
const float CP = 0.97030;
const vec3  GOLD = vec3(0.96, 0.69, 0.26);
const vec3  KEYC = vec3(1.0, 0.95, 0.86);
const vec3  LDIR = vec3(-0.4, 0.78, 0.48);

/* ───────── ruido ───────── */
float hash13(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
                 mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
                 mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){
  float a = 0.5; float s = 0.0;
  for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s / 0.875;
}

mat3 rotAxis(vec3 ax, float a){
  ax = normalize(ax);
  float s = sin(a); float c = cos(a); float oc = 1.0 - c;
  return mat3(oc*ax.x*ax.x + c,       oc*ax.x*ax.y + ax.z*s, oc*ax.z*ax.x - ax.y*s,
              oc*ax.x*ax.y - ax.z*s,  oc*ax.y*ax.y + c,      oc*ax.y*ax.z + ax.x*s,
              oc*ax.z*ax.x + ax.y*s,  oc*ax.y*ax.z - ax.x*s, oc*ax.z*ax.z + c);
}

float smin(float a, float b, float k){
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float sdBox(vec3 p, vec3 b){ vec3 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
float sdRoundBox(vec3 p, vec3 b, float r){ return sdBox(p, b - r) - r; }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){
  vec3 pa = p - a; vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

/* ───────── objetos ───────── */

float sdNugget(vec3 p, vec4 n, vec4 np){
  vec3 q = (p - n.xyz) * rotAxis(vec3(0.4, 1.0, 0.25), np.x);
  float r = n.w;
  vec3 qn = q / r;
  float disp = (fbm(qn * 1.9 + np.z) - 0.5) * 0.95 + (vnoise(qn * 5.5 + np.z * 1.7) - 0.5) * 0.16;
  float d = (length(qn * vec3(1.0, 1.12, 1.0)) - 0.82 + disp) * r * 0.72;
  float th = mix(-0.25, 1.05, np.y);
  float e2 = fbm(qn * 3.2 + np.z + 7.0);
  return max(d, (th - e2) * r * 0.45);
}

vec3 cruLocal(vec3 p){
  vec3 q = p - uCru.xyz;
  float c = cos(uCru.w); float s = sin(uCru.w);
  return vec3(c * q.x - s * q.y + 0.5, s * q.x + c * q.y, q.z);
}
float sdBowl(vec3 l){
  float r = length(l);
  float shell = max(max(r - 0.5, -(r - 0.452)), l.y);
  float rim = sdTorus(l, vec2(0.476, 0.026));
  float spout = sdCapsule(vec3(l.x, l.y, l.z * 1.3), vec3(0.45, 0.0, 0.0), vec3(0.56, -0.012, 0.0), 0.05) * 0.7;
  float handle = sdCapsule(vec3(l.x, l.y, l.z * 1.5), vec3(0.40, -0.2, 0.0), vec3(0.84, -0.185, 0.0), 0.04) * 0.66;
  return min(min(shell, rim), min(spout, handle));
}
float sdLiquid(vec3 l, vec3 p){
  float inner = length(l) - 0.455;
  float bump = (fbm(l * 9.0) - 0.5) * 0.05 * (1.0 - uCruS.y);
  return max(inner, p.y - uCruS.x - bump);
}

float sdMold(vec3 p){
  vec3 q = p - uMol.xyz;
  float cyl = max(length(q.xz) - 0.17, abs(q.y + 0.17) - 0.17);
  cyl -= 0.004;
  float hole = max(length(q.xz) - 0.085, q.y + 0.09);
  cyl = max(cyl, -hole);
  float slit = sdBox(q - vec3(0.0, -0.17, 0.17), vec3(0.022, 0.1, 0.05));
  cyl = max(cyl, -slit);
  float plate = sdRoundBox(q - vec3(0.0, -0.375, 0.0), vec3(0.32, 0.0325, 0.2), 0.01);
  return min(cyl, plate);
}

float sdPed(vec3 p){
  vec3 q = p - uPed.xyz;
  vec2 d = vec2(length(q.xz) - 0.29, abs(q.y + 0.34) - 0.34);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - 0.011;
}

float sdRing(vec3 p){
  vec3 q = uRingM * (p - uRing.xyz);
  const float R = 0.25; const float MIT = 0.085; const float G = 0.034;
  vec2 c = vec2(length(q.xy) - (R - G * 0.5), q.z);
  vec2 dd = abs(c) - vec2(G * 0.5, MIT) + 0.012;
  float band = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.012;
  vec3 s = q - vec3(0.0, R + 0.012, 0.0);
  vec2 e = vec2(0.15, 0.115);
  float de = (length(s.xz / e) - 1.0) * min(e.x, e.y);
  vec2 w = vec2(de, abs(s.y) - 0.03);
  float plate = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.009;
  return smin(band, plate, 0.035);
}

float gBM = 1.0;

vec2 mapObj(vec3 p){
  vec2 res = vec2(1.0e5, -1.0);
  for (int i = 0; i < 6; i++){
    if (uNug[i].w > 0.001){
      float bd = length(p - uNug[i].xyz) - uNug[i].w * 1.3;
      float d = bd > 0.12 ? bd * gBM : sdNugget(p, uNug[i], uNugP[i]);
      if (d < res.x) res = vec2(d, 1.0);
    }
  }
  if (uCruS.w > 0.5){
    vec3 l = cruLocal(p);
    float bd = length(l - vec3(0.2, -0.1, 0.0)) - 0.95;
    if (bd > 0.12){ if (bd * gBM < res.x) res = vec2(bd * gBM, 2.0); }
    else {
      float d = sdBowl(l);
      if (d < res.x) res = vec2(d, 2.0);
      float dl = sdLiquid(l, p);
      if (dl < res.x) res = vec2(dl, 3.0);
    }
  }
  if (uVis.x > 0.5){
    float bd = length(p - uMol.xyz - vec3(0.0, -0.2, 0.0)) - 0.5;
    float d = bd > 0.12 ? bd * gBM : sdMold(p);
    if (d < res.x) res = vec2(d, 4.0);
  }
  if (uVis.z > 0.5){
    float bd = length(p - uPed.xyz - vec3(0.0, -0.3, 0.0)) - 0.62;
    float d = bd > 0.12 ? bd * gBM : sdPed(p);
    if (d < res.x) res = vec2(d, 6.0);
  }
  if (uVis.y > 0.5){
    float bd = length(p - uRing.xyz) - 0.42;
    float d = bd > 0.12 ? bd * gBM : sdRing(p);
    if (d < res.x) res = vec2(d, 7.0);
  }
  return res;
}

vec3 calcNormal(vec3 p){
  vec2 e = vec2(0.0006, -0.0006);
  return normalize(e.xyy * mapObj(p + e.xyy).x + e.yyx * mapObj(p + e.yyx).x +
                   e.yxy * mapObj(p + e.yxy).x + e.xxx * mapObj(p + e.xxx).x);
}

vec2 march(vec3 ro, vec3 rd, float t0, float t1){
  float t = t0;
  for (int i = 0; i < 100; i++){
    vec2 h = mapObj(ro + rd * t);
    if (h.x < 0.0007) return vec2(t, h.y);
    t += h.x * 0.9;
    if (t > t1) break;
  }
  return vec2(-1.0, -1.0);
}

float softShadow(vec3 ro, vec3 rd){
  gBM = 4.0;
  float res = 1.0; float t = 0.015;
  for (int i = 0; i < 26; i++){
    float h = mapObj(ro + rd * t).x;
    res = min(res, 9.0 * h / t);
    t += clamp(h, 0.015, 0.35);
    if (res < 0.002 || t > 4.0) break;
  }
  gBM = 1.0;
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 p, vec3 n){
  gBM = 4.0;
  float occ = 0.0; float sca = 1.0;
  for (int i = 0; i < 5; i++){
    float h = 0.01 + 0.07 * float(i);
    float d = min(mapObj(p + n * h).x, p.y + n.y * h - FLOOR_Y);
    occ += (h - d) * sca; sca *= 0.85;
  }
  gBM = 1.0;
  return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}

/* ───────── entorno de estudio ───────── */

float caja(vec3 d, vec3 c, vec2 hw){
  float f = dot(d, c);
  if (f <= 0.0) return 0.0;
  vec3 ex = normalize(cross(vec3(0.0, 1.0, 0.0), c));
  vec3 ey = cross(c, ex);
  vec2 uv = vec2(dot(d, ex), dot(d, ey)) / f;
  vec2 a = 1.0 - smoothstep(hw - 0.06, hw + 0.06, abs(uv));
  return a.x * a.y;
}
vec3 envBase(vec3 d){
  float u = d.y * 0.5 + 0.5;
  vec3 claro = mix(vec3(0.62, 0.58, 0.50), vec3(1.0, 0.97, 0.90), u);
  vec3 osc = mix(vec3(0.020, 0.015, 0.011), vec3(0.10, 0.075, 0.055), u);
  vec3 c = mix(claro, osc, uDark);
  float below = 1.0 - smoothstep(-0.25, 0.02, d.y);
  vec3 piso = mix(vec3(0.80, 0.74, 0.62), vec3(0.035, 0.026, 0.019), uDark);
  return mix(c, piso * 0.85, below);
}
vec3 env(vec3 d){
  vec3 c = envBase(d);
  float k = mix(1.0, 0.45, uDark);
  c += caja(d, normalize(vec3(-0.40, 0.75, 0.55)), vec2(0.62, 0.38)) * vec3(5.5, 5.2, 4.7) * k;
  c += caja(d, normalize(vec3(0.95, 0.22, 0.30)), vec2(0.10, 0.55)) * vec3(4.0, 3.9, 3.7) * k;
  c += caja(d, normalize(vec3(0.15, 0.35, -0.92)), vec2(0.70, 0.25)) * vec3(2.0, 1.6, 1.1) * (0.4 + 0.9 * uDark);
  return c;
}

/* ───────── iluminación ───────── */

vec3 glowDiffuse(vec3 p, vec3 n){
  vec3 c = vec3(0.0);
  for (int i = 0; i < 3; i++){
    if (uLuz[i].w > 0.001){
      vec3 ld = uLuz[i].xyz - p;
      float r2 = dot(ld, ld);
      float att = uLuz[i].w / (1.0 + r2 * 3.0);
      c += vec3(1.0, 0.45, 0.12) * att * max(dot(n, normalize(ld)), 0.0) * 1.7;
    }
  }
  return c;
}

vec3 metal(vec3 p, vec3 n, vec3 rd, vec3 f0, float rough, float sh, float ao){
  vec3 v = -rd;
  float nv = max(dot(n, v), 0.0);
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - nv, 5.0) * (1.0 - rough);
  vec3 r = reflect(rd, n);
  vec3 L = normalize(LDIR);
  vec3 e = mix(env(r), envBase(n) * 1.1 + vec3(0.12), clamp(rough * rough * 2.2, 0.0, 1.0));
  vec3 col = F * e * mix(0.5, 1.0, ao);
  vec3 h = normalize(L + v);
  float sp = pow(max(dot(n, h), 0.0), mix(500.0, 24.0, rough)) * mix(3.0, 0.7, rough);
  col += F * sp * sh * KEYC * mix(1.0, 0.45, uDark);
  for (int i = 0; i < 3; i++){
    if (uLuz[i].w > 0.001){
      vec3 ld = uLuz[i].xyz - p;
      float dist = length(ld);
      float s = pow(max(dot(r, ld / dist), 0.0), mix(50.0, 5.0, rough));
      col += F * s * uLuz[i].w * vec3(1.0, 0.5, 0.16) * (1.3 / (1.0 + dist * dist * 2.0));
    }
  }
  col += f0 * glowDiffuse(p, n) * 0.5;
  return col;
}

vec3 dielectric(vec3 p, vec3 n, vec3 alb, float sh, float ao){
  vec3 L = normalize(LDIR);
  float nl = max(dot(n, L), 0.0);
  vec3 amb = (envBase(n) * 0.9 + vec3(0.05)) * ao;
  return alb * (KEYC * 2.1 * mix(1.0, 0.35, uDark) * nl * sh + amb) + alb * glowDiffuse(p, n);
}

vec3 molten(vec3 l){
  float n1 = fbm(vec3(l.xz * 7.0, uTime * 0.35));
  float n2 = vnoise(vec3(l.xz * 18.0 + uTime * 0.6, uTime * 0.8));
  float heat = 0.65 + 0.5 * n1 + 0.25 * n2;
  float edge = smoothstep(0.30, 0.46, length(l.xz));
  vec3 c = mix(vec3(1.0, 0.60, 0.15), vec3(1.0, 0.93, 0.55), clamp(heat - 0.7, 0.0, 1.0));
  return c * 2.6 * mix(1.0, 0.55, edge);
}

vec3 shadeObject(vec3 p, vec3 n, vec3 rd, float id){
  vec3 L = normalize(LDIR);
  float sh = softShadow(p + n * 0.012, L);
  float ao = calcAO(p, n);
  if (id < 1.5){
    vec3 q = (p - uNug[0].xyz);
    float v = fbm(p * 14.0);
    vec3 f0 = GOLD * (0.82 + 0.28 * v);
    return metal(p, n, rd, f0, 0.30, sh, ao);
  }
  if (id < 2.5){
    vec3 alb = vec3(0.040, 0.043, 0.047) * (0.8 + 0.4 * vnoise(p * 40.0));
    vec3 col = dielectric(p, n, alb, sh, ao);
    col += metal(p, n, rd, vec3(0.07), 0.42, sh, ao) * 0.9;
    return col;
  }
  if (id < 3.5){
    vec3 l = cruLocal(p);
    float m = uCruS.y;
    vec3 grain = metal(p, n, rd, GOLD * (0.7 + 0.5 * fbm(l * 40.0)), 0.5, sh, ao);
    return mix(grain, molten(l), m);
  }
  if (id < 4.5){
    vec3 q = p - uMol.xyz;
    bool inHole = length(q.xz) < 0.092 && q.y > -0.1;
    bool inSlit = abs(q.x) < 0.03 && q.y > -0.29 && q.y < -0.05 && q.z > 0.1;
    float hot = uMol.w;
    if (inHole || inSlit){
      float k = inSlit ? 1.0 : 0.8;
      vec3 e = mix(vec3(0.015, 0.012, 0.010), vec3(1.0, 0.55, 0.14) * 2.4, hot * k);
      return e;
    }
    float brush = 1.0 + 0.04 * sin(q.y * 420.0 + vnoise(p * 30.0) * 6.0);
    vec3 col = metal(p, n, rd, vec3(0.50, 0.51, 0.53) * brush, 0.30, sh, ao);
    col += vec3(1.0, 0.4, 0.08) * hot * 0.5 * smoothstep(0.35, 0.0, abs(q.y + 0.1)) * 0.35;
    return col;
  }
  if (id < 6.5){
    vec3 q = p - uPed.xyz;
    float g = vnoise(p * 55.0);
    float grano = step(0.80, vnoise(p * 95.0 + 3.0));
    vec3 alb = vec3(0.62, 0.44, 0.25) * (0.82 + 0.3 * g) * (1.0 - 0.38 * grano);
    return dielectric(p, n, alb, sh, ao) + vec3(0.04) * pow(max(dot(n, normalize(normalize(LDIR) - rd)), 0.0), 30.0) * sh;
  }
  vec3 f0 = GOLD;
  vec3 col = metal(p, n, rd, f0, 0.085, sh, ao);
  float heat = uRing.w;
  if (heat > 0.01){
    float fr = 0.5 + 0.5 * n.y;
    vec3 hotc = mix(vec3(0.7, 0.14, 0.02), vec3(1.0, 0.62, 0.16), fr) * 2.2;
    col = mix(col, hotc, clamp(heat * 0.9, 0.0, 1.0));
  }
  return col;
}

vec3 shadeFloor(vec3 p){
  vec3 L = normalize(LDIR);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float sh = softShadow(p + n * 0.01, L);
  float ao = calcAO(p, n);
  vec3 base = mix(vec3(0.922, 0.879, 0.791), vec3(0.0116, 0.0080, 0.0060), uDark);
  float lit = (0.60 + 0.40 * sh) * mix(1.0, ao, 0.92);
  vec3 col = base * lit;
  col += vec3(0.95, 0.60, 0.32) * 0.05 * uDark * sh;
  col += glowDiffuse(p, n) * vec3(0.55, 0.50, 0.46) * 0.55;
  return col;
}

vec3 tono(vec3 c){
  vec3 over = max(c - 0.8, 0.0);
  return min(c, vec3(0.8)) + 0.2 * tanh(over / 0.2);
}

void main(){
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 st = (frag - uView.xy) / uView.z;
  vec3 fwd = vec3(0.0, -SP, -CP);
  vec3 up = vec3(0.0, CP, -SP);
  vec3 ro = vec3(st.x, 0.0, 0.0) + up * (-st.y) - fwd * 10.0;
  vec3 rd = fwd;
  float tF = (FLOOR_Y - ro.y) / rd.y;
  float t0 = 8.3; float t1 = min(tF, 11.8);
  vec2 h = vec2(-1.0, -1.0);
  if (t1 > t0) h = march(ro, rd, t0, t1);
  vec3 col;
  if (h.x > 0.0){
    vec3 p = ro + rd * h.x;
    vec3 n = calcNormal(p);
    col = shadeObject(p, n, rd, h.y);
  } else {
    col = shadeFloor(ro + rd * tF);
  }
  col += vec3(0.20, 0.10, 0.04) * uDark * 0.10 * exp(-dot(st, st) * 1.4);
  float vig = 1.0 - 0.05 * smoothstep(0.9, 2.3, length(st * vec2(0.8, 1.0)));
  col *= vig;
  col = tono(col);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash13(vec3(gl_FragCoord.xy, floor(uTime * 24.0))) - 0.5) * (2.0 / 255.0);
  outColor = vec4(col, 1.0);
}
`;

function compilar(gl: WebGL2RenderingContext, tipo: number, src: string): WebGLShader | null {
  const s = gl.createShader(tipo);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn("[OroAJoya] shader:", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function crearEscenaGL(canvas: HTMLCanvasElement): EscenaGL | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const vs = compilar(gl, gl.VERTEX_SHADER, VERT);
  const fs = compilar(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("[OroAJoya] enlace:", gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl!.getUniformLocation(prog, n);
  const u = {
    res: U("uRes"), view: U("uView"), time: U("uTime"), dark: U("uDark"),
    nug: U("uNug"), nugP: U("uNugP"), cru: U("uCru"), cruS: U("uCruS"), mol: U("uMol"),
    ring: U("uRing"), ringM: U("uRingM"), ped: U("uPed"), luz: U("uLuz"), vis: U("uVis"),
  };
  const nug = new Float32Array(24);
  const nugP = new Float32Array(24);
  const luz = new Float32Array(12);
  let ancho = 1;
  let alto = 1;

  return {
    resize(w, h) {
      ancho = Math.max(1, Math.round(w));
      alto = Math.max(1, Math.round(h));
      canvas.width = ancho;
      canvas.height = alto;
      gl!.viewport(0, 0, ancho, alto);
    },
    render(p) {
      const g = gl!;
      nug.fill(0);
      nugP.fill(0);
      for (let i = 0; i < 6; i++) {
        const q = p.pepitas[i];
        if (!q) continue;
        nug.set([q.x, q.y, q.z, q.r], i * 4);
        nugP.set([q.ang, q.eros, q.sem, 0], i * 4);
      }
      luz.fill(0);
      for (let i = 0; i < 3; i++) {
        const l = p.luces[i];
        if (l) luz.set([l.x, l.y, l.z, l.i], i * 4);
      }
      g.uniform2f(u.res, ancho, alto);
      g.uniform3f(u.view, p.vista[0], p.vista[1], p.vista[2]);
      g.uniform1f(u.time, p.tiempo);
      g.uniform1f(u.dark, p.oscuro);
      g.uniform4fv(u.nug, nug);
      g.uniform4fv(u.nugP, nugP);
      g.uniform4f(u.cru, p.crisol.px, p.crisol.py, p.crisol.pz, p.crisol.incl);
      g.uniform4f(u.cruS, p.crisol.nivelY, p.crisol.fusion, p.crisol.grano, p.crisol.vis);
      g.uniform4f(u.mol, p.molde.x, p.molde.y, p.molde.z, p.molde.calor);
      g.uniform4f(u.ring, p.anillo.x, p.anillo.y, p.anillo.z, p.anillo.calor);
      g.uniformMatrix3fv(u.ringM, false, new Float32Array(p.anillo.m));
      g.uniform4f(u.ped, p.pedestal.x, p.pedestal.y, p.pedestal.z, p.pedestal.vis);
      g.uniform4fv(u.luz, luz);
      g.uniform4f(u.vis, p.molde.vis, p.anillo.vis, p.pedestal.vis, 0);
      g.drawArrays(g.TRIANGLES, 0, 3);
    },
    destruir() {
      // no se pierde el contexto a propósito: React puede montar de nuevo el mismo canvas (StrictMode)
      gl!.deleteProgram(prog);
      gl!.deleteBuffer(buf);
    },
  };
}
