'use client';

import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import {
  type Color,
  ConeGeometry,
  ExtrudeGeometry,
  type InstancedMesh,
  type Material,
  type Mesh,
  MeshStandardMaterial,
  Object3D,
  type Ray,
  Shape,
  Sphere,
  SphereGeometry,
  Vector3,
} from 'three';

import type { Aim } from '../engine/range-input';
import { MAX_ALIVE, type RangeState } from '../engine/range-state';
import { heartPoint, mulberry32 } from './heart-geometry';

const RADIUS = 0.42;
const STRETCH = 1.18;
const BOTTOM = -3.6;
const TOP = 4.6;
const BOSS_POS = new Vector3(0, 0.9, -3);
const BOSS_RADIUS = 1.1;
const DRIFT_X = 7;

export type BalloonTarget = number | 'boss' | null;
export type BalloonsApi = {
  hitTest: (ray: Ray) => BalloonTarget;
  positionOf: (target: number | 'boss', out: Vector3) => Vector3;
  bossHit: (final: boolean) => void;
};

type Props = {
  stateRef: RefObject<RangeState | null>;
  /** Touch aim plays ~20% slower. */
  aim: Aim;
  apiRef: RefObject<BalloonsApi | null>;
  /** [lavender, rose, gold]: gold is reserved for spare-word balloons. */
  colors: [Color, Color, Color];
  /** A balloon drifted off the top (its word went back to the pool). */
  onEscape: () => void;
};

// Glossy look without an environment map: a fresnel rim added to the emissive term.
function glossy(color?: Color) {
  const m = new MeshStandardMaterial({ roughness: 0.22, metalness: 0, color });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * rim * 0.6;`,
    );
  };
  return m;
}

function heartGeometry() {
  const shape = new Shape();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const [x, y] = heartPoint((i / steps) * Math.PI * 2);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geo = new ExtrudeGeometry(shape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.12,
    bevelSegments: 4,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

const dummy = new Object3D();
const hit = new Vector3();
const sphere = new Sphere();

export function Balloons({ stateRef, aim, apiRef, colors, onEscape }: Props) {
  const bodies = useRef<InstancedMesh>(null);
  const knots = useRef<InstancedMesh>(null);
  const boss = useRef<Mesh>(null);
  const resources = useMemo(
    () => ({
      body: new SphereGeometry(RADIUS, 24, 18),
      knot: new ConeGeometry(0.06, 0.12, 8),
      heart: heartGeometry(),
      bodyMat: glossy(),
      bossMat: Object.assign(glossy(colors[1]), { emissive: colors[2] }),
    }),
    [colors],
  );
  const live = useMemo(
    () =>
      Array.from({ length: MAX_ALIVE }, () => ({
        pos: new Vector3(0, BOTTOM - 10, 0),
        phase: 0,
        vx: 0,
        ref: null as unknown,
      })),
    [],
  );
  const rand = useMemo(() => mulberry32(5), []);

  useEffect(
    () => () => {
      Object.values(resources).forEach((r) =>
        (r as { dispose(): void }).dispose(),
      );
    },
    [resources],
  );

  useEffect(() => {
    apiRef.current = {
      hitTest(ray) {
        const state = stateRef.current;
        if (!state) return null;
        if (state.phase === 'boss') {
          sphere.set(BOSS_POS, BOSS_RADIUS);
          return ray.intersectSphere(sphere, hit) ? 'boss' : null;
        }
        let best: BalloonTarget = null;
        let bestD = Infinity;
        state.slots.forEach((b, i) => {
          if (!b) return;
          sphere.set(live[i].pos, RADIUS * STRETCH);
          if (!ray.intersectSphere(sphere, hit)) return;
          const d = hit.distanceTo(ray.origin);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        return best;
      },
      positionOf(target, out) {
        return out.copy(target === 'boss' ? BOSS_POS : live[target].pos);
      },
      bossHit(final) {
        const m = boss.current;
        if (!m) return;
        gsap.killTweensOf([m.scale, resources.bossMat]);
        gsap.fromTo(
          m.scale,
          { x: 1.15, y: 1.15, z: 1.15 },
          {
            x: final ? 0 : 1,
            y: final ? 0 : 1,
            z: final ? 0 : 1,
            duration: final ? 0.35 : 0.25,
            ease: final ? 'back.in(2)' : 'power2.out',
          },
        );
        gsap.fromTo(
          resources.bossMat,
          { emissiveIntensity: 1 },
          { emissiveIntensity: 0, duration: 0.3 },
        );
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, stateRef, live, resources]);

  useFrame(({ clock }, delta) => {
    const state = stateRef.current;
    const b = bodies.current;
    const k = knots.current;
    if (!state || !b || !k) return;
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const speed =
      (2.2 + 0.15 * Math.min(state.streak, 6)) * (aim.touch ? 0.8 : 1);
    let escaped = false;
    state.slots.forEach((balloon, i) => {
      const s = live[i];
      if (balloon !== s.ref) {
        s.ref = balloon;
        if (balloon) {
          s.pos.set(
            (rand() - 0.5) * DRIFT_X * 2,
            BOTTOM - rand() * 1.5,
            -1 - rand() * 4,
          );
          s.phase = rand() * Math.PI * 2;
          s.vx = (rand() - 0.5) * 2.4;
          const c = balloon.gold ? colors[2] : colors[i % 2];
          b.setColorAt(i, c);
          k.setColorAt(i, c);
          if (b.instanceColor) b.instanceColor.needsUpdate = true;
          if (k.instanceColor) k.instanceColor.needsUpdate = true;
        }
      }
      if (!balloon) {
        dummy.scale.setScalar(0);
      } else {
        s.pos.y += speed * dt;
        s.pos.x += (s.vx + Math.sin(t * 2 + s.phase) * 0.5) * dt;
        if (Math.abs(s.pos.x) > DRIFT_X)
          s.vx = -Math.sign(s.pos.x) * Math.abs(s.vx);
        dummy.scale.set(1, STRETCH, 1);
        if (s.pos.y > TOP) {
          state.escape(i);
          escaped = true;
        }
      }
      dummy.position.copy(s.pos);
      dummy.rotation.set(0, 0, Math.sin(t + s.phase) * 0.08);
      dummy.updateMatrix();
      b.setMatrixAt(i, dummy.matrix);
      dummy.position.y -= RADIUS * STRETCH + 0.03;
      dummy.scale.setScalar(balloon ? 1 : 0);
      dummy.rotation.set(Math.PI, 0, 0);
      dummy.updateMatrix();
      k.setMatrixAt(i, dummy.matrix);
    });
    b.instanceMatrix.needsUpdate = true;
    k.instanceMatrix.needsUpdate = true;
    const m = boss.current;
    if (m) {
      m.visible = state.phase === 'boss';
      m.position.set(
        BOSS_POS.x,
        BOSS_POS.y + Math.sin(t * 1.4) * 0.12,
        BOSS_POS.z,
      );
      m.rotation.y = Math.sin(t * 0.8) * 0.3;
    }
    if (escaped) onEscape();
  });

  const n = live.length;
  return (
    <>
      <instancedMesh
        ref={bodies}
        args={[resources.body, resources.bodyMat as Material, n]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={knots}
        args={[resources.knot, resources.bodyMat as Material, n]}
        frustumCulled={false}
      />
      <mesh
        ref={boss}
        geometry={resources.heart}
        material={resources.bossMat}
        visible={false}
      />
    </>
  );
}
