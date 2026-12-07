import type { Look } from '../data/solarSystem.ts';
import { MOBILE } from '../lib/device.ts';
import { AdditiveBlending, BackSide, CanvasTexture, Color, DoubleSide, ShaderMaterial, Vector3, type Texture } from 'three';

/**
 * Soft round additive points. Optional per-vertex `aSpeed` (rad/day) spins points around Y, used by the asteroid belt.
 * With uWorld > 0, `size` is in world units × uWorld instead of pixels: points shrink with distance and fade below
 * one pixel (alpha ∝ px²), so a distant cloud keeps its surface brightness instead of piling up into a white blob.
 */
export const pointsMaterial = (opacity = 1) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uOpacity: { value: opacity }, uDays: { value: 0 }, uPx: pxRatio, uWorld: { value: 0 }, uHalfH: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float size; attribute float aSpeed;
      uniform float uDays, uPx, uWorld, uHalfH;
      varying vec3 vColor; varying float vSize; varying float vFade;
      void main() {
        vSize = size;
        float a = aSpeed * uDays; float c = cos(a), s = sin(a);
        vec3 p = vec3(c * position.x + s * position.z, position.y, -s * position.x + c * position.z);
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = size;
        vFade = 1.0;
        if (uWorld > 0.0) {
          px = size * uWorld * length(modelViewMatrix[0].xyz) * projectionMatrix[1][1] * uHalfH / -mv.z;
          vFade = min(px * px, 1.0);
          // up close, points keep growing (to 2.4×) so clouds stay smooth instead of breaking into dots, but past
          // 1.4× they spread the same light more thinly: the brightness stays what it was tuned at
          float tuned = max(4.0, size * 1.4), big = clamp(px, 1.0, max(4.0, size * ${MOBILE ? '1.8' : '2.4'}));
          if (big > tuned) vFade *= tuned * tuned / (big * big);
          px = big;
        }
        gl_PointSize = px * uPx;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uWorld; varying vec3 vColor; varying float vSize; varying float vFade;
      void main() {
        vec2 d = abs(gl_PointCoord - 0.5) * 2.0;
        float r = length(d);
        float a = exp(-r * r * 5.0) * (1.0 - smoothstep(0.85, 1.0, r));
        // faint diffraction spikes on the biggest (brightest) points only
        if (vSize > 8.0 && uWorld == 0.0) a += smoothstep(8.0, 12.0, vSize) * 0.5 * (exp(-d.x * 24.0) + exp(-d.y * 24.0)) * (1.0 - r * 0.9);
        gl_FragColor = vec4(vColor, a * vFade * uOpacity);
      }`,
  });

export interface EarthMaps { day: Texture; night: Texture; clouds: Texture; spec: Texture; normal: Texture }

/**
 * Earth: day map with terrain relief (normal map) and ocean sun glint (specular mask), drifting
 * clouds, city lights on the night side (dimmed under cloud), a warm band along the terminator,
 * all lit by the real Sun direction.
 */
export const earthMaterial = ({ day, night, clouds, spec, normal }: EarthMaps) =>
  new ShaderMaterial({
    uniforms: {
      day: { value: day }, night: { value: night }, clouds: { value: clouds }, spec: { value: spec }, normalMap: { value: normal },
      sunDir: { value: new Vector3(1, 0, 0) }, uTime: clock, uOpacity: { value: 1 },
    },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec3 vW;
      void main() {
        vUv = uv;
        // sphere tangent frame: east follows +u, north follows +v
        vec3 t = normalize(vec3(normal.z, 0.0, -normal.x) + vec3(1e-6, 0.0, 0.0));
        mat3 m = mat3(modelMatrix);
        vN = normalize(m * normal); vT = normalize(m * t); vB = cross(vN, vT);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D day, night, clouds, spec, normalMap; uniform vec3 sunDir; uniform float uTime, uOpacity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vT; varying vec3 vB; varying vec3 vW;
      void main() {
        vec3 n0 = normalize(vN);
        vec3 nm = texture2D(normalMap, vUv).xyz * 2.0 - 1.0;
        vec3 n = normalize(normalize(vT) * nm.x + normalize(vB) * nm.y + n0 * nm.z);
        vec3 V = normalize(cameraPosition - vW);
        float l0 = dot(n0, sunDir);            // terminator from the smooth sphere
        float l = dot(n, sunDir);              // relief shading
        float c = texture2D(clouds, vUv + vec2(uTime * 0.00025, 0.0)).r;
        float water = texture2D(spec, vUv).r;
        float shadow = texture2D(clouds, vUv + vec2(uTime * 0.00025, 0.0) - sunDir.xz * 0.0015).r;

        vec3 col = texture2D(day, vUv).rgb * max(l, 0.0) * 1.3 * (1.0 - shadow * 0.35);
        vec3 H = normalize(sunDir + V);
        float nh = max(dot(n0, H), 0.0);
        col += (vec3(1.0, 0.93, 0.8) * pow(nh, 600.0) * 0.9 + vec3(0.25, 0.4, 0.6) * pow(nh, 30.0) * 0.18) * water * (1.0 - c) * step(0.0, l0);
        col = mix(col, vec3(max(l0, 0.0) * 1.05 + 0.015), c * 0.9);
        col *= mix(vec3(1.0, 0.62, 0.4), vec3(1.0), smoothstep(0.0, 0.3, l0)); // sunlight reddens near the terminator

        vec3 lights = texture2D(night, vUv).rgb * vec3(1.0, 0.8, 0.55) * 0.95 * (1.0 - c * 0.85);
        col = mix(lights, col, smoothstep(-0.12, 0.12, l0));
        float rim = pow(clamp(1.0 - dot(n0, V), 0.0, 1.0), 3.0);
        col += vec3(0.3, 0.55, 1.0) * rim * smoothstep(-0.3, 0.4, l0) * 0.9;
        gl_FragColor = vec4(col, uOpacity);
      }`,
  });

