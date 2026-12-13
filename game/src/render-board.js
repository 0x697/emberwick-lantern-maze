// Drawing the maze board: stone floors, teal walls, fog of war under a warm
// lantern, and every feature the player routes around. All art is code-drawn.
import { BOARD, PALETTE } from './config.js';
import { cellHash } from './random.js';
import { keyOf } from './pathfinding.js';
import { lanternRadius, wispPosition } from './game-state.js';

export function boardGeometry(maze) {
  const cell = Math.min(BOARD.width / maze.cols, BOARD.height / maze.rows);
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return {
    cell,
    width,
    height,
    ox: BOARD.x + (BOARD.width - width) / 2,
    oy: BOARD.y + (BOARD.height - height) / 2,
  };
}

export function cellCenter(geometry, x, y) {
  return { x: geometry.ox + (x + 0.5) * geometry.cell, y: geometry.oy + (y + 0.5) * geometry.cell };
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawBoardFrame(ctx, geometry) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#0a1128';
  roundedRect(ctx, geometry.ox - 10, geometry.oy - 10, geometry.width + 20, geometry.height + 20, 18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundedRect(ctx, geometry.ox - 10, geometry.oy - 10, geometry.width + 20, geometry.height + 20, 18);
  ctx.stroke();
  ctx.restore();
}

function drawFloors(ctx, state, geometry) {
  const { maze } = state;
  const player = state.player;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const left = geometry.ox + x * geometry.cell;
      const top = geometry.oy + y * geometry.cell;
      const explored = state.explored.has(keyOf(x, y));
      const visible = state.visible.has(keyOf(x, y));
      if (!explored) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#141f47' : '#101a3d';
        ctx.fillRect(left, top, geometry.cell + 0.5, geometry.cell + 0.5);
        if (cellHash(x, y, 4) > 0.72) {
          ctx.fillStyle = 'rgba(157,176,221,0.16)';
          ctx.beginPath();
          ctx.arc(left + geometry.cell * cellHash(x, y, 5), top + geometry.cell * cellHash(x, y, 6), 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = visible
        ? (checker ? PALETTE.floorLitA : PALETTE.floorLitB)
        : (checker ? PALETTE.floorA : PALETTE.floorB);
      ctx.fillRect(left, top, geometry.cell + 0.5, geometry.cell + 0.5);
      if (visible) {
        const distance = Math.hypot(x - player.renderX, y - player.renderY);
        const warmth = Math.max(0, 1 - distance / (lanternRadius(state) + 0.6));
        ctx.fillStyle = 'rgba(255,183,71,' + (warmth * 0.3).toFixed(3) + ')';
        ctx.fillRect(left, top, geometry.cell + 0.5, geometry.cell + 0.5);
      }
      // A few stone flecks keep big floors from reading as flat colour.
      ctx.fillStyle = visible ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.035)';
      const fleckX = left + geometry.cell * (0.2 + cellHash(x, y, 1) * 0.6);
      const fleckY = top + geometry.cell * (0.2 + cellHash(x, y, 2) * 0.6);
      ctx.fillRect(fleckX, fleckY, Math.max(2, geometry.cell * 0.09), 2);
    }
  }
}

function wallSegment(ctx, x1, y1, x2, y2, cell) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0c2f36';
  ctx.lineWidth = Math.max(6, cell * 0.3);
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 2);
  ctx.lineTo(x2, y2 + 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.tealWall;
  ctx.lineWidth = Math.max(5, cell * 0.24);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.tealWallTop;
  ctx.lineWidth = Math.max(2.4, cell * 0.085);
  ctx.beginPath();
  ctx.moveTo(x1, y1 - cell * 0.045);
  ctx.lineTo(x2, y2 - cell * 0.045);
  ctx.stroke();
}

