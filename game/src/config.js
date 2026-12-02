// Neon Delta Grand Prix — configuration.
// An original top-down circuit racer: three laps of the Delta Ring, a river-bend
// circuit drawn from a closed spline, against three rival cars.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK = {
  // Closed-loop control points (world coordinates, 2600 x 1700 world).
  points: [
    [1300, 220], [1780, 260], [2150, 470], [2280, 830], [2050, 1150],
    [2240, 1420], [1780, 1560], [1300, 1470], [820, 1580], [430, 1380],
    [300, 1020], [470, 700], [330, 400], [760, 210],
  ],
  halfWidth: 92,
};
export const CAR = {
  accel: 340, brake: 520, reverseAccel: 140,
  maxSpeed: 430, maxReverse: 110, drag: 0.55, gripTurn: 2.9,
  offroadMax: 150, offroadDrag: 2.6,
};
export const COLOURS = {
  player: '#ffd23f', rivals: ['#ef476f', '#118ab2', '#9b5de5'],
};
