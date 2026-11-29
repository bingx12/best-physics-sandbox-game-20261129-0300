// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Sky, hills, deck, bodies with shadows,
// ropes, particles, HUD, toolbar with tool icons, and the title / pause panels.
import { COLORS, FIELD, TOOLBAR_H, TOOLS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SHOWCASE = 'showcase';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = size + weight;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`.trim());
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, COLORS.skyTop);
    grad.addColorStop(0.55, COLORS.skyMid);
    grad.addColorStop(1, COLORS.skyBot);
    context.fillStyle = grad;
    context.fillRect(0, 0, VIEW.width, FIELD.groundY);
    // Sun.
    context.fillStyle = COLORS.sun;
    context.beginPath();
    context.arc(1120, 96, 44, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,217,77,0.25)';
    context.beginPath();
    context.arc(1120, 96, 62, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    const t = state.elapsed;
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 12) % 1500) - 120;
      const cy = 70 + i * 42;
      context.beginPath();
      context.ellipse(cx, cy, 58, 18, 0, 0, Math.PI * 2);
      context.ellipse(cx + 40, cy + 6, 44, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Hills.
    context.fillStyle = COLORS.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(320, 480, 700, FIELD.groundY);
    context.quadraticCurveTo(1000, 520, 1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = COLORS.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(420, 540, 900, FIELD.groundY);
    context.quadraticCurveTo(1120, 560, 1280, FIELD.groundY);
    context.closePath();
    context.fill();
    // Ground.
    context.fillStyle = COLORS.ground;
    context.fillRect(0, FIELD.groundY, VIEW.width, VIEW.height - FIELD.groundY - 0);
    context.fillStyle = COLORS.groundTop;
    context.fillRect(0, FIELD.groundY, VIEW.width, 10);
    // The golden ring target.
    const tgt = state.target;
    context.strokeStyle = '#ffd94d';
    context.lineWidth = 7;
    context.beginPath();
    context.arc(tgt.x, tgt.y, tgt.r, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffd94d';
    text('RING +50', tgt.x, tgt.y - tgt.r - 8, 15, '#8a6d00', 'center', '700');
  }

  function drawDeck() {
    context.fillStyle = COLORS.deckEdge;
    context.fillRect(FIELD.deckX - 6, FIELD.deckY, FIELD.deckW + 12, 14);
    context.fillStyle = COLORS.deck;
    context.fillRect(FIELD.deckX, FIELD.deckY + 14, FIELD.deckW, FIELD.groundY - FIELD.deckY - 14);
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (let x = FIELD.deckX + 40; x < FIELD.deckX + FIELD.deckW; x += 58) {
      context.beginPath();
      context.moveTo(x, FIELD.deckY + 16);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    text('THE DECK — build here, knock it off', FIELD.deckX + FIELD.deckW / 2, FIELD.deckY - 10, 14, '#5c4322', 'center', '600');
  }

  function drawBody(b) {
    context.save();
    context.translate(b.x, b.y);
    context.rotate(b.angle);
    if (b.kind === 'crate') {
      context.fillStyle = COLORS.crate;
      context.fillRect(-26, -26, 52, 52);
      context.strokeStyle = COLORS.crateEdge;
      context.lineWidth = 3;
      context.strokeRect(-26, -26, 52, 52);
      context.beginPath();
      context.moveTo(-26, -26); context.lineTo(26, 26);
      context.moveTo(26, -26); context.lineTo(-26, 26);
      context.stroke();
    } else if (b.kind === 'ball') {
      const grad = context.createRadialGradient(-8, -10, 4, 0, 0, b.r + 4);
      grad.addColorStop(0, '#ff8a5c');
      grad.addColorStop(1, COLORS.ball);
      context.fillStyle = grad;
      context.beginPath();
      context.arc(0, 0, b.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      context.stroke();
      context.fillStyle = 'rgba(255,255,255,0.55)';
      context.beginPath();
      context.arc(-7, -9, 5, 0, Math.PI * 2);
      context.fill();
    } else if (b.kind === 'plank') {
      context.fillStyle = COLORS.plank;
      context.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      context.strokeStyle = COLORS.plankEdge;
      context.lineWidth = 2;
      context.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      context.beginPath();
      context.moveTo(-b.w / 2 + 8, 0);
      context.lineTo(b.w / 2 - 8, 0);
      context.stroke();
    } else if (b.kind === 'wheel') {
      context.fillStyle = COLORS.wheel;
      context.beginPath();
      context.arc(0, 0, b.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#22262e';
      context.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3;
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(Math.cos(a) * b.r, Math.sin(a) * b.r);
        context.stroke();
      }
      context.fillStyle = COLORS.wheelHub;
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
    } else if (b.kind === 'balloon') {
      // Envelope.
      const grad = context.createRadialGradient(-8, -12, 4, 0, 0, 30);
      grad.addColorStop(0, '#ff8fb0');
      grad.addColorStop(1, COLORS.balloon);
      context.fillStyle = grad;
      context.beginPath();
      context.ellipse(0, 0, 24, 28, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.2)';
      context.lineWidth = 2;
      context.stroke();
      // String to the basket knot.
      context.strokeStyle = COLORS.rope;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-8, 26); context.lineTo(-4, 34);
      context.moveTo(8, 26); context.lineTo(4, 34);
      context.stroke();
      context.fillStyle = '#8a5f2c';
      context.fillRect(-5, 32, 10, 8);
    } else if (b.kind === 'bomb') {
      context.fillStyle = COLORS.bomb;
      context.beginPath();
      context.arc(0, 0, b.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd94d';
      context.beginPath();
      context.arc(6, -8, 3.5, 0, Math.PI * 2);
      context.fill();
      // Fuse spark + countdown ring.
      const frac = Math.max(0, b.fuse / 1.6);
      context.strokeStyle = '#e4572e';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(0, 0, b.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - frac));
      context.stroke();
      text('!', 0, 7, 20, '#fff', 'center', '800');
    } else if (b.kind === 'rocket') {
      context.fillStyle = COLORS.rocket;
      roundRect(-13, -26, 26, 52, 10);
      context.fill();
      context.strokeStyle = '#9aa5b1';
      context.lineWidth = 2;
      roundRect(-13, -26, 26, 52, 10);
      context.stroke();
      context.fillStyle = COLORS.rocketFin;
      context.beginPath();
      context.moveTo(-13, 12); context.lineTo(-24, 26); context.lineTo(-13, 26);
      context.moveTo(13, 12); context.lineTo(24, 26); context.lineTo(13, 26);
      context.fill();
      context.fillStyle = '#7ec8f7';
      context.beginPath();
      context.arc(0, -12, 6, 0, Math.PI * 2);
      context.fill();
      if (b.fuel > 0) {
        // Flame.
        const fl = 18 + Math.random() * 14;
        const grad = context.createLinearGradient(0, 26, 0, 26 + fl);
        grad.addColorStop(0, '#ffd94d');
        grad.addColorStop(1, '#e4572e');
        context.fillStyle = grad;
        context.beginPath();
        context.moveTo(-8, 26);
        context.lineTo(0, 26 + fl);
        context.lineTo(8, 26);
        context.closePath();
        context.fill();
      }
    }
    context.restore();
    if (b.pinned) {
      context.fillStyle = COLORS.pin;
      context.beginPath();
      context.arc(b.x, b.y - (b.shape === 'box' ? b.h / 2 + 8 : b.r + 8), 6, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#fff';
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawConstraints(state) {
    for (const c of state.constraints) {
      if (c.broken) continue;
      const a = c.a;
      const pa = { x: a.x, y: a.y };
      const pb = c.b ? { x: c.b.x, y: c.b.y } : { x: c.bx, y: c.by };
      // Anchor points: use the constraint's local offsets for real endpoints.
      const ca = Math.cos(a.angle), sa = Math.sin(a.angle);
      const ax = a.x + c.ax * ca - c.ay * sa;
      const ay = a.y + c.ax * sa + c.ay * ca;
      let bx = pb.x, by = pb.y;
      if (c.b) {
        const cb = Math.cos(c.b.angle), sb = Math.sin(c.b.angle);
        bx = c.b.x + c.bx * cb - c.by * sb;
        by = c.b.y + c.bx * sb + c.by * cb;
      }
      context.strokeStyle = c.mode === 'rod' ? '#5b4636' : COLORS.rope;
      context.lineWidth = c.mode === 'rod' ? 5 : 2.5;
      context.beginPath();
      context.moveTo(ax, ay);
      if (c.mode === 'rope') {
        const mx = (ax + bx) / 2, my = (ay + by) / 2 + Math.hypot(bx - ax, by - ay) * 0.08;
        context.quadraticCurveTo(mx, my, bx, by);
      } else {
        context.lineTo(bx, by);
      }
      context.stroke();
      void pa;
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, screen) {
    context.fillStyle = COLORS.hudBg;
    context.fillRect(0, 0, VIEW.width, 46);
    text('TUMBLEYARD', 18, 31, 24, COLORS.hudInk, 'left', '800');
    text('physics sandbox', 196, 31, 15, '#9fb2c1', 'left');
    text(`Score ${state.score}`, 430, 31, 20, COLORS.accent, 'left', '700');
    text(`Toppled ${state.toppled}`, 580, 31, 20, COLORS.hudInk, 'left', '700');
    text(`Parts ${state.bodies.length}`, 730, 31, 20, COLORS.hudInk, 'left', '700');
    if (state.towerTotal > 0) {
      text(`Tower ${state.towerDown}/${state.towerTotal}`, 860, 31, 20, state.towerDown >= state.towerTotal ? COLORS.ok : COLORS.hudInk, 'left', '700');
    }
    text(`Gravity ${state.gravity.toFixed(1)}x`, 1050, 31, 18, '#9fb2c1', 'left');
    if (state.motorOn) text('MOTOR ON', 1180, 31, 15, COLORS.ok, 'left', '700');
  }

  function toolIcon(id, x, y, size) {
    context.save();
    context.translate(x, y);
    context.lineWidth = 2;
    if (id === 'grab') {
      context.strokeStyle = COLORS.ink;
      context.beginPath();
      context.arc(0, 0, size * 0.32, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(0, -size * 0.32); context.lineTo(0, size * 0.32);
      context.moveTo(-size * 0.32, 0); context.lineTo(size * 0.32, 0);
      context.stroke();
    } else if (id === 'crate') {
      context.fillStyle = COLORS.crate;
      context.fillRect(-size * 0.3, -size * 0.3, size * 0.6, size * 0.6);
      context.strokeStyle = COLORS.crateEdge;
      context.strokeRect(-size * 0.3, -size * 0.3, size * 0.6, size * 0.6);
    } else if (id === 'ball') {
      context.fillStyle = COLORS.ball;
      context.beginPath();
      context.arc(0, 0, size * 0.3, 0, Math.PI * 2);
      context.fill();
    } else if (id === 'plank') {
      context.fillStyle = COLORS.plank;
      context.fillRect(-size * 0.36, -size * 0.1, size * 0.72, size * 0.2);
      context.strokeStyle = COLORS.plankEdge;
      context.strokeRect(-size * 0.36, -size * 0.1, size * 0.72, size * 0.2);
    } else if (id === 'wheel') {
      context.fillStyle = COLORS.wheel;
      context.beginPath();
      context.arc(0, 0, size * 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = COLORS.wheelHub;
      context.beginPath();
      context.arc(0, 0, size * 0.1, 0, Math.PI * 2);
      context.fill();
    } else if (id === 'balloon') {
      context.fillStyle = COLORS.balloon;
      context.beginPath();
      context.ellipse(0, -size * 0.08, size * 0.22, size * 0.28, 0, 0, Math.PI * 2);
      context.fill();
    } else if (id === 'bomb') {
      context.fillStyle = COLORS.bomb;
      context.beginPath();
      context.arc(0, 0, size * 0.28, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd94d';
      context.beginPath();
      context.arc(size * 0.14, -size * 0.16, size * 0.07, 0, Math.PI * 2);
      context.fill();
    } else if (id === 'rocket') {
      context.fillStyle = COLORS.rocket;
      roundRect(-size * 0.14, -size * 0.3, size * 0.28, size * 0.6, size * 0.08);
      context.fill();
      context.fillStyle = COLORS.rocketFin;
      context.beginPath();
      context.moveTo(-size * 0.14, size * 0.1); context.lineTo(-size * 0.26, size * 0.3); context.lineTo(-size * 0.14, size * 0.3);
      context.moveTo(size * 0.14, size * 0.1); context.lineTo(size * 0.26, size * 0.3); context.lineTo(size * 0.14, size * 0.3);
      context.fill();
    } else if (id === 'rope') {
      context.strokeStyle = COLORS.rope;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(-size * 0.3, size * 0.25);
      context.quadraticCurveTo(0, -size * 0.25, size * 0.3, size * 0.25);
      context.stroke();
    } else if (id === 'pin') {
      context.fillStyle = COLORS.pin;
      context.beginPath();
      context.arc(0, -size * 0.08, size * 0.16, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = COLORS.pin;
      context.beginPath();
      context.moveTo(0, size * 0.08); context.lineTo(0, size * 0.3);
      context.stroke();
    } else if (id === 'erase') {
      context.strokeStyle = COLORS.danger;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-size * 0.22, -size * 0.22); context.lineTo(size * 0.22, size * 0.22);
      context.moveTo(size * 0.22, -size * 0.22); context.lineTo(-size * 0.22, size * 0.22);
      context.stroke();
    }
    context.restore();
  }

  function drawToolbar(state) {
    const y0 = VIEW.height - TOOLBAR_H;
    context.fillStyle = '#1d2733';
    context.fillRect(0, y0, VIEW.width, TOOLBAR_H);
    context.fillStyle = '#31404f';
    context.fillRect(0, y0, VIEW.width, 3);
    const slotW = 92, gap = 8;
    const totalW = TOOLS.length * slotW + (TOOLS.length - 1) * gap;
    let x = (VIEW.width - totalW) / 2;
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const selected = state.tool === tool.id;
      context.fillStyle = selected ? COLORS.accent : '#2c3a48';
      roundRect(x, y0 + 10, slotW, 62, 10);
      context.fill();
      if (selected) {
        context.strokeStyle = '#fff';
        context.lineWidth = 2.5;
        roundRect(x, y0 + 10, slotW, 62, 10);
        context.stroke();
      }
      toolIcon(tool.id, x + slotW / 2, y0 + 32, 34);
      text(tool.label, x + slotW / 2, y0 + 64, 13, selected ? '#22303c' : '#dbe4ea', 'center', '700');
      text(tool.key.toUpperCase(), x + slotW - 10, y0 + 24, 11, selected ? '#22303c' : '#8fa3b3', 'right');
      x += slotW + gap;
    }
    const hint = TOOLS.find((t) => t.id === state.tool);
    text(hint ? hint.hint : '', 18, y0 + 76, 12, '#8fa3b3', 'left');
    text('T/B/C/W presets · G gravity · M motor · H help', VIEW.width - 18, y0 + 76, 12, '#8fa3b3', 'right');
  }

  function drawMessage(state) {
    if (state.messageT > 0 && state.message) {
      context.globalAlpha = Math.min(1, state.messageT);
      const w = context.measureText(state.message).width + 36;
      context.fillStyle = 'rgba(34,48,60,0.88)';
      roundRect((VIEW.width - 560) / 2, FIELD.top + 12, 560, 36, 18);
      context.fill();
      text(state.message, VIEW.width / 2, FIELD.top + 36, 17, '#fff', 'center', '600');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2 - 40;
    context.fillStyle = 'rgba(20,30,40,0.82)';
    roundRect(x, y, width, height, 18);
    context.fill();
    context.strokeStyle = accent;
    context.lineWidth = 3;
    roundRect(x, y, width, height, 18);
    context.stroke();
    text(title, VIEW.width / 2, y + 66, 46, '#fff', 'center', '800');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 108 + i * 34, 20, '#c8d6df', 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 28, 20, COLORS.accent, 'center', '700');
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#10161d';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawSky(state);
    drawDeck();
    drawConstraints(state);
    for (const b of state.bodies) {
      // Soft shadow on the floor.
      if (b.y < FIELD.groundY) {
        const h = Math.max(0, 1 - (FIELD.groundY - b.y) / 500);
        context.fillStyle = `rgba(0,0,0,${0.18 * h})`;
        context.beginPath();
        context.ellipse(b.x, FIELD.groundY + 8, (b.shape === 'circle' ? b.r : b.w / 2) * 0.9, 6, 0, 0, Math.PI * 2);
        context.fill();
      }
      drawBody(b);
    }
    // Grab line.
    if (state.grabBody && state.grabPoint) {
      context.strokeStyle = 'rgba(255,255,255,0.8)';
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.moveTo(state.grabPoint.x, state.grabPoint.y);
      context.lineTo(state.grabBody.x, state.grabBody.y);
      context.stroke();
      context.setLineDash([]);
    }
    drawParticles(state);
    drawHud(state, screen);
    drawToolbar(state);
    drawMessage(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('TUMBLEYARD', [
        'Build it. Break it. Launch it.',
        'A real physics sandbox — crates, planks, wheels, ropes,',
        'balloons, bombs and rockets. No goals but the ones you set.',
        best > 0 ? `Best score ${best}` : 'The tower is already standing. Go knock it down.',
      ], 'Click or press Enter to play', COLORS.accent);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The yard is frozen mid-tumble.'], 'Press P or Space to resume', COLORS.accent);
    } else if (screen === SCREEN_SHOWCASE) {
      drawPanel('IT FLIES!', [
        `Built: a rocket car — ${state.spawned} parts placed, score ${state.score}.`,
        'Rods hold it together, the rocket pushes it up,',
        'and the wheels keep it rolling when it lands.',
      ], 'Press Enter to play with it yourself', COLORS.ok);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
