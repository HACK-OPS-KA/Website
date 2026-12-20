/* The Christmas tree PCB in three.js, built from the real KiCad board (pcb/board.json + layer textures).
 * The LEDs run the circuit: NE555 clock (f = 1.44 / ((Ra + 2Rb)·C)) steps a 74HC4017, one output at a time,
 * carry-out (high for counts 0-4) drives the star.
 *
 *   import { mountPCB } from "./pcb.js";
 *   const pcb = await mountPCB(container, { base: "pcb/", hud: true, masks: ["green", "black"], motion: "spin" });
 *   pcb.setMotion(tiltX, tiltY);   pcb.setActive(false);
 *
 * masks:  one board per entry, side by side ("green" | "black"; textures from pcb/export_render.py)
 * motion: "spin" = leaned axis, slow turn about it, slight bob   |   "sway" = front-on, gentle sway
 * labels: true = a caption under each board
 * axis:   "diagonal" = the spin axis follows the box's bottom-left -> top-right diagonal (one board), size = share of it
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const LED_RGB = { red: 0xff2020, green: 0x20ff50, yellow: 0xffb81a, blue: 0x2a60ff };

/** Everything that makes one board: geometry, textures, parts, LEDs. Used by mountPCB and the ornament page.
 *  opts.back = paragraphs to print on the underside in silkscreen (replaces the KiCad colophon),
 *  or { lines: [{text, y (baseline, mm from the tip), size (mm)}] } to print exactly as laid out. */