/** Earth's atmosphere: a larger back-face shell that glows brightest at the limb and fades outward, lit on the day side. */
export const atmosphereMaterial = (color: string, scale: number, light: { value: Vector3 } = sunWorld) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color(color) }, sunPos: light, uOpacity: { value: 1 }, limb: { value: Math.sqrt(1 - 1 / (scale * scale)) } },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor, sunPos; uniform float uOpacity, limb; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 N = normalize(vN);
        float k = clamp(-dot(N, normalize(cameraPosition - vW)) / limb, 0.0, 1.0);
        float day = smoothstep(-0.35, 0.4, dot(N, normalize(sunPos - vW)));
        gl_FragColor = vec4(uColor, pow(k, 4.0) * day * uOpacity);
      }`,
  });

/** Faint fresnel shell for boundaries (heliopause, edge of the observable universe). */
export const shellMaterial = (color: string, opacity: number) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: opacity } },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vW;
      void main() {
        // clamp: rounding can push |dot| a hair past 1, and pow() of a negative is NaN on GPUs,
        // which bloom then smears into black squares
        float f = clamp(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0);
        gl_FragColor = vec4(uColor, (0.04 + pow(f, 2.5)) * uOpacity);
      }`,
  });

/** World-space Sun position, shared by every lit shader; updated once per frame in Universe. */
export const sunWorld = { value: new Vector3() };
export const clock = { value: 0 };
/** The renderer's current pixel ratio (it drops on slow GPUs), so pixel-sized points keep their on-screen size. */
export const pxRatio = { value: Math.min(devicePixelRatio, 2) };

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
  // for smooth, large-scale fields (domain warps) where octaves 5–6 add nothing visible
  float fbm4(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s / 0.9375 * 0.984; }`;


/** Saturn's ring opacity at radius r (equatorial radii): C, B and A rings, Cassini division, Encke gap, F ring. */
const RING = /* glsl */ `
  float ringDensity(float r) {
    float band = smoothstep(1.235, 1.245, r) * (1.0 - smoothstep(2.266, 2.272, r));
    float C = 1.0 - smoothstep(1.522, 1.532, r);
    float B = smoothstep(1.522, 1.532, r) * (1.0 - smoothstep(1.946, 1.954, r));
    float cas = smoothstep(1.946, 1.954, r) * (1.0 - smoothstep(2.022, 2.03, r));
    float A = max(0.0, 1.0 - C - B - cas);
    float a = band * (0.18 * C + B + 0.07 * cas + 0.68 * A);
    a *= 1.0 - 0.9 * smoothstep(2.209, 2.213, r) * (1.0 - smoothstep(2.219, 2.223, r));
    a += 0.55 * smoothstep(2.321, 2.325, r) * (1.0 - smoothstep(2.327, 2.331, r));
    float ringlets = noise(vec3(r * 90.0, 0.0, 0.0)) * 0.5 + noise(vec3(r * 23.0, 1.0, 0.0)) * 0.5;
    return a * (0.5 + 0.5 * ringlets);
  }`;

const SPHERE_VERT = /* glsl */ `
  varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main() {
    vP = position; vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;


/** Procedural planet: gas-giant bands or a mottled rocky surface, lit by the real Sun position. */
export const planetMaterial = ({ colors, bands, turb, rim, spot, hex, rings, caps = 0 }: Look, seed: number, light: { value: Vector3 } = sunWorld) =>
  new ShaderMaterial({
    transparent: true,
    uniforms: {
      c1: { value: new Color(colors[0]) }, c2: { value: new Color(colors[1]) }, c3: { value: new Color(colors[2]) },
      bands: { value: bands }, turb: { value: turb }, rim: { value: rim }, seed: { value: seed },
      caps: { value: caps }, spot: { value: spot ? 1 : 0 }, hex: { value: hex ? 1 : 0 }, ringShadow: { value: rings ? 1 : 0 },
      sunPos: light, uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform vec3 sunPos;
      varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vP = position; vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vL = transpose(mat3(modelMatrix)) * (sunPos - w.xyz); // toward the Sun, in the body's own frame
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 c1, c2, c3, sunPos; uniform float bands, turb, rim, seed, spot, hex, ringShadow, uOpacity, caps;
      varying vec3 vP; varying vec3 vN; varying vec3 vW; varying vec3 vL;
      ${NOISE}
      ${RING}
      void main() {
        vec3 p = vP + seed;
        // domain warp: swirls, storms and eroded terrain instead of flat blotches
        vec3 w = vec3(fbm4(p * 2.0), fbm4(p * 2.0 + 5.2), fbm4(p * 2.0 + 9.7)) - 0.5;
        float n = fbm(p * 3.0 + w * 1.5);
        float t;
        if (bands > 0.0) {
          float lat = vP.y + w.y * 0.08 * turb + fbm(p * vec3(2.0, 20.0, 2.0)) * 0.03;
          t = mix(0.5 + 0.5 * sin(lat * bands + n * turb), fbm(p * vec3(1.5, 18.0, 1.5) + w), 0.35);
        } else {
          t = smoothstep(0.3, 0.75, n + 0.25 * fbm(p * 9.0 + w * 3.0));
          // craters on rocky worlds: ring-shaped dips in a cellular-ish noise
          float cr = fbm(p * 14.0);
          t -= 0.25 * smoothstep(0.62, 0.7, cr) * (1.0 - smoothstep(0.7, 0.78, cr));
        }
        vec3 col = mix(c1, c2, t);
        col = mix(col, c3, smoothstep(0.6, 0.78, fbm(p * 5.0 + 7.0 + w * 2.0)) * 0.7);
        vec3 q = normalize(vP);
        // Great Red Spot: 22°S, about 16,000 × 11,000 km, a swirl inside a pale collar (the noise only runs near it)
        float la = asin(q.y), lo = atan(q.z, q.x);
        vec2 d = vec2(lo * cos(la) / 0.117, (la + 0.384) / 0.079) + w.xy * 0.25;
        if (spot > 0.0 && dot(d, d) < 2.3) {
          float r = length(d), sw = fbm(vec3(d.x * cos(r * 3.0) - d.y * sin(r * 3.0), d.x * sin(r * 3.0) + d.y * cos(r * 3.0), seed) * 2.5);
          col = mix(col, c2 * 1.05, smoothstep(1.45, 1.1, r) * 0.55);
          col = mix(col, mix(vec3(0.62, 0.17, 0.08), vec3(0.85, 0.38, 0.22), sw), smoothstep(1.05, 0.7, r));
        }
        if (hex > 0.0 && q.y > 0.0) {
          // Saturn's north-polar hexagon: a six-sided jet stream at 78°N around a dark central vortex
          float sec = mod(atan(q.z, q.x) + 0.3 + w.z * 0.15, 1.0472) - 0.5236;
          float rr = length(q.xz), rh = rr * cos(sec) / 0.19;
          float inside = 1.0 - smoothstep(0.8, 1.02, rh);
          col = mix(col, col * vec3(0.78, 0.86, 0.9) * (0.9 + 0.2 * fbm(p * 12.0)), inside * 0.6);
          col *= 1.0 - 0.3 * smoothstep(0.08, 0.0, abs(rh - 1.0));   // the jet stream itself
          col *= 1.0 - 0.45 * smoothstep(0.05, 0.0, rr);                // polar vortex
        }
        // polar ice caps, with ragged edges
        if (caps > 0.0) col = mix(col, vec3(0.93, 0.92, 0.9), smoothstep(caps, caps + 0.02, abs(q.y) + (n - 0.5) * 0.12));
        col *= 0.92 + 0.16 * (noise(p * 32.0) * 0.67 + noise(p * 65.0) * 0.33); // fine grain up close
        vec3 N = normalize(vN), L = normalize(sunPos - vW), V = normalize(cameraPosition - vW);
        float l = dot(N, L);
        float fr = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 3.0);
        // gas giants darken toward the limb: you look through more haze at a slant
        if (bands > 0.0) col *= 0.55 + 0.45 * pow(clamp(dot(N, V), 0.0, 1.0), 0.4);
        // the rings' shadow: follow the sunlight back from this point to the ring plane
        float sh = 1.0;
        vec3 Ll = normalize(vL);
        if (ringShadow > 0.0 && vP.y * Ll.y < 0.0) sh = 1.0 - 0.85 * ringDensity(length((vP - Ll * (vP.y / Ll.y)).xz));
        col = col * (smoothstep(-0.05, 0.25, l) * max(l, 0.0) * 1.2 * sh + 0.012) + mix(c2, vec3(0.6, 0.8, 1.0), 0.4) * rim * fr * smoothstep(-0.25, 0.5, l);
        gl_FragColor = vec4(col, uOpacity);
      }`,
  });

/**
 * The Sun (or any star, given its granulation colors): churning granulation, limb darkening,
 * pushed past 1.0 so bloom catches it.
 */
/** `cells` scales the convection pattern: below 1 for giants, whose granules are huge. */
export const sunMaterial = (dark: [number, number, number] = [1, 0.42, 0.08], light: [number, number, number] = [1, 0.92, 0.65], cells = 1) =>
  new ShaderMaterial({
    transparent: true,
    uniforms: { uTime: clock, uOpacity: { value: 1 }, cDark: { value: new Vector3(...dark) }, cLight: { value: new Vector3(...light) }, uCells: { value: cells } },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uCells; uniform vec3 cDark, cLight; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      ${NOISE}
      void main() {
        vec3 P = vP * uCells, N = normalize(vN);
        float mu = clamp(dot(N, normalize(cameraPosition - vW)), 0.0, 1.0);
        // granules: bright cells parted by a network of dark lanes, faded out once smaller than a pixel (else they shimmer)
        vec3 q = P * 42.0 + vec3(uTime * 0.05, 0.0, -uTime * 0.04);
        float fw = length(fwidth(q)), cell = noise(q) * 0.67 + noise(q * 2.1 + 3.0) * 0.33;
        float lane = pow(1.0 - abs(2.0 * cell - 1.0), 6.0) * (1.0 - smoothstep(0.35, 0.9, fw));
        float g = fbm4(P * 9.0 + vec3(0.0, uTime * 0.03, uTime * 0.02));
        vec3 col = mix(cDark, cLight, 0.35 + 0.5 * smoothstep(0.2, 0.8, g)) * (1.0 - 0.4 * lane);
        col *= 0.88 + 0.24 * fbm4(P * 2.5 - uTime * 0.01); // supergranulation: a gentle mottle
        // sunspots: dark umbra with a lighter penumbra, kept to the mid-latitudes like the real ones
        float spot = fbm(P * 4.0 + 13.0 + uTime * 0.002) * smoothstep(0.55, 0.15, abs(vP.y));
        col *= 1.0 - 0.6 * smoothstep(0.68, 0.71, spot) - 0.3 * smoothstep(0.63, 0.68, spot);
        // bright faculae, seen near the limb
        col += cLight * 0.3 * smoothstep(0.6, 0.75, g) * (1.0 - mu);
        // limb darkening, dimmer and redder toward the edge (we see cooler, higher layers there)
        col *= (0.3 + 0.7 * pow(mu, 0.55)) * mix(vec3(1.0, 0.6, 0.35), vec3(1.0), pow(mu, 0.35));
        gl_FragColor = vec4(col * 1.2, uOpacity); // just past bloom's threshold at the center, so it glows without washing out
      }`,
  });

/** Saturn's rings: ringlets, the C, B and A rings, the Cassini division, the Encke gap and the F ring (radii in planet radii). */
export const ringMaterial = (light: { value: Vector3 } = sunWorld) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uOpacity: { value: 1 }, sunPos: light },
    vertexShader: /* glsl */ `
      varying float vR; varying vec3 vW; varying vec3 vC; varying vec3 vRN; varying float vRad;
      void main() {
        vR = length(position.xy);
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;  // the planet's center
        vRad = length(modelMatrix[0].xyz);                  // and radius
        vRN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; uniform vec3 sunPos; varying float vR; varying vec3 vW; varying vec3 vC; varying vec3 vRN; varying float vRad;
      ${NOISE}
      ${RING}
      void main() {
        float a = ringDensity(vR);
        float ringlets = noise(vec3(vR * 90.0, 0.0, 0.0)) * 0.5 + noise(vec3(vR * 23.0, 1.0, 0.0)) * 0.5;
        float B = smoothstep(1.522, 1.532, vR) * (1.0 - smoothstep(1.946, 1.954, vR));
        float A = smoothstep(2.022, 2.03, vR);
        vec3 col = mix(vec3(0.5, 0.46, 0.4), vec3(0.95, 0.86, 0.7), clamp(B + 0.6 * A + 0.3 * ringlets, 0.0, 1.0));
        vec3 L = normalize(sunPos - vW), d = vW - vC, V = normalize(cameraPosition - vW);
        // Saturn's shadow across the rings
        float b = dot(d, L), miss = sqrt(max(dot(d, d) - b * b, 0.0));
        col *= 1.0 - 0.92 * step(b, 0.0) * smoothstep(vRad * 1.01, vRad * 0.97, miss);
        // from the unlit face only light filtering through shows: thin rings glow, the dense B ring goes dark
        if (dot(vRN, L) * dot(vRN, V) < 0.0) col *= mix(0.9, 0.12, clamp(a * 1.2, 0.0, 1.0));
        gl_FragColor = vec4(col, a * 0.85 * uOpacity);
      }`,
  });

