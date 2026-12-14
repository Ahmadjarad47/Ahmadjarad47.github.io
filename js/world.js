// A studio of real screens. The camera only ever moves forward (into -z): scrolling means going deeper.
// Every deck card is a real screenshot; world.keys lists the camera stops, one per screen.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const BG = 0xeceef1, BEZEL = 0x16181d;
const SPACING = 6.5, GAP = 36, PANE_GAP = 10;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);

/* ---------- helpers ---------- */
function glowTexture() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.5, "rgba(255,255,255,.35)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
}
function textTexture(draw, w = 1280, h = 800) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** Dominant saturated colour of an image, darkened enough to carry text on a light ground. */
export function accentOf(img) {
  try {
    const cv = document.createElement("canvas"); cv.width = 48; cv.height = 30;
    const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, 48, 30);
    const d = g.getImageData(0, 0, 48, 30).data; const buckets = Array.from({ length: 24 }, () => ({ n: 0, s: 0, l: 0 }));
    const c = new THREE.Color(), hsl = {};
    for (let i = 0; i < d.length; i += 4) {
      c.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); c.getHSL(hsl, THREE.SRGBColorSpace);
      if (hsl.s < .28 || hsl.l < .12 || hsl.l > .86) continue;
      const b = buckets[Math.floor(hsl.h * 24) % 24]; b.n += hsl.s; b.s += hsl.s * hsl.s; b.l += hsl.l * hsl.s;
    }
    let best = -1, bi = 0; buckets.forEach((b, i) => { if (b.n > best) { best = b.n; bi = i; } });
    if (best < 6) return null;
    const b = buckets[bi];
    return new THREE.Color().setHSL((bi + .5) / 24, clamp(b.s / b.n, .45, .8), clamp(b.l / b.n, .3, .44), THREE.SRGBColorSpace);
  } catch { return null; }
}

/* ---------- a screen card ---------- */
const bezelMat = new THREE.MeshStandardMaterial({ color: BEZEL, roughness: .55, metalness: .2 });
const dotGeo = new THREE.CircleGeometry(.055, 20);
const dotMats = [0xff5f57, 0xfebc2e, 0x28c840].map((c) => new THREE.MeshBasicMaterial({ color: c }));
const placeholder = new THREE.MeshBasicMaterial({ color: 0xdfe2e7 });

function makeCard(aspect, { small = false, bar = true } = {}) {
  let h = aspect >= 1 ? 5.2 : 6.2, w = h * aspect;
  if (w > 8.6) { w = 8.6; h = w / aspect; }
  if (small) { w *= .62; h *= .62; }
  const top = bar && aspect >= 1 ? .3 : .12, m = .12;
  const g = new THREE.Group();
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(w + m * 2, h + m + top, .14, 3, .1), bezelMat.clone());
  bezel.position.y = (top - m) / 2; bezel.castShadow = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), placeholder.clone());
  screen.position.z = .075;
  g.add(bezel, screen);
  const dots = [];
  if (bar && aspect >= 1) dotMats.forEach((dm, i) => { const d = new THREE.Mesh(dotGeo, dm.clone()); d.position.set(-w / 2 + .16 + i * .19, h / 2 + top / 2 - .01, .075); g.add(d); dots.push(d); });
  g.userData = { w, h, screen, bezel, dots, fade: 1 };
  return g;
}
function setScreen(card, tex) {
  card.userData.screen.material.dispose();
  card.userData.screen.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  card.userData.fade = -1;
}
function setFade(card, a) {
  const u = card.userData; if (Math.abs(u.fade - a) < .004) return; u.fade = a;
  card.visible = a > .01;
  const tr = a < .999;
  u.screen.material.transparent = tr; u.screen.material.opacity = a;
  u.bezel.material.transparent = tr; u.bezel.material.opacity = a;
  u.dots.forEach((d) => { d.material.transparent = tr; d.material.opacity = a; });
  u.bezel.castShadow = a > .6;
}