export async function boardKit(renderer, opts = {}) {
  const base = opts.base || "pcb/";
  const data = await (await fetch(base + "board.json")).json();
  const [bx, by, bw, bh] = data.bbox;
  const T = data.thickness;

  const shapeFrom = (mirror) => {
    const s = new THREE.Shape();
    data.outline.forEach(([x, y], i) => (i ? s.lineTo(mirror ? -x : x, -y) : s.moveTo(mirror ? -x : x, -y)));
    s.closePath();
    for (const h of data.holes.filter(h => h.r > 0.8)) {
      const p = new THREE.Path();
      p.absarc(mirror ? -h.x : h.x, -h.y, h.r, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
    return s;
  };

  const loader = new THREE.TextureLoader();
  const tex = (name, srgb) => new Promise(res => loader.load(base + name, t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    res(t);
  }));
  const masks = opts.masks || [opts.mask || "green"];
  const back = opts.back ? await printBack(base, data, masks, opts.back, renderer) : null;
  const [tb, bbm, ...skins] = await Promise.all([
    tex("top_bump.png"), back ? back.bump : tex("bottom_bump.png"),
    ...masks.flatMap((m, i) => [tex(`top_color_${m}.png`, true), tex(`top_rm_${m}.png`),
      back ? back.color[i] : tex(`bottom_color_${m}.png`, true), back ? back.rm[i] : tex(`bottom_rm_${m}.png`)]),
  ]);
  // ShapeGeometry's uv = shape coordinates (mm); map them onto the texture's bbox
  const fit = (t, mirror) => {
    t.repeat.set((mirror ? -1 : 1) / bw, 1 / bh);
    t.offset.set(-bx / bw, (by + bh) / bh);
  };
  fit(tb, false); fit(bbm, true);
  for (let i = 0; i < skins.length; i += 4) { fit(skins[i], false); fit(skins[i + 1], false); fit(skins[i + 2], true); fit(skins[i + 3], true); }
  const skin = (map, rm, bump) => new THREE.MeshStandardMaterial({
    map, roughnessMap: rm, metalnessMap: rm, bumpMap: bump, bumpScale: 0.9, roughness: 1, metalness: 1, envMapIntensity: 0.45,
  });

  /* parts, at their KiCad positions */
  const M = {
    tin: new THREE.MeshStandardMaterial({ color: 0xd8dadc, metalness: 1, roughness: 0.3 }),
    resistor: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.55 }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xa88a5a, roughness: 0.6 }),
    epoxy: new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.45 }),
    ledBase: new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.8 }),
  };
  const box = (w, d, h, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), mat);
    m.position.set(x, y, z + h / 2);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  const chipTop = (label, len, pin1) => {
    // laser-etched marking, written along the long side of the package; dot at pin 1
    const k = 72, cw = Math.round(3.9 * k), ch = Math.round(len * k);
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const g = c.getContext("2d");
    g.fillStyle = "#141416"; g.fillRect(0, 0, cw, ch);
    g.save(); g.translate(cw / 2, ch / 2); g.rotate(Math.PI / 2);
    g.fillStyle = "#9a9ca1"; g.textAlign = "center"; g.textBaseline = "middle";
    const fs = Math.min(cw * 0.3, (ch * 0.8) / Math.max(5, label.length) * 1.6);
    g.font = `600 ${fs}px ui-monospace, Menlo, monospace`; g.fillText(label, 0, -fs * 0.35);
    g.font = `500 ${fs * 0.5}px ui-monospace, monospace`; g.fillText("HACK//OPS 2652", 0, fs * 0.6);
    g.restore();
    const px = (Math.sign(pin1.lx) * 1.25 / 3.9 + 0.5) * cw, py = (0.5 - (pin1.ly - Math.sign(pin1.ly) * 0.15) / len) * ch;
    g.beginPath(); g.arc(px, py, k * 0.28, 0, 7); g.fillStyle = "#232427"; g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  };

  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.18, "rgba(255,255,255,.55)");
    r.addColorStop(0.5, "rgba(255,255,255,.12)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  /* one board: KiCad y points down, three.js y points up -> Y = -y. boardG is centred on the board. */
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x857a4e, roughness: 0.85, metalness: 0 });
  const leds = [];
  function buildBoard(i) {
    const [tc, trm, bc, brm] = skins.slice(i * 4, i * 4 + 4);
    const boardG = new THREE.Group();
    boardG.position.set(-(bx + bw / 2), by + bh / 2, 0);
    const top = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(false), 24), skin(tc, trm, tb));
    top.position.z = T;
    top.receiveShadow = true;
    const bottom = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(true), 24), skin(bc, brm, bbm));
    bottom.rotation.y = Math.PI;                 // mirrored shape turned over = the real underside
    bottom.receiveShadow = true;
    const sides = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shapeFrom(false), { depth: T, bevelEnabled: false, curveSegments: 24 }),
      [new THREE.MeshBasicMaterial({ visible: false }), edgeMat]
    );
    boardG.add(top, bottom, sides);
    const parts = new THREE.Group();
    parts.position.z = T;
    boardG.add(parts);
    for (const p of data.parts) {
      const g = new THREE.Group();
      g.position.set(p.x, -p.y, 0);
      g.rotation.z = THREE.MathUtils.degToRad(p.rot);
      // pad positions in the part's own frame
      const local = p.pads.map(q => {
        const dx = q.x - p.x, dy = -(q.y - p.y), a = -THREE.MathUtils.degToRad(p.rot);
        return { ...q, lx: dx * Math.cos(a) - dy * Math.sin(a), ly: dx * Math.sin(a) + dy * Math.cos(a) };
      });
      if (p.fp.startsWith("R_0805") || p.fp.startsWith("C_0805")) {
        const cap = p.fp.startsWith("C_");
        const H = cap ? 0.85 : 0.45;
        g.add(box(1.3, 1.25, H, cap ? M.ceramic : M.resistor));
        g.add(box(0.36, 1.27, H + 0.02, M.tin, -0.83), box(0.36, 1.27, H + 0.02, M.tin, 0.83));
      } else if (p.fp.startsWith("LED_0805")) {
        const col = new THREE.Color(p.led.out < 0 ? 0xffd860 : LED_RGB[p.led.color] || 0xffffff);
        g.add(box(2.0, 1.25, 0.3, M.ledBase));
        const lensMat = new THREE.MeshStandardMaterial({
          color: col.clone().multiplyScalar(0.55), roughness: 0.15, metalness: 0, transparent: true, opacity: 0.92,
          emissive: col, emissiveIntensity: 0, toneMapped: false,
        });
        const lens = box(1.7, 1.05, 0.5, lensMat, 0, 0, 0.3);
        g.add(lens);
        const light = new THREE.PointLight(col, 0, 14, 2);
        light.position.set(0, 0, 1.6);
        g.add(light);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0,
        }));
        glow.scale.set(11, 11, 1);
        glow.position.z = 1.2;
        g.add(glow);
        leds.push({ out: p.led.out, lensMat, light, glow, level: 0 });
      } else if (p.fp.startsWith("SOIC")) {
        const n = p.pads.length, len = n === 8 ? 4.9 : 9.9;
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.9, len, 1.45),
          [M.epoxy, M.epoxy, M.epoxy, M.epoxy, chipTop(p.value, len, local.find(q => q.n === "1")), M.epoxy]);
        body.position.z = 0.1 + 0.725; body.castShadow = true;
        g.add(body);
        for (const q of local) {          // gull-wing leads, from the body to each real pad
          const s = Math.sign(q.lx);
          const outer = Math.abs(q.lx) + 0.45;
          g.add(box(outer - 1.95, 0.42, 0.18, M.tin, s * (1.95 + (outer - 1.95) / 2), q.ly, 0.62));
          g.add(box(0.5, 0.42, 0.16, M.tin, s * (outer - 0.25), q.ly, 0));
          g.add(box(0.18, 0.42, 0.66, M.tin, s * (outer - 0.55), q.ly, 0.1));
        }
      } else if (p.fp.startsWith("USB_C")) {
        const shell = new THREE.Mesh(new THREE.BoxGeometry(8.94, 7.35, 3.26), M.shell);
        shell.position.set(0, 0, 1.63); shell.castShadow = true;
        const plate = new THREE.MeshStandardMaterial({ color: 0x6f747b, metalness: 1, roughness: 0.55 });
        g.add(shell, box(8.2, 0.3, 2.4, M.dark, 0, -3.55, 0.43), box(6.6, 0.4, 0.7, M.epoxy, 0, -3.5, 1.28),
          box(8.3, 5.6, 0.04, plate, 0, 0.4, 3.26),                                        // stamped top plate
          box(1.3, 0.9, 0.05, M.dark, -2.7, 2.3, 3.26), box(1.3, 0.9, 0.05, M.dark, 2.7, 2.3, 3.26),   // latch windows
          box(8.94, 0.12, 0.05, M.dark, 0, -2.9, 3.26));                                    // seam

      } else {
        continue;                          // the hanging hole is cut into the board
      }
      parts.add(g);
    }
    return boardG;
  }

  const hz = data.clock.hz;
  /** run the circuit: tc = seconds since power-on (null = no power) */
  function stepLeds(tc) {
    const on = tc != null;
    const q = on ? Math.floor(tc * hz) % 10 : -1, star = on && q < 5;
    for (const L of leds) {
      const lit = on && (L.out < 0 ? star : L.out === q);
      L.level += ((lit ? 1 : 0) - L.level) * (lit ? 0.85 : 0.35);   // LEDs are fast; a hair of smoothing for the eye
      L.lensMat.emissiveIntensity = L.level * 2.6;
      L.light.intensity = L.level * 9;
      L.glow.material.opacity = L.level * 0.9;
    }
    return { q, star };
  }
  return { data, T, masks, buildBoard, leds, stepLeds, hz };
}

