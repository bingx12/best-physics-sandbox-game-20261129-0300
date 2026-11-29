// Tumbleyard's physics engine: rigid bodies (circles and boxes), gravity, impulse
// collisions with friction and restitution, and distance constraints (ropes, rods, pins).
// No library: plain vectors, a fixed-step solver, deterministic for a fixed seed.
import { FIELD, GRAVITY } from './config.js';

let NEXT_ID = 1;

/** A body: circle (r>0) or box (w,h). Static bodies have invMass 0. */
export function makeBody(kind, opts) {
  const b = {
    id: NEXT_ID++,
    kind, // 'crate' | 'ball' | 'plank' | 'wheel' | 'balloon' | 'bomb' | 'rocket'
    shape: opts.shape, // 'circle' | 'box'
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle || 0,
    av: 0, // angular velocity rad/s
    w: opts.w || 0, h: opts.h || 0, r: opts.r || 0,
    restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.55,
    density: opts.density ?? 1,
    pinned: false,
    dead: false,
    // per-kind state, set by the world
    fuse: 0, fuel: 0, motor: 0, born: 0,
    scored: false, // already counted as toppled / in-target
    seed: opts.seed || 0,
  };
  computeMass(b);
  return b;
}

function computeMass(b) {
  if (b.pinned) { b.invMass = 0; b.invI = 0; return; }
  const area = b.shape === 'circle' ? Math.PI * b.r * b.r : b.w * b.h;
  const mass = Math.max(0.5, (area / 2500) * b.density);
  b.invMass = 1 / mass;
  const inertia = b.shape === 'circle'
    ? 0.5 * mass * b.r * b.r
    : (mass * (b.w * b.w + b.h * b.h)) / 12;
  b.invI = 1 / inertia;
}

export function pinBody(b, on) {
  b.pinned = on;
  computeMass(b);
}

/** A distance constraint. mode: 'rope' (pulls only when stretched), 'rod' (holds both ways). */
export function makeConstraint(a, b, ax, ay, bx, by, mode) {
  const wa = worldPoint(a, ax, ay);
  const wb = b ? worldPoint(b, bx, by) : { x: bx, y: by };
  return {
    a, b, ax, ay, bx, by, mode,
    rest: Math.hypot(wb.x - wa.x, wb.y - wa.y),
    broken: false,
  };
}

export function worldPoint(b, lx, ly) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return { x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c };
}

function localPoint(b, wx, wy) {
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = wx - b.x, dy = wy - b.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export function bodyAt(b, x, y) {
  if (b.shape === 'circle') {
    return (x - b.x) * (x - b.x) + (y - b.y) * (y - b.y) <= b.r * b.r;
  }
  const p = localPoint(b, x, y);
  return Math.abs(p.x) <= b.w / 2 && Math.abs(p.y) <= b.h / 2;
}

function corners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  return [
    { x: b.x - hw * c + hh * s, y: b.y - hw * s - hh * c },
    { x: b.x + hw * c + hh * s, y: b.y + hw * s - hh * c },
    { x: b.x + hw * c - hh * s, y: b.y + hw * s + hh * c },
    { x: b.x - hw * c - hh * s, y: b.y - hw * s + hh * c },
  ];
}

// Static colliders: the floor, the side walls and the raised deck (as AABBs).
function statics() {
  return [
    { x: FIELD.left, y: FIELD.groundY, w: FIELD.right - FIELD.left, h: 200 }, // floor
    { x: FIELD.deckX, y: FIELD.deckY, w: FIELD.deckW, h: FIELD.groundY - FIELD.deckY }, // deck
    { x: -40, y: -200, w: 40, h: 1200 }, // left wall
    { x: FIELD.right, y: -200, w: 40, h: 1200 }, // right wall
  ];
}