/* ---------- world ---------- */
export function createWorld(canvas, { mobile, reduce }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.shadowMap.enabled = !mobile; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 30, 96);
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 400);
  scene.add(camera);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9dce3, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.castShadow = !mobile; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
  sun.shadow.radius = 9; sun.shadow.blurSamples = 16; sun.shadow.bias = -.0004;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 3000), new THREE.ShadowMaterial({ opacity: .2, color: 0x1b2030 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -4.6, -1200); floor.receiveShadow = true; scene.add(floor);

  // coloured light on the "studio wall": follows the camera and takes each project's own colour
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x2f5bff, transparent: true, opacity: .34, depthWrite: false, fog: false }));
  glow.scale.setScalar(150); glow.renderOrder = -10; scene.add(glow);
  const glow2 = new THREE.Sprite(glow.material.clone()); glow2.material.opacity = .2; glow2.scale.setScalar(90); glow2.renderOrder = -9; scene.add(glow2);

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function loadTexture(src) {
    return new Promise((res) => {
      const done = (tex, img) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, maxAniso); tex.userData.img = img; res(tex); };
      if (!mobile) return loader.load(src, (tex) => done(tex, tex.image), undefined, () => res(null));
      const img = new Image(); img.decoding = "async";
      img.onload = () => { // phones get a smaller copy to save GPU memory
        const k = Math.min(1, 1100 / img.naturalWidth); const cv = document.createElement("canvas");
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); done(new THREE.CanvasTexture(cv), cv);
      };
      img.onerror = () => res(null); img.src = src;
    });
  }
  const cache = new Map();
  const tex = (src) => { if (!cache.has(src)) cache.set(src, loadTexture(src)); return cache.get(src); };

  let rtl = false, W = 1, H = 1, narrow = mobile, d0 = 11.5;
  const decks = [];       // per scene
  const keys = [];        // camera stops: { scene, step, z }
  const floaters = [];    // hero cloud + closing wall
  const pickables = [];
  const accentNow = new THREE.Color(0x2f5bff), accentTo = new THREE.Color(0x2f5bff);
  let onAccent = () => {};

  function paneTexture(word, color) {
    return textTexture((g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `700 ${Math.min(170, 1150 / Math.max(4, word.length))}px Alexandria, "IBM Plex Sans Arabic", sans-serif`;
      g.fillText(word, w / 2, h / 2);
    }, 1280, 800);
  }
  function redactedTexture(title, chips, dir) {
    return textTexture((g, w, h) => {
      g.fillStyle = "#1d2026"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#2a2e36"; rr(g, 40, 40, 220, h - 80, 18); g.fill();
      for (let i = 0; i < 7; i++) { g.fillStyle = "#3a3f49"; rr(g, 64, 80 + i * 62, 150 - (i % 3) * 26, 18, 9); g.fill(); }
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        g.fillStyle = "#2a2e36"; rr(g, 300 + c * 316, 40 + r * 250, 290, 224, 18); g.fill();
        g.fillStyle = "#3a3f49"; rr(g, 324 + c * 316, 70 + r * 250, 150, 16, 8); g.fill(); rr(g, 324 + c * 316, 104 + r * 250, 220, 60, 10); g.fill();
      }
      g.save(); g.globalAlpha = .5; g.strokeStyle = "#0f1115"; g.lineWidth = 16;          // hatch: covered
      for (let x = -h; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
      g.restore();
      g.fillStyle = "rgba(20,22,27,.9)"; rr(g, 300, 540, 940, 220, 22); g.fill();
      g.direction = dir; g.textAlign = dir === "rtl" ? "right" : "left"; g.textBaseline = "middle";
      const x0 = dir === "rtl" ? 1210 : 330;
      g.fillStyle = "#f4f5f7"; g.font = `600 38px Alexandria, "IBM Plex Sans Arabic", sans-serif`; g.fillText(title, x0, 596);
      g.font = `500 28px "IBM Plex Sans Arabic", "IBM Plex Sans", sans-serif`;
      let x = x0; chips.forEach((c) => {
        const tw = g.measureText(c).width + 44; const left = dir === "rtl" ? x - tw : x;
        g.fillStyle = "#f2c14e"; rr(g, left, 660, tw, 60, 30); g.fill();
        g.fillStyle = "#14161b"; g.textAlign = "center"; g.fillText(c, left + tw / 2, 692);
        g.textAlign = dir === "rtl" ? "right" : "left"; x += (dir === "rtl" ? -1 : 1) * (tw + 16);
      });
    });
  }

  /** meta: [{ id, type, accent, shots:[{src,aspect}], layers:[{en,ar}], cards:[{en:{title,chips},ar:{...}}] }] */
  function build(meta, lang) {
    let z = 0;
    meta.forEach((m, si) => {
      const deck = { meta: m, si, type: m.type, items: [], accent: new THREE.Color(m.accent || "#2f5bff"), auto: m.type === "deck", state: "idle" };
      if (m.type === "hero") {
        keys.push({ scene: si, step: 0, z: 8 }); z = -100;
      } else if (m.type === "layers") {
        m.layers.forEach((_, k) => {
          const pane = new THREE.Group();
          const geo = new THREE.PlaneGeometry(9.4, 5.8);
          const sheet = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: deck.accent, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide }));
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: deck.accent, transparent: true, opacity: .7 }));
          const label = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 5.25), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
          label.position.z = .02; pane.add(sheet, edge, label);
          pane.position.set(0, 0, z - k * PANE_GAP); scene.add(pane);
          deck.items.push({ card: pane, z: z - k * PANE_GAP, k, sheet, edge, label, pane: true });
          keys.push({ scene: si, step: k, z: z - k * PANE_GAP + 11.5 });
        });
        z -= (m.layers.length - 1) * PANE_GAP + GAP;
      } else if (m.type === "deck" || m.type === "redacted") {
        const n = m.type === "deck" ? m.shots.length : m.cards.length;
        for (let k = 0; k < n; k++) {
          const s = m.type === "deck" ? m.shots[k] : null;
          const card = makeCard(s?.aspect || 1.6);
          card.position.set(0, 0, z - k * SPACING); scene.add(card);
          const it = { card, z: z - k * SPACING, k, src: s?.src, side: k % 2 ? -1 : 1 };
          card.userData.screen.userData.pick = { type: "shot", scene: si, step: k };
          pickables.push(card.userData.screen);
          deck.items.push(it);
          keys.push({ scene: si, step: k, z: null, it });
        }
        z -= (n - 1) * SPACING + GAP;
      } else if (m.type === "contact") {
        keys.push({ scene: si, step: 0, z: z + 4 }); deck.wallZ = z - 24;
      }
      decks.push(deck);
    });
    // hero cloud and closing wall reuse the first screens of every deck
    const firsts = decks.filter((d) => d.type === "deck" && d.items.length);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cloudN = firsts.length ? (mobile ? 12 : 22) : 0;
    for (let i = 0; i < cloudN; i++) {
      const d = firsts[i % firsts.length];
      const shot = d.meta.shots[Math.min(d.meta.shots.length - 1, Math.floor(i / firsts.length))];
      const card = makeCard(shot.aspect || 1.6, { small: true });
      // the nearest screens keep to the stage side so the headline stays clear; x is mirrored for RTL at render time
      const nearOnes = i < cloudN * .45, side = nearOnes ? 1 : (i % 2 ? 1 : -1);
      const p = new THREE.Vector3(nearOnes ? -1.2 + rnd() * 10.5 : side * (2.4 + rnd() * 12), -2.6 + rnd() * 8.5, -5 - i * (78 / cloudN) - rnd() * 3);
      const ry = -Math.sign(p.x || 1) * (.1 + rnd() * .28);
      card.position.copy(p); card.rotation.set((rnd() - .5) * .16, ry, (rnd() - .5) * .06); card.userData.ry = ry;
      card.userData.screen.userData.pick = { type: "goto", scene: d.si };
      pickables.push(card.userData.screen); scene.add(card);
      floaters.push({ card, p, src: shot.src, phase: rnd() * 6.28, kind: "cloud" });
    }
    const contact = decks.find((d) => d.type === "contact");
    if (contact && firsts.length) {
      const cols = narrow ? 2 : 3, list = firsts.slice(0, narrow ? 6 : 12);
      const rows = Math.ceil(list.length / cols);
      list.forEach((d, i) => {
        const shot = d.meta.shots[0]; const card = makeCard(shot.aspect || 1.6, { small: true });
        const c = i % cols, r = Math.floor(i / cols);
        const x = (c - (cols - 1) / 2) * 6.2, y = ((rows - 1) / 2 - r) * 4.1 + .4;
        const p = new THREE.Vector3(x, y, contact.wallZ - Math.abs(x) * .18);
        card.position.copy(p); card.rotation.y = -x * .028; card.userData.ry = -x * .028;
        card.userData.screen.userData.pick = { type: "goto", scene: d.si };
        pickables.push(card.userData.screen); scene.add(card);
        floaters.push({ card, p, src: shot.src, phase: i, kind: "wall" });
      });
    }
    setLang(lang);
    placeKeys();
    // the cloud's screens load up front: they are the first thing seen
    return Promise.all(floaters.filter((f) => f.kind === "cloud").map((f) => tex(f.src).then((t) => { if (t) setScreen(f.card, t); })));
  }

  function setLang(lang) {
    const dir = lang === "ar" ? "rtl" : "ltr";
    decks.forEach((d) => {
      if (d.type === "layers") d.items.forEach((it, k) => { it.label.material.map?.dispose(); it.label.material.map = paneTexture(d.meta.layers[k][lang], "#" + d.accent.getHexString()); it.label.material.needsUpdate = true; });
      if (d.type === "redacted") d.items.forEach((it, k) => {
        const c = d.meta.cards[k][lang];
        it.card.userData.screen.material.map?.dispose();
        setScreen(it.card, redactedTexture(c.title, c.chips, dir));
      });
    });
  }
  function placeKeys() { keys.forEach((k) => { if (k.it) k.z = k.it.z + d0; }); }

  function ensureLoaded(si) {
    const d = decks[si]; if (!d || d.state !== "idle") return;
    d.state = "loaded";
    if (d.type === "contact") floaters.filter((f) => f.kind === "wall").forEach((f) => tex(f.src).then((t) => { if (t) setScreen(f.card, t); }));
    if (d.type !== "deck") return;
    d.items.forEach((it, k) => tex(it.src).then((t) => {
      if (!t) return;
      setScreen(it.card, t);
      if (k === 0 && d.auto) { const a = accentOf(t.userData.img); if (a) d.accent.copy(a); }
    }));
  }

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    narrow = W < 980;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.fov = narrow ? 46 : 40;
    const unit = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));   // visible height at distance 1
    d0 = Math.max(10, 8.84 / ((narrow ? .9 : .53) * unit * camera.aspect)); // a full-width card fits its share of the stage
    if (narrow) d0 = Math.max(d0, 5.6 / (.4 * unit));
    placeKeys(); applyOffset();
  }
  function applyOffset() {
    if (narrow) camera.setViewOffset(W, H, 0, H * .23, W, H);
    else camera.setViewOffset(W, H, (rtl ? 1 : -1) * W * .2, 0, W, H);
    camera.updateProjectionMatrix();
  }

  let f = 0, ft = 0, snap = true, time = 0, last = performance.now(), running = true, camZ = 8;
  const pointer = new THREE.Vector2(), ptr = new THREE.Vector2();
  const ray = new THREE.Raycaster();

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    if (!reduce) time += dt;
    f = reduce || snap ? ft : f + (ft - f) * (1 - Math.exp(-5.5 * dt)); snap = false;
    if (Math.abs(ft - f) < .0005) f = ft;
    const i = clamp(Math.floor(f), 0, keys.length - 1), j = Math.min(keys.length - 1, i + 1), t = ease(clamp(f - i, 0, 1));
    camZ = lerp(keys[i].z, keys[j].z, t);
    pointer.lerp(ptr, reduce ? 1 : .06);
    camera.position.set(pointer.x * .7, .25 - pointer.y * .4, camZ);
    camera.rotation.set(0, 0, 0);
    applyOffset();
    const si = keys[Math.round(f)].scene;
    ensureLoaded(si - 1); ensureLoaded(si); ensureLoaded(si + 1); ensureLoaded(si + 2);
    // the accent follows the scene the camera is in and blends across the gap between two scenes
    accentTo.copy(decks[keys[i].scene].accent).lerp(decks[keys[j].scene].accent, keys[i].scene === keys[j].scene ? 0 : t);
    accentNow.lerp(accentTo, reduce ? 1 : .08);
    glow.material.color.copy(accentNow); glow2.material.color.copy(accentNow);
    const side = narrow ? 0 : (rtl ? -1 : 1);
    glow.position.set(side * 22, 8, camZ - 104); glow2.position.set(side * -34, -12, camZ - 100);
    onAccent(accentNow);
    sun.position.set(-14, 34, camZ + 6); sun.target.position.set(0, -4, camZ - 22); sun.target.updateMatrixWorld();

    decks.forEach((d) => d.items.forEach((it) => {
      const dist = camZ - it.z;
      if (dist < -4 || dist > 110) { it.card.visible = false; if (!it.pane) it.card.userData.fade = 0; return; }
      if (it.pane) {
        it.card.visible = true;
        const a = sstep(1.2, 6, dist) * (1 - sstep(60, 96, dist));
        it.sheet.material.opacity = .1 * a; it.edge.material.opacity = .75 * a; it.label.material.opacity = a * (1 - sstep(14, 21, dist));
        it.card.position.y = Math.sin(time * .5 + it.k) * .08;
        return;
      }
      // Waiting screens stand behind the one on stage as a rising staircase; each steps down and forward in turn.
      const rank = Math.max(0, (dist - d0) / SPACING), r = rank < 1 ? rank * rank * (3 - 2 * rank) : rank;
      const out = dist < d0 ? clamp((d0 - dist) / 4.6, 0, 1) : 0;
      const bob = Math.sin(time * .6 + it.k * 1.7) * .05;
      const mir = rtl ? -1 : 1;
      it.card.position.set(mir * (narrow ? .25 : 1.5) * r * (1 + .2 * it.side), (narrow ? 2.6 : 2.6) * r + bob + out * out * 7.5, it.z);
      it.card.rotation.set(-out * .5 - Math.min(r, 3) * .03, narrow ? 0 : mir * (-.1 + Math.min(r, 3) * .035), 0);
      setFade(it.card, (1 - sstep(.4, 1, out)) * (1 - sstep(7.5, 10, rank)));
    }));
    floaters.forEach((fl) => {
      const dist = camZ - fl.p.z;
      if (dist < -2 || dist > 110) { fl.card.visible = false; fl.card.userData.fade = 0; return; }
      fl.card.position.y = fl.p.y + Math.sin(time * .5 + fl.phase) * .22;
      fl.card.position.x = fl.p.x * (rtl ? -1 : 1); fl.card.rotation.y = fl.card.userData.ry * (rtl ? -1 : 1);
      setFade(fl.card, fl.kind === "wall" ? 1 : sstep(1.5, 7, dist));
    });
    renderer.render(scene, camera);
  }

  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(pickables.filter((o) => o.parent.visible && o.parent.userData.fade > .5), false)[0];
    if (!hit) return null;
    const p = hit.object.userData.pick;
    if (p.type === "shot") { const k = keys[Math.round(f)]; if (k.scene !== p.scene || k.step !== p.step) return null; }
    return p;
  }

  return {
    keys, build, setLang, resize, pick,
    setProgress(v, jump) { ft = clamp(v, 0, keys.length - 1); if (jump) snap = true; },
    setPointer(x, y) { ptr.set(x, y); },
    setRTL(v) { rtl = v; applyOffset(); },
    onAccent(fn) { onAccent = fn; },
    start() { resize(); last = performance.now(); requestAnimationFrame(frame); },
    pause() { running = false; },
    resume() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
  };
}
