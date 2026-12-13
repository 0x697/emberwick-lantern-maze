// The frame around the maze: title bar with the timed, counted run, the
// filling minimap, legend, objective, oil meter and the overlay screens.
import { BOARD, LEVELS, PALETTE, PANEL, RULES_TEXT, formatClock, formatTenths } from './config.js';
import { keyOf } from './pathfinding.js';
import { exploredPercent, wispPosition } from './game-state.js';

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function panelBox(ctx, x, y, width, height, fill = PALETTE.panel) {
  ctx.fillStyle = fill;
  roundedRect(ctx, x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, width, height, 16);
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawWrapped(ctx, text, x, y, maxWidth, lineHeight) {
  const lines = wrapText(ctx, text, maxWidth);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length * lineHeight;
}

function statChip(ctx, x, label, value, accent) {
  const width = 118;
  panelBox(ctx, x, 20, width, 66, '#0e1836');
  ctx.fillStyle = accent;
  ctx.fillRect(x + 14, 34, 22, 4);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + 14, 56);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(value, x + 14, 82);
  return width;
}

export function drawTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 31px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERWICK', 28, 50);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 31px Georgia, serif';
  ctx.fillText('LANTERN MAZE', 28, 82);
  let x = 392;
  x += statChip(ctx, x, 'LEVEL', (state.levelIndex + 1) + ' / 3', PALETTE.violet) + 12;
  x += statChip(ctx, x, 'TIME', formatTenths(state.time), PALETTE.gold) + 12;
  x += statChip(ctx, x, 'MOVES', String(state.totalMoves), PALETTE.wisp) + 12;
  x += statChip(ctx, x, 'KEYS HELD', String(state.keysHeld), '#ffb703') + 12;
  x += statChip(ctx, x, 'EMBERS', String(state.embersTotal), '#ff9f43') + 12;
  statChip(ctx, x, 'SCORE', String(state.score), PALETTE.green);
  ctx.restore();
}

export function drawMinimap(ctx, state) {
  const { maze } = state;
  const boxX = PANEL.x + 18;
  const boxY = PANEL.y + 52;
  const boxWidth = PANEL.width - 36;
  const boxHeight = 252;
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP FILLS AS YOU EXPLORE', PANEL.x + 18, PANEL.y + 32);
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = 'right';
  ctx.fillText(exploredPercent(state) + '%', PANEL.x + PANEL.width - 18, PANEL.y + 32);

  ctx.fillStyle = '#08102a';
  roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 12);
  ctx.fill();
  ctx.strokeStyle = '#33477f';
  ctx.lineWidth = 2;
  roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 12);
  ctx.stroke();

  const cell = Math.min((boxWidth - 16) / maze.cols, (boxHeight - 16) / maze.rows);
  const ox = boxX + (boxWidth - cell * maze.cols) / 2;
  const oy = boxY + (boxHeight - cell * maze.rows) / 2;
  for (const mazeCell of maze.cells) {
    if (!state.explored.has(keyOf(mazeCell.x, mazeCell.y))) continue;
    const left = ox + mazeCell.x * cell;
    const top = oy + mazeCell.y * cell;
    ctx.fillStyle = state.visible.has(keyOf(mazeCell.x, mazeCell.y)) ? '#5b6fc0' : '#33488c';
    ctx.fillRect(left, top, cell + 0.4, cell + 0.4);
  }
  ctx.strokeStyle = '#a5f0e8';
  ctx.lineWidth = Math.max(1.8, cell * 0.22);
  ctx.lineCap = 'round';
  for (const mazeCell of maze.cells) {
    if (!state.explored.has(keyOf(mazeCell.x, mazeCell.y))) continue;
    const left = ox + mazeCell.x * cell;
    const top = oy + mazeCell.y * cell;
    ctx.beginPath();
    if (mazeCell.walls.n) { ctx.moveTo(left, top); ctx.lineTo(left + cell, top); }
    if (mazeCell.walls.w) { ctx.moveTo(left, top); ctx.lineTo(left, top + cell); }
    if (mazeCell.x === maze.cols - 1 && mazeCell.walls.e) { ctx.moveTo(left + cell, top); ctx.lineTo(left + cell, top + cell); }
    if (mazeCell.y === maze.rows - 1 && mazeCell.walls.s) { ctx.moveTo(left, top + cell); ctx.lineTo(left + cell, top + cell); }
    ctx.stroke();
  }
  const dot = (x, y, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const gate of maze.oneWays) {
    if (state.explored.has(keyOf(gate.x, gate.y))) dot(gate.x, gate.y, PALETTE.violet, Math.max(2, cell * 0.22));
  }
  for (const door of maze.doors) {
    if (state.explored.has(keyOf(door.x, door.y)) && !state.openDoorIds.has(door.id)) {
      dot(door.x, door.y, '#ffb703', Math.max(3, cell * 0.34));
    }
  }
  for (const key of maze.keys) {
    if (state.explored.has(keyOf(key.x, key.y)) && !state.keysCollected.has(key.id)) {
      dot(key.x, key.y, PALETTE.gold, Math.max(3, cell * 0.32));
    }
  }
  for (const wisp of maze.wisps) {
    const at = wispPosition(maze, wisp, state.clock);
    if (state.explored.has(keyOf(Math.round(at.x), Math.round(at.y)))) {
      dot(at.x, at.y, PALETTE.wisp, Math.max(2.6, cell * 0.3));
    }
  }
  // The lantern compass always marks the exit, even through fog.
  const exitX = ox + (maze.exit.x + 0.5) * cell;
  const exitY = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? Math.max(10, cell * 0.85) : Math.max(4.5, cell * 0.38);
    const px = exitX + Math.cos(angle) * radius;
    const py = exitY + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', exitX, exitY + Math.max(16, cell * 1.15));
  // Player: white ring around a violet core.
  const playerX = ox + (state.player.renderX + 0.5) * cell;
  const playerY = oy + (state.player.renderY + 0.5) * cell;
  ctx.fillStyle = '#8b5cf6';
  ctx.beginPath();
  ctx.arc(playerX, playerY, Math.max(6, cell * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function legendRow(ctx, x, y, colour, label, shape) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  if (shape === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? 9 : 4;
      const px = x + 9 + Math.cos(angle) * radius;
      const py = y - 5 + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'chevron') {
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 3, y - 12);
    ctx.lineTo(x + 13, y - 5);
    ctx.lineTo(x + 3, y + 2);
    ctx.stroke();
  } else if (shape === 'key') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 6, y - 5, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 5);
    ctx.lineTo(x + 19, y - 5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x + 9, y - 5, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 27, y);
  ctx.restore();
}

