// The run itself: levels, smooth grid movement, fog of war, keys and doors,
// wisp patrols, penalties and scoring. Rendering reads this state and never
// changes it; input asks it to move and never draws.
import { LEVELS } from './config.js';
import { generateMaze } from './maze-generator.js';
import { DIRECTIONS, canStep, doorAt, findPath, gateBetween, keyOf } from './pathfinding.js';

const STEP_SECONDS = 0.115;

export function createRun(seedBase) {
  const state = {
    seedBase,
    screen: 'title',
    showHelp: false,
    muted: false,
    levelIndex: 0,
    maze: null,
    player: { x: 0, y: 0, renderX: 0, renderY: 0, facing: 'e', fromX: 0, fromY: 0, toX: 0, toY: 0, moveT: 1 },
    explored: new Set(),
    visible: new Set(),
    trail: [],
    keysHeld: 0,
    keysCollected: new Set(),
    openDoorIds: new Set(),
    embersTaken: new Set(),
    flasksTaken: new Set(),
    trapsSprung: new Set(),
    time: 0,
    levelTime: 0,
    moves: 0,
    totalMoves: 0,
    embersTotal: 0,
    penalties: 0,
    oil: 100,
    score: 0,
    message: '',
    messageUntil: 0,
    events: [],
    pathQueue: [],
    bump: { dx: 0, dy: 0, t: 0 },
    wispCooldown: 0,
    flash: 0,
    floaters: [],
    levelResults: [],
    clock: 0,
  };
  startLevel(state, 0);
  state.screen = 'title';
  return state;
}

export function startLevel(state, levelIndex) {
  state.levelIndex = levelIndex;
  state.maze = generateMaze(levelIndex, state.seedBase);
  const start = state.maze.start;
  state.player = {
    x: start.x, y: start.y, renderX: start.x, renderY: start.y,
    facing: 'e', fromX: start.x, fromY: start.y, toX: start.x, toY: start.y, moveT: 1,
  };
  state.explored = new Set();
  state.trail = [{ x: start.x, y: start.y }];
  state.keysHeld = 0;
  state.keysCollected = new Set();
  state.openDoorIds = new Set();
  state.embersTaken = new Set();
  state.flasksTaken = new Set();
  state.trapsSprung = new Set();
  state.levelTime = 0;
  state.moves = 0;
  state.oil = 100;
  state.pathQueue = [];
  state.wispCooldown = 0;
  state.flash = 0;
  state.floaters = [];
  revealAroundPlayer(state);
  say(state, LEVELS[levelIndex].lesson, 6);
}

export function lanternRadius(state) {
  return 2.05 + (state.oil / 100) * 1.45;
}

export function revealAroundPlayer(state) {
  const radius = lanternRadius(state);
  const px = state.player.renderX;
  const py = state.player.renderY;
  state.visible = new Set();
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const distance = Math.hypot(x - px, y - py);
      if (distance <= radius) {
        state.visible.add(keyOf(x, y));
        state.explored.add(keyOf(x, y));
      } else if (distance <= radius + 0.85) {
        // The lantern edge maps a cell before it fully lights it.
        state.explored.add(keyOf(x, y));
      }
    }
  }
}

export function exploredPercent(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

export function say(state, text, seconds = 3.5) {
  state.message = text;
  state.messageUntil = state.clock + seconds;
}

function emit(state, event) {
  state.events.push(event);
}

export function directionByName(name) {
  return DIRECTIONS.find((direction) => direction.name === name);
}

export function requestStep(state, directionName) {
  if (state.screen !== 'playing') return false;
  const direction = directionByName(directionName);
  state.player.facing = directionName;
  state.pathQueue = [];
  return beginStep(state, direction);
}

export function requestPathTo(state, goal) {
  if (state.screen !== 'playing') return false;
  if (goal.x === state.player.x && goal.y === state.player.y) return false;
  const path = findPath(state.maze, state.player, goal, {
    openDoorIds: state.openDoorIds,
    keysHeld: state.keysHeld,
  });
  if (!path || path.length < 2) {
    say(state, 'No open route there yet. A locked door or one-way gate bars the way.');
    emit(state, 'bump');
    return false;
  }
  state.pathQueue = path.slice(1);
  return true;
}

function beginStep(state, direction) {
  const player = state.player;
  if (player.moveT < 1) return false;
  const toX = player.x + direction.dx;
  const toY = player.y + direction.dy;
  const door = doorAt(state.maze, toX, toY);
  const allowed = canStep(state.maze, player, direction, {
    openDoorIds: state.openDoorIds,
    keysHeld: state.keysHeld,
  });
  if (!allowed) {
    state.bump = { dx: direction.dx, dy: direction.dy, t: 0.16 };
    const gate = gateBetween(state.maze, player.x, player.y, toX, toY);
    if (door && !state.openDoorIds.has(door.id)) {
      say(state, 'Locked gold door. You need a brass key.');
      emit(state, 'locked');
    } else if (gate) {
      say(state, 'One-way gate. The violet chevrons point the other way.');
      emit(state, 'locked');
    } else {
      emit(state, 'bump');
    }
    return false;
  }
  if (door && !state.openDoorIds.has(door.id)) {
    state.openDoorIds.add(door.id);
    state.keysHeld -= 1;
    say(state, 'Brass key turns. The gold door swings open.');
    emit(state, 'door');
  }
  player.fromX = player.x;
  player.fromY = player.y;
  player.toX = toX;
  player.toY = toY;
  player.x = toX;
  player.y = toY;
  player.moveT = 0;
  player.facing = direction.name;
  state.moves += 1;
  state.totalMoves += 1;
  emit(state, 'step');
  return true;
}

function arriveAtCell(state) {
  const { x, y } = state.player;
  const key = keyOf(x, y);
  state.trail.push({ x, y });
  if (state.trail.length > 240) state.trail.shift();

  const brassKey = state.maze.keys.find((item) => item.x === x && item.y === y);
  if (brassKey && !state.keysCollected.has(brassKey.id)) {
    state.keysCollected.add(brassKey.id);
    state.keysHeld += 1;
    say(state, 'Brass key found. A gold door will open for you now.');
    emit(state, 'key');
  }
  if (state.maze.embers.some((item) => item.x === x && item.y === y) && !state.embersTaken.has(key)) {
    state.embersTaken.add(key);
    state.embersTotal += 1;
    state.score += 150;
    addFloater(state, '+150 EMBER', '#ffb703');
    say(state, 'Ember gathered. +150', 1.6);
    emit(state, 'ember');
  }
  if (state.maze.flasks.some((item) => item.x === x && item.y === y) && !state.flasksTaken.has(key)) {
    state.flasksTaken.add(key);
    state.oil = Math.min(100, state.oil + 48);
    say(state, 'Oil flask. Your lantern widens again.');
    emit(state, 'flask');
  }
  if (state.maze.traps.some((item) => item.x === x && item.y === y) && !state.trapsSprung.has(key)) {
    state.trapsSprung.add(key);
    addPenalty(state, 3, 'Ember trap in the dead end. +3 seconds.');
    emit(state, 'trap');
  }
  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    finishLevel(state);
  }
}

