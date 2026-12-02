// Sahara Switchback GP: shared constants, the two circuits and the entry list.
// Everything is plain data so track.js, cars.js and render.js agree on sizes.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120;          // fixed physics step, seconds
export const SAMPLES = 900;           // centreline samples per circuit
export const TRACK_WIDTH = 124;       // asphalt width in world units
export const TOTAL_LAPS = 3;
export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;

// Two original circuits. Points are a closed loop of control points that
// track.js smooths into the centreline; palettes recolour ground and kerbs.
export const CIRCUITS = [
  {
    id: 'sahara',
    name: 'Sahara Switchback',
    tagline: 'Dust, hairpins and one very long straight',
    ground: '#c99a55', groundDark: '#b98a47', infield: '#a8a04e',
    asphalt: '#3c3f46', kerbA: '#d8402e', kerbB: '#f4ead8',
    tree: '#5d7a33', rock: '#8a6a44',
    points: [
      [0, 0], [430, -46], [780, -24], [1010, 130], [925, 345], [635, 315],
      [478, 438], [528, 662], [838, 728], [1005, 912], [772, 1095],
      [428, 1022], [268, 1195], [-85, 1132], [-305, 905], [-148, 702],
      [-392, 525], [-532, 302], [-368, 92], [-168, -62],
    ],
  },
  {
    id: 'palm',
    name: 'Palm Coast Loop',
    tagline: 'Fast sweepers round the lagoon',
    ground: '#69a85e', groundDark: '#5b9852', infield: '#7fb069',
    asphalt: '#363b44', kerbA: '#1f7a8c', kerbB: '#f7f3e3',
    tree: '#2e6b34', rock: '#7d8a7a',
    points: [
      [0, 0], [520, -70], [900, 40], [1050, 330], [830, 520], [880, 820],
      [560, 980], [210, 880], [60, 1130], [-330, 1080], [-520, 760],
      [-300, 540], [-560, 300], [-420, 40], [-190, -70],
    ],
  },
];

// The field: the player first, then seven rivals with distinct silhouettes
// (spoiler / fin / plain), colours and pace so a screenshot tells them apart.
export const ENTRIES = [
  { name: 'YOU',   color: '#ffb400', stripe: '#173a5e', shape: 'wing',  skill: 1.0 },
  { name: 'ZARA',  color: '#e23b3b', stripe: '#ffffff', shape: 'wing',  skill: 0.985 },
  { name: 'OMAR',  color: '#2e7de2', stripe: '#ffd23f', shape: 'fin',   skill: 0.972 },
  { name: 'LINA',  color: '#8e44ad', stripe: '#ffffff', shape: 'wing',  skill: 0.96 },
  { name: 'KOFI',  color: '#16a085', stripe: '#0b2e2a', shape: 'plain', skill: 0.95 },
  { name: 'MIRA',  color: '#f2f2f2', stripe: '#e23b3b', shape: 'fin',   skill: 0.94 },
  { name: 'TARIQ', color: '#2c3e50', stripe: '#ffb400', shape: 'plain', skill: 0.928 },
  { name: 'SANA',  color: '#ff7f50', stripe: '#173a5e', shape: 'wing',  skill: 0.915 },
];
