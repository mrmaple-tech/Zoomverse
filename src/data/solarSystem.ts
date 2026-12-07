import { Body } from 'astronomy-engine';
import type { Fade } from './layers.ts';

export interface Look {
  /** Base, light and accent colors. */
  colors: [string, string, string];
  /** Latitude band frequency (0 = rocky, noise-only surface). */
  bands: number;
  /** How much the bands swirl. */
  turb: number;
  /** Atmosphere rim strength. */
  rim: number;
  /** Jupiter's Great Red Spot; Saturn's north-polar hexagon. */
  spot?: boolean;
  hex?: boolean;
  /** Polar ice caps begin at this sine of latitude (Mars). */
  caps?: number;
  /** Has rings that shadow it (Saturn; drawn in its equatorial plane, its local y = 0). */
  rings?: boolean;
  /** Irregular shape for small bodies: [lumpiness, stretch x, y, z]. */
  shape?: [number, number, number, number];
  /** Rotation period in hours, for worlds whose features you'd see turn. */
  spinHours?: number;
}

export interface SolarBody {
  id: string;
  name: string;
  body: Body;
  type: string;
  radiusKm: number;
  /** Procedural surface (Earth and Moon use photo textures instead). */
  look?: Look;
  /** Orbital period in days (for drawing the orbit line). */
  periodDays: number;
  /** J2000 ecliptic elements [a AU, e, i°, node°, perihelion longitude°]: draws the orbit as an ellipse
   * instead of sampling the ephemeris (Pluto's is integrated numerically, ~90 ms for a full orbit). */
  elements?: [number, number, number, number, number];
  layer: 1 | 2 | 3;
  fade: Fade;
  fact: string;
}

const I = Infinity;
const INNER: Fade = [8.2, 9.0, 13.2, 14.0];
const OUTER: Fade = [11.2, 12.0, 15.2, 16.0];

export const SUN = {
  id: 'sun', name: 'Sun', type: 'G-type main-sequence star', radiusKm: 696_000,
  fade: [-I, -I, 16.6, 17.4] as Fade,
  fact: 'The Sun holds 99.86% of all the mass in the solar system.',
};

export const BODIES: SolarBody[] = [
  { id: 'earth', name: 'Earth', body: Body.Earth, type: 'Terrestrial planet', radiusKm: 6371, periodDays: 365.256, layer: 1, fade: [-I, -I, 13.4, 14.2],
    fact: 'Earth is the densest planet in the solar system, and the only one not named after a god.' },
  { id: 'moon', name: 'Moon', body: Body.Moon, type: 'Natural satellite', radiusKm: 1737.4, periodDays: 27.3217, layer: 1, fade: [-I, -I, 9.8, 10.4],
    fact: 'The Moon drifts about 3.8 cm farther from Earth every year.' },
  { id: 'mercury', name: 'Mercury', body: Body.Mercury, type: 'Terrestrial planet', radiusKm: 2439.7, look: { colors: ['#5f5a55', '#a39d95', '#3e3a37'], bands: 0, turb: 0, rim: 0 }, periodDays: 87.969, layer: 2, fade: INNER,
    fact: 'A day on Mercury (sunrise to sunrise) lasts two of its years.' },
  { id: 'venus', name: 'Venus', body: Body.Venus, type: 'Terrestrial planet', radiusKm: 6051.8, look: { colors: ['#c99a55', '#f3e2b8', '#b88a4a'], bands: 7, turb: 5, rim: 0.7 }, periodDays: 224.701, layer: 2, fade: INNER,
    fact: 'Venus spins backwards, so the Sun rises in the west there.' },
  { id: 'mars', name: 'Mars', body: Body.Mars, type: 'Terrestrial planet', radiusKm: 3389.5, look: { colors: ['#8a3a1f', '#cf7a4c', '#5a2614'], bands: 0, turb: 0, rim: 0.25, caps: 0.9 }, periodDays: 686.98, layer: 2, fade: INNER,
    fact: 'Olympus Mons on Mars is about 2.5 times taller than Mount Everest.' },
  { id: 'jupiter', name: 'Jupiter', body: Body.Jupiter, type: 'Gas giant', radiusKm: 69_911, look: { colors: ['#a87a52', '#efe3cf', '#a8704c'], bands: 28, turb: 3, rim: 0.35, spot: true, spinHours: 9.925 }, periodDays: 4332.59, layer: 3, fade: OUTER,
    fact: 'The Great Red Spot is a storm wider than Earth that has raged for centuries.' },
  { id: 'saturn', name: 'Saturn', body: Body.Saturn, type: 'Gas giant', radiusKm: 58_232, look: { colors: ['#b8975f', '#f1e2bb', '#9c7c48'], bands: 34, turb: 1.5, rim: 0.3, hex: true, rings: true, spinHours: 10.56 }, periodDays: 10_759.22, layer: 3, fade: OUTER,
    fact: 'Saturn is less dense than water. Its rings are mostly only about 10 m thick.' },
  { id: 'uranus', name: 'Uranus', body: Body.Uranus, type: 'Ice giant', radiusKm: 25_362, look: { colors: ['#86cbd6', '#c3f0f2', '#78b9c6'], bands: 9, turb: 0.8, rim: 0.8 }, periodDays: 30_688.5, layer: 3, fade: OUTER,
    fact: 'Uranus rolls around the Sun on its side, tilted 98°.' },
  { id: 'neptune', name: 'Neptune', body: Body.Neptune, type: 'Ice giant', radiusKm: 24_622, look: { colors: ['#2a4fc0', '#6a95ee', '#16307a'], bands: 13, turb: 2.5, rim: 0.8 }, periodDays: 60_182, layer: 3, fade: OUTER,
    fact: 'Neptune has the fastest winds measured in the solar system, over 2,000 km/h.' },
  { id: 'pluto', name: 'Pluto', body: Body.Pluto, type: 'Dwarf planet', radiusKm: 1188.3, look: { colors: ['#7d6650', '#e6d5bc', '#4f3d2e'], bands: 0, turb: 0, rim: 0.1 }, periodDays: 90_560, elements: [39.482, 0.2488, 17.14, 110.3, 224.07], layer: 3, fade: OUTER,
    fact: 'Pluto has a giant heart-shaped region, Tombaugh Regio; its left half is a vast glacier of nitrogen ice called Sputnik Planitia.' },
];

