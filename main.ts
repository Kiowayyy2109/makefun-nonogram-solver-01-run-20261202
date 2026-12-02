import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const U = 0, F = 1, E = 2;

const TOTAL_BUDGET = 600000;
const PER_PUZZLE_CAP = 120000;
let work = 0;

let fwd, bwd, ce, fm, eb, fb, rb, ro, cb, co, lb, tdr, tdc;
const chg = new Int32Array(10000);
let chgLen = 0;

function solveLine(line, clue, out) {
  const L = line.length, k = clue.length;
  eb[0] = 0; fb[0] = 0;
  for (let i = 0; i < L; i++) {
    eb[i + 1] = eb[i] + (line[i] === E ? 1 : 0);
    fb[i + 1] = fb[i] + (line[i] === F ? 1 : 0);
  }
  const W1 = L + 1, W2 = L + 2;
  fwd.fill(0, 0, (k + 1) * W1);
  for (let i = 0; i <= L; i++) fwd[i] = fb[i] === 0 ? 1 : 0;
  for (let j = 1; j <= k; j++) {
    const len = clue[j - 1], base = j * W1, prev = (j - 1) * W1;
    for (let i = 1; i <= L; i++) {
      let ok = fwd[base + i - 1] === 1 && line[i - 1] !== F;
      const s = i - len;
      if (!ok && s >= 0 && eb[i] - eb[s] === 0) {
        if (j === 1) ok = fb[s] === 0;
        else ok = s >= 1 && line[s - 1] !== F && fwd[prev + s - 1] === 1;
      }
      fwd[base + i] = ok ? 1 : 0;
    }
  }
  if (fwd[k * W1 + L] !== 1) return false;
  bwd.fill(0, 0, (k + 1) * W2);
  for (let i = 0; i <= L; i++) bwd[k * W2 + i] = fb[L] - fb[i] === 0 ? 1 : 0;
  for (let j = k - 1; j >= 0; j--) {
    const len = clue[j], base = j * W2, next = (j + 1) * W2;
    for (let i = L - 1; i >= 0; i--) {
      let ok = line[i] !== F && bwd[base + i + 1] === 1;
      const e = i + len;
      if (!ok && e <= L && eb[e] - eb[i] === 0) {
        if (j === k - 1) ok = fb[L] - fb[e] === 0;
        else ok = e < L && line[e] !== F && bwd[next + e + 1] === 1;
      }
      bwd[base + i] = ok ? 1 : 0;
    }
  }
  for (let c = 0; c < L; c++) {
    if (line[c] === F) { ce[c] = 0; continue; }
    let v = 0;
    for (let j = 0; j <= k; j++) {
      if (fwd[j * W1 + c] === 1 && bwd[j * W2 + c + 1] === 1) { v = 1; break; }
    }
    ce[c] = v;
  }
  fm.fill(0, 0, L + 1);
  for (let j = 0; j < k; j++) {
    const len = clue[j], base = j * W1;
    for (let s = 0; s + len <= L; s++) {
      if (eb[s + len] - eb[s] !== 0) continue;
      const left = j === 0 ? fb[s] === 0 : s >= 1 && line[s - 1] !== F && fwd[base + s - 1] === 1;
      if (!left) continue;
      const e = s + len;
      const right = j === k - 1 ? fb[L] - fb[e] === 0
        : e < L && line[e] !== F && bwd[(j + 1) * W2 + e + 1] === 1;
      if (!right) continue;
      fm[s]++; fm[e]--;
    }
  }
  let run = 0;
  for (let c = 0; c < L; c++) {
    run += fm[c];
    const f = run > 0, e = ce[c] === 1;
    if (!f && !e) return false;
    out[c] = f && e ? U : f ? F : E;
  }
  return true;
}

function clueOf(cells) {
  const out = [];
  let run = 0;
  for (const c of cells) {
    if (c === F) run++;
    else if (run > 0) { out.push(run); run = 0; }
  }
  if (run > 0) out.push(run);
  return out;
}
const sameClue = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function verify(p, g) {
  const { W, H, rows, cols } = p;
  for (let y = 0; y < H; y++) if (!sameClue(clueOf(g.subarray(y * W, (y + 1) * W)), rows[y])) return false;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) cb[y] = g[y * W + x];
    if (!sameClue(clueOf(cb), cols[x])) return false;
  }
  return true;
}

