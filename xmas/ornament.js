/* The tree PCB as a hanging ornament. It hangs dark on a thread; a USB-C cable dangles next to it.
 * The mouse carries the plug (a finger drags it); push it into the port and the circuit starts. Drag or tap the tree to turn it:
 * the underside carries the letter, printed like silkscreen.
 *
 *   import { mountOrnament } from "./ornament.js";
 *   const o = await mountOrnament(stage, { base: "pcb/", back: ["Dear Heidi,", "…"], onPower, onSide });
 *   o.plugIn();  o.flip(1);  o.side;  o.powered;  o.screenCenter();
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { boardKit } from "./pcb.js?v=3";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function mountOrnament(container, opts = {}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* renderer + scene */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "button");
  if (opts.label) canvas.setAttribute("aria-label", opts.label);
  container.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1208, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-40, 60, 90);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -70, right: 70, top: 40, bottom: -140, near: 1, far: 400 });
  key.shadow.bias = -0.0004;
  key.shadow.radius = 3;
  scene.add(key);

  /* the board */
  const kit = await boardKit(renderer, { base: opts.base, masks: [opts.mask || "green"], back: opts.back });
  const { data, T } = kit;
  const board = kit.buildBoard(0);
  const hole = data.holes.slice().sort((a, b) => b.r - a.r)[0];       // the hanging hole
  board.position.set(-hole.x, hole.y, -T / 2);                          // hole = yaw axis, board centred on it

  /* rig: pivot (top of the thread, swings) > yaw (turns about the thread) > board */
  const L = 260;                                                        // thread length, mm (goes out of view)
  const pivot = new THREE.Group(), yawG = new THREE.Group();
  pivot.position.y = L;
  yawG.position.y = -L;
  pivot.add(yawG); yawG.add(board); scene.add(pivot);
  const string = new THREE.MeshStandardMaterial({ color: 0xb3262d, roughness: 0.8 });
  // the loop: rests on the top edge of the hole, goes round both faces of the board and over the tip,
  // and meets above it in a knot, where the thread to the ceiling starts
  const tipY = hole.y;                                  // the tree's tip, above the hole (hole = origin)
  const rIn = hole.r - 0.24, w = T / 2 + 0.5, knotY = tipY + 3.2;
  const loopPts = [
    [0, rIn, 0], [0, rIn + 0.5, w * 0.8], [0, 2.5, w], [0, tipY - 1, w], [0, tipY + 0.6, w * 0.85],
    [0, knotY - 0.8, 0.35], [0, knotY, 0], [0, knotY - 0.8, -0.35], [0, tipY + 0.6, -w * 0.85],
    [0, tipY - 1, -w], [0, 2.5, -w], [0, rIn + 0.5, -w * 0.8],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const loop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPts, true, "centripetal"), 90, 0.26, 8, true), string);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), string);
  knot.position.y = knotY;
  for (const m of [loop, knot]) { m.castShadow = true; yawG.add(m); }
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, L - knotY, 8), string);
  thread.position.y = -(L - knotY) / 2;               // from the top of the picture down to the knot
  pivot.add(thread);

  /* USB-C plug + cable */
  const J1 = data.parts.find(p => p.fp.startsWith("USB_C"));
  const portLocal = new THREE.Vector3(J1.x, -J1.y - 3.675 + 6.4, T + 1.63);   // plug origin when fully in (in board coords)
  const plugMat = {
    metal: new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: 0.3 }),
    mold: new THREE.MeshStandardMaterial({ color: 0xeceeef, roughness: 0.55 }),
    cable: new THREE.MeshStandardMaterial({ color: 0xe4e6e8, roughness: 0.6 }),
  };
  const plug = new THREE.Group();                 // origin = tip of the metal; the plug points along +y
  const metal = new THREE.Mesh(new RoundedBoxGeometry(8.25, 6.6, 2.4, 2, 1.1), plugMat.metal);
  metal.position.y = -3.3;
  const mold = new THREE.Mesh(new RoundedBoxGeometry(11, 15, 5.4, 4, 2.4), plugMat.mold);
  mold.position.y = -6.6 - 7.5;
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.5, 6, 16), plugMat.mold);
  relief.position.y = -21.6 - 3;
  for (const m of [metal, mold, relief]) { m.castShadow = true; m.receiveShadow = true; plug.add(m); }
  const PLUG_TAIL = -27.6;
  scene.add(plug);
  const anchor = new THREE.Vector3(70, -230, -30);   // where the cable leaves the picture
  let cable = null;
  function drawCable() {
    plug.updateMatrixWorld();
    const b = plug.localToWorld(new THREE.Vector3(0, PLUG_TAIL, 0));
    const d = plug.localToWorld(new THREE.Vector3(0, PLUG_TAIL - 1, 0)).sub(b).normalize();
    const p1 = b.clone().addScaledVector(d, 14);
    const p2 = b.clone().addScaledVector(d, 30).add(new THREE.Vector3(0, -14, 0));
    const mid = p2.clone().lerp(anchor, 0.5).add(new THREE.Vector3(0, -18, 0));
    const curve = new THREE.CatmullRomCurve3([b, p1, p2, mid, anchor]);
    const g = new THREE.TubeGeometry(curve, 70, 1.6, 10, false);
    if (cable) { cable.geometry.dispose(); cable.geometry = g; }
    else { cable = new THREE.Mesh(g, plugMat.cable); cable.castShadow = true; scene.add(cable); }
  }

  /* camera: the hole is at the origin; frame thread top to the dangling plug */
  let W = 1, H = 1;
  const view = { top: 18, bottom: -112 };
  function fitCamera() {
    const r = container.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // phones (narrow): the tree fills the width (half the board = 29 mm) and the frame is cropped tighter
    const narrow = camera.aspect < 0.75;
    const v = narrow ? { top: 12, bottom: -98 } : view;
    const half = (v.top - v.bottom) / 2;
    let need = Math.max(half, (narrow ? 30.5 : 38) / camera.aspect) * (opts.margin || 1.05);   // 38 = half the tree + the waiting plug
    // short phones: keep the tip below whatever sits on top (the greeting), opts.reserveTop() px
    const res = narrow && opts.reserveTop ? Math.min(H * 0.5, opts.reserveTop()) : 0;
    if (res) need = Math.max(need, (14.5 - v.bottom) / (2 * (1 - res / H)));
    // tall screens have room to spare above: keep it there, for the greeting
    const cy = need > half * 1.06 ? v.bottom - 6 + need : (v.top + v.bottom) / 2;
    const dist = need / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    camera.position.set(0, cy - dist * 0.04, dist);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(fitCamera).observe(container);
  fitCamera();

  /* state */
  let angle = 0, vel = 0, target = 0;                // yaw, degrees, spring to a multiple of 180
  let swing = 0, swingV = 0, nod = 0, nodV = 0;      // pendulum, radians: only flips, drags and the plug move it
  let plugged = false, powerAt = null;
  let shownSide = "front", active = true, raf = 0;

  /* the plug is a loose object: it follows the hand (mouse, or a finger dragging it) and rests by the tree */
  const GRIP = 14;                                   // you hold it by the body: the tip sits this far above the hand
  const hand = { on: false, x: 0, y: 0 };            // pointer, canvas px
  const tip = new THREE.Vector3(), tipV = new THREE.Vector3(), aim = new THREE.Vector3();
  const restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, 0.42));
  const handQ = new THREE.Quaternion(), qBoard = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let placed = false;

  function seat() {                                  // in: from now on the plug moves with the board
    if (plugged) return;
    plugged = true;
    board.attach(plug);
    plug.position.copy(portLocal);
    plug.quaternion.identity();
    powerAt = performance.now();
    swingV += 0.05; nodV -= 0.05;                    // the push nudges the ornament
    canvas.style.cursor = "grab";
    opts.onPower && opts.onPower();
    wake();
  }

  function movePlug(dt) {
    if (plugged) return;
    yawG.updateMatrixWorld(true);
    const portW = board.localToWorld(portLocal.clone());          // where the tip sits when it's in
    board.getWorldQuaternion(qBoard);
    const mouthY = portW.y - 6.4;                                  // the receptacle opening
    // where the tip wants to be
    if (hand.on) {
      ndc.set(hand.x / W * 2 - 1, -(hand.y / H) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      // close below the opening it comes down to the port's depth; anywhere else it floats in front of the tree
      const below = aim.y < mouthY + 1;
      const near = below ? THREE.MathUtils.clamp(1 - (Math.hypot(aim.x - portW.x, aim.y - mouthY) - 6) / 30, 0, 1) : 0;
      plane.constant = -THREE.MathUtils.lerp(9, portW.z, near);   // floats in front of the tree, comes to port depth near it
      if (ray.ray.intersectPlane(plane, aim)) aim.y += GRIP;
    } else {
      aim.copy(portW).add(new THREE.Vector3(15, -16, 12));          // resting beside the trunk
    }
    if (!placed) { tip.copy(aim); placed = true; }
    // a light spring: it trails the hand a touch, like something with weight
    const K = 320, C = 2 * Math.sqrt(K) * 0.8;
    tipV.addScaledVector(tip.clone().sub(aim), -K * dt); tipV.multiplyScalar(1 - C * dt);
    tip.addScaledVector(tipV, dt);
    // the board is in the way: only straight into the opening, otherwise it stops at the edge
    const dx = tip.x - portW.x;
    if (Math.abs(dx) < 7 && tip.y > mouthY && Math.abs(tip.z - portW.z) < 4) {
      if (Math.abs(dx) < 2.2) { seat(); return; }
      tip.y = mouthY; tipV.y = Math.min(0, tipV.y);
    }
    // orientation: swings with its motion, lines up with the port when close
    const d = Math.hypot(dx, tip.y - mouthY);
    const roll = clamp(-tipV.x * 0.006, -0.7, 0.7), pitch = clamp(tipV.y * 0.003, -0.4, 0.4);
    handQ.setFromEuler(new THREE.Euler(0.12 + pitch, 0, roll));
    qTmp.copy(hand.on ? handQ : restQ);
    const align = hand.on ? THREE.MathUtils.smoothstep(1 - d / 26, 0, 1) : 0;
    plug.quaternion.slerp(qTmp.slerp(qBoard, align), 1 - Math.exp(-dt * 14));
    plug.position.copy(tip);
  }

  function flip(dir = 1) {
    if (!plugged) return;
    target = Math.round(target / 180) * 180 + 180 * dir;
    vel += 90 * dir;
    swingV += 0.03 * dir;
    if (reduce) { angle = target; vel = 0; }
    wake();
  }

  /* pointer: the mouse carries the plug; drag/throw the tree to turn it, tap = turn.
     Touch: drag the plug with a finger, or the tree. */
  const project = v => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let drag = null;
  canvas.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    const [x, y] = local(e);
    let mode = "tree";
    if (!plugged && e.pointerType !== "mouse") {
      const [px, py] = project(plug.localToWorld(new THREE.Vector3(0, -GRIP, 0)));
      if (Math.hypot(x - px, y - py) < Math.max(50, W * 0.06)) mode = "plug";
    }
    if (mode === "tree" && !plugged) return;       // no power, no turning: plug it in first
    drag = { mode, id: e.pointerId, x0: x, y0: y, a0: angle, moved: false, t: performance.now(), samples: [{ t: performance.now(), a: angle }] };
    if (mode === "plug") { canvas.setPointerCapture(e.pointerId); Object.assign(hand, { on: true, x, y }); wake(); }
  });
  addEventListener("pointermove", e => {
    const [x, y] = local(e);
    if (e.pointerType === "mouse" && !plugged) {
      Object.assign(hand, { on: true, x, y });
      canvas.style.cursor = "none";                // the plug is the cursor
      wake();
    }
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.mode === "plug") { Object.assign(hand, { x, y }); return; }
    const dx = x - drag.x0, dy = y - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      if (Math.abs(dy) > Math.abs(dx) && e.pointerType !== "mouse") { drag = null; return; }   // let the page scroll
      drag.moved = true;
      canvas.setPointerCapture(e.pointerId);
      if (plugged) canvas.style.cursor = "grabbing";
    }
    if (!drag.moved) return;
    angle = drag.a0 + (dx / W) * 300;
    const now = performance.now();
    drag.samples.push({ t: now, a: angle }); if (drag.samples.length > 6) drag.samples.shift();
    wake();
  });
  document.documentElement.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hand.on = false; });
  const end = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    if (plugged) canvas.style.cursor = "grab";
    if (d.mode === "plug") { hand.on = false; return; }           // let go: it falls back beside the tree
    if (!d.moved) {
      if (e.type !== "pointerup" || performance.now() - d.t > 500) return;
      flip(d.x0 < W / 2 ? -1 : 1);
      return;
    }
    const s0 = d.samples[0], s1 = d.samples[d.samples.length - 1];
    vel = clamp(s1.t > s0.t ? ((s1.a - s0.a) / (s1.t - s0.t)) * 1000 : 0, -1800, 1800);
    const base = Math.round(d.a0 / 180) * 180;
    target = clamp(Math.round((angle + vel * 0.18) / 180) * 180, base - 360, base + 360);
    swingV += clamp(vel / 6000, -0.08, 0.08);
    wake();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); plugged ? flip(1) : seat(); }
    else if (e.key === "ArrowLeft" && plugged) { e.preventDefault(); flip(-1); }
    else if (e.key === "ArrowRight" && plugged) { e.preventDefault(); flip(1); }
  });

  /* frame */
  let last = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - (last || now)) / 1000 || 0.016);
    last = now;
    // small fixed steps, so slow devices get the same motion, just fewer pictures of it
    const n = Math.max(1, Math.ceil(elapsed / (1 / 120))), dt = elapsed / n;
    for (let i = 0; i < n; i++) {
      // yaw spring (heavier than a card: a slower spring with a little overshoot)
      if (!drag || drag.mode !== "tree" || !drag.moved) {
        const K = 55, C = 2 * Math.sqrt(K) * 0.42;
        vel += (K * (target - angle) - C * vel) * dt;
        angle += vel * dt;
      }
      // pendulum: settles back to still
      swingV += (-4.2 * swing - 0.9 * swingV) * dt; swing += swingV * dt;
      nodV += (-5 * nod - 1.0 * nodV) * dt; nod += nodV * dt;
      yawG.rotation.y = THREE.MathUtils.degToRad(angle);
      pivot.rotation.z = swing;
      pivot.rotation.x = nod;
      movePlug(dt);
    }
    drawCable();
    kit.stepLeds(powerAt == null ? null : (now - powerAt) / 1000);
    // which side faces you
    const facing = Math.cos(THREE.MathUtils.degToRad(angle)) >= 0 ? "front" : "back";
    if (facing !== shownSide) { shownSide = facing; opts.onSide && opts.onSide(facing); }
    renderer.render(scene, camera);
    raf = active && !opts.still ? requestAnimationFrame(frame) : 0;
  }
  const wake = () => { if (active && !raf) raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame);

  return {
    renderer, data,
    plugIn: () => seat(),
    flip,
    get side() { return shownSide; },
    get powered() { return plugged; },
    setActive(on) { active = on; if (on) { last = 0; wake(); } },
    /** where the tree is on the page (for things that jump out from behind it) */
    screenCenter() {
      const r = canvas.getBoundingClientRect();
      const [x, y] = project(yawG.localToWorld(new THREE.Vector3(0, -34, 0)));
      return [r.left + x, r.top + y];
    },
    renderOnce() { frame(performance.now()); },
    /** the tree's outline box on the page, facing you: [left, top, right, bottom] */
    screenBox() {
      const r = canvas.getBoundingClientRect(), [bx, by, bw, bh] = data.bbox;
      const pts = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]
        .map(([x, y]) => project(new THREE.Vector3(x - hole.x, hole.y - y, 0)));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      return [r.left + Math.min(...xs), r.top + Math.min(...ys), r.left + Math.max(...xs), r.top + Math.max(...ys)];
    },
    /** the USB-C opening on the page (tests, hints) */
    portScreen() {
      const r = canvas.getBoundingClientRect();
      const [x, y] = project(board.localToWorld(portLocal.clone().add(new THREE.Vector3(0, -6.4, 0))));
      return [r.left + x, r.top + y];
    },
  };
}
