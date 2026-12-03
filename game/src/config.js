// Neon Delta Grand Prix — shared constants.
// One race: three laps of the Delta Ring, player against three rivals.
export const VIEW = { w: 1280, h: 720 };
export const STEP_S = 1 / 60;
export const LAPS_TO_WIN = 3;
export const WORLD_W = 2400;
export const WORLD_H = 1600;

// Delta Ring control points, in world pixels, driven clockwise from the top.
export const TRACK_PTS = [
  [1200, 180], [1650, 240], [1980, 430], [2100, 760], [1900, 1010],
  [2060, 1300], [1680, 1460], [1200, 1380], [760, 1480], [420, 1290],
  [280, 950], [430, 640], [300, 360], [720, 190],
];
export const ROAD_HALF = 88;
export const SAMPLES_PER_SEGMENT = 20;

export const CAR_SPEC = {
  accel: 305,
  brake: 470,
  reverseTop: 95,
  topSpeed: 402,
  roadDrag: 0.55,
  offroadDrag: 2.4,
  offroadTop: 138,
  turnRate: 2.65,
};

export const PAINT = {
  player: '#22d3ee',
  rivals: ['#f472b6', '#fbbf24', '#34d399'],
};

// Every car has a name tag over it and its own silhouette (shape index):
// 0 sleek arrow (player), 1 big-wing, 2 wide-body, 3 short hatch.
export const RACER_NAMES = ['YOU', 'VEX', 'MIRA', 'OTTO'];
export const RACER_PACES = [0.95, 0.97, 0.99];
