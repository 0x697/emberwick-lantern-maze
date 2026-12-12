// Procedural maze building: carve a perfect maze, braid a few loops into it,
// then place the exit, gold doors, brass keys, one-way gates, ember traps,
// oil flasks, collectable embers and wisp patrols. Every placement that could
// block the run is checked, so a generated level is always finishable.
import { LEVELS } from './config.js';
import { makeRandom } from './random.js';
import { DIRECTIONS, cellAt, distanceMap, findPath, isSolvable, keyOf } from './pathfinding.js';

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
    }
  }
  return cells;
}

function knockWall(maze, cell, direction) {
  const other = cellAt(maze, cell.x + direction.dx, cell.y + direction.dy);
  if (!other) return false;
  cell.walls[direction.name] = false;
  other.walls[direction.opposite] = false;
  return true;
}

function carvePerfectMaze(maze, random) {
  const visited = new Set([keyOf(0, maze.rows - 1)]);
  const stack = [cellAt(maze, 0, maze.rows - 1)];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS.filter((direction) => {
      const next = cellAt(maze, current.x + direction.dx, current.y + direction.dy);
      return next && !visited.has(keyOf(next.x, next.y));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const direction = random.pick(options);
    knockWall(maze, current, direction);
    const next = cellAt(maze, current.x + direction.dx, current.y + direction.dy);
    visited.add(keyOf(next.x, next.y));
    stack.push(next);
  }
}

// Loops make routes interesting: a one-way gate or a wisp can force the long
// way round only when a long way exists.
function braidLoops(maze, random) {
  for (const cell of maze.cells) {
    const openCount = DIRECTIONS.filter((d) => !cell.walls[d.name]).length;
    const isDeadEnd = openCount === 1;
    if (!isDeadEnd && !random.chance(0.035)) continue;
    if (isDeadEnd && !random.chance(0.42)) continue;
    const closed = DIRECTIONS.filter((d) => cell.walls[d.name] && cellAt(maze, cell.x + d.dx, cell.y + d.dy));
    if (closed.length > 0) knockWall(maze, cell, random.pick(closed));
  }
}

function openDegree(cell) {
  return DIRECTIONS.filter((d) => !cell.walls[d.name]).length;
}

function chooseExit(maze) {
  const distances = distanceMap(maze, maze.start, { ignoreDoors: true, ignoreGates: true });
  let best = maze.start;
  let bestScore = -1;
  for (const cell of maze.cells) {
    const distance = distances.get(keyOf(cell.x, cell.y)) || 0;
    // Favour a long run that also ends far across the board from the start.
    const score = distance * 2 + cell.x + (maze.rows - cell.y);
    if (score > bestScore) {
      bestScore = score;
      best = cell;
    }
  }
  return { x: best.x, y: best.y };
}

function placeDoors(maze, recipe) {
  const fractions = recipe.doors === 2 ? [0.36, 0.7] : [0.48];
  const used = new Set();
  maze.doors = fractions.map((fraction, id) => {
    let index = Math.round((maze.solution.length - 1) * fraction);
    index = Math.max(4, Math.min(maze.solution.length - 5, index));
    while (used.has(index)) index += 1;
    used.add(index);
    const cell = maze.solution[index];
    return { id, x: cell.x, y: cell.y, solutionIndex: index };
  });
}

function placeKeys(maze, random) {
  const solutionKeys = new Set(maze.solution.map((cell) => keyOf(cell.x, cell.y)));
  const taken = new Set([keyOf(maze.start.x, maze.start.y), keyOf(maze.exit.x, maze.exit.y)]);
  for (const door of maze.doors) taken.add(keyOf(door.x, door.y));
  maze.keys = maze.doors.map((door, id) => {
    // The key for door N must be reachable with only the earlier doors open.
    const openDoorIds = new Set(maze.doors.filter((earlier) => earlier.id < id).map((earlier) => earlier.id));
    const reachable = distanceMap(maze, maze.start, { openDoorIds, keysHeld: 0 });
    const beforeAnyDoor = id === 0 ? null : distanceMap(maze, maze.start, { openDoorIds: new Set(), keysHeld: 0 });
    const candidates = [];
    for (const cell of maze.cells) {
      const key = keyOf(cell.x, cell.y);
      if (taken.has(key) || !reachable.has(key)) continue;
      const distance = reachable.get(key);
      if (distance < 5) continue;
      let score = distance + random.range(0, 7);
      if (!solutionKeys.has(key)) score += 14;
      if (openDegree(cell) === 1) score += 9;
      if (beforeAnyDoor && !beforeAnyDoor.has(key)) score += 22;
      candidates.push({ x: cell.x, y: cell.y, score });
    }
    candidates.sort((a, b) => b.score - a.score);
    const chosen = candidates[0] || maze.solution[2];
    taken.add(keyOf(chosen.x, chosen.y));
    return { id, x: chosen.x, y: chosen.y };
  });
}

function placeOneWayGates(maze, recipe, random) {
  maze.oneWays = [];
  if (recipe.oneWays === 0) return;
  const solutionEdges = new Set();
  for (let i = 0; i + 1 < maze.solution.length; i++) {
    const a = maze.solution[i];
    const b = maze.solution[i + 1];
    solutionEdges.add(keyOf(a.x, a.y) + '|' + keyOf(b.x, b.y));
    solutionEdges.add(keyOf(b.x, b.y) + '|' + keyOf(a.x, a.y));
  }
  const candidates = [];
  for (const cell of maze.cells) {
    for (const direction of DIRECTIONS) {
      if (cell.walls[direction.name]) continue;
      const toX = cell.x + direction.dx;
      const toY = cell.y + direction.dy;
      if (!cellAt(maze, toX, toY)) continue;
      if (solutionEdges.has(keyOf(cell.x, cell.y) + '|' + keyOf(toX, toY))) continue;
      // One candidate per passage, direction chosen by the seed.
      if (cell.x < toX || (cell.x === toX && cell.y < toY)) {
        candidates.push(random.chance(0.5)
          ? { x: cell.x, y: cell.y, dx: direction.dx, dy: direction.dy }
          : { x: toX, y: toY, dx: -direction.dx, dy: -direction.dy });
      }
    }
  }
  for (const gate of random.shuffle(candidates)) {
    if (maze.oneWays.length >= recipe.oneWays) break;
    maze.oneWays.push(gate);
    if (!isSolvable(maze)) maze.oneWays.pop();
  }
}

function scatterPickups(maze, recipe, random) {
  const solutionKeys = new Set(maze.solution.map((cell) => keyOf(cell.x, cell.y)));
  const reserved = new Set([keyOf(maze.start.x, maze.start.y), keyOf(maze.exit.x, maze.exit.y)]);
  for (const door of maze.doors) reserved.add(keyOf(door.x, door.y));
  for (const key of maze.keys) reserved.add(keyOf(key.x, key.y));
  const free = (cell) => !reserved.has(keyOf(cell.x, cell.y));
  const claim = (cell) => reserved.add(keyOf(cell.x, cell.y));

  const deadEnds = random.shuffle(maze.cells.filter((cell) => free(cell) && openDegree(cell) === 1 && !solutionKeys.has(keyOf(cell.x, cell.y))));
  const branches = random.shuffle(maze.cells.filter((cell) => free(cell) && !solutionKeys.has(keyOf(cell.x, cell.y))));
  const anywhere = random.shuffle(maze.cells.filter(free));

  // Ember traps punish a wrong turn: they live in dead ends off the solution.
  maze.traps = [];
  for (const cell of deadEnds) {
    if (maze.traps.length >= recipe.traps) break;
    maze.traps.push({ x: cell.x, y: cell.y });
    claim(cell);
  }
  // Collectable embers reward exploring branches and dead ends.
  maze.embers = [];
  for (const cell of [...deadEnds, ...branches, ...anywhere]) {
    if (maze.embers.length >= recipe.embers) break;
    if (!free(cell)) continue;
    maze.embers.push({ x: cell.x, y: cell.y });
    claim(cell);
  }
  // Oil flasks sit near the route, spaced along it, so a dim lantern is a
  // routing problem rather than a death sentence.
  maze.flasks = [];
  const routeCells = maze.solution.filter((cell) => free(cell));
  for (let i = 0; i < recipe.oilFlasks && routeCells.length > 0; i++) {
    const at = Math.floor(((i + 1) / (recipe.oilFlasks + 1)) * routeCells.length);
    let cell = routeCells[Math.min(at, routeCells.length - 1)];
    if (!free(cell)) cell = routeCells.find(free);
    if (!cell) break;
    maze.flasks.push({ x: cell.x, y: cell.y });
    claim(cell);
  }
}

function placeWispPatrols(maze, recipe, random) {
  maze.wisps = [];
  const distances = distanceMap(maze, maze.start, { ignoreDoors: true, ignoreGates: true });
  const farCells = maze.cells.filter((cell) => (distances.get(keyOf(cell.x, cell.y)) || 0) > 9);
  let guard = 0;
  while (maze.wisps.length < recipe.wisps && guard < 80) {
    guard += 1;
    const a = random.pick(farCells);
    const b = random.pick(farCells);
    if (!a || !b || (a.x === b.x && a.y === b.y)) continue;
    const path = findPath(maze, a, b, { ignoreDoors: true, ignoreGates: true });
    if (!path || path.length < 9 || path.length > 30) continue;
    maze.wisps.push({ path, phase: random.range(0, 1), speed: recipe.wispSpeed * random.range(0.9, 1.12) });
  }
}

export function generateMaze(levelIndex, seed) {
  const recipe = LEVELS[levelIndex];
  const random = makeRandom(seed * 7919 + levelIndex * 104729 + 17);
  const maze = {
    levelIndex,
    seed,
    cols: recipe.cols,
    rows: recipe.rows,
    cells: blankCells(recipe.cols, recipe.rows),
    start: { x: 0, y: recipe.rows - 1 },
    exit: null,
    solution: [],
    doors: [],
    keys: [],
    oneWays: [],
    embers: [],
    traps: [],
    flasks: [],
    wisps: [],
  };
  carvePerfectMaze(maze, random);
  braidLoops(maze, random);
  maze.exit = chooseExit(maze);
  maze.solution = findPath(maze, maze.start, maze.exit, { ignoreDoors: true, ignoreGates: true }) || [maze.start, maze.exit];
  placeDoors(maze, recipe);
  placeKeys(maze, random);
  placeOneWayGates(maze, recipe, random);
  scatterPickups(maze, recipe, random);
  placeWispPatrols(maze, recipe, random);
  return maze;
}