/* ---------- the letter, printed on the underside like silkscreen ---------- */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** x-range inside the board outline at height y (tree-local mm, y down), around x = 0 */
function spanAt(outline, y) {
  const xs = [];
  for (let i = 0; i < outline.length; i++) {
    const [x1, y1] = outline[i], [x2, y2] = outline[(i + 1) % outline.length];
    if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
  }
  xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i] <= 0 && xs[i + 1] >= 0) return [xs[i], xs[i + 1]];
  return null;
}

/** Lay paragraphs into the tree shape, centred, biggest font that fits. Returns [{text, y, size}] in mm. */
export function layoutBack(ctx, data, paras, o = {}) {
  const top = o.top ?? 10, bottom = o.bottom ?? 74.5, margin = o.margin ?? 1.6, family = o.family || '"JetBrains Mono", ui-monospace, monospace';
  for (let size = o.max || 2.2; size >= (o.min || 0.8); size -= 0.05) {
    ctx.font = `600 ${size * 50}px ${family}`;            // measured big (tiny canvas fonts measure badly), then / 50 = mm
    const measure = s => ctx.measureText(s).width / 50;
    const lh = size * 1.42, gap = size * 0.55, lines = [];
    let y = top, ok = true;
    for (const [pi, para] of paras.entries()) {
      if (pi) y += gap;
      const words = para.split(/\s+/).filter(Boolean);
      let line = "";
      const width = yy => {
        const a = spanAt(data.outline, yy - size * 0.9), b = spanAt(data.outline, yy + size * 0.3);
        return a && b ? Math.min(a[1] - a[0], b[1] - b[0]) - 2 * margin : 0;
      };
      for (let wi = 0; wi <= words.length; wi++) {
        const w = words[wi];
        const next = w == null ? null : (line ? line + " " + w : w);
        if (w != null && measure(next) <= width(y + size)) { line = next; continue; }
        if (w == null && !line) break;                      // empty paragraph
        if (y + size > bottom) { ok = false; break; }       // out of board: try a smaller font
        if (!line) { y += size * 0.5; wi--; continue; }      // word too wide this high up: move down a bit
        lines.push({ text: line, y: y + size, size });
        y += lh; line = "";
        if (w != null) wi--;                                // retry this word on the next line
      }
      if (!ok) break;
    }
    if (ok) return lines;
  }
  return null;
}

