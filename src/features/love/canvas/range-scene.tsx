'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import {
  type Color,
  type Group,
  type InstancedMesh,
  Object3D,
  type PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';

import type { Aim, Look } from '../engine/range-input';
import {
  type RangeState,
  type ShotResult,
  WORD_WORLD_WIDTH,
} from '../engine/range-state';
import { TIERS, type Tier } from '../engine/tiers';
import { Balloons, type BalloonsApi } from './balloons';
import { wordWidth } from './text-points';
import { readTokenColors, type TokenColors } from './token-colors';
import {
  type ShardApi,
  ShardBurst,
  WordDust,
  type WordDustApi,
} from './word-dust';

const FOV_WIDE = 75;
const FOV_SCOPE = 45;
/** Barrel tip in blaster-local space. */
const MUZZLE = new Vector3(0, 0.01, -0.4);

export type RangeSceneApi = { fire: (now: number) => ShotResult };

type Props = {
  tier: Tier;
  stateRef: RefObject<RangeState | null>;
  aim: Aim;
  look: Look;
  scope: { on: boolean };
  words: Map<string, Float32Array>;
  apiRef: RefObject<RangeSceneApi | null>;
  onEscape: () => void;
  onContextLost: () => void;
};

// F10 Birthday Range (blueprint 090): the game's own canvas, mounted only while the overlay is open.
// Transparent, so the DOM aurora behind it shows through.
export default function RangeScene(props: Props) {
  const tier = TIERS[props.tier];
  return (
    <Canvas
      aria-hidden
      className="absolute inset-0"
      gl={{
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      }}
      dpr={[1, tier.dpr]}
      camera={{ position: [0, 0.2, 6], fov: FOV_WIDE }}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 4]} intensity={1.3} />
      <Range {...props} sway={tier.rangeSway} dust={tier.wordDust} />
    </Canvas>
  );
}

const ndc = new Vector2();
const at = new Vector3();
const muzzle = new Vector3();
const aimPoint = new Vector3();
const crateDummy = new Object3D();

function aimNdc(aim: Aim) {
  return ndc.set(aim.touch ? 0 : aim.x, aim.touch ? 0 : aim.y);
}

