// Tumbleyard's rules and state, with no drawing and no browser in it: the sandbox world,
// the build tools, the presets, the score (toppled blocks + target hits) and the particles.
// step() advances one fixed step; the world owns the physics engine.
import { FIELD, GRAVITY, STEP, TOOLS } from './config.js';
import { createPhysics, makeBody, makeConstraint, pinBody, worldPoint } from './physics.js';

export const EVENT_BANG = 1;
export const EVENT_SCORE = 2;

const MAX_BODIES = 140;
const TARGET = { x: 1150, y: 470, r: 46 }; // the golden ring on the right

export function createWorld(random) {
  const physics = createPhysics();
  const state = {
    bodies: physics.bodies,
    constraints: physics.constraints,
    particles: [],
    tool: 'grab',
    gravity: 1,
    paused: false,
    score: 0,
    toppled: 0,
    spawned: 0,
    towerTotal: 0,
    towerDown: 0,
    targetHits: 0,
    bangs: 0,
    elapsed: 0,
    message: '',
    messageT: 0,
    motorOn: false,
    grabBody: null,
    grabPoint: null,
    ropeFrom: null,
    shake: 0,
    target: TARGET,
  };

  function say(text, seconds = 2.5) {
    state.message = text;
    state.messageT = seconds;
  }

  function addParticles(x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
        life: life * (0.5 + random() * 0.5), maxLife: life, size: size * (0.6 + random() * 0.8), color,
      });
    }
    if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);
  }

  function spawn(kind, x, y, opts = {}) {
    if (physics.bodies.length >= MAX_BODIES) { say('Yard is full — erase something first'); return null; }
    const seed = random();
    let b;
    if (kind === 'crate') b = makeBody('crate', { shape: 'box', x, y, w: 52, h: 52, restitution: 0.15, friction: 0.7, seed });
    else if (kind === 'ball') b = makeBody('ball', { shape: 'circle', x, y, r: 22, restitution: 0.72, friction: 0.35, seed });
    else if (kind === 'plank') b = makeBody('plank', { shape: 'box', x, y, w: 130, h: 16, restitution: 0.2, friction: 0.6, seed });
    else if (kind === 'wheel') b = makeBody('wheel', { shape: 'circle', x, y, r: 26, restitution: 0.3, friction: 0.9, density: 1.4, seed });
    else if (kind === 'balloon') b = makeBody('balloon', { shape: 'circle', x, y, r: 24, restitution: 0.4, friction: 0.3, density: 0.4, seed });
    else if (kind === 'bomb') { b = makeBody('bomb', { shape: 'circle', x, y, r: 20, restitution: 0.3, friction: 0.5, seed }); b.fuse = 1.6; }
    else if (kind === 'rocket') { b = makeBody('rocket', { shape: 'box', x, y, w: 26, h: 52, restitution: 0.2, friction: 0.4, angle: -Math.PI / 2, seed }); b.fuel = 3; }
    else return null;
    b.born = state.elapsed;
    physics.addBody(b);
    state.spawned += 1;
    return b;
  }

  function bodyAt(x, y) {
    for (let i = physics.bodies.length - 1; i >= 0; i -= 1) {
      const b = physics.bodies[i];
      if (b.kind === 'balloon') {
        // Balloons are grabbed by their basket string, not the envelope.
        if ((x - b.x) ** 2 + (y - (b.y + 30)) ** 2 < 26 * 26) return b;
      }
      // physics.bodyAt is a module function; use the local copy via import alias.
      if (hitTest(b, x, y)) return b;
    }
    return null;
  }

  function hitTest(b, x, y) {
    if (b.shape === 'circle') return (x - b.x) ** 2 + (y - b.y) ** 2 <= b.r * b.r;
    const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
    const dx = x - b.x, dy = y - b.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
  }

  function eraseAt(x, y) {
    const b = bodyAt(x, y);
    if (!b) return false;
    physics.removeBody(b);
    addParticles(b.x, b.y, 10, '#9aa5b1', 120, 0.5, 4);
    return true;
  }

  function detonate(bomb) {
    const R = 260;
    state.bangs += 1;
    state.shake = 14;
    addParticles(bomb.x, bomb.y, 42, '#ff9f1c', 420, 0.7, 7);
    addParticles(bomb.x, bomb.y, 26, '#e4572e', 300, 0.9, 9);
    addParticles(bomb.x, bomb.y, 18, '#5b5b66', 160, 1.2, 8);
    for (const b of [...physics.bodies]) {
      if (b === bomb || b.invMass === 0) continue;
      const dx = b.x - bomb.x, dy = b.y - bomb.y;
      const d = Math.hypot(dx, dy);
      if (d > R || d < 1) continue;
      const f = (1 - d / R) * 950;
      b.vx += (dx / d) * f;
      b.vy += (dy / d) * f - 260;
      b.av += (random() - 0.5) * 14;
    }
    physics.removeBody(bomb);
  }

  function buildPreset(name) {
    clear(false);
    if (name === 'tower') {
      // A 12-crate tower with plank shelves on the deck — the classic thing to knock down.
      const cx = FIELD.deckX + FIELD.deckW / 2;
      let y = FIELD.deckY - 26;
      let level = 0;
      while (level < 4) {
        spawn('crate', cx - 54, y);
        spawn('crate', cx, y);
        spawn('crate', cx + 54, y);
        y -= 54;
        if (level < 3) { spawn('plank', cx, y + 8); y -= 24; }
        level += 1;
      }
      state.towerTotal = 12;
      state.towerDown = 0;
      say('Tower built — knock every crate off the deck!');
    } else if (name === 'bridge') {
      // Planks chained by ropes across a gap, a ball waiting to roll over it.
      const x0 = 620, gap = 420;
      let prev = null;
      for (let i = 0; i < 5; i += 1) {
        const p = spawn('plank', x0 + i * 86, 300);
        if (prev) physics.addConstraint(makeConstraint(prev, p, 62, 0, -62, 0, 'rope'));
        prev = p;
      }
      // Anchor both ends to the sky.
      physics.addConstraint(makeConstraint(physics.bodies[physics.bodies.length - 5], null, -62, 0, x0 - 62, 300, 'rope'));
      physics.addConstraint(makeConstraint(prev, null, 62, 0, x0 + 4 * 86 + 62, 300, 'rope'));
      spawn('ball', x0 - 90, 240);
      say('Rope bridge — roll the ball across without snapping it!');
    } else if (name === 'car') {
      // Chassis + two motorised wheels + a rocket on top, on the ramp's edge.
      const chassis = spawn('plank', 300, 480);
      chassis.w = 150; chassis.h = 20;
      const w1 = spawn('wheel', 250, 520);
      const w2 = spawn('wheel', 350, 520);
      w1.motor = 1; w2.motor = 1;
      physics.addConstraint(makeConstraint(chassis, w1, -55, 8, 0, 0, 'rod'));
      physics.addConstraint(makeConstraint(chassis, w2, 55, 8, 0, 0, 'rod'));
      const rocket = spawn('rocket', 300, 430);
      rocket.angle = 0; // nose up: thrust lifts the car off the deck
      physics.addConstraint(makeConstraint(chassis, rocket, 0, -10, 0, 22, 'rod'));
      state.motorOn = true;
      say('Rocket car ready — press M to drive, it takes off on its own!');
    } else if (name === 'wreck') {
      // A wrecking ball on a long rope, swinging over a small crate wall.
      const anchorX = 640, anchorY = 120;
      const ball = spawn('ball', 420, 320);
      ball.r = 40; ball.density = 2.2;
      physics.addConstraint(makeConstraint(ball, null, 0, 0, anchorX, anchorY, 'rope'));
      for (let i = 0; i < 3; i += 1) {
        spawn('crate', 880 + i * 0, FIELD.groundY - 26 - i * 54);
        spawn('crate', 880, FIELD.groundY - 26 - i * 54);
      }
      spawn('crate', 880, FIELD.groundY - 26 - 3 * 54);
      say('Wrecking ball — drag it back, let go, smash the wall!');
    }
  }

  function clear(announce = true) {
    for (const b of [...physics.bodies]) physics.removeBody(b);
    state.constraints.length = 0;
    state.particles.length = 0;
    state.score = 0; state.toppled = 0; state.spawned = 0;
    state.towerTotal = 0; state.towerDown = 0; state.targetHits = 0;
    state.grabBody = null; state.ropeFrom = null;
    if (announce) say('Yard cleared');
  }

  function reset() {
    clear(false);
    buildPreset('tower');
    state.score = 0;
    say('Fresh tower — go knock it down!');
  }

  // ---- pointer tools -------------------------------------------------------
  function pointerDown(x, y) {
    const tool = state.tool;
    if (tool === 'grab') {
      const b = bodyAt(x, y);
      if (b && b.invMass > 0) { state.grabBody = b; state.grabPoint = { x, y }; }
      return;
    }
    if (tool === 'rope') {
      const b = bodyAt(x, y);
      if (b) state.ropeFrom = { body: b, x, y };
      return;
    }
    if (tool === 'pin') {
      const b = bodyAt(x, y);
      if (b) {
        pinBody(b, !b.pinned);
        addParticles(b.x, b.y, 8, '#d43d2a', 90, 0.4, 4);
        say(b.pinned ? 'Pinned to the sky' : 'Unpinned');
      }
      return;
    }
    if (tool === 'erase') { eraseAt(x, y); return; }
    // Spawn tools.
    if (y < FIELD.top + 10 || y > FIELD.groundY - 8) return;
    const b = spawn(tool, x, y);
    if (b && tool === 'balloon') addParticles(x, y + 20, 6, '#e94f7a', 60, 0.6, 4);
  }

  function pointerMove(x, y) {
    if (state.grabBody) state.grabPoint = { x, y };
  }

  function pointerUp(x, y) {
    if (state.tool === 'rope' && state.ropeFrom) {
      const from = state.ropeFrom;
      const to = bodyAt(x, y);
      if (to && to !== from.body) {
        const a = from.body;
        const lp = localPointOf(a, from.x, from.y);
        const lp2 = localPointOf(to, x, y);
        physics.addConstraint(makeConstraint(a, to, lp.x, lp.y, lp2.x, lp2.y, 'rope'));
        say('Tied with rope');
      }
      state.ropeFrom = null;
      return;
    }
    state.grabBody = null;
  }

  function localPointOf(b, wx, wy) {
    const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
    const dx = wx - b.x, dy = wy - b.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  function selectTool(id) {
    if (TOOLS.some((t) => t.id === id)) {
      state.tool = id;
      state.ropeFrom = null;
      state.grabBody = null;
    }
  }

  function toggleMotor() {
    state.motorOn = !state.motorOn;
    for (const b of physics.bodies) if (b.kind === 'wheel') b.motor = state.motorOn ? 1 : 0;
    say(state.motorOn ? 'Motors on — wheels drive!' : 'Motors off');
  }

  // ---- simulation ----------------------------------------------------------
  function step(dt) {
    const events = [];
    state.elapsed += dt;
    if (state.messageT > 0) state.messageT -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
    // Grab spring: pull the held body toward the pointer.
    if (state.grabBody && !state.grabBody.dead && state.grabPoint) {
      const b = state.grabBody;
      const dx = state.grabPoint.x - b.x, dy = state.grabPoint.y - b.y;
      b.vx += dx * 18 * dt * 60 * 0.16;
      b.vy += dy * 18 * dt * 60 * 0.16;
      b.vx *= 0.92; b.vy *= 0.92;
    }
    physics.step(dt, state.gravity, events);
    // Bombs tick and blow; rockets burn out.
    for (const b of [...physics.bodies]) {
      if (b.kind === 'bomb' && b.fuse > 0) {
        b.fuse -= dt;
        if (b.fuse <= 0) detonate(b);
        else if (random() < 0.35) addParticles(b.x + 14, b.y - 14, 1, '#ffd94d', 40, 0.3, 3);
      }
      if (b.kind === 'balloon' && b.y < FIELD.top + 30) {
        addParticles(b.x, b.y, 14, '#e94f7a', 140, 0.5, 5);
        physics.removeBody(b);
        say('Pop! The balloon hit the sky');
      }
    }
    // Score: crates that fall off the deck, balls through the golden ring.
    for (const b of physics.bodies) {
      if (!b.scored && b.kind === 'crate' && (b.x < FIELD.deckX - 10 || b.x > FIELD.deckX + FIELD.deckW + 10) && b.y > FIELD.deckY - 4 && b.y < FIELD.groundY + 40) {
        b.scored = true;
        state.toppled += 1;
        state.score += 10;
        if (state.towerTotal > 0) {
          state.towerDown += 1;
          if (state.towerDown >= state.towerTotal) say('TOWER DOWN! Every crate off the deck — ' + state.score + ' pts');
          else say('Crate toppled! ' + state.towerDown + '/' + state.towerTotal + ' down');
        }
        events.push({ type: 'score', x: b.x, y: b.y });
      }
      if (!b.scored && b.kind === 'ball') {
        const d = Math.hypot(b.x - TARGET.x, b.y - TARGET.y);
        if (d < TARGET.r) {
          b.scored = true;
          state.targetHits += 1;
          state.score += 50;
          addParticles(TARGET.x, TARGET.y, 24, '#ffd94d', 240, 0.8, 6);
          say('RING! +50 — ball through the golden ring');
          events.push({ type: 'score', x: TARGET.x, y: TARGET.y });
        }
      }
    }
    // Particles.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.vy += GRAVITY * 0.35 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    return events;
  }

  function snapshot() {
    return {
      bodies: physics.bodies.length,
      constraints: physics.constraints.length,
      score: state.score,
      toppled: state.toppled,
      spawned: state.spawned,
    };
  }

  // The yard opens with a tower already standing, so the first frame is a game, not an empty field.
  buildPreset('tower');

  return {
    state, spawn, bodyAt, eraseAt, buildPreset, clear, reset,
    pointerDown, pointerMove, pointerUp, selectTool, toggleMotor, step, snapshot,
    target: TARGET,
  };
}