async function printBack(base, data, masks, paras, renderer) {
  const family = '"JetBrains Mono"';
  try { await document.fonts.load(`600 20px ${family}`); } catch (e) {}
  const [bx, by] = data.bbox, k = data.pxmm || 20;
  const imgs = await Promise.all([loadImg(base + "bottom_bump_blank.png"),
    ...masks.flatMap(m => [loadImg(base + `bottom_color_${m}_blank.png`), loadImg(base + `bottom_rm_${m}_blank.png`)])]);
  const measure = document.createElement("canvas").getContext("2d");
  const lines = Array.isArray(paras) ? layoutBack(measure, data, paras, { family }) || [] : paras.lines;   // paragraphs to fit, or fixed {lines}
  const paint = (img, fill, srgb) => {
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    g.fillStyle = fill; g.textAlign = "center"; g.textBaseline = "alphabetic";
    for (const L of lines) {
      g.font = `600 ${L.size * k}px ${family}`;
      g.save();
      g.translate((0 - bx) * k, (L.y - by) * k);
      g.scale(-1, 1);                                       // underside: printed mirrored, reads right from the back
      g.fillText(L.text, 0, 0);
      g.restore();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };
  return {
    bump: paint(imgs[0], "#ffffff"),
    color: masks.map((m, i) => paint(imgs[1 + i * 2], "rgb(240,240,235)", true)),
    rm: masks.map((m, i) => paint(imgs[2 + i * 2], "rgb(0,215,0)")),
    lines,
  };
}


export async function mountPCB(container, opts = {}) {

  /* renderer */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  container.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(opts.fov || 28, 1, 1, 4000);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1208, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-40, 60, 90);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 300 });
  key.shadow.bias = -0.0004;
  key.shadow.radius = 3;
  scene.add(key);

  const { data, T, masks, buildBoard, leds, stepLeds } = await boardKit(renderer, opts);
  const [bx, by, bw, bh] = data.bbox;

  /* rigs: root (bob, side-by-side offset) > lean (the tilted axis) > spin (turns about it) > board */
  const spin = (opts.motion || "spin") === "spin";
  const gap = bw * 1.3;
  const rigs = masks.map((m, i) => {
    const root = new THREE.Group(), lean = new THREE.Group(), turn = new THREE.Group();
    root.position.x = (i - (masks.length - 1) / 2) * gap;
    root.add(lean); lean.add(turn); turn.add(buildBoard(i));
    scene.add(root);
    let label = null;
    if (opts.labels) {
      label = document.createElement("div");
      label.textContent = (typeof opts.labels === "object" ? opts.labels[i] : null) || `${m.toUpperCase()} MASK · ENIG`;
      label.style.cssText = "position:absolute;left:0;top:0;transform:translate(-50%,0);font:500 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.14em;color:rgba(230,240,235,.6);pointer-events:none;white-space:nowrap";
      container.append(label);
    }
    return { root, lean, turn, label, phase: i * 0.9 };
  });
  const diag = spin && opts.axis === "diagonal";
  let diagA = 0;                                  // lean of the axis from vertical, set from the box's aspect
  const spanW = diag ? bh + 20 : (masks.length - 1) * gap + bw + (spin ? bh * 0.22 : 0);
  const spanH = bh + (spin ? 6 : 0) + (opts.labels ? 12 : 0);
  Object.assign(key.shadow.camera, { left: -spanW / 2 - 10, right: spanW / 2 + 10, top: bh / 2 + 15, bottom: -bh / 2 - 15 });
  key.shadow.camera.updateProjectionMatrix();

  /* the circuit, simulated */
  const hz = data.clock.hz;
  let hud = null;
  if (opts.hud) {
    hud = document.createElement("div");
    hud.style.cssText = "position:absolute;left:3%;top:3%;font:500 11px/1.5 ui-monospace,Menlo,monospace;color:rgba(230,240,235,.75);pointer-events:none;letter-spacing:.02em;white-space:pre";
    container.append(hud);
  }

  /* framing + motion */
  let W = 1, H = 1, active = true, mx = 0, my = 0, raf = 0;
  const fitCamera = () => {
    const r = container.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    if (hud) hud.style.fontSize = Math.max(6, Math.min(11, W * 0.028)).toFixed(1) + "px";
    for (const R of rigs) if (R.label) R.label.style.fontSize = Math.max(8, Math.min(12, W * 0.012)).toFixed(1) + "px";
    camera.aspect = W / H;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    diagA = Math.atan2(W, H);
    const need = diag
      ? bh / ((opts.size || 0.78) * Math.hypot(1, camera.aspect)) / 2           // tree length = size × the view's diagonal
      : Math.max(spanH / 2, (spanW / 2) / camera.aspect) * (opts.margin || 1.12);
    const dist = need / Math.tan(vfov / 2);
    camera.position.set(0, -dist * (diag ? 0.06 : spin ? 0.14 : 0.22), dist);
    camera.lookAt(0, opts.labels ? -4 : 0, 0);
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(fitCamera).observe(container);
  fitCamera();

  const t0 = performance.now();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const under = new THREE.Vector3();
  const speed = opts.speed || 0.5;               // rad/s about the leaned axis, ~12.5 s a turn
  function frame(now) {
    const t = reduce || opts.still ? 0 : (now - t0) / 1000;
    const tc = (now - t0) / 1000;                // the circuit runs even when the board holds still
    const { q, star } = stepLeds(tc);
    for (const R of rigs) {
      if (spin) {
        R.root.position.y = Math.sin(t * 1.3 + R.phase) * 1.4;                     // slight up and down
        R.lean.rotation.z = (diag ? -diagA : -0.2) + mx;                            // the axis, leaned to the side …
        R.lean.rotation.x = (diag ? -0.1 : -0.2) + Math.sin(t * 1.3 + R.phase + 0.6) * 0.035 + my;  // … and back, nodding with the bob
        if (diag) R.root.position.x = (opts.shift || 0) * Math.sin(diagA);         // slide along the axis if the design wants
        if (diag) R.root.position.y += (opts.shift || 0) * Math.cos(diagA);
        R.turn.rotation.y = -0.45 + t * speed;
      } else {
        R.lean.rotation.x = -0.05 + Math.sin(t * 0.6) * 0.03 + my;
        R.lean.rotation.y = Math.sin(t * 0.45) * 0.06 + mx;
      }
      if (R.label) {
        under.set(R.root.position.x, -bh / 2 - 7, 0).project(camera);
        R.label.style.left = ((under.x + 1) / 2 * W).toFixed(1) + "px";
        R.label.style.top = ((1 - under.y) / 2 * H).toFixed(1) + "px";
      }
    }
    if (hud) hud.textContent = `5V USB-C  ·  NE555 ${hz.toFixed(2)} Hz\n74HC4017  Q${q} ${"▮".repeat(q + 1)}${"▯".repeat(9 - q)}  CO ${star ? 1 : 0}`;
    renderer.render(scene, camera);
    raf = active && !opts.still ? requestAnimationFrame(frame) : 0;
  }
  raf = requestAnimationFrame(frame);

  return {
    data, renderer,
    setActive(on) { active = on; if (on && !raf) raf = requestAnimationFrame(frame); },
    setMotion(tx, ty) { mx = ty * 0.012; my = -tx * 0.012; },
    renderOnce() { frame(performance.now()); },
  };
}