function drawWalls(ctx, state, geometry) {
  const { maze } = state;
  // Faint stone silhouettes in the fog first: the maze shape is always there,
  // and explored corridors light up against it as the lantern passes.
  ctx.save();
  ctx.globalAlpha = 0.42;
  for (const cell of maze.cells) {
    if (state.explored.has(keyOf(cell.x, cell.y))) continue;
    const left = geometry.ox + cell.x * geometry.cell;
    const top = geometry.oy + cell.y * geometry.cell;
    const right = left + geometry.cell;
    const bottom = top + geometry.cell;
    if (cell.walls.n) wallSegment(ctx, left, top, right, top, geometry.cell);
    if (cell.walls.w) wallSegment(ctx, left, top, left, bottom, geometry.cell);
    if (cell.x === maze.cols - 1 && cell.walls.e) wallSegment(ctx, right, top, right, bottom, geometry.cell);
    if (cell.y === maze.rows - 1 && cell.walls.s) wallSegment(ctx, left, bottom, right, bottom, geometry.cell);
  }
  ctx.restore();
  for (const cell of maze.cells) {
    if (!state.explored.has(keyOf(cell.x, cell.y))) continue;
    const left = geometry.ox + cell.x * geometry.cell;
    const top = geometry.oy + cell.y * geometry.cell;
    const right = left + geometry.cell;
    const bottom = top + geometry.cell;
    if (cell.walls.n) wallSegment(ctx, left, top, right, top, geometry.cell);
    if (cell.walls.w) wallSegment(ctx, left, top, left, bottom, geometry.cell);
    if (cell.x === maze.cols - 1 && cell.walls.e) wallSegment(ctx, right, top, right, bottom, geometry.cell);
    if (cell.y === maze.rows - 1 && cell.walls.s) wallSegment(ctx, left, bottom, right, bottom, geometry.cell);
  }
}

