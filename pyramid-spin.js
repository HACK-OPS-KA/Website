// The ASCII brand pyramid, turning a full 360°: a plain-JS port of the platform's src/brand/pyramid-spin.ts and
// brand-pyramid.tsx (edit there first, then port). Any <span class="hp-ascii" data-spin> gets the still art, and the
// turn starts once the browser is idle. The turning grid is larger than the still, so it is overlaid at the still's
// offset and nothing in the layout moves. Reduced motion: the still art only.
const STILL = "              #-\n             ###-\n           #####--\n          ######----\n         ########----\n        #########-----\n      ###########------\n     #############-------\n    ##############--------\n  ################---------\n ##################--------\n###################-------\n       ############-----\n             #######--";
/**
 * ASCII frames of the brand pyramid turning a full 360° about its (slightly tilted) axis. Port of Marko's
 * "ASCII / SOLID PYRAMID" rotation: four triangular faces alternate '#' and '-' (glyphs stay on the geometry, so no
 * shade flashing), 9 coverage samples per cell, and a glyph change must hold for 4 frames before it shows.
 * The grid is sized from the still art plus clearance for the turn (the still is 17×9 → 25×15 in the original).
 */
function pyramidFrames(still, n = 240) {
  const original = still.split("\n");
  const targetWidth = Math.max(...original.map((r) => r.length));
  const W = Math.round(targetWidth * (25 / 17));
  const H = original.length + Math.round(original.length * (6 / 9));
  const scaleX = targetWidth / 4.4;
  const scaleY = original.length / 4.2;
  const vertices = [[0, 2, 0], [-1.6, -1.25, -1.6], [1.6, -1.25, -1.6], [1.6, -1.25, 1.6], [-1.6, -1.25, 1.6]];
  const faces = [[0, 1, 2, "#"], [0, 2, 3, "-"], [0, 3, 4, "#"], [0, 4, 1, "-"], [1, 4, 3, "-"], [1, 3, 2, "-"]];
  const elevation = 0.38, ce = Math.cos(elevation), se = Math.sin(elevation);
  const roll = 0.12, cr = Math.cos(roll), sr = Math.sin(roll);
  const raw = [];
  for (let f = 0; f < n; f++) {
    const angle = (f / n) * Math.PI * 2 - 0.57, c = Math.cos(angle), s = Math.sin(angle);
    const projected = vertices.map(([x, y, z]) => {
      const rx = x * c + z * s, rz = -x * s + z * c;
      const up = y * ce - rz * se;
      const tx = rx * cr - up * sr, ty = rx * sr + up * cr;
      return [(W - 1) / 2 + tx * scaleX, (H - 1) / 2 - ty * scaleY, y * se + rz * ce];
    });
    const tris = faces
      .map(([a, b, cc, ch]) => {
        const A = projected[a], B = projected[b], C = projected[cc];
        const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
        return { A, B, C, ch, d };
      })
      .filter((t) => Math.abs(t.d) > 1e-5);
    const buf = Array(W * H).fill(" ");
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const votes = { " ": 0, "#": 0, "-": 0 };
        for (const dy of [-1 / 3, 0, 1 / 3]) {
          for (const dx of [-1 / 3, 0, 1 / 3]) {
            const px = x + dx, py = y + dy;
            let front = -Infinity;
            let glyph = " ";
            for (const { A, B, C, ch, d } of tris) {
              const u = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / d;
              const v = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / d;
              const w = 1 - u - v;
              if (u < 0 || v < 0 || w < 0) continue;
              const depth = u * A[2] + v * B[2] + w * C[2];
              if (depth > front) { front = depth; glyph = ch; }
            }
            votes[glyph]++;
          }
        }
        if (votes[" "] < 5) buf[y * W + x] = votes["#"] >= votes["-"] ? "#" : "-";
      }
    }
    raw.push(buf);
  }
  // Hysteresis: a glyph change must persist 4 frames; warm up two loops so the last→first seam is stable too.
  const stable = Array.from({ length: n }, () => Array(W * H).fill(" "));
  for (let i = 0; i < W * H; i++) {
    let current = raw[n - 1][i], pending = current, count = 0;
    for (let t = 0; t < n * 3; t++) {
      const next = raw[t % n][i];
      if (next === current) { pending = current; count = 0; }
      else {
        if (next === pending) count++;
        else { pending = next; count = 1; }
        if (count >= 4) { current = pending; count = 0; }
      }
      if (t >= n * 2) stable[t % n][i] = current;
    }
  }
  return stable.map((b) => {
    const lines = [];
    for (let y = 0; y < H; y++) lines.push(b.slice(y * W, (y + 1) * W).join(""));
    return lines.join("\n");
  });
}

