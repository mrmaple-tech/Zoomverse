// Run: npm test
import assert from 'node:assert/strict';
import { HelioVector, Body } from 'astronomy-engine';
import { eqjToScene, earthBasis, fade, keplerOrbit, AU, LY, MPC } from './coords.ts';
import { scaleBar, lightTime, niceFloor } from './scale.ts';
import { Vector3 } from 'three';
import { deflection } from './geodesic.ts';
import { addTles } from './satellites.ts';
import { passes } from './passes.ts';

// Scale bar picks round numbers and the right unit at each scale.
assert.equal(niceFloor(730), 500);
assert.equal(scaleBar(1000).label, '100 km');
assert.match(scaleBar((2 * AU) / 120).label, /^2 AU$/);
assert.match(scaleBar((4 * LY) / 120).label, /^2 ly$/);
assert.match(scaleBar((300 * MPC) / 120).label, /^200 Mpc$/);
assert.ok(scaleBar(1234).px <= 120);
assert.equal(lightTime(AU), '8.3 light-minutes');
assert.equal(lightTime(411e3), '1.4 light-milliseconds'); // ISS altitude

// Light bending: far from a black hole a ray turns by 2 rs / b (Einstein's value); inside the
// critical impact parameter 3√3/2 rs it is captured.
assert.ok(Math.abs(deflection(200)! / (2 / 200) - 1) < 0.02);
assert.equal(deflection(2.59), null);
assert.notEqual(deflection(2.61), null);

// Fade windows.
assert.equal(fade(5, [0, 1, 8, 9]), 1);
assert.equal(fade(9.5, [0, 1, 8, 9]), 0);
assert.equal(fade(-50, [-Infinity, -Infinity, 8, 9]), 1);

// Ecliptic lies in the XZ plane: Earth's heliocentric position has ~zero Y.
const t = new Date('2026-03-20T12:00:00Z');
const e = HelioVector(Body.Earth, t);
const earth = eqjToScene(e.x, e.y, e.z);
assert.ok(Math.abs(earth.y) < 1e-4, `earth y ${earth.y}`);

// Near the March equinox at 12:00 UTC the Sun is overhead near longitude 0, latitude 0.
const sunDir = earth.clone().negate().normalize();
const lon0 = new Vector3().setFromMatrixColumn(earthBasis(t), 0);
assert.ok(sunDir.dot(lon0) > 0.99, `subsolar dot ${sunDir.dot(lon0)}`);
// …and 6 hours later it is over 90°W, i.e. opposite local +Z's negation (lon90E = -Z).
const t2 = new Date('2026-03-20T18:00:00Z');
const lon90E = new Vector3().setFromMatrixColumn(earthBasis(t2), 2).negate();
assert.ok(sunDir.dot(lon90E) < -0.99, `90E dot ${sunDir.dot(lon90E)}`);

// Pass prediction: a 2019 ISS orbit over New York, and a synthetic geostationary orbit.
addTles('1 25544U 98067A   19156.50900463  .00003075  00000-0  59442-4 0  9992\n2 25544  51.6433  59.2583 0008217  16.4489 347.6017 15.51174618173442');
addTles('1 99999U 19001A   19156.50000000  .00000000  00000-0  00000-0 0  9990\n2 99999   0.0100 000.0000 0001000 000.0000 000.0000  1.00270000    10');
const from = new Date('2019-06-05T12:00:00Z');
const iss = passes(25544, 40.7, -74.0, from);
assert.ok('passes' in iss && iss.passes.length === 5);
for (const p of iss.passes) {
  const min = (+p.set - +p.rise) / 6e4;
  assert.ok(min > 1 && min < 13 && p.maxEl >= 10 && p.maxEl <= 90, `pass ${min} min, ${p.maxEl}°`);
}
assert.ok(iss.passes.some((p) => p.visible)); // a dusk pass that evening
const geo = passes(99999, 40.7, -74.0, from);
assert.ok('always' in geo && Math.abs(geo.always - 43) < 2 && geo.dir === 'S');
assert.ok('never' in passes(99999, -33.9, 151.2, from));

console.log('ok');

// Pluto's orbit is drawn as a J2000 ellipse; it must pass within 0.3 AU of its true position now.
{
  const { keplerSampler } = await import('./coords.ts');
  const { BODIES } = await import('../data/solarSystem.ts');
  const pl = BODIES.find((b) => b.id === 'pluto')!, h = HelioVector(Body.Pluto, new Date());
  const p = eqjToScene(h.x, h.y, h.z), s = keplerSampler(pl.elements!);
  let best = Infinity;
  for (let i = 0; i < 20000; i++) best = Math.min(best, s(i / 20000).distanceTo(p));
  assert.ok(best < 0.3, `Pluto ellipse misses by ${best.toFixed(3)} AU`);
}

// Halley's comet: 0.586 AU from the Sun at perihelion (Feb 1986), ~35 AU at aphelion (Dec 2023).
const halley = keplerOrbit([17.834, 0.96714, 162.26, 58.42, 169.75], Date.parse('1986-02-09'));
assert.ok(Math.abs(halley(Date.parse('1986-02-09')).length() - 0.586) < 0.01);
assert.ok(Math.abs(halley(Date.parse('2023-12-09')).length() - 35.1) < 0.3);