let glow: CanvasTexture | undefined;
/** Soft radial falloff for coronas and galaxy cores (built once). */
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 256; // galaxy halos fill much of the screen; 128 showed stepped rings when magnified
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, 1], [0.12, 0.55], [0.35, 0.14], [0.7, 0.03], [1, 0]].forEach(([o, a]) => r.addColorStop(o, `rgba(255,255,255,${a})`));
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return (glow = new CanvasTexture(c));
}

/** A star's surface: temperature-colored granulation, with convection cells scaled to its size (huge on giants). */
/** Granulation colors for a surface temperature: the dark lanes and the bright cells. */
export function starTint(tempK: number, color: (t: number) => [number, number, number]) {
  // blackbody colors are pale; push the saturation up so a red giant reads red and a hot star blue
  const raw = color(tempK), top = Math.max(...raw), col = raw.map((v) => Math.max(0, top - (top - v) * 2.2));
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];
  // cool stars darken toward red in their granulation gaps; hot ones stay their own color
  const dark: [number, number, number] = tempK < 6500 ? [col[0], col[1] * 0.5, col[2] * 0.3] : mix(col, [0, 0, 0], 0.4);
  return { dark, light: mix(col, [1, 1, 1], 0.12) };
}

export function starSurface(tempK: number, radiusSun: number, color: (t: number) => [number, number, number]) {
  const { dark, light } = starTint(tempK, color);
  return {
    material: sunMaterial(dark, light, 1 / (1 + 0.25 * Math.log2(Math.max(1, radiusSun)))),
    glow: `#${new Color(...light).getHexString()}`,
  };
}