function Range({
  stateRef,
  aim,
  look,
  scope,
  words,
  apiRef,
  onEscape,
  onContextLost,
  sway,
  dust,
}: Props & { sway: boolean; dust: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const lostRef = useRef(onContextLost);
  useEffect(() => {
    lostRef.current = onContextLost;
  });
  // Removed on unmount, so R3F's own forceContextLoss() on dispose never counts as a failure.
  useEffect(() => {
    const el = gl.domElement;
    const onLost = () => lostRef.current();
    el.addEventListener('webglcontextlost', onLost);
    return () => el.removeEventListener('webglcontextlost', onLost);
  }, [gl]);
  const colors = useMemo<TokenColors | null>(() => {
    const root = document.querySelector<HTMLElement>('[data-love-root]');
    return root ? readTokenColors(root) : null;
  }, []);
  const palette = useMemo(() => {
    const c = colors;
    const pick = (role: keyof TokenColors) => c?.[role].night;
    return {
      balloons: [pick('primary'), pick('primary-hover'), pick('gold')] as [
        Color,
        Color,
        Color,
      ],
      dust: [pick('gold'), pick('primary')] as [Color, Color],
      spare: [pick('gold'), pick('foreground')] as [Color, Color],
    };
  }, [colors]);
  const balloons = useRef<BalloonsApi | null>(null);
  const wordDust = useRef<WordDustApi | null>(null);
  const shards = useRef<ShardApi | null>(null);
  const blaster = useRef<Group>(null);
  const crates = useRef<InstancedMesh>(null);
  const recoil = useRef({ z: 0 });
  const raycaster = useMemo(() => new Raycaster(), []);

  useEffect(() => {
    const c = crates.current;
    if (!c) return;
    [
      [-4.2, -1.7, -3.5, 0.2],
      [4.6, -1.7, -4.5, -0.3],
      [3.8, -1.05, -4.2, 0.5],
    ].forEach(([x, y, z, r], i) => {
      crateDummy.position.set(x, y, z);
      crateDummy.rotation.set(0, r, 0);
      crateDummy.updateMatrix();
      c.setMatrixAt(i, crateDummy.matrix);
    });
    c.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    const spawnWord = (word: string, gold: boolean) => {
      const points = words.get(word);
      if (!points) return;
      wordDust.current?.spawn(
        points,
        wordWidth(word, WORD_WORLD_WIDTH),
        at,
        gold ? palette.spare : palette.dust,
      );
    };
    apiRef.current = {
      fire(now) {
        const state = stateRef.current;
        if (!state) return { kind: 'empty' };
        raycaster.setFromCamera(aimNdc(aim), camera);
        const target = balloons.current?.hitTest(raycaster.ray) ?? null;
        const r = state.shoot(target, now);
        if (r.kind === 'empty') return r;

        gsap.fromTo(
          recoil.current,
          { z: 0.09 },
          { z: 0, duration: 0.18, ease: 'power2.out', overwrite: true },
        );
        const b = blaster.current;
        if (b) {
          b.localToWorld(muzzle.copy(MUZZLE));
          shards.current?.burst(muzzle, palette.dust);
        }

        if (r.kind === 'pop') {
          balloons.current?.positionOf(r.slot, at);
          shards.current?.burst(at, r.gold ? palette.spare : palette.dust);
          spawnWord(r.word, r.gold);
        } else if (r.kind === 'bossHit' || r.kind === 'bossPop') {
          balloons.current?.positionOf('boss', at);
          balloons.current?.bossHit(r.kind === 'bossPop');
          shards.current?.burst(at, palette.dust);
          if (r.kind === 'bossPop') spawnWord(r.word, true);
        }
        return r;
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, aim, camera, palette, raycaster, stateRef, words]);

  useFrame(({ clock, camera: cam }, delta) => {
    const camera = cam as PerspectiveCamera;
    const t = clock.elapsedTime;
    const scoped = scope.on;
    camera.rotation.order = 'YXZ';
    const breathe = scoped && sway ? 1 : 0;
    camera.rotation.y = look.yaw + Math.sin(t * 0.9) * 0.004 * breathe;
    camera.rotation.x = look.pitch + Math.sin(t * 1.3) * 0.003 * breathe;
    const fov = scoped ? FOV_SCOPE : FOV_WIDE;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, delta * 10);
      camera.updateProjectionMatrix();
    }
    const b = blaster.current;
    if (b) {
      // Gun sits at a camera offset and points down the crosshair ray (barrel is local -Z).
      raycaster.setFromCamera(aimNdc(aim), camera);
      raycaster.ray.at(10, aimPoint);
      b.position.copy(camera.position);
      b.quaternion.copy(camera.quaternion);
      b.translateX(0.3);
      b.translateY(-0.3);
      b.translateZ(-0.7);
      b.lookAt(aimPoint);
      b.rotateY(Math.PI);
      b.translateZ(recoil.current.z);
    }
  });

  if (!colors) return null;
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.2, 0]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={colors.surface.night} roughness={1} />
      </mesh>
      <instancedMesh ref={crates} args={[undefined, undefined, 3]}>
        <boxGeometry args={[1.3, 1.3, 1.3]} />
        <meshStandardMaterial color={colors.background.night} roughness={0.9} />
      </instancedMesh>
      <Balloons
        stateRef={stateRef}
        aim={aim}
        apiRef={balloons}
        colors={palette.balloons}
        onEscape={onEscape}
      />
      <WordDust count={dust} apiRef={wordDust} />
      <ShardBurst apiRef={shards} />
      <group ref={blaster}>
        <mesh>
          <boxGeometry args={[0.14, 0.13, 0.42]} />
          <meshStandardMaterial color={colors.primary.night} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.01, -0.28]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.045, 0.2, 12]} />
          <meshStandardMaterial color={colors.gold.night} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.12, 0.1]} rotation={[0.3, 0, 0]}>
          <boxGeometry args={[0.08, 0.16, 0.09]} />
          <meshStandardMaterial
            color={colors['primary-hover'].night}
            roughness={0.5}
          />
        </mesh>
      </group>
    </>
  );
}