export function drawRouteChangerStrip(ctx) {
  const chips = [
    ['KEY > GOLD DOOR', '#ffb703'],
    ['ONE-WAY >>>', PALETTE.violet],
    ['WISP +5s', PALETTE.wisp],
  ];
  const y = PANEL.y + 388;
  let x = PANEL.x + 14;
  ctx.save();
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const [label, colour] of chips) {
    const width = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(8,13,34,0.9)';
    roundedRect(ctx, x, y, width, 30, 15);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    roundedRect(ctx, x, y, width, 30, 15);
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.fillText(label, x + width / 2, y + 20);
    x += width + 8;
  }
  ctx.restore();
}

export function drawPanel(ctx, state) {
  ctx.save();
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  drawMinimap(ctx, state);

  const legendY = PANEL.y + 326;
  legendRow(ctx, PANEL.x + 20, legendY, PALETTE.gold, 'Exit arch', 'star');
  legendRow(ctx, PANEL.x + 196, legendY, '#ffb703', 'Key / gold door', 'key');
  legendRow(ctx, PANEL.x + 20, legendY + 26, PALETTE.violet, 'One-way gate', 'chevron');
  legendRow(ctx, PANEL.x + 196, legendY + 26, PALETTE.wisp, 'Wisp: +5 sec', 'dot');
  legendRow(ctx, PANEL.x + 20, legendY + 52, '#ff9f43', 'Ember: +150', 'dot');
  legendRow(ctx, PANEL.x + 196, legendY + 52, PALETTE.danger, 'Trap: +3 sec', 'dot');

  drawRouteChangerStrip(ctx);

  const recipe = LEVELS[state.levelIndex];
  const objectiveY = PANEL.y + 446;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LEVEL ' + (state.levelIndex + 1) + ': ' + recipe.name.toUpperCase(), PANEL.x + 20, objectiveY);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 16px system-ui, sans-serif';
  const message = state.clock < state.messageUntil && state.message ? state.message : recipe.lesson;
  drawWrapped(ctx, message, PANEL.x + 20, objectiveY + 27, PANEL.width - 40, 21);

  // Oil meter and par time share one row under the objective.
  const meterY = PANEL.y + 532;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', PANEL.x + 20, meterY);
  ctx.fillStyle = '#1b2952';
  roundedRect(ctx, PANEL.x + 20, meterY + 8, 196, 14, 7);
  ctx.fill();
  ctx.fillStyle = state.oil > 28 ? PALETTE.gold : PALETTE.danger;
  if (state.oil > 0) {
    roundedRect(ctx, PANEL.x + 20, meterY + 8, Math.max(12, 196 * state.oil / 100), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('PAR ' + formatClock(recipe.parSeconds), PANEL.x + 236, meterY);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(formatClock(state.levelTime), PANEL.x + 236, meterY + 24);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move   Click a lit tile to walk', PANEL.x + 20, PANEL.y + PANEL.height - 16);
  ctx.restore();
}

export function drawMessagePill(ctx, state) {
  if (!state.message || state.clock >= state.messageUntil || state.screen !== 'playing') return;
  ctx.save();
  ctx.font = '800 19px system-ui, sans-serif';
  const width = Math.min(BOARD.width - 60, ctx.measureText(state.message).width + 44);
  const x = BOARD.x + (BOARD.width - width) / 2;
  const y = BOARD.y + BOARD.height - 52;
  ctx.fillStyle = 'rgba(8,13,34,0.88)';
  roundedRect(ctx, x, y - 4, width, 46, 23);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.2;
  roundedRect(ctx, x, y - 4, width, 46, 23);
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.fillText(state.message, BOARD.x + BOARD.width / 2, y + 27);
  ctx.restore();
}

function overlayCard(ctx, title, subtitle) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,7,20,0.62)';
  ctx.fillRect(BOARD.x - 14, BOARD.y - 14, BOARD.width + 28, BOARD.height + 28);
  const width = 620;
  const height = 430;
  const x = BOARD.x + (BOARD.width - width) / 2;
  const y = BOARD.y + (BOARD.height - height) / 2;
  panelBox(ctx, x, y, width, height, 'rgba(13,21,48,0.97)');
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.4;
  roundedRect(ctx, x, y, width, height, 16);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, x + width / 2, y + 72);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 19px system-ui, sans-serif';
  drawWrapped(ctx, subtitle, x + width / 2, y + 112, width - 90, 26);
  ctx.restore();
  return { x, y, width, height };
}

