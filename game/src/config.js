// Emberwick Lantern Maze: shared sizes, palette and the three level recipes.
// One canvas, one logical size: every screenshot and every desktop window
// shows the same board, panel and HUD, scaled to fit.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 104, width: 828, height: 588 };
export const PANEL = { x: 884, y: 104, width: 368, height: 588 };

export const PALETTE = {
  night: '#070b18',
  nightSoft: '#0d1530',
  panel: '#101a38',
  panelEdge: '#2b3d73',
  gold: '#ffc857',
  goldDeep: '#e08a1e',
  parchment: '#f7e8c3',
  ink: '#eaf0ff',
  muted: '#9db0dd',
  tealWall: '#1f7a7d',
  tealWallTop: '#4fe0cf',
  floorA: '#2a3f7d',
  floorB: '#223468',
  floorLitA: '#574a7d',
  floorLitB: '#4a3f70',
  fog: '#05081a',
  violet: '#c9a7ff',
  wisp: '#7df2ff',
  danger: '#ff6b7a',
  green: '#7fe0a8',
};

// Each level is bigger and adds one idea the player must route around.
// Level 1 teaches keys and doors. Level 2 adds one-way gates.
// Level 3 adds a second door and faster, denser wisps.
export const LEVELS = [
  {
    name: 'Emberwick Gate',
    cols: 17,
    rows: 13,
    doors: 1,
    oneWays: 0,
    wisps: 1,
    wispSpeed: 0.85,
    embers: 7,
    traps: 3,
    oilFlasks: 2,
    parSeconds: 75,
    lesson: 'Find the brass key. Open the gold door. Reach the exit arch.',
  },
  {
    name: 'Violet Turnstiles',
    cols: 21,
    rows: 15,
    doors: 1,
    oneWays: 5,
    wisps: 2,
    wispSpeed: 1.05,
    embers: 10,
    traps: 5,
    oilFlasks: 3,
    parSeconds: 105,
    lesson: 'Violet chevrons are one-way gates. Plan the way back before you cross.',
  },
  {
    name: 'The Wisp Deep',
    cols: 25,
    rows: 17,
    doors: 2,
    oneWays: 7,
    wisps: 4,
    wispSpeed: 1.25,
    embers: 14,
    traps: 7,
    oilFlasks: 4,
    parSeconds: 140,
    lesson: 'Two gold doors, quick wisps, thin oil. The map you filled is your way out.',
  },
];

export const RULES_TEXT = [
  'WASD or arrow keys move. Click a lit tile to walk there.',
  'Your lantern reveals the maze. The map fills as you explore.',
  'Brass keys open gold doors. Ember tiles cost 3 seconds.',
  'A wisp touch costs 5 seconds. Oil flasks widen your light.',
  'P pauses. R restarts the level. M mutes. H shows help.',
];

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

export function formatTenths(totalSeconds) {
  const tenths = Math.floor((totalSeconds % 1) * 10);
  return formatClock(totalSeconds) + '.' + tenths;
}