/**
 * A comet's tail: a ribbon along the object's +Y (nucleus at the origin) that turns about its axis to face
 * the camera and fans out with distance. Geometry: a plane spanning x in [-1, 1], y in [0, 1]; the object's
 * Y scale sets the length and its X scale the width.
 */
export const tailMaterial = (color: string) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        vec3 o = modelMatrix[3].xyz, axis = (modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        vec3 side = normalize(cross(axis, cameraPosition - o)) * length(modelMatrix[0].xyz);
        vec3 w = o + axis * position.y + side * position.x * (0.12 + position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vP;
      void main() {
        float a = pow(1.0 - vP.y, 1.6) * exp(-vP.x * vP.x * 5.0) * smoothstep(0.0, 0.03, vP.y);
        gl_FragColor = vec4(uColor, a * 0.55 * uOpacity);
      }`,
  });

/** Gravitational waves from a merger: a two-armed spiral of ripples rushing outward in the orbital plane (XY). */
export const rippleMaterial = (time: { value: number }) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity; varying vec2 vP;
      void main() {
        float r = length(vP), ph = 2.0 * atan(vP.y, vP.x) + r * 60.0 - uTime * 4.0;
        float a = pow(0.5 + 0.5 * cos(ph), 3.0) * smoothstep(1.0, 0.3, r) * smoothstep(0.015, 0.05, r);
        gl_FragColor = vec4(0.62, 0.78, 1.0, a * 0.5 * uOpacity);
      }`,
  });

/**
 * The cosmic microwave background as a shell: hot and cold spots on several scales, in the
 * blue-to-red palette of the Planck maps (the real fluctuations are only 1 part in 100,000).
 */
export const cmbMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: BackSide, // the far wall: seen from inside it is the sky, from outside the far half of the ball
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: SPHERE_VERT,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      ${NOISE}
      void main() {
        vec3 q = normalize(vP);
        float n = fbm(q * 7.0) * 0.55 + fbm(q * 23.0 + 4.0) * 0.45;
        float t = clamp((n - 0.47) * 3.2 + 0.5, 0.0, 1.0);
        vec3 col = t < 0.5 ? mix(vec3(0.02, 0.1, 0.55), vec3(0.95, 0.92, 0.82), t * 2.0) : mix(vec3(0.95, 0.92, 0.82), vec3(0.85, 0.22, 0.04), t * 2.0 - 1.0);
        float f = clamp(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0);
        gl_FragColor = vec4(col * 0.7, (0.05 + 0.3 * abs(t - 0.5) * 2.0 + 0.2 * f) * uOpacity);
      }`,
  });
