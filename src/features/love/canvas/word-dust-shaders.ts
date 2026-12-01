// F10 Birthday Range (blueprint 090): a pop bursts into dust that snaps into its word, holds, then
// crumbles upward. All motion runs in the vertex shader; the CPU writes uStart/uTime only.
export const DUST_BURST = 0.18;
export const DUST_HOLD = 1.2;
export const DUST_END = 2.0;
export const DUST_MAX_DELAY = 0.04;

export const dustVertex = /* glsl */ `
attribute vec3 aTarget;
attribute vec3 aDir;
attribute float aDelay;
attribute float aSeed;
uniform vec3 uOrigin;
uniform float uStart;
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
varying float vAlpha;
varying float vMix;

void main() {
  float t = uTime - uStart - aDelay;
  vec3 p = uOrigin;
  float alpha = 0.0;
  if (t >= 0.0 && t < ${DUST_END.toFixed(2)}) {
    if (t < ${DUST_BURST.toFixed(2)}) {
      float k = t / ${DUST_BURST.toFixed(2)};
      float e = 1.0 - pow(1.0 - k, 3.0);
      // Flung outward first, then pulled onto the letter.
      vec3 fling = uOrigin + aDir * 0.5 * sin(k * 3.14159);
      p = mix(fling, aTarget, e);
      alpha = k;
    } else if (t < ${DUST_HOLD.toFixed(2)}) {
      float w = t * 3.0 + aSeed * 6.2831;
      p = aTarget + vec3(sin(w), cos(w * 1.3), 0.0) * 0.006;
      alpha = 1.0;
    } else {
      float c = (t - ${DUST_HOLD.toFixed(2)}) / ${(DUST_END - DUST_HOLD).toFixed(2)};
      p = aTarget + vec3(aDir.x * 0.25 * c, c * c * 0.9 + aSeed * 0.2 * c, aDir.z * 0.1 * c);
      alpha = 1.0 - c;
    }
  }
  vAlpha = alpha;
  vMix = aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * uPixelRatio * (4.0 / -mv.z), 1.0, 6.0 * uPixelRatio);
}
`;

export const dustFragment = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vAlpha;
varying float vMix;

void main() {
  if (vAlpha <= 0.0) discard;
  float d = length(gl_PointCoord - 0.5);
  float soft = smoothstep(0.5, 0.1, d);
  gl_FragColor = vec4(mix(uColorA, uColorB, vMix), soft * vAlpha);
}
`;

// Balloon shards: a short radial spray (0.5 s) reusing the dust fragment shader.
export const SHARD_LIFE = 0.5;

export const shardVertex = /* glsl */ `
attribute vec3 aDir;
attribute float aSeed;
uniform vec3 uOrigin;
uniform float uStart;
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
varying float vAlpha;
varying float vMix;

void main() {
  float t = (uTime - uStart) / ${SHARD_LIFE.toFixed(2)};
  float live = step(0.0, t) * step(t, 1.0);
  float e = 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 2.0);
  vec3 p = uOrigin + aDir * e * 0.9 - vec3(0.0, t * t * 0.4, 0.0);
  vAlpha = live * (1.0 - t);
  vMix = aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * uPixelRatio * (4.0 / -mv.z), 1.0, 8.0 * uPixelRatio);
}
`;
