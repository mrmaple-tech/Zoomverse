// A solar-system body: a sphere at its live position, sized true-to-scale or
// "readable" (never smaller than a few pixels), plus its label.
import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { IcosahedronGeometry, SphereGeometry, Vector3, type BufferGeometry, type Group, type Mesh } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../lib/random.ts';
import { useStore, simDate, selectOnClick, flyOnDoubleClick } from '../store.ts';
import { get } from '../catalog.ts';
import { AU } from '../lib/coords.ts';
import type { Fade } from '../data/layers.ts';
import { Label } from './Label.tsx';
import { MOBILE } from '../lib/device.ts';
import { useFade } from './Space.tsx';

/** One unit sphere shared by every body (and its halo): each used to build its own 8k-vertex copy. */
export const SPHERE = MOBILE ? new SphereGeometry(1, 64, 32) : new SphereGeometry(1, 128, 64);

/**
 * An irregular small body (asteroid, comet nucleus): a sphere pushed in and out by ten broad lobes and smaller bumps and dents,
 * then stretched. `lump` sets how far the lobes reach.
 */
export function lumpyGeometry(seed: number, [lump, sx, sy, sz]: [number, number, number, number]) {
  const r = rng(seed), lobes = Array.from({ length: 26 }, (_, i) => ({
    c: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), a: (r() * 2 - 1) * lump * (i < 10 ? 1 : 0.4), w2: (i < 10 ? 0.3 + r() * 0.5 : 0.1 + r() * 0.15) ** 2,
  }));
  const g = new IcosahedronGeometry(1, MOBILE ? 14 : 24);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g), p = m.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let k = 1;
    for (const l of lobes) k += l.a * Math.exp(-(1 - v.dot(l.c)) / l.w2);
    p.setXYZ(i, v.x * k * sx, v.y * k * sy, v.z * k * sz);
  }
  m.computeVertexNormals();
  return m;
}

interface Props {
  id: string;
  window: Fade;
  /** Readable mode: minimum radius as a fraction of camera distance. */
  minFrac?: number;
  /** Sphere material (and any extras sized with the body, e.g. rings). */
  children: ReactNode;
  label?: boolean;
  onFrame?: (mesh: Mesh) => void;
  /** Shape (default: the shared unit sphere). */
  geometry?: BufferGeometry;
}

export function Body({ id, window, minFrac = 0.006, children, label = true, onFrame, geometry = SPHERE }: Props) {
  const obj = get(id);
  const group = useRef<Group>(null!);
  const mesh = useRef<Mesh>(null!);
  // Up close a body is always drawn (you may have flown to it); its label keeps the full window.
  useFade([-Infinity, -Infinity, window[2], window[3]], group);
  useFrame(() => {
    const { logD, readable } = useStore.getState();
    group.current.position.copy(obj.pos(simDate())).divideScalar(AU);
    const R = obj.radiusM ?? 0;
    const r = readable ? Math.max(R, minFrac * 10 ** logD) : R;
    mesh.current.scale.setScalar(r / AU);
    onFrame?.(mesh.current);
  });
  return (
    <group ref={group}>
      <mesh ref={mesh} geometry={geometry} onClick={selectOnClick(id)} onDoubleClick={flyOnDoubleClick(id)}>
        {children}
      </mesh>
      {label && <Label id={id} text={obj.name} window={window} />}
    </group>
  );
}