export function createPhysics() {
  const bodies = [];
  const constraints = [];

  function addBody(b) { bodies.push(b); return b; }
  function removeBody(b) {
    b.dead = true;
    const i = bodies.indexOf(b);
    if (i >= 0) bodies.splice(i, 1);
    for (let j = constraints.length - 1; j >= 0; j -= 1) {
      if (constraints[j].a === b || constraints[j].b === b) constraints.splice(j, 1);
    }
  }
  function addConstraint(c) { constraints.push(c); return c; }

  function applyImpulse(b, ix, iy, px, py) {
    if (b.invMass === 0) return;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    const rx = px - b.x, ry = py - b.y;
    b.av += b.invI * (rx * iy - ry * ix);
  }

  function solveConstraints() {
    for (const c of constraints) {
      if (c.broken) continue;
      const pa = worldPoint(c.a, c.ax, c.ay);
      const pb = c.b ? worldPoint(c.b, c.bx, c.by) : { x: c.bx, y: c.by };
      let dx = pb.x - pa.x, dy = pb.y - pa.y;
      let dist = Math.hypot(dx, dy);
      if (dist < 0.0001) continue;
      if (c.mode === 'rope' && dist <= c.rest) continue;
      const diff = (dist - c.rest) / dist;
      const wa = c.a.invMass, wb = c.b ? c.b.invMass : 0;
      const sum = wa + wb;
      if (sum === 0) continue;
      // Ropes snap under extreme load.
      if (c.mode === 'rope' && dist - c.rest > 220) { c.broken = true; continue; }
      const k = 0.9;
      const ax = dx * diff * k * (wa / sum);
      const ay = dy * diff * k * (wa / sum);
      const bx = dx * diff * k * (wb / sum);
      const by = dy * diff * k * (wb / sum);
      c.a.x += ax; c.a.y += ay;
      if (c.b) { c.b.x -= bx; c.b.y -= by; }
    }
  }

  function collideCircleCircle(a, b, events) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist < 0.0001) return;
    const nx = dx / dist, ny = dy / dist;
    const overlap = min - dist;
    resolvePair(a, b, nx, ny, overlap, (a.x + b.x) / 2, (a.y + b.y) / 2, events);
  }

  function collideCircleBox(circle, box, events) {
    const p = localPoint(box, circle.x, circle.y);
    const cx = Math.max(-box.w / 2, Math.min(box.w / 2, p.x));
    const cy = Math.max(-box.h / 2, Math.min(box.h / 2, p.y));
    const closest = worldPoint(box, cx, cy);
    let dx = circle.x - closest.x, dy = circle.y - closest.y;
    let dist = Math.hypot(dx, dy);
    if (dist >= circle.r) return;
    if (dist < 0.0001) { // centre inside the box: push out along the smallest axis
      const ox = box.w / 2 - Math.abs(p.x), oy = box.h / 2 - Math.abs(p.y);
      if (ox < oy) { dx = p.x >= 0 ? 1 : -1; dy = 0; }
      else { dx = 0; dy = p.y >= 0 ? 1 : -1; }
      const c = Math.cos(box.angle), s = Math.sin(box.angle);
      const wx = dx * c - dy * s, wy = dx * s + dy * c;
      resolvePair(box, circle, -wx, -wy, circle.r + Math.min(ox, oy), closest.x, closest.y, events);
      return;
    }
    const nx = dx / dist, ny = dy / dist;
    resolvePair(box, circle, -nx, -ny, circle.r - dist, closest.x, closest.y, events);
  }

  function pointInBox(p, b) {
    const lp = localPoint(b, p.x, p.y);
    return Math.abs(lp.x) <= b.w / 2 + 1 && Math.abs(lp.y) <= b.h / 2 + 1;
  }

  /** The contact point: the average of the corners that penetrate the other box. Using the
   * centres' midpoint would apply the impulse far from the interface and spin a resting
   * stack apart; the penetrating corners sit on the interface, so the torque is right. */
  function contactPoint(a, b) {
    const pts = [];
    for (const p of corners(a)) if (pointInBox(p, b)) pts.push(p);
    for (const p of corners(b)) if (pointInBox(p, a)) pts.push(p);
    if (pts.length === 0) return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let x = 0, y = 0;
    for (const p of pts) { x += p.x; y += p.y; }
    return { x: x / pts.length, y: y / pts.length };
  }

  function collideBoxBox(a, b, events) {
    const axes = [];
    for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
      axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
    }
    const ca = corners(a), cb = corners(b);
    let minOverlap = Infinity, minAxis = null;
    for (const ax of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of ca) { const d = p.x * ax.x + p.y * ax.y; minA = Math.min(minA, d); maxA = Math.max(maxA, d); }
      for (const p of cb) { const d = p.x * ax.x + p.y * ax.y; minB = Math.min(minB, d); maxB = Math.max(maxB, d); }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return;
      if (overlap < minOverlap) { minOverlap = overlap; minAxis = ax; }
    }
    const dx = b.x - a.x, dy = b.y - a.y;
    if (minAxis.x * dx + minAxis.y * dy < 0) { minAxis = { x: -minAxis.x, y: -minAxis.y }; }
    const cp = contactPoint(a, b);
    resolvePair(a, b, minAxis.x, minAxis.y, minOverlap, cp.x, cp.y, events);
  }

  function collideStatic(b, s, events) {
    // AABB static vs body: approximate the body by its bounding circle for boxes too.
    const r = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2 * 0.82;
    const cx = Math.max(s.x, Math.min(s.x + s.w, b.x));
    const cy = Math.max(s.y, Math.min(s.y + s.h, b.y));
    let dx = b.x - cx, dy = b.y - cy;
    let dist = Math.hypot(dx, dy);
    if (dist >= r) return;
    if (dist < 0.0001) { dx = 0; dy = -1; dist = 1; }
    const nx = dx / dist, ny = dy / dist;
    const overlap = r - dist;
    // Positional correction only (static has infinite mass).
    b.x += nx * overlap; b.y += ny * overlap;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const rest = b.restitution;
      const jn = -vn * (1 + rest);
      b.vx += nx * jn; b.vy += ny * jn;
      // Friction along the tangent.
      const tx = -ny, ty = nx;
      const vt = b.vx * tx + b.vy * ty;
      const jt = Math.max(-b.friction * jn, Math.min(b.friction * jn, -vt * 0.4));
      b.vx += tx * jt; b.vy += ty * jt;
      b.av *= 0.995;
      if (vn < -120) events.push({ type: 'hit', body: b, speed: -vn, x: b.x, y: b.y });
    }
  }

  function resolvePair(a, b, nx, ny, overlap, px, py, events) {
    const total = a.invMass + b.invMass;
    if (total === 0) return;
    // Positional correction (split by inverse mass).
    const corr = overlap * 0.8;
    a.x -= nx * corr * (a.invMass / total);
    a.y -= ny * corr * (a.invMass / total);
    b.x += nx * corr * (b.invMass / total);
    b.y += ny * corr * (b.invMass / total);
    // Relative velocity at the contact point.
    const rax = px - a.x, ray = py - a.y;
    const rbx = px - b.x, rby = py - b.y;
    const rvx = (b.vx + -b.av * rby) - (a.vx + -a.av * ray);
    const rvy = (b.vy + b.av * rbx) - (a.vy + a.av * rax);
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const rest = Math.min(a.restitution, b.restitution);
      const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
      const kn = total + a.invI * rnA * rnA + b.invI * rnB * rnB;
      const jn = (-vn * (1 + rest)) / kn;
      const ix = nx * jn, iy = ny * jn;
      applyImpulse(a, -ix, -iy, px, py);
      applyImpulse(b, ix, iy, px, py);
      // Friction.
      const tx = -ny, ty = nx;
      const vt = rvx * tx + rvy * ty;
      const rtA = rax * ty - ray * tx, rtB = rbx * ty - rby * tx;
      const kt = total + a.invI * rtA * rtA + b.invI * rtB * rtB;
      const mu = Math.sqrt(a.friction * b.friction);
      const jt = Math.max(-mu * jn, Math.min(mu * jn, -vt / kt));
      applyImpulse(a, -tx * jt, -ty * jt, px, py);
      applyImpulse(b, tx * jt, ty * jt, px, py);
      if (vn < -140) events.push({ type: 'hit', body: b, speed: -vn, x: px, y: py });
    }
  }

  function step(dt, gravityScale, events) {
    const g = GRAVITY * gravityScale;
    for (const b of bodies) {
      if (b.invMass === 0) continue;
      if (b.kind === 'balloon') {
        // Buoyancy beats gravity: balloons rise, dragging what they are tied to.
        b.vy -= g * 1.55 * dt;
        b.vy = Math.max(b.vy, -140);
        b.vx *= (1 - 0.4 * dt);
      } else {
        b.vy += g * dt;
      }
      if (b.kind === 'rocket' && b.fuel > 0) {
        b.fuel -= dt;
        // The rocket's thrust pushes along its nose — and lifts everything bolted to it
        // with a rod, so a rocket strapped to a car carries the whole car up.
        const th = 1300;
        const tx = -Math.sin(b.angle) * th * dt;
        const ty = -Math.cos(b.angle) * th * dt;
        // The whole assembly bolted to the rocket (rods, transitively) shares the thrust.
        const group = [b];
        let grew = true;
        while (grew) {
          grew = false;
          for (const c of constraints) {
            if (c.mode !== 'rod') continue;
            if (group.includes(c.a) && c.b && !group.includes(c.b)) { group.push(c.b); grew = true; }
            if (group.includes(c.b) && !group.includes(c.a)) { group.push(c.a); grew = true; }
          }
        }
        for (const g of group) { g.vx += tx; g.vy += ty; }
        events.push({ type: 'flame', body: b });
      }
      if (b.motor) {
        // Motorised wheels drive themselves forward.
        b.av += (b.motor * 9 - b.av) * Math.min(1, 6 * dt);
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
      b.vx *= (1 - 0.02 * dt);
      b.vy *= (1 - 0.005 * dt);
      b.av *= (1 - 0.25 * dt);
      if (b.y > FIELD.groundY + 400) { b.y = FIELD.groundY + 400; b.vy = 0; }
    }
    for (let i = 0; i < 3; i += 1) solveConstraints();
    const solids = statics();
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < bodies.length; i += 1) {
        const a = bodies[i];
        for (const s of solids) collideStatic(a, s, events);
        for (let j = i + 1; j < bodies.length; j += 1) {
          const b = bodies[j];
          if (a.shape === 'circle' && b.shape === 'circle') collideCircleCircle(a, b, events);
          else if (a.shape === 'circle') collideCircleBox(a, b, events);
          else if (b.shape === 'circle') collideCircleBox(b, a, events);
          else collideBoxBox(a, b, events);
        }
      }
    }
    for (let i = 0; i < 2; i += 1) solveConstraints();
  }

  return { bodies, constraints, addBody, removeBody, addConstraint, step, bodyAt };
}