function lineSolve(p, g, budget, dr, dc) {
  const { W, H, rows, cols } = p;
  const rd = dr ?? new Uint8Array(H).fill(1);
  const cd = dc ?? new Uint8Array(W).fill(1);
  chgLen = 0;
  let used = 0;
  for (let more = true; more;) {
    more = false;
    for (let y = 0; y < H; y++) {
      if (!rd[y]) continue;
      rd[y] = 0;
      let unk = 0;
      for (let x = 0; x < W; x++) { rb[x] = g[y * W + x]; if (rb[x] === U) unk++; }
      if (unk === 0) continue;
      if (++used > budget) return { status: 'stuck', used };
      if (!solveLine(rb, rows[y], ro)) return { status: 'contradiction', used };
      for (let x = 0; x < W; x++) {
        if (ro[x] !== rb[x]) { g[y * W + x] = ro[x]; chg[chgLen++] = y * W + x; cd[x] = 1; more = true; }
      }
    }
    for (let x = 0; x < W; x++) {
      if (!cd[x]) continue;
      cd[x] = 0;
      let unk = 0;
      for (let y = 0; y < H; y++) { cb[y] = g[y * W + x]; if (cb[y] === U) unk++; }
      if (unk === 0) continue;
      if (++used > budget) return { status: 'stuck', used };
      if (!solveLine(cb, cols[x], co)) return { status: 'contradiction', used };
      for (let y = 0; y < H; y++) {
        if (co[y] !== cb[y]) { g[y * W + x] = co[y]; chg[chgLen++] = y * W + x; rd[y] = 1; more = true; }
      }
    }
  }
  for (let i = 0; i < g.length; i++) if (g[i] === U) return { status: 'stuck', used };
  return { status: verify(p, g) ? 'solved' : 'contradiction', used };
}

function trial(p, g, cell, value, budget) {
  const { W, H } = p;
  const cp = g.slice();
  cp[cell] = value;
  tdr.fill(0); tdc.fill(0);
  tdr[(cell / W) | 0] = 1; tdc[cell % W] = 1;
  const r = lineSolve(p, cp, budget, tdr, tdc);
  return { grid: cp, status: r.status, used: r.used, changed: chg.slice(0, chgLen) };
}

function probe(p, g, budget) {
  let used = 0;
  let r = lineSolve(p, g, budget);
  used += r.used;
  if (r.status !== 'stuck' || used > budget) return { status: r.status, used };
  for (let moved = true; moved;) {
    moved = false;
    for (let cell = 0; cell < g.length; cell++) {
      if (g[cell] !== U) continue;
      const a = trial(p, g, cell, F, budget - used);
      used += a.used;
      if (a.status === 'solved') { g.set(a.grid); return { status: 'solved', used }; }
      const b = trial(p, g, cell, E, budget - used);
      used += b.used;
      if (used > budget) return { status: 'stuck', used };
      if (a.status === 'contradiction' && b.status === 'contradiction') return { status: 'contradiction', used };
      let changed = false;
      if (a.status === 'contradiction') { g.set(b.grid); changed = true; }
      else if (b.status === 'contradiction') { g.set(a.grid); changed = true; }
      else {
        for (let t = 0; t < a.changed.length; t++) {
          const i = a.changed[t];
          if (g[i] === U && a.grid[i] === b.grid[i]) { g[i] = a.grid[i]; changed = true; }
        }
        if (changed) {
          r = lineSolve(p, g, budget - used);
          used += r.used;
          if (r.status !== 'stuck') return { status: r.status, used };
        }
      }
      if (changed) moved = true;
    }
  }
  return { status: 'stuck', used };
}

function placements(line, clue, cap) {
  const L = line.length, k = clue.length;
  const out = [];
  const cur = new Int8Array(L).fill(E);
  let steps = 0;
  const rec = (j, pos) => {
    if (out.length > cap || ++steps > 60000) return;
    if (j > 0 && line[pos - 1] === F) return;
    if (j === k) {
      for (let i = pos; i < L; i++) if (line[i] === F) return;
      out.push(cur.slice());
      return;
    }
    const len = clue[j];
    let rest = 0;
    for (let t = j; t < k; t++) rest += clue[t] + (t < k - 1 ? 1 : 0);
    for (let s = pos; s + rest <= L; s++) {
      let ok = true;
      for (let i = s; i < s + len; i++) if (line[i] === E) { ok = false; break; }
      if (!ok) continue;
      if (j > 0 && line[s - 1] === F) continue;
      let ok2 = true;
      for (let i = pos; i < s; i++) if (line[i] === F) { ok2 = false; break; }
      if (!ok2) break;
      for (let i = s; i < s + len; i++) cur[i] = F;
      rec(j + 1, s + len + 1);
      for (let i = s; i < s + len; i++) cur[i] = E;
      if (out.length > cap || steps > 60000) return;
      if (line[s] === F) break;
    }
  };
  rec(0, 0);
  return out.length > cap || steps > 60000 ? null : out;
}