/** Saturn's north pole (RA h, Dec °) for orienting its rings. */
export const SATURN_POLE = { ra: 40.589 / 15, dec: 83.537 };

/** Main asteroid belt extent in AU. */
export const ASTEROID_BELT = { inner: 2.1, outer: 3.3, count: 4500 };

export interface Probe {
  id: string;
  name: string;
  /** Direction (RA h, Dec °), distance in AU at epoch, and outward speed in AU/yr. */
  ra: number; dec: number; distAU: number; epoch: string; auPerYear: number;
  type?: string; size?: string;
  fact: string;
}

export const PROBES: Probe[] = [
  { id: 'voyager-1', name: 'Voyager 1', ra: 17.22, dec: 12.1, distAU: 162.5, epoch: '2024-01-01', auPerYear: 3.57,
    fact: 'Launched in 1977, Voyager 1 crossed the heliopause in 2012, the first human-made object in interstellar space.' },
  { id: 'voyager-2', name: 'Voyager 2', ra: 19.95, dec: -59.4, distAU: 136.0, epoch: '2024-01-01', auPerYear: 3.2,
    fact: 'Voyager 2 is the only spacecraft to have visited Uranus and Neptune.' },
  { id: 'new-horizons', name: 'New Horizons', ra: 19.6, dec: -20.4, distAU: 58.6, epoch: '2024-01-01', auPerYear: 2.9, type: 'Kuiper belt spacecraft', size: 'about 2.7 m across',
    fact: 'Took the first close-up photos of Pluto in 2015, then flew past Arrokoth, the most distant world ever visited, on New Year\'s Day 2019.' },
  { id: 'pioneer-10', name: 'Pioneer 10', ra: 5.2, dec: 26, distAU: 135, epoch: '2024-01-01', auPerYear: 2.54, size: 'about 2.7 m dish',
    fact: 'The first spacecraft to cross the asteroid belt and visit Jupiter (1973). Silent since 2003, it carries a plaque showing who sent it.' },
  { id: 'pioneer-11', name: 'Pioneer 11', ra: 18.8, dec: -8.6, distAU: 114, epoch: '2024-01-01', auPerYear: 2.35, size: 'about 2.7 m dish',
    fact: 'The first spacecraft to fly past Saturn (1979). It fell silent in 1995 and is drifting toward the constellation Aquila.' },
];

export type Elements = [number, number, number, number, number];

/** Comets, asteroids and a spacecraft on fixed Kepler orbits (J2000 ecliptic elements, perihelion date). */
export interface Orbiter {
  id: string; name: string; type: string; radiusKm: number;
  elements: Elements; perihelion: string;
  /** Tail length scale (AU at 1 AU from the Sun) for comets. */
  tail?: number;
  look: Look;
  fade: Fade;
  fact: string;
}

