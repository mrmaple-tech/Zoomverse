// Comets (with tails that grow near the Sun), asteroids, Parker Solar Probe, the moons of Jupiter and
// Saturn, and the James Webb Space Telescope.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PlaneGeometry, Vector3, type Group } from 'three';
import { AU, keplerSampler } from '../lib/coords.ts';
import { simDate } from '../store.ts';
import { get } from '../catalog.ts';
import { JWST, MOONS, ORBITERS, type Orbiter } from '../data/solarSystem.ts';
import { Body } from '../scene/Body.tsx';
import { Glow } from '../scene/Glow.tsx';
import { Orbit } from '../scene/Orbit.tsx';
import { Fader } from '../scene/Space.tsx';
import { tailMaterial } from '../scene/materials.ts';
import { Planet } from './InnerSolarLayer.tsx';

const I = Infinity;
// x in [-1, 1], y in [0, 1]: the tail material bends it to face the camera
const TAIL = new PlaneGeometry(2, 1, 1, 16).translate(0, 0.5, 0);
const Y = new Vector3(0, 1, 0), dir = new Vector3(), vel = new Vector3();

function Tail({ o }: { o: Orbiter }) {
  const root = useRef<Group>(null!), ion = useRef<Group>(null!), dust = useRef<Group>(null!), coma = useRef<Group>(null!);
  const [ionMat, dustMat] = useMemo(() => [tailMaterial('#8cc4ff'), tailMaterial('#ffe2b0')], []);
  useFrame(() => {
    const t = simDate(), p = get(o.id).pos(t), r = p.length() / AU;
    // sunlight boils the ice off: nothing past ~5 AU, longest at perihelion
    const L = Math.min(1.2, o.tail! / (r * r)) * Math.max(0, Math.min(1, (5 - r) / 2));
    root.current.visible = L > 1e-5;
    if (!root.current.visible) return;
    root.current.position.copy(p).divideScalar(AU);
    // the ion tail streams straight away from the Sun; the dust tail curves back along the orbit
    dir.copy(p).normalize();
    ion.current.quaternion.setFromUnitVectors(Y, dir);
    ion.current.scale.set(L * 0.025, L, L * 0.025);
    vel.copy(p).sub(get(o.id).pos(new Date(t.getTime() - 864e5))).normalize();
    dust.current.quaternion.setFromUnitVectors(Y, dir.addScaledVector(vel, -0.35).normalize());
    dust.current.scale.set(L * 0.06, L * 0.6, L * 0.06);
    coma.current.scale.setScalar(Math.min(L, 0.4) * 0.12);
  });
  return (
    <group ref={root} visible={false}>
      {/* shaped in the shader, so three.js can't know its bounds: never cull it */}
      <group ref={ion}><mesh geometry={TAIL} material={ionMat} frustumCulled={false} /></group>
      <group ref={dust}><mesh geometry={TAIL} material={dustMat} frustumCulled={false} /></group>
      <group ref={coma}><Glow size={1} color="#d8ecff" opacity={0.9} /></group>
    </group>
  );
}

const ORBIT_COLOR = { comet: '#7fd3c4', rock: '#b3a48c', craft: '#ffb36b' };

export function SmallBodiesLayer() {
  const orbits = useMemo(() => ORBITERS.map((o) => keplerSampler(o.elements)), []);
  return (
    <>
      {ORBITERS.map((o, i) => (
        <group key={o.id}>
          <Planet b={o} minFrac={o.tail ? 0.003 : 0.004} />
          {o.tail && <Fader window={[-I, -I, o.fade[2], o.fade[3]]}><Tail o={o} /></Fader>}
          <Fader window={[o.fade[0] - 0.4, o.fade[1] - 0.4, o.fade[2], o.fade[3]]}>
            <Orbit sample={orbits[i]} color={o.tail ? ORBIT_COLOR.comet : o.type === 'Spacecraft' ? ORBIT_COLOR.craft : ORBIT_COLOR.rock} opacity={0.16} />
          </Fader>
        </group>
      ))}
      {MOONS.map((m) => <Planet key={m.id} b={m} minFrac={0.003} />)}
      <Body id={JWST.id} window={[8.4, 9.0, 9.9, 10.3]} minFrac={0.003}>
        <meshBasicMaterial color="#e8c15a" />
      </Body>
    </>
  );
}