function drawTrail(ctx, state, geometry) {
  if (state.trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,200,87,0.55)';
  ctx.lineWidth = Math.max(3, geometry.cell * 0.13);
  ctx.setLineDash([1, Math.max(5, geometry.cell * 0.28)]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const recent = state.trail.slice(-110);
  recent.forEach((cell, index) => {
    const at = cellCenter(geometry, cell.x, cell.y);
    if (index === 0) ctx.moveTo(at.x, at.y);
    else ctx.lineTo(at.x, at.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawExitBeaconArch(ctx, state, geometry) {
  const at = cellCenter(geometry, state.maze.exit.x, state.maze.exit.y);
  const cell = geometry.cell;
  const pulse = 0.72 + Math.sin(state.clock * 3.2) * 0.14;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(1.62, 1.62);
  ctx.translate(-at.x, -at.y);
  // A vertical beacon so the way out is findable through fog at a glance.
  const beam = ctx.createLinearGradient(at.x, at.y - cell * 2.6, at.x, at.y);
  beam.addColorStop(0, 'rgba(255,214,110,0)');
  beam.addColorStop(1, 'rgba(255,214,110,0.34)');
  ctx.fillStyle = beam;
  ctx.fillRect(at.x - cell * 0.3, at.y - cell * 2.6, cell * 0.6, cell * 2.6);
  const glow = ctx.createRadialGradient(at.x, at.y, 2, at.x, at.y, cell * 1.9);
  glow.addColorStop(0, 'rgba(255,214,110,' + (0.55 * pulse).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(at.x, at.y, cell * 1.9, 0, Math.PI * 2);
  ctx.fill();
  // The arch itself: two posts, a curved lintel and light inside.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, cell * 0.13);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(at.x - cell * 0.32, at.y + cell * 0.38);
  ctx.lineTo(at.x - cell * 0.32, at.y - cell * 0.08);
  ctx.quadraticCurveTo(at.x, at.y - cell * 0.52, at.x + cell * 0.32, at.y - cell * 0.08);
  ctx.lineTo(at.x + cell * 0.32, at.y + cell * 0.38);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,170,0.9)';
  ctx.beginPath();
  ctx.moveTo(at.x - cell * 0.2, at.y + cell * 0.36);
  ctx.lineTo(at.x - cell * 0.2, at.y - cell * 0.04);
  ctx.quadraticCurveTo(at.x, at.y - cell * 0.34, at.x + cell * 0.2, at.y - cell * 0.04);
  ctx.lineTo(at.x + cell * 0.2, at.y + cell * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2403';
  roundedRect(ctx, at.x - cell * 0.42, at.y - cell * 0.02, cell * 0.84, cell * 0.42, cell * 0.12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2, cell * 0.06);
  roundedRect(ctx, at.x - cell * 0.42, at.y - cell * 0.02, cell * 0.84, cell * 0.42, cell * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 ' + Math.max(12, cell * 0.36) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', at.x, at.y + cell * 0.2);
  ctx.restore();
}

function drawKey(ctx, at, cell, clock) {
  const bob = Math.sin(clock * 3.4 + at.x) * cell * 0.05;
  ctx.save();
  ctx.translate(at.x, at.y + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = PALETTE.gold;
  ctx.fillStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2.4, cell * 0.1);
  ctx.beginPath();
  ctx.arc(-cell * 0.18, 0, cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cell * 0.03, 0);
  ctx.lineTo(cell * 0.34, 0);
  ctx.stroke();
  ctx.fillRect(cell * 0.18, 0, cell * 0.08, cell * 0.2);
  ctx.fillRect(cell * 0.31, 0, cell * 0.08, cell * 0.26);
  ctx.restore();
}

function drawDoor(ctx, at, cell, open) {
  ctx.save();
  ctx.translate(at.x, at.y);
  if (open) {
    ctx.strokeStyle = 'rgba(255,200,87,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-cell * 0.36, -cell * 0.4, cell * 0.72, cell * 0.8);
    ctx.restore();
    return;
  }
  const doorGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, cell * 0.95);
  doorGlow.addColorStop(0, 'rgba(255,183,3,0.45)');
  doorGlow.addColorStop(1, 'rgba(255,183,3,0)');
  ctx.fillStyle = doorGlow;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(1.22, 1.22);
  ctx.fillStyle = '#8a5214';
  roundedRect(ctx, -cell * 0.38, -cell * 0.42, cell * 0.76, cell * 0.84, cell * 0.1);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2, cell * 0.07);
  roundedRect(ctx, -cell * 0.38, -cell * 0.42, cell * 0.76, cell * 0.84, cell * 0.1);
  ctx.stroke();
  ctx.beginPath();
  for (const offset of [-0.2, 0, 0.2]) {
    ctx.moveTo(cell * offset, -cell * 0.4);
    ctx.lineTo(cell * offset, cell * 0.4);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(0, -cell * 0.02, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2403';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.07, cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-cell * 0.035, -cell * 0.05, cell * 0.07, cell * 0.15);
  ctx.restore();
}

function drawOneWayGate(ctx, state, geometry, gate) {
  const from = cellCenter(geometry, gate.x, gate.y);
  const to = cellCenter(geometry, gate.x + gate.dx, gate.y + gate.dy);
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;
  const cell = geometry.cell;
  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(Math.atan2(gate.dy, gate.dx));
  ctx.fillStyle = 'rgba(124,58,237,0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e9dcff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.violet;
  ctx.lineWidth = Math.max(3.6, cell * 0.15);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const shift of [-cell * 0.2, cell * 0.1]) {
    ctx.beginPath();
    ctx.moveTo(shift - cell * 0.13, -cell * 0.24);
    ctx.lineTo(shift + cell * 0.18, 0);
    ctx.lineTo(shift - cell * 0.13, cell * 0.24);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.violet;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(0, side * cell * 0.42, Math.max(2.4, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSmallFeatures(ctx, state, geometry) {
  const { maze } = state;
  const cell = geometry.cell;
  const seen = (item) => state.explored.has(keyOf(item.x, item.y));

  for (const trap of maze.traps) {
    if (!seen(trap) || state.trapsSprung.has(keyOf(trap.x, trap.y))) continue;
    const at = cellCenter(geometry, trap.x, trap.y);
    ctx.fillStyle = 'rgba(40,10,16,0.85)';
    roundedRect(ctx, at.x - cell * 0.34, at.y - cell * 0.3, cell * 0.68, cell * 0.6, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.danger;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(at.x + (cellHash(trap.x, trap.y, i + 8) - 0.5) * cell * 0.44,
        at.y + (cellHash(trap.y, trap.x, i + 12) - 0.5) * cell * 0.36,
        Math.max(1.8, cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const ember of maze.embers) {
    if (!seen(ember) || state.embersTaken.has(keyOf(ember.x, ember.y))) continue;
    const at = cellCenter(geometry, ember.x, ember.y);
    const flicker = 1 + Math.sin(state.clock * 6 + ember.x * 2 + ember.y) * 0.12;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.scale(flicker, flicker);
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(0, -cell * 0.26);
    ctx.quadraticCurveTo(cell * 0.2, -cell * 0.02, cell * 0.13, cell * 0.18);
    ctx.quadraticCurveTo(0, cell * 0.3, -cell * 0.13, cell * 0.18);
    ctx.quadraticCurveTo(-cell * 0.2, -cell * 0.02, 0, -cell * 0.26);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(0, cell * 0.08, cell * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const flask of maze.flasks) {
    if (!seen(flask) || state.flasksTaken.has(keyOf(flask.x, flask.y))) continue;
    const at = cellCenter(geometry, flask.x, flask.y);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.fillStyle = '#2ec4b6';
    roundedRect(ctx, -cell * 0.14, -cell * 0.12, cell * 0.28, cell * 0.36, cell * 0.09);
    ctx.fill();
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(-cell * 0.07, -cell * 0.26, cell * 0.14, cell * 0.16);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-cell * 0.08, -cell * 0.04, cell * 0.06, cell * 0.2);
    ctx.restore();
  }
  for (const gate of maze.oneWays) {
    if (state.explored.has(keyOf(gate.x, gate.y)) || state.explored.has(keyOf(gate.x + gate.dx, gate.y + gate.dy))) {
      drawOneWayGate(ctx, state, geometry, gate);
    }
  }
  for (const door of maze.doors) {
    if (seen(door)) drawDoor(ctx, cellCenter(geometry, door.x, door.y), cell, state.openDoorIds.has(door.id));
  }
  for (const key of maze.keys) {
    if (seen(key) && !state.keysCollected.has(key.id)) {
      const at = cellCenter(geometry, key.x, key.y);
      const glow = ctx.createRadialGradient(at.x, at.y, 1, at.x, at.y, cell * 0.75);
      glow.addColorStop(0, 'rgba(255,200,87,0.4)');
      glow.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, cell * 0.75, 0, Math.PI * 2);
      ctx.fill();
      drawKey(ctx, at, cell, state.clock);
    }
  }
}

function drawWisps(ctx, state, geometry) {
  for (const wisp of state.maze.wisps) {
    const at = wispPosition(state.maze, wisp, state.clock);
    if (!state.explored.has(keyOf(Math.round(at.x), Math.round(at.y)))) continue;
    const center = cellCenter(geometry, at.x, at.y);
    const cell = geometry.cell;
    const sway = Math.sin(state.clock * 5 + wisp.phase * 9) * cell * 0.06;
    ctx.save();
    ctx.translate(center.x + sway, center.y + Math.sin(state.clock * 4 + wisp.phase * 7) * cell * 0.05);
    ctx.scale(1.38, 1.38);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, cell * 0.85);
    glow.addColorStop(0, 'rgba(125,242,255,0.42)');
    glow.addColorStop(1, 'rgba(125,242,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,250,255,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, -cell * 0.36);
    ctx.quadraticCurveTo(cell * 0.3, -cell * 0.08, cell * 0.2, cell * 0.22);
    ctx.quadraticCurveTo(cell * 0.1, cell * 0.1, 0, cell * 0.3);
    ctx.quadraticCurveTo(-cell * 0.1, cell * 0.1, -cell * 0.2, cell * 0.22);
    ctx.quadraticCurveTo(-cell * 0.3, -cell * 0.08, 0, -cell * 0.36);
    ctx.fill();
    ctx.fillStyle = '#07304a';
    ctx.beginPath();
    ctx.arc(-cell * 0.09, -cell * 0.05, cell * 0.045, 0, Math.PI * 2);
    ctx.arc(cell * 0.09, -cell * 0.05, cell * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawKeeper(ctx, state, geometry) {
  const player = state.player;
  const bumpShift = state.bump.t > 0 ? Math.sin((state.bump.t / 0.16) * Math.PI) * geometry.cell * 0.09 : 0;
  const at = cellCenter(geometry, player.renderX, player.renderY);
  at.x += state.bump.dx * bumpShift;
  at.y += state.bump.dy * bumpShift;
  const cell = geometry.cell;
  const bob = player.moveT < 1 ? Math.abs(Math.sin(state.clock * 18)) * cell * 0.045 : Math.sin(state.clock * 2.4) * cell * 0.02;
  const facing = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[player.facing];

  // Lantern light first, so the keeper stands inside the warm pool.
  const radius = lanternRadius(state) * cell;
  const light = ctx.createRadialGradient(at.x, at.y, cell * 0.2, at.x, at.y, radius);
  light.addColorStop(0, 'rgba(255,196,86,0.42)');
  light.addColorStop(0.55, 'rgba(255,170,60,0.12)');
  light.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(at.x, at.y - bob);
  ctx.scale(1.48, 1.48);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.34 + bob, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2.4, cell * 0.07);
  ctx.beginPath();
  ctx.ellipse(0, cell * 0.36 + bob, cell * 0.38, cell * 0.14, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Cloak.
  ctx.fillStyle = '#7c3aed';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.34);
  ctx.quadraticCurveTo(cell * 0.34, -cell * 0.1, cell * 0.3, cell * 0.36);
  ctx.quadraticCurveTo(0, cell * 0.46, -cell * 0.3, cell * 0.36);
  ctx.quadraticCurveTo(-cell * 0.34, -cell * 0.1, 0, -cell * 0.34);
  ctx.fill();
  ctx.fillStyle = '#5b21b6';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.34);
  ctx.quadraticCurveTo(cell * 0.2, 0, cell * 0.16, cell * 0.38);
  ctx.lineTo(-cell * 0.16, cell * 0.38);
  ctx.quadraticCurveTo(-cell * 0.2, 0, 0, -cell * 0.34);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8b5cf6';
  ctx.beginPath();
  ctx.arc(0, -cell * 0.22, cell * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(facing[0] * cell * 0.045, -cell * 0.2 + facing[1] * cell * 0.03, cell * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.arc(-cell * 0.06 + facing[0] * cell * 0.05, -cell * 0.21, cell * 0.028, 0, Math.PI * 2);
  ctx.arc(cell * 0.06 + facing[0] * cell * 0.05, -cell * 0.21, cell * 0.028, 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, cell * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cell * 0.16, -cell * 0.02);
  ctx.quadraticCurveTo(0, cell * 0.08, cell * 0.18, -cell * 0.02);
  ctx.stroke();
  // The lantern, held toward the facing side.
  const lanternX = facing[0] * cell * 0.42 + (facing[1] !== 0 ? cell * 0.3 : 0);
  const lanternY = cell * 0.08 + facing[1] * cell * 0.18;
  ctx.strokeStyle = '#3a2403';
  ctx.lineWidth = Math.max(2, cell * 0.055);
  ctx.beginPath();
  ctx.moveTo(cell * 0.16, cell * 0.08);
  ctx.lineTo(lanternX, lanternY - cell * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#2b1a05';
  roundedRect(ctx, lanternX - cell * 0.13, lanternY - cell * 0.14, cell * 0.26, cell * 0.34, cell * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundedRect(ctx, lanternX - cell * 0.085, lanternY - cell * 0.08, cell * 0.17, cell * 0.22, cell * 0.04);
  ctx.fill();
  ctx.restore();
}

function drawFogEdge(ctx, state, geometry) {
  const at = cellCenter(geometry, state.player.renderX, state.player.renderY);
  const inner = lanternRadius(state) * geometry.cell * 0.72;
  const outer = Math.max(geometry.width, geometry.height) * 0.78;
  const fog = ctx.createRadialGradient(at.x, at.y, inner, at.x, at.y, outer);
  fog.addColorStop(0, 'rgba(4,6,20,0)');
  fog.addColorStop(0.55, 'rgba(4,6,20,0.07)');
  fog.addColorStop(1, 'rgba(4,6,20,0.2)');
  ctx.save();
  roundedRect(ctx, geometry.ox, geometry.oy, geometry.width, geometry.height, 10);
  ctx.clip();
  ctx.fillStyle = fog;
  ctx.fillRect(geometry.ox, geometry.oy, geometry.width, geometry.height);
  ctx.restore();
  if (state.flash > 0) {
    ctx.strokeStyle = 'rgba(255,107,122,' + Math.min(0.85, state.flash * 1.6).toFixed(3) + ')';
    ctx.lineWidth = 5;
    roundedRect(ctx, geometry.ox - 6, geometry.oy - 6, geometry.width + 12, geometry.height + 12, 14);
    ctx.stroke();
  }
}

export function drawPenaltyFloaters(ctx, state, geometry) {
  for (const floater of state.floaters || []) {
    const age = state.clock - floater.born;
    if (age < 0 || age > 1.6) continue;
    const at = cellCenter(geometry, floater.x, floater.y);
    const rise = age * geometry.cell * 0.9;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 1.6);
    ctx.font = '900 ' + Math.max(20, geometry.cell * 0.72) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,4,10,0.9)';
    const labelY = at.y - geometry.cell * 0.85 - rise;
    ctx.strokeText(floater.text, at.x, labelY);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, at.x, labelY);
    ctx.restore();
  }
}

export function drawBoard(ctx, state) {
  const geometry = boardGeometry(state.maze);
  drawBoardFrame(ctx, geometry);
  ctx.save();
  roundedRect(ctx, geometry.ox, geometry.oy, geometry.width, geometry.height, 10);
  ctx.clip();
  drawFloors(ctx, state, geometry);
  drawTrail(ctx, state, geometry);
  drawSmallFeatures(ctx, state, geometry);
  drawWalls(ctx, state, geometry);
  drawExitBeaconArch(ctx, state, geometry);
  drawWisps(ctx, state, geometry);
  drawKeeper(ctx, state, geometry);
  drawPenaltyFloaters(ctx, state, geometry);
  ctx.restore();
  drawFogEdge(ctx, state, geometry);
  return geometry;
}
