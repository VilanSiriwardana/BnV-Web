'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type Color,
  Group,
  type Object3D,
  type PerspectiveCamera,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

import { mulberry32 } from './heart-geometry';
import {
  DUST_MAX_DELAY,
  dustFragment,
  dustVertex,
  shardVertex,
} from './word-dust-shaders';

const POOL = 4;
const SHARD_COUNT = 28;

export type WordDustApi = {
  /** `points` from prepareWordPoints; `width` is the word's world width before fitting. */
  spawn: (
    points: Float32Array,
    width: number,
    origin: Vector3,
    colors: [Color, Color],
  ) => void;
};
export type ShardApi = {
  burst: (origin: Vector3, colors: [Color, Color]) => void;
};

type Slot = {
  group: Group;
  mat: ShaderMaterial;
  geo: BufferGeometry;
  used: number;
};

function makeMaterial(vertexShader: string, size: number) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader: dustFragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uOrigin: { value: new Vector3() },
      uStart: { value: -100 },
      uTime: { value: 0 },
      uSize: { value: size },
      uPixelRatio: { value: 1 },
      uColorA: { value: null },
      uColorB: { value: null },
    },
  });
}

function dirAttributes(geo: BufferGeometry, count: number, seed: number) {
  const rand = mulberry32(seed);
  const dir = new Float32Array(count * 3);
  const delay = new Float32Array(count);
  const s = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.4 + rand() * 0.6;
    dir[i * 3] = Math.cos(a) * r;
    dir[i * 3 + 1] = Math.sin(a) * r;
    dir[i * 3 + 2] = (rand() - 0.5) * 0.4;
    delay[i] = rand() * DUST_MAX_DELAY;
    s[i] = rand();
  }
  geo.setAttribute('aDir', new BufferAttribute(dir, 3));
  geo.setAttribute('aDelay', new BufferAttribute(delay, 1));
  geo.setAttribute('aSeed', new BufferAttribute(s, 1));
  // Positions are computed in the shader; a fixed box keeps the pool from being culled.
  geo.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(count * 3), 3),
  );
  geo.boundingSphere = null;
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius = 50;
}

function tickPool(slots: Slot[], t: number, dpr: number, camera: Object3D) {
  for (const s of slots) {
    s.mat.uniforms.uTime.value = t;
    s.mat.uniforms.uPixelRatio.value = dpr;
    s.group.quaternion.copy(camera.quaternion);
  }
}

// Material clones share one compiled program; each pool slot keeps its own uStart/uOrigin.
function usePool(
  vertex: string,
  count: number,
  size: number,
  withTarget: boolean,
) {
  const slots = useMemo<Slot[]>(
    () =>
      Array.from({ length: POOL }, (_, i) => {
        const geo = new BufferGeometry();
        dirAttributes(geo, count, 31 + i);
        if (withTarget)
          geo.setAttribute(
            'aTarget',
            new BufferAttribute(new Float32Array(count * 3), 3),
          );
        const mat = makeMaterial(vertex, size);
        const group = new Group();
        const points = new Points(geo, mat);
        points.frustumCulled = false;
        group.add(points);
        return { group, mat, geo, used: -1 };
      }),
    [vertex, count, size, withTarget],
  );
  // Per-frame writes go through the ref (the memo only builds the pool).
  const pool = useRef<Slot[]>([]);
  useEffect(() => {
    pool.current = slots;
    return () =>
      slots.forEach((s) => {
        s.geo.dispose();
        s.mat.dispose();
      });
  }, [slots]);
  useFrame(({ clock, camera, gl }) =>
    tickPool(pool.current, clock.elapsedTime, gl.getPixelRatio(), camera),
  );
  const take = (now: number) => {
    let oldest = pool.current[0];
    for (const s of pool.current) if (s.used < oldest.used) oldest = s;
    oldest.used = now;
    return oldest;
  };
  return { slots, take };
}

const camPos = new Vector3();
const wordPos = new Vector3();

export function WordDust({
  count,
  apiRef,
}: {
  count: number;
  apiRef: RefObject<WordDustApi | null>;
}) {
  const { slots, take } = usePool(dustVertex, count, 2.2, true);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const clock = useThree((s) => s.clock);

  useEffect(() => {
    apiRef.current = {
      spawn(points, width, origin, colors) {
        const slot = take(clock.elapsedTime);
        const target = slot.geo.getAttribute('aTarget') as BufferAttribute;
        (target.array as Float32Array).set(
          points.subarray(0, target.array.length),
        );
        target.needsUpdate = true;

        // Fit the word inside the view at the balloon's depth (camera space), then back to world.
        camPos.copy(origin);
        camera.worldToLocal(camPos);
        const depth = Math.max(1, -camPos.z);
        const halfH = depth * Math.tan((camera.fov * Math.PI) / 360);
        const halfW = halfH * camera.aspect;
        const scale = Math.min(1, (halfW * 1.8) / width);
        const half = (width * scale) / 2;
        wordPos.set(
          Math.min(Math.max(camPos.x, -halfW + half), halfW - half),
          Math.min(Math.max(camPos.y + 0.4, -halfH + 0.4), halfH - 0.4),
          camPos.z,
        );
        slot.mat.uniforms.uOrigin.value
          .copy(camPos)
          .sub(wordPos)
          .divideScalar(scale);
        camera.localToWorld(wordPos);
        slot.group.position.copy(wordPos);
        slot.group.scale.setScalar(scale);
        slot.mat.uniforms.uColorA.value = colors[0];
        slot.mat.uniforms.uColorB.value = colors[1];
        slot.mat.uniforms.uStart.value = clock.elapsedTime;
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, camera, clock, take]);

  return slots.map((s, i) => <primitive key={i} object={s.group} />);
}

export function ShardBurst({ apiRef }: { apiRef: RefObject<ShardApi | null> }) {
  const { slots, take } = usePool(shardVertex, SHARD_COUNT, 3.5, false);
  const clock = useThree((s) => s.clock);

  useEffect(() => {
    apiRef.current = {
      burst(origin, colors) {
        const slot = take(clock.elapsedTime);
        slot.group.position.copy(origin);
        slot.mat.uniforms.uOrigin.value.set(0, 0, 0);
        slot.mat.uniforms.uColorA.value = colors[0];
        slot.mat.uniforms.uColorB.value = colors[1];
        slot.mat.uniforms.uStart.value = clock.elapsedTime;
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, clock, take]);

  return slots.map((s, i) => <primitive key={i} object={s.group} />);
}
