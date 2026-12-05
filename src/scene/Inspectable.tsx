// A procedural object you can fly to and explore (galaxy, nebula): a light point cloud for viewing
// from afar, swapped for a far denser one while you're at it. The dense one is built the first time
// you fly there and kept for revisits, but only drawn while you're there: otherwise every place you'd
// visited would keep drawing 100k+ points from across the universe.
import { useEffect, useState, type ReactNode } from 'react';
import type { Quaternion } from 'three';
import { useStore } from '../store.ts';
import { get } from '../catalog.ts';
import type { Fade } from '../data/layers.ts';
import { Label } from './Label.tsx';
import { Glow } from './Glow.tsx';
import { Fader, atObject } from './Space.tsx';
import { PointCloud } from './PointCloud.tsx';
import { useCloud, type CloudStep } from './useCloud.ts';

const EPOCH = new Date(0); // these don't move

interface Props {
  id: string;
  name: string;
  /** Shown within these zooms, and always while focused. */
  window: Fade;
  label: Fade;
  position: [number, number, number];
  quaternion?: Quaternion;
  /** Worker recipes for the light and the detailed cloud. */
  coarse: CloudStep[];
  fine: CloudStep[];
  /** World size (parent units) of a size-1 point, from afar and up close. */
  size: [number, number];
  /** From afar a soft halo stands in for the object's light; up close its own haze does that. */
  glow?: { size: number; color: string; opacity?: number };
  /** Extra content placed with it (same position). */
  children?: ReactNode;
}

export function Inspectable({ id, name, window, label, position, quaternion, coarse, fine, size, glow, children }: Props) {
  const focused = useStore((s) => atObject(id, s));
  // drawn in detail while you're at it, or still near it (flying away, or focused on a neighbor)
  const nearby = useStore((s) => {
    const o = get(id);
    return atObject(id, s) || s.focus.distanceTo(o.pos(EPOCH)) + 10 ** s.logD < 10 ** o.viewLogD * 3;
  });
  const [detail, setDetail] = useState(false);
  if (focused && !detail) setDetail(true);
  const far = useCloud(coarse);
  const near = useCloud(detail ? fine : null); // the light one stays up until this arrives
  const close = nearby && near;
  // left behind: free its GPU buffers (the arrays stay, so a revisit just re-uploads them)
  useEffect(() => { if (near && !close) near.dispose(); }, [near, close]);
  return (
    <Fader window={window} id={id}>
      <group position={position}>
        <group quaternion={quaternion}>
          {close ? <PointCloud geometry={near} worldSize={size[1]} /> : far && <PointCloud geometry={far} worldSize={size[0]} />}
        </group>
        {glow && !close && <Glow size={glow.size} color={glow.color} opacity={glow.opacity ?? 0.7} />}
        {children}
        <Label id={id} text={name} window={label} />
      </group>
    </Fader>
  );
}
