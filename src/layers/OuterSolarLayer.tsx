import { useMemo } from 'react';
import { Quaternion, Vector3 } from 'three';
import { ASTEROID_BELT, BODIES, SATURN_POLE } from '../data/solarSystem.ts';
import { LAYERS } from '../data/layers.ts';
import { eclDir, radecDir } from '../lib/coords.ts';
import { Label } from '../scene/Label.tsx';
import { gauss, rng } from '../lib/random.ts';
import { ringMaterial } from '../scene/materials.ts';
import { Fader } from '../scene/Space.tsx';
import { PointCloud, cloud } from '../scene/PointCloud.tsx';
import { Orbits, Planet } from './InnerSolarLayer.tsx';

const LAYER = LAYERS[2];
const BELT_FADE = [10.6, 11.4, 12.3, 12.9] as const;
const KUIPER_FADE = [11.8, 12.5, 14.4, 15.2] as const;
// Saturn's poles point along its real axis, so its bands, hexagon and rings share one equator
const SATURN_TILT = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), radecDir(SATURN_POLE.ra, SATURN_POLE.dec));

function AsteroidBelt() {
  const geometry = useMemo(() => {
    const r = rng(7), c = cloud();
    const { inner, outer, count } = ASTEROID_BELT;
    for (let i = 0; i < count; i++) {
      const a = inner + (outer - inner) * (r() + r()) / 2;
      const th = r() * Math.PI * 2;
      const b = 0.55 + r() * 0.45;
      c.push(a * Math.cos(th), gauss(r) * 0.06 * a, -a * Math.sin(th), 0.75 * b, 0.68 * b, 0.6 * b, 1.4 + r(), (2 * Math.PI) / (365.25 * a ** 1.5));
    }
    return c.build();
  }, []);
  return <PointCloud geometry={geometry} opacity={0.4} spin />;
}

/** Icy bodies beyond Neptune, 30–50 AU, bunched at 39.4 AU (Pluto's 3:2 resonance) and 42–48 AU (the classical belt). */
function KuiperBelt() {
  const geometry = useMemo(() => {
    const r = rng(13), c = cloud();
    for (let i = 0; i < 7000; i++) {
      const k = r();
      const a = k < 0.25 ? 39.4 + gauss(r) * 0.4 : k < 0.75 ? 42 + r() * 6 : 30 + r() * 20;
      const th = r() * Math.PI * 2, b = 0.4 + r() * 0.4;
      c.push(a * Math.cos(th), gauss(r) * (k < 0.5 ? 0.06 : 0.18) * a, -a * Math.sin(th), 0.62 * b, 0.7 * b, 0.82 * b, 1.3 + r() * 0.8, (2 * Math.PI) / (365.25 * a ** 1.5));
    }
    return c.build();
  }, []);
  return <PointCloud geometry={geometry} opacity={0.45} spin />;
}

export function OuterSolarLayer() {
  const rings = useMemo(ringMaterial, []);
  return (
    <>
      {BODIES.filter((b) => b.layer === 3).map((b) => (
        <Planet key={b.id} b={b} tilt={b.id === 'saturn' ? SATURN_TILT : undefined}>
          {b.id === 'saturn' && (
            <mesh rotation-x={-Math.PI / 2} material={rings}>
              <ringGeometry args={[1.235, 2.34, 256, 1]} />
            </mesh>
          )}
        </Planet>
      ))}
      <Orbits layer={3} fade={LAYER.fade} />
      <Fader window={BELT_FADE}><AsteroidBelt /></Fader>
      <Fader window={KUIPER_FADE}><KuiperBelt /></Fader>
      <Label id="asteroid-belt" text="Asteroid belt" variant="faint" window={[10.8, 11.4, 12.3, 12.9]} position={eclDir(200, 0).multiplyScalar(2.9).toArray()} />
      <Label id="kuiper-belt" text="Kuiper belt" variant="faint" window={[12.3, 12.8, 14.2, 14.8]} position={eclDir(200, 0).multiplyScalar(44).toArray()} />
    </>
  );
}