const ROCK: Look = { colors: ['#4a4642', '#8a847c', '#2e2b28'], bands: 0, turb: 0, rim: 0 };
const ICE: Look = { colors: ['#2a2622', '#5a544c', '#1a1816'], bands: 0, turb: 0, rim: 0 };
const ice = (shape: Look['shape']): Look => ({ ...ICE, shape });
// ponytail: osculating elements drift (planets tug on them); positions are good to a few degrees for decades
export const ORBITERS: Orbiter[] = [
  { id: 'halley', name: "Halley's Comet", type: 'Periodic comet', radiusKm: 5.5, elements: [17.834, 0.96714, 162.26, 58.42, 169.75], perihelion: '1986-02-09', tail: 0.25, look: ice([0.3, 1.5, 0.85, 0.8]), fade: [10.4, 11.2, 14.6, 15.4],
    fact: 'Seen every 75–76 years since at least 240 BC. It orbits backwards compared with the planets, and next swings past the Sun in July 2061.' },
  { id: 'hale-bopp', name: 'Comet Hale–Bopp', type: 'Long-period comet', radiusKm: 30, elements: [186.5, 0.9951, 89.43, 282.47, 53.06], perihelion: '1997-04-01', tail: 0.7, look: ice([0.18, 1.15, 0.95, 0.9]), fade: [10.4, 11.2, 15.4, 16.2],
    fact: 'The Great Comet of 1997 stayed visible to the naked eye for a record 18 months. Its nucleus is about 60 km wide, and it won\'t be back until around the year 4400.' },
  { id: '67p', name: 'Comet 67P/Churyumov–Gerasimenko', type: 'Jupiter-family comet', radiusKm: 2, elements: [3.4628, 0.6405, 7.04, 50.18, 62.98], perihelion: '2021-11-02', tail: 0.03, look: ice([0.35, 1.45, 1, 0.9]), fade: [10.4, 11.2, 12.6, 13.2],
    fact: 'A rubber-duck-shaped comet 4 km long. ESA\'s Rosetta orbited it for two years, and its lander Philae made the first landing on a comet in 2014.' },
  { id: 'ceres', name: 'Ceres', type: 'Dwarf planet (asteroid belt)', radiusKm: 469.7, elements: [2.7675, 0.0758, 10.593, 80.305, 153.9], perihelion: '2018-04-28', look: { colors: ['#4d4a47', '#8c8781', '#e8e6e0'], bands: 0, turb: 0, rim: 0 }, fade: [10.4, 11.2, 12.3, 12.9],
    fact: 'The largest object in the asteroid belt, holding about 40% of its mass. NASA\'s Dawn found bright salt deposits in Occator crater, left by briny water from below.' },
  { id: 'vesta', name: 'Vesta', type: 'Asteroid', radiusKm: 262.7, elements: [2.3615, 0.0887, 7.14, 103.85, 254.58], perihelion: '2018-05-10', look: { colors: ['#6e665c', '#a9a093', '#4a433a'], bands: 0, turb: 0, rim: 0, shape: [0.12, 1.05, 0.88, 1] }, fade: [10.4, 11.2, 12.3, 12.9],
    fact: 'The brightest asteroid, sometimes visible to the naked eye. A giant impact gouged a crater 500 km wide at its south pole; about 1 in 20 meteorites found on Earth came from Vesta.' },
  // perihelion worked back from its discovery pass by Earth in September 1999
  { id: 'bennu', name: 'Bennu', type: 'Near-Earth asteroid', radiusKm: 0.245, elements: [1.1264, 0.2037, 6.035, 2.061, 68.28], perihelion: '1999-11-17', look: { colors: ['#2c2a28', '#55514c', '#1c1a19'], bands: 0, turb: 0, rim: 0, shape: [0.07, 1, 0.9, 1] }, fade: [9.6, 10.4, 11.6, 12.2],
    fact: 'A loose pile of rubble about 500 m wide. NASA\'s OSIRIS-REx scooped up 121 g of it and dropped the sample back to Earth in 2023.' },
  // ponytail: orbit orientation approximate (in Venus's plane, aphelion where it last met Venus in Nov 2024)
  { id: 'parker-solar-probe', name: 'Parker Solar Probe', type: 'Spacecraft', radiusKm: 0.0015, elements: [0.3877, 0.8816, 3.39, 76.68, 142.7], perihelion: '2024-12-24T11:53:00Z', look: ROCK, fade: [9.6, 10.4, 11.4, 12.0],
    fact: 'The fastest object ever built: at its closest, 6.1 million km from the Sun\'s surface, it moves at 192 km/s, fast enough to cross the US in 25 seconds.' },
];

