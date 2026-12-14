// v3: a dark gallery. Each project is a carousel of real screens in device frames, standing on a glossy floor
// and lit in the project's own colour. The camera moves forward through the hall; scrolling inside a project
// turns its carousel one screen at a time. Textures are loaded and released around the camera to stay light.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const BG = 0x07080b, FLOOR_Y = -4.3;
const R = 14, STEP = 0.46;          // carousel radius and angle between screens
const GAP = 46, PANE_GAP = 10;      // distance between projects, between method panes
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (t) => t * t * (3 - 2 * t);

/* ---------- drawn textures ---------- */
function canvasTex(w, h, draw) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const glowTex = () => canvasTex(256, 256, (g) => {
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.35, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
});
const haloTex = () => canvasTex(512, 320, (g, w, h) => {      // soft rectangle glow behind a screen
  g.filter = "blur(34px)"; g.fillStyle = "#fff"; g.fillRect(70, 60, w - 140, h - 120);
});
const gridTex = () => {
  const t = canvasTex(512, 512, (g, w) => {
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 1); g.lineTo(w, 1); g.moveTo(1, 0); g.lineTo(1, w); g.stroke();
    g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(0, 0, 5, 5);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function titleTexture(text, dir) {
  return canvasTex(2048, 512, (g, w, h) => {
    g.direction = dir; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${text.length > 14 ? 190 : 260}px Alexandria, "IBM Plex Sans Arabic", sans-serif`;
    const grd = g.createLinearGradient(0, 80, 0, h - 60);
    grd.addColorStop(0, "rgba(255,255,255,.95)"); grd.addColorStop(1, "rgba(255,255,255,.05)");
    g.fillStyle = grd; g.fillText(text, w / 2, h / 2 + 10);
  });
}
function paneTexture(word, sub) {
  return canvasTex(1280, 800, (g, w, h) => {
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    g.font = `700 ${Math.min(180, 1250 / Math.max(4, word.length))}px Alexandria, "IBM Plex Sans Arabic", sans-serif`;
    g.fillText(word, w / 2, h / 2 - 30);
    g.globalAlpha = .55; g.font = `500 44px "IBM Plex Sans Arabic", "IBM Plex Sans", sans-serif`; g.fillText(sub, w / 2, h / 2 + 120);
  });
}
function redactedTexture(title, chips, dir) {
  return canvasTex(1440, 900, (g, w, h) => {
    g.fillStyle = "#14161c"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d2029"; rr(g, 40, 40, 250, h - 80, 20); g.fill();
    for (let i = 0; i < 8; i++) { g.fillStyle = "#2a2e3a"; rr(g, 68, 86 + i * 64, 170 - (i % 3) * 30, 18, 9); g.fill(); }
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      g.fillStyle = "#1d2029"; rr(g, 330 + c * 360, 40 + r * 280, 330, 250, 20); g.fill();
      g.fillStyle = "#2a2e3a"; rr(g, 356 + c * 360, 74 + r * 280, 170, 18, 9); g.fill(); rr(g, 356 + c * 360, 112 + r * 280, 260, 70, 12); g.fill();
    }
    g.save(); g.globalAlpha = .55; g.strokeStyle = "#0a0b0f"; g.lineWidth = 18;
    for (let x = -h; x < w; x += 52) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
    g.restore();
    g.fillStyle = "rgba(10,11,15,.92)"; rr(g, 330, 600, 1060, 240, 24); g.fill();
    g.direction = dir; g.textBaseline = "middle"; g.textAlign = dir === "rtl" ? "right" : "left";
    const x0 = dir === "rtl" ? 1360 : 362;
    g.fillStyle = "#f2f3f5"; g.font = `600 42px Alexandria, "IBM Plex Sans Arabic", sans-serif`; g.fillText(title, x0, 662);
    g.font = `500 30px "IBM Plex Sans Arabic", "IBM Plex Sans", sans-serif`;
    let x = x0; chips.forEach((c) => {
      const tw = g.measureText(c).width + 46; const left = dir === "rtl" ? x - tw : x;
      g.fillStyle = "#e9c46a"; rr(g, left, 730, tw, 62, 31); g.fill();
      g.fillStyle = "#111"; g.textAlign = "center"; g.fillText(c, left + tw / 2, 763);
      g.textAlign = dir === "rtl" ? "right" : "left"; x += (dir === "rtl" ? -1 : 1) * (tw + 16);
    });
  });
}

/* ---------- device frames ---------- */
const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b2e35, metalness: .75, roughness: .32 });
const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, metalness: .2, roughness: .6 });
const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a3e46, metalness: .8, roughness: .28 });
const placeholderMat = new THREE.MeshBasicMaterial({ color: 0x171a21, toneMapped: false });

/** A laptop for wide screens, a phone for tall ones. Returns a group whose screen faces +z. */
function makeDevice(aspect, small = false) {
  const g = new THREE.Group();
  const tall = aspect < .85;
  let h = tall ? 6.4 : 5.4, w = h * aspect;
  if (w > 8.8) { w = 8.8; h = w / aspect; }
  if (small) { w *= .55; h *= .55; }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), placeholderMat.clone());
  if (tall) {
    const body = new THREE.Mesh(new RoundedBoxGeometry(w + .36, h + .5, .22, 4, .16), frameMat);
    body.position.z = -.12; screen.position.z = .002;
    g.add(body, screen);
  } else {
    const lid = new THREE.Group();
    const shell = new THREE.Mesh(new RoundedBoxGeometry(w + .5, h + .52, .12, 3, .08), frameMat);
    shell.position.set(0, .05, -.07);
    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(w + .32, h + .38), bezelMat);
    bezel.position.set(0, .04, -.005);
    lid.add(shell, bezel, screen);
    lid.rotation.x = -.08;
    const base = new THREE.Mesh(new RoundedBoxGeometry(w * 1.1, .16, h * .62, 3, .06), baseMat);
    base.position.set(0, -h / 2 - .32, h * .31 - .1);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w * .18, .03, .06), bezelMat);
    lip.position.set(0, -h / 2 - .24, h * .62 - .12);
    g.add(lid, base, lip);
  }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, h * 1.75), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.z = -.4; halo.renderOrder = -1; g.add(halo);
  g.userData = { w, h, screen, halo, key: null, dim: 1 };
  return g;
}

/* ---------- world ---------- */
export function createWorld(canvas, { mobile, reduce }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, mobile ? .014 : .011);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();
  scene.environmentIntensity = .55;
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 700);
  scene.add(camera);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-6, 14, 10); scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x9aa6c0, 0x050506, .55));

  // sky: a dark dome tinted by the current project
  const skyU = { uTop: { value: new THREE.Color(0x0b0d13) }, uBottom: { value: new THREE.Color(BG) }, uTint: { value: new THREE.Color(0x2f5bff) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uTint; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+.25,0.,1.); vec3 c = mix(uBottom, uTop, h); c += uTint * .07 * smoothstep(.75, -.1, abs(vP.y-.08)) * smoothstep(-1.,.2,-vP.z); gl_FragColor = vec4(c,1.); }",
  }));
  scene.add(sky);

  // floor: mirror + dark gloss + fine grid
  const floorLen = 4000;
  let mirror = null;
  if (!mobile) {
    mirror = new Reflector(new THREE.PlaneGeometry(260, floorLen), { textureWidth: 1024, textureHeight: 1024, color: 0x8a8f99, clipBias: .003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, FLOOR_Y, -floorLen / 2 + 60); scene.add(mirror);
  }
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(260, floorLen), new THREE.MeshBasicMaterial({ color: BG, transparent: !mobile, opacity: mobile ? 1 : .8 }));
  gloss.rotation.x = -Math.PI / 2; gloss.position.set(0, FLOOR_Y + .01, -floorLen / 2 + 60); scene.add(gloss);
  const gt = gridTex(); gt.repeat.set(260 / 4, floorLen / 4);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(260, floorLen), new THREE.MeshBasicMaterial({ map: gt, color: 0x5b6478, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false }));
  grid.rotation.x = -Math.PI / 2; grid.position.set(0, FLOOR_Y + .02, -floorLen / 2 + 60); scene.add(grid);

  // dust
  const dustN = mobile ? 300 : 900, dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) dp.set([(Math.random() - .5) * 70, FLOOR_Y + Math.random() * 16, 20 - Math.random() * 1100], i * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: .07, map: glowTex(), color: 0xc9d2e6, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  const glowMap = glowTex(), haloMap = haloTex();

  let composer = null, bloom = null;
  if (!mobile) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .32, .6, .96);
    composer.addPass(bloom); composer.addPass(new OutputPass());
  }

  /* ---------- textures: loaded near the camera, released far away ---------- */
  const cache = new Map();   // key -> { p: Promise<Texture|null>, n: users, t }
  function load(src, width) {
    const k = src + "@" + width;
    let e = cache.get(k);
    if (!e) {
      e = { n: 0, t: null };
      e.p = fetch(src).then((r) => r.blob())
        .then((b) => createImageBitmap(b, { imageOrientation: "flipY", resizeWidth: width, resizeQuality: "high" }))
        .then((bmp) => { const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.needsUpdate = true; e.t = t; return t; })
        .catch(() => null);
      cache.set(k, e);
    }
    e.n++;
    return { k, p: e.p };
  }
  function release(k) {
    const e = cache.get(k); if (!e) return;
    if (--e.n <= 0) { e.p.then((t) => { if (cache.get(k) === e && e.n <= 0) { t?.dispose(); cache.delete(k); } }); }
  }
  function want(dev, src, width) {
    const u = dev.userData, k = src && width ? src + "@" + width : null;
    if (u.key === k) return;
    // a request that never reached the screen is dropped; what is on screen stays until its replacement arrives
    if (u.key && u.key !== u.shown) release(u.key);
    u.key = k;
    if (!k) {
      if (u.shown) { release(u.shown); u.shown = null; }
      u.screen.material.map = null; u.screen.material.color.setHex(0x171a21); u.screen.material.needsUpdate = true; return;
    }
    if (k === u.shown) return;
    load(src, width).p.then((t) => {
      if (u.key !== k || !t) return;
      u.screen.material.map = t; u.screen.material.color.setScalar(u.dim); u.screen.material.needsUpdate = true;
      if (u.shown && u.shown !== k) release(u.shown);
      u.shown = k;
    });
  }
  const FULL = mobile ? 1100 : 1800, THUMB = mobile ? 520 : 760;

  /* ---------- build ---------- */
  let rtl = false, narrow = mobile, W = 1, H = 1, d0 = 16;
  const stations = [], keys = [], floaters = [], pickables = [];
  const accentNow = new THREE.Color(0x2f5bff), accentTo = new THREE.Color();
  let onAccent = () => {};
  let lang = "en";

  function build(meta, language) {
    lang = language;
    let z = 0;
    meta.forEach((m, si) => {
      const st = { meta: m, si, type: m.type, accent: new THREE.Color(m.accent || "#2f5bff"), devices: [], first: keys.length };
      { const h = {}; st.accent.getHSL(h); st.accent.setHSL(h.h, Math.max(h.s, .55), Math.max(h.l, .5)); }   // bright enough to light the room
      if (m.type === "hero") {
        st.z = 8; keys.push({ si, step: 0, z: 9, y: .6 }); z = -96;
      } else if (m.type === "layers") {
        st.panes = m.layers.map((l, k) => {
          const g = new THREE.Group(), pz = z - k * PANE_GAP;
          const slab = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, .08), new THREE.MeshPhysicalMaterial({ color: 0x9fb4ff, metalness: 0, roughness: .08, transparent: true, opacity: .1, clearcoat: 1, depthWrite: false }));
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(10, 6.2, .08)), new THREE.LineBasicMaterial({ color: 0xb8c6ff, transparent: true, opacity: .8, toneMapped: false }));
          const label = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
          label.position.z = .06; g.add(slab, edge, label); g.position.set(0, .6, pz); scene.add(g);
          keys.push({ si, step: k, z: pz + 12, y: .7 });
          return { g, slab, edge, label, z: pz, k };
        });
        st.z = z; z -= (m.layers.length - 1) * PANE_GAP + GAP + 8;
      } else if (m.type === "deck" || m.type === "redacted") {
        const n = m.type === "deck" ? m.shots.length : m.cards.length;
        st.z = z; st.center = new THREE.Vector3(0, 0, z - R);
        st.group = new THREE.Group(); st.group.position.copy(st.center); scene.add(st.group);
        for (let k = 0; k < n; k++) {
          const shot = m.type === "deck" ? m.shots[k] : null;
          const dev = makeDevice(shot?.aspect || 1.6);
          const piv = new THREE.Group(); piv.add(dev); dev.position.z = R; st.group.add(piv);
          dev.userData.halo.material.map = haloMap; dev.userData.halo.material.color.copy(st.accent);
          dev.userData.screen.userData.pick = { type: "shot", si, step: k };
          pickables.push(dev.userData.screen);
          st.devices.push({ dev, piv, k, src: shot?.src });
          keys.push({ si, step: k, z: null, y: 1.6 });
        }
        // the project's name, large, behind its screens
        st.title = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ transparent: true, opacity: .1, depthWrite: false, toneMapped: false, color: st.accent }));
        st.title.position.set(0, 7.4, z - R - 8); scene.add(st.title);
        st.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: st.accent, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        st.glow.scale.set(46, 26, 1); st.glow.position.set(0, 2, z - R - 10); scene.add(st.glow);
        st.n = n; z -= GAP;
      } else if (m.type === "contact") {
        st.z = z; keys.push({ si, step: 0, z: z + 6, y: .8 }); st.wallZ = z - 30;
      }
      stations.push(st);
    });

    // opening: a slow tunnel of screens the camera flies through
    const firsts = stations.filter((s) => s.type === "deck");
    const hN = firsts.length ? (mobile ? 14 : 22) : 0;
    for (let i = 0; i < hN; i++) {
      const s = firsts[i % firsts.length], sh = s.meta.shots[Math.floor(i / firsts.length) % s.meta.shots.length];
      const dev = makeDevice(sh.aspect || 1.6, true);
      const a = i * 2.39996, rad = 8.5 + (i % 3) * 1.6;   // golden-angle spiral around the flight path
      const p = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad * .62 + .6, -6 - i * (74 / hN));
      dev.position.copy(p); dev.lookAt(new THREE.Vector3(0, .6, p.z + 6));
      dev.userData.screen.userData.pick = { type: "goto", si: s.si };
      pickables.push(dev.userData.screen); scene.add(dev);
      floaters.push({ dev, p, src: sh.src, phase: i, kind: "tunnel", si: 0 });
    }
    // closing: a curved wall of every project
    const contact = stations.find((s) => s.type === "contact");
    if (contact && firsts.length) {
      const list = firsts.slice(0, 15), cols = narrow ? 3 : 5, rows = Math.ceil(list.length / cols);
      list.forEach((s, i) => {
        const sh = s.meta.shots[0], dev = makeDevice(sh.aspect || 1.6, true);
        const c = i % cols, r = Math.floor(i / cols), ang = (c - (cols - 1) / 2) * .19;
        const p = new THREE.Vector3(Math.sin(ang) * 30, ((rows - 1) / 2 - r) * 3.9 + 1.4, contact.wallZ + 30 - Math.cos(ang) * 30);
        dev.position.copy(p); dev.rotation.y = -ang;
        dev.userData.screen.userData.pick = { type: "goto", si: s.si };
        pickables.push(dev.userData.screen); scene.add(dev);
        floaters.push({ dev, p, src: sh.src, phase: i, kind: "wall", si: contact.si });
      });
    }
    setLang(language);
    resize();
    return Promise.all(floaters.filter((f) => f.kind === "tunnel").slice(0, 12).map((f) => { want(f.dev, f.src, THUMB); return cache.get(f.dev.userData.key)?.p; }));
  }

  function setLang(language) {
    lang = language;
    const dir = language === "ar" ? "rtl" : "ltr";
    stations.forEach((st) => {
      if (st.panes) st.panes.forEach((p, k) => { p.label.material.map?.dispose(); p.label.material.map = paneTexture(st.meta.layers[k][language], `0${k + 1}`); p.label.material.needsUpdate = true; });
      if (st.title) { st.title.material.map?.dispose(); st.title.material.map = titleTexture(st.meta.title?.[language] || "", dir); st.title.material.needsUpdate = true; }
      if (st.type === "redacted") st.devices.forEach((d, k) => {
        const c = st.meta.cards[k][language], t = redactedTexture(c.title, c.chips, dir);
        const u = d.dev.userData; if (u.key) release(u.key); if (u.shown && u.shown !== u.key) release(u.shown); u.key = u.shown = null;
        u.screen.material.map?.dispose?.(); u.screen.material.map = t; u.screen.material.color.setScalar(1); u.screen.material.needsUpdate = true; u.fixed = true;
      });
    });
  }

  function placeKeys() {
    stations.forEach((st) => { if (st.devices.length) for (let k = 0; k < st.n; k++) keys[st.first + k].z = st.z + d0; });
  }
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    narrow = W < 980;
    renderer.setSize(W, H, false); composer?.setSize(W, H); bloom?.resolution.set(W / 2, H / 2);
    camera.aspect = W / H; camera.fov = narrow ? 48 : 38;
    const unit = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    d0 = Math.max(13, 9.4 / ((narrow ? .92 : .43) * unit * camera.aspect));
    if (narrow) d0 = Math.max(d0, 7.2 / (.42 * unit));
    placeKeys(); applyOffset();
  }
  function applyOffset() {
    if (narrow) camera.setViewOffset(W, H, 0, H * .22, W, H);
    else camera.setViewOffset(W, H, (rtl ? 1 : -1) * W * .2, 0, W, H);
    camera.updateProjectionMatrix();
  }

  /* ---------- frame ---------- */
  let f = 0, ft = 0, snap = true, time = 0, last = performance.now(), running = true;
  const ptr = new THREE.Vector2(), pointer = new THREE.Vector2(), ray = new THREE.Raycaster();
  let hoverDev = null;

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    if (!reduce) time += dt;
    f = reduce || snap ? ft : f + (ft - f) * (1 - Math.exp(-5 * dt)); snap = false;
    if (Math.abs(ft - f) < .0005) f = ft;
    const i = clamp(Math.floor(f), 0, keys.length - 1), j = Math.min(keys.length - 1, i + 1), t = ease(clamp(f - i, 0, 1));
    const camZ = lerp(keys[i].z, keys[j].z, t), camY = lerp(keys[i].y, keys[j].y, t);
    // between two projects the camera rises a little, like stepping over a threshold
    const hop = keys[i].si !== keys[j].si ? Math.sin(t * Math.PI) * 1.6 : 0;
    pointer.lerp(ptr, reduce ? 1 : .05);
    camera.position.set(pointer.x * .8, camY + hop - pointer.y * .35, camZ);
    camera.rotation.set(-.02 - hop * .02, 0, 0);
    applyOffset();
    const cur = keys[Math.round(f)].si;

    // accent of the station in view
    const a = stations[keys[i].si].accent, b = stations[keys[j].si].accent;
    accentTo.copy(a).lerp(b, keys[i].si === keys[j].si ? 0 : t);
    accentNow.lerp(accentTo, reduce ? 1 : .07);
    skyU.uTint.value.copy(accentNow); onAccent(accentNow);
    key.position.set(-6, 14, camZ + 8); key.target.position.set(0, 0, camZ - 14); key.target.updateMatrixWorld();

    const dir = rtl ? -1 : 1;
    stations.forEach((st, si) => {
      const near = Math.abs(si - cur);
      if (st.panes) st.panes.forEach((p) => {
        const dist = camZ - p.z;
        p.g.visible = dist > -2 && dist < 120;
        const o = sstep(1.5, 7, dist) * (1 - sstep(70, 110, dist));
        p.slab.material.opacity = .1 * o; p.edge.material.opacity = .85 * o; p.label.material.opacity = o * (1 - sstep(16, 24, dist));
        p.g.rotation.y = Math.sin(time * .3 + p.k) * .04; p.g.position.y = .6 + Math.sin(time * .5 + p.k) * .08;
      });
      if (!st.devices.length) return;
      const vis = camZ - st.z > -30 && camZ - st.z < 150;
      st.group.visible = vis; st.title.visible = vis; st.glow.visible = vis;
      if (!vis) { if (near > 2) st.devices.forEach((d) => !d.dev.userData.fixed && want(d.dev, null)); return; }
      const rot = clamp(f - st.first, 0, st.n - 1);
      st.devices.forEach((d) => {
        const rel = d.k - rot;                                     // 0 = facing the camera
        d.piv.rotation.y = dir * rel * STEP;
        const fo = clamp(Math.abs(rel), 0, 3);
        d.dev.rotation.y = -dir * Math.sign(rel) * Math.min(fo, 1) * .18;   // side screens turn slightly toward the viewer
        d.dev.position.y = Math.sin(time * .6 + d.k) * .06 + (1 - Math.min(fo, 1)) * .25;
        const dim = 1 - .62 * Math.min(fo, 1.4) / 1.4;
        const u = d.dev.userData; u.dim = dim;
        if (u.screen.material.map) u.screen.material.color.setScalar(dim * (u.fixed ? .95 : .9));
        const hov = hoverDev === d.dev ? 1 : 0;
        u.hov = lerp(u.hov || 0, hov, .15);
        d.dev.scale.setScalar(1 + u.hov * .025);
        u.halo.material.opacity = (1 - Math.min(fo, 1)) * (.16 + u.hov * .12) * (near === 0 ? 1 : .5);
        d.dev.visible = fo < 2.6;
        if (!u.fixed) want(d.dev, d.src, near === 0 && fo < 1.6 ? FULL : near <= 2 ? THUMB : null);
      });
      st.title.material.opacity = .11 * (near === 0 ? 1 : .5);
      st.glow.material.opacity = .26 * (near === 0 ? 1 : .35);
    });
    floaters.forEach((fl) => {
      const dist = camZ - fl.p.z, show = dist > -3 && dist < 130;
      fl.dev.visible = show;
      if (fl.kind === "tunnel") {
        fl.dev.position.x = fl.p.x * (rtl ? -1 : 1) * (1 + sstep(8, -2, dist) * .6);
        fl.dev.position.y = fl.p.y + Math.sin(time * .5 + fl.phase) * .2;
        fl.dev.lookAt(0, .6, fl.p.z + 8);
        fl.dev.userData.halo.material.opacity = 0;
        want(fl.dev, fl.src, show && dist < 90 ? THUMB : null);
      } else {
        fl.dev.position.y = fl.p.y + Math.sin(time * .4 + fl.phase) * .12;
        want(fl.dev, fl.src, show && Math.abs(cur - fl.si) <= 1 ? THUMB : null);
      }
    });
    dust.position.y = (time * .12) % 1.5; dust.rotation.y = Math.sin(time * .03) * .02;
    if (composer) composer.render(); else renderer.render(scene, camera);
  }

  function pick(x, y, hoverOnly) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(pickables.filter((o) => o.parent?.visible !== false && o.parent?.parent?.visible !== false && o.material.map), false)[0];
    const k = keys[Math.round(f)];
    if (!hit) { hoverDev = null; return null; }
    const p = hit.object.userData.pick;
    if (p.type === "shot" && (k.si !== p.si || k.step !== p.step)) { hoverDev = null; return hoverOnly ? null : { type: "step", si: p.si, step: p.step }; }
    let o = hit.object; while (o && !o.userData?.halo) o = o.parent; hoverDev = o || null;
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