export function addFloater(state, text, colour) {
  state.floaters.push({ text, colour, x: state.player.renderX, y: state.player.renderY, born: state.clock });
  if (state.floaters.length > 4) state.floaters.shift();
}

function addPenalty(state, seconds, text) {
  addFloater(state, '+' + seconds + ' SECONDS', '#ff8b96');
  state.time += seconds;
  state.levelTime += seconds;
  state.penalties += seconds;
  state.flash = 0.45;
  say(state, text);
}

export function wispPosition(maze, wisp, clock) {
  const path = wisp.path;
  const span = path.length - 1;
  const travelled = (wisp.phase * span * 2 + clock * wisp.speed) % (span * 2);
  const along = travelled <= span ? travelled : span * 2 - travelled;
  const index = Math.min(span - 1, Math.floor(along));
  const part = along - index;
  const a = path[index];
  const b = path[index + 1];
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

function checkWispTouch(state) {
  if (state.wispCooldown > 0) return;
  for (const wisp of state.maze.wisps) {
    const at = wispPosition(state.maze, wisp, state.clock);
    const distance = Math.hypot(at.x - state.player.renderX, at.y - state.player.renderY);
    if (distance < 0.46) {
      state.wispCooldown = 2.6;
      state.oil = Math.max(0, state.oil - 10);
      addPenalty(state, 5, 'A wisp brushes your lantern. +5 seconds, oil splashed.');
      emit(state, 'wisp');
      return;
    }
  }
}

function finishLevel(state) {
  const recipe = LEVELS[state.levelIndex];
  const parBonus = Math.max(0, Math.round((recipe.parSeconds - state.levelTime) * 10));
  const mapBonus = exploredPercent(state) * 4;
  const levelScore = 1000 + parBonus + mapBonus;
  state.score += levelScore;
  state.levelResults.push({
    level: state.levelIndex + 1,
    name: recipe.name,
    seconds: state.levelTime,
    moves: state.moves,
    explored: exploredPercent(state),
    score: levelScore,
  });
  emit(state, 'exit');
  state.pathQueue = [];
  state.screen = state.levelIndex >= LEVELS.length - 1 ? 'victory' : 'levelComplete';
}

export function advanceLevel(state) {
  if (state.screen !== 'levelComplete') return;
  startLevel(state, state.levelIndex + 1);
  state.screen = 'playing';
}

export function restartLevel(state) {
  const keepResults = state.levelResults.filter((result) => result.level <= state.levelIndex);
  state.levelResults = keepResults;
  startLevel(state, state.levelIndex);
  state.screen = 'playing';
}

export function updateRun(state, dt) {
  state.clock += dt;
  state.floaters = state.floaters.filter((floater) => state.clock - floater.born < 1.6);
  if (state.bump.t > 0) state.bump.t = Math.max(0, state.bump.t - dt);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
  if (state.screen !== 'playing') return;

  state.time += dt;
  state.levelTime += dt;
  state.oil = Math.max(0, state.oil - dt * 0.62);
  if (state.wispCooldown > 0) state.wispCooldown -= dt;

  const player = state.player;
  if (player.moveT < 1) {
    player.moveT = Math.min(1, player.moveT + dt / STEP_SECONDS);
    const ease = player.moveT;
    player.renderX = player.fromX + (player.toX - player.fromX) * ease;
    player.renderY = player.fromY + (player.toY - player.fromY) * ease;
    if (player.moveT >= 1) arriveAtCell(state);
  } else if (state.pathQueue.length > 0) {
    const next = state.pathQueue.shift();
    const dx = next.x - player.x;
    const dy = next.y - player.y;
    const direction = DIRECTIONS.find((item) => item.dx === dx && item.dy === dy);
    if (!direction || !beginStep(state, direction)) state.pathQueue = [];
  }

  revealAroundPlayer(state);
  if (state.screen === 'playing') checkWispTouch(state);
}