/** Moons beyond Earth's. Jupiter's four come from astronomy-engine; Titan and Enceladus circle in Saturn's ring plane. */
export interface Moon {
  id: string; name: string; planet: 'jupiter' | 'saturn'; type: string; radiusKm: number; look: Look; fade: Fade;
  /** Orbit radius (km) and period (days), for the ones without an ephemeris. */
  aKm?: number; periodDays?: number;
  fact: string;
}
const MOON_FADE: Fade = [7.4, 8.0, 10.0, 10.6];
export const MOONS: Moon[] = [
  { id: 'io', name: 'Io', planet: 'jupiter', type: 'Moon of Jupiter', radiusKm: 1821.6, look: { colors: ['#c9a33a', '#f2e48a', '#6a3a14'], bands: 0, turb: 0, rim: 0 }, fade: MOON_FADE,
    fact: 'The most volcanic world known, with over 400 active volcanoes: Jupiter\'s tides squeeze and heat its insides.' },
  { id: 'europa', name: 'Europa', planet: 'jupiter', type: 'Moon of Jupiter', radiusKm: 1560.8, look: { colors: ['#a89a86', '#efe8dc', '#8a5a3c'], bands: 0, turb: 0, rim: 0 }, fade: MOON_FADE,
    fact: 'Under its cracked ice shell lies a salty ocean with about twice as much water as all of Earth\'s oceans.' },
  { id: 'ganymede', name: 'Ganymede', planet: 'jupiter', type: 'Moon of Jupiter', radiusKm: 2634.1, look: { colors: ['#5d5348', '#a89c8c', '#3e362e'], bands: 0, turb: 0, rim: 0 }, fade: MOON_FADE,
    fact: 'The largest moon in the solar system, bigger than Mercury, and the only moon with its own magnetic field.' },
  { id: 'callisto', name: 'Callisto', planet: 'jupiter', type: 'Moon of Jupiter', radiusKm: 2410.3, look: { colors: ['#3e362f', '#7d7366', '#25201b'], bands: 0, turb: 0, rim: 0 }, fade: MOON_FADE,
    fact: 'One of the most heavily cratered worlds known; its surface has barely changed in 4 billion years.' },
  { id: 'titan', name: 'Titan', planet: 'saturn', type: 'Moon of Saturn', radiusKm: 2574.7, aKm: 1_221_870, periodDays: 15.945, look: { colors: ['#b07a2a', '#e0b060', '#8a5a1a'], bands: 4, turb: 1, rim: 0.9 }, fade: MOON_FADE,
    fact: 'The only moon with a thick atmosphere, and the only world besides Earth known to have lakes and seas on its surface, of liquid methane and ethane.' },
  { id: 'enceladus', name: 'Enceladus', planet: 'saturn', type: 'Moon of Saturn', radiusKm: 252.1, aKm: 237_948, periodDays: 1.370218, look: { colors: ['#c8d2da', '#ffffff', '#a8b8c6'], bands: 0, turb: 0, rim: 0 }, fade: MOON_FADE,
    fact: 'Geysers at its south pole spray water from an underground ocean into space, feeding Saturn\'s E ring.' },
];

/** James Webb Space Telescope: about 1.5 million km beyond Earth, at the Sun–Earth L2 point. */
export const JWST = {
  id: 'jwst', name: 'James Webb Space Telescope', type: 'Space telescope (Sun–Earth L2)', size: 'Sunshield 21 × 14 m', distKm: 1.5e6,
  fact: 'The largest telescope in space, with a 6.5 m gold-coated mirror. Its sunshield keeps it below −220 °C so it can see faint infrared light from the first galaxies.',
};

export const HELIOSPHERE = {
  /** Direction the heliosphere's nose points (upwind of the interstellar flow), ecliptic lon/lat. */
  noseLon: 255.4, noseLat: 5.2,
  terminationShockAU: 90, heliopauseAU: 120,
  oortInnerAU: 2000, oortOuterAU: 100_000,
};

export const HELIO_OBJECTS = [
  { id: 'asteroid-belt', name: 'Asteroid belt', type: 'Ring of rocky bodies', radiusAU: ASTEROID_BELT.outer,
    fact: 'Millions of rocks between Mars and Jupiter, yet all together they weigh only about 3% as much as our Moon.' },
  { id: 'kuiper-belt', name: 'Kuiper belt', type: 'Ring of icy bodies', radiusAU: 50,
    fact: 'A ring of icy leftovers beyond Neptune, from about 30 to 50 AU. Pluto, Haumea, Makemake and Arrokoth live here.' },
  { id: 'heliopause', name: 'Heliopause', type: 'Boundary of the heliosphere', radiusAU: HELIOSPHERE.heliopauseAU,
    fact: "Where the Sun's solar wind is stopped by the interstellar medium; both Voyagers have crossed it." },
  { id: 'oort-cloud', name: 'Oort cloud', type: 'Hypothesized comet reservoir', radiusAU: HELIOSPHERE.oortOuterAU,
    fact: 'Nobody has directly seen an Oort cloud object; we infer it from long-period comets.' },
];