/** One full turn takes this long at 1× (as in the original). */
const TURN_MS = 6000;

/**
 * The turn as it starts from the still art: finds the frame and grid offset that look most like the still, swaps that
 * frame for the still itself and rotates the list so the turn begins there. `dx`/`dy` (in characters/lines) say where
 * the still sits inside the larger grid, so the overlay can be placed exactly over the still and nothing jumps.
 */
function spinFromStill(still, n = 240) {
  const frames = pyramidFrames(still, n);
  const s = still.split("\n");
  const grid0 = frames[0].split("\n");
  const H = grid0.length, W = grid0[0].length;
  const h = s.length, w = Math.max(...s.map((l) => l.length));
  let best = { score: -Infinity, f: 0, dx: 0, dy: 0 };
  // The original's start angle (-0.57) was tuned to the still, so the best match is near frame 0: search ±10%.
  const reach = Math.ceil(frames.length / 10);
  for (let k = -reach; k <= reach; k++) {
    const f = (k + frames.length) % frames.length;
    const g = frames[f].split("\n");
    for (let dy = 0; dy <= H - h; dy++) {
      for (let dx = 0; dx <= W - w; dx++) {
        let score = 0;
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const a = g[y][x];
            const b = s[y - dy]?.[x - dx] ?? " ";
            const sa = a === " ", sb = b === " ";
            if (sa && sb) continue;
            score += a === b ? 1 : -1;
          }
        }
        if (score > best.score) best = { score, f, dx, dy };
      }
    }
  }
  const pad = (y) => (" ".repeat(best.dx) + (s[y - best.dy] ?? "")).padEnd(W, " ").slice(0, W);
  const stillFrame = Array.from({ length: H }, (_, y) => (y >= best.dy && y < best.dy + h ? pad(y) : " ".repeat(W))).join("\n");
  const out = [...frames.slice(best.f), ...frames.slice(0, best.f)];
  // `seam` is the computed frame the still replaced: the still only opens the turn; every later lap shows `seam`
  // instead, or the hand-drawn still (shaded a little differently) flashes for one frame at each lap.
  const seam = out[0];
  out[0] = stillFrame;
  return { frames: out, dx: best.dx, dy: best.dy, seam };
}

function mount(box) {
  const still = document.createElement("pre");
  still.className = "hp-ascii-pre";
  still.setAttribute("aria-hidden", "true");
  still.textContent = STILL;
  box.append(still);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const idle = window.requestIdleCallback ?? ((cb) => window.setTimeout(cb, 1500));
  idle(() => {
    const { frames, dx, dy, seam } = spinFromStill(STILL);
    const spin = document.createElement("pre");
    spin.className = "hp-ascii-pre hp-ascii-spin";
    spin.setAttribute("aria-hidden", "true");
    spin.style.left = `${-dx}ch`;
    spin.style.top = `${-dy}em`;
    box.append(spin);
    still.style.visibility = "hidden";
    let phase = 0, last = null, shown = -1, lapped = false;
    const tick = (now) => {
      if (last !== null && !document.hidden) {
        const next = phase + Math.min(now - last, 100) / TURN_MS;
        if (next >= 1) lapped = true;
        phase = next % 1;
      }
      last = now;
      const i = Math.floor(phase * frames.length) % frames.length;
      if (i !== shown) { shown = i; spin.textContent = i === 0 && lapped ? seam : frames[i]; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

document.querySelectorAll(".hp-ascii[data-spin]").forEach(mount);