function pickBranch(p, g) {
  const { W, H, rows, cols } = p;
  const cand = [];
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let x = 0; x < W; x++) if (g[y * W + x] === U) n++;
    if (n > 0) cand.push([n, 0, y]);
  }
  for (let x = 0; x < W; x++) {
    let n = 0;
    for (let y = 0; y < H; y++) if (g[y * W + x] === U) n++;
    if (n > 0) cand.push([n, 1, x]);
  }
  cand.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  let best = null;
  for (const [, isCol, idx] of cand) {
    if (best && best.places.length === 2) break;
    const L = isCol ? H : W;
    for (let i = 0; i < L; i++) lb[i] = isCol ? g[i * W + idx] : g[idx * W + i];
    const pl = placements(lb.subarray(0, L), isCol ? cols[idx] : rows[idx], 16);
    if (!pl || pl.length < 2) continue;
    if (!best || pl.length < best.places.length) best = { isCol, idx, places: pl };
  }
  return best;
}

function branchCell(p, g) {
  const { W, H } = p;
  let best = -1, bestN = Infinity;
  for (let y = 0; y < H; y++) {
    let n = 0, first = -1;
    for (let x = 0; x < W; x++) if (g[y * W + x] === U) { n++; if (first < 0) first = y * W + x; }
    if (n > 0 && n < bestN) { bestN = n; best = first; }
  }
  for (let x = 0; x < W; x++) {
    let n = 0, first = -1;
    for (let y = 0; y < H; y++) if (g[y * W + x] === U) { n++; if (first < 0) first = y * W + x; }
    if (n > 0 && n < bestN) { bestN = n; best = first; }
  }
  return best;
}

function search(p, g, budget) {
  let out = false;
  const visit = (grid, depth) => {
    if (out) return null;
    const cp = grid.slice();
    const r = lineSolve(p, cp, budget - work);
    work += r.used;
    if (work > budget || r.status === 'contradiction') { if (work > budget) out = true; return null; }
    if (r.status === 'solved') return cp;
    const br = pickBranch(p, cp);
    if (br) {
      for (const pl of br.places) {
        const next = cp.slice();
        if (br.isCol) { for (let y = 0; y < p.H; y++) next[y * p.W + br.idx] = pl[y]; }
        else { for (let x = 0; x < p.W; x++) next[br.idx * p.W + x] = pl[x]; }
        const sol = visit(next, depth + 1);
        if (sol) return sol;
        if (out) return null;
      }
      return null;
    }
    const cell = branchCell(p, cp);
    if (cell < 0) return null;
    for (const v of [F, E]) {
      const next = cp.slice();
      next[cell] = v;
      const sol = visit(next, depth + 1);
      if (sol) return sol;
      if (out) return null;
    }
    return null;
  };
  return visit(g, 0);
}

function solvePuzzle(p, cap) {
  const budget = Math.min(cap, TOTAL_BUDGET - work);
  const startWork = work;
  const g = new Int8Array(p.W * p.H);
  const pr = probe(p, g, budget);
  work += pr.used;
  if (pr.status === 'solved') return g;
  if (pr.status === 'stuck' && work - startWork < budget) {
    const sol = search(p, g, startWork + budget);
    if (sol) return sol;
  }
  return g;
}

function readPuzzle(text) {
  const lines = text.trim().split('\n');
  const [W, H] = lines[0].split(' ').map(Number);
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(' ').map(Number));
  const rows = lines.slice(1, 1 + H).map(clue);
  const cols = lines.slice(1 + H, 1 + H + W).map(clue);
  return { W, H, rows, cols };
}

for (const id of readdirSync(I).sort()) {
  const p = readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  const maxL = Math.max(p.W, p.H);
  let maxK = 0;
  for (const c of [...p.rows, ...p.cols]) if (c.length > maxK) maxK = c.length;
  fwd = new Uint8Array((maxK + 1) * (maxL + 1));
  bwd = new Uint8Array((maxK + 1) * (maxL + 2));
  ce = new Uint8Array(maxL);
  fm = new Int32Array(maxL + 1);
  eb = new Int32Array(maxL + 1);
  fb = new Int32Array(maxL + 1);
  rb = new Int8Array(p.W); ro = new Int8Array(p.W);
  cb = new Int8Array(p.H); co = new Int8Array(p.H);
  lb = new Int8Array(maxL);
  tdr = new Uint8Array(p.H); tdc = new Uint8Array(p.W);
  const g = solvePuzzle(p, PER_PUZZLE_CAP);
  const out = [];
  for (let y = 0; y < p.H; y++) {
    let s = '';
    for (let x = 0; x < p.W; x++) s += g[y * p.W + x] === F ? '#' : '.';
    out.push(s);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), out.join('\n') + '\n');
}