function callToAction(ctx, card, text) {
  ctx.save();
  const width = 360;
  const x = card.x + (card.width - width) / 2;
  const y = card.y + card.height - 82;
  ctx.fillStyle = PALETTE.gold;
  roundedRect(ctx, x, y, width, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#3a2403';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, card.x + card.width / 2, y + 34);
  ctx.restore();
}

export function drawOverlay(ctx, state) {
  if (state.showHelp) {
    const card = overlayCard(ctx, 'HOW TO PLAY', 'Three lantern mazes. Keys, one-way gates and wisps wait inside.');
    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.textAlign = 'left';
    RULES_TEXT.forEach((line, index) => {
      drawWrapped(ctx, line, card.x + 58, card.y + 178 + index * 42, card.width - 116, 24);
    });
    ctx.restore();
    callToAction(ctx, card, 'PRESS H TO RETURN');
    return;
  }
  if (state.screen === 'title') {
    const card = overlayCard(
      ctx,
      'EMBERWICK',
      'Carry your lantern through three foggy mazes. Find brass keys, open gold doors, mind the one-way gates and wisps, and reach the glowing exit arch.',
    );
    ctx.save();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAP FILLS AS YOU EXPLORE  •  EVERY RUN IS TIMED AND COUNTED', card.x + card.width / 2, card.y + 238);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('WASD / arrow keys move. Click a lit tile to walk there.', card.x + card.width / 2, card.y + 282);
    ctx.fillText('Level 1: Emberwick Gate. One key, one gold door, one wisp.', card.x + card.width / 2, card.y + 314);
    ctx.restore();
    callToAction(ctx, card, 'PRESS ENTER OR CLICK TO START');
  } else if (state.screen === 'paused') {
    const card = overlayCard(ctx, 'PAUSED', 'The lantern waits. Your time, moves and map are held exactly as they are.');
    callToAction(ctx, card, 'PRESS P TO KEEP GOING');
  } else if (state.screen === 'levelComplete') {
    const result = state.levelResults[state.levelResults.length - 1];
    const card = overlayCard(ctx, 'EXIT REACHED', 'Level ' + result.level + ' cleared: ' + result.name + '.');
    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Time ' + formatTenths(result.seconds) + '   Moves ' + result.moves + '   Map ' + result.explored + '%', card.x + card.width / 2, card.y + 220);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('+' + result.score + ' POINTS', card.x + card.width / 2, card.y + 272);
    ctx.restore();
    callToAction(ctx, card, 'PRESS ENTER FOR LEVEL ' + (state.levelIndex + 2));
  } else if (state.screen === 'victory') {
    const card = overlayCard(ctx, 'ALL THREE MAZES LIT', 'The keeper reaches dawn with the lantern still burning.');
    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    state.levelResults.forEach((result, index) => {
      ctx.fillText(
        'Level ' + result.level + '  ' + formatTenths(result.seconds) + '  •  ' + result.moves + ' moves  •  map ' + result.explored + '%',
        card.x + card.width / 2,
        card.y + 188 + index * 34,
      );
    });
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE ' + state.score, card.x + card.width / 2, card.y + 306);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('Total time ' + formatTenths(state.time) + '   Total moves ' + state.totalMoves + '   Embers ' + state.embersTotal, card.x + card.width / 2, card.y + 334);
    ctx.restore();
    callToAction(ctx, card, 'PRESS ENTER TO PLAY AGAIN');
  }
}
