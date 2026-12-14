import { ui } from "./content.js";
import { scenes, stepsOf, esc, storyHtml, railHtml } from "./render.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const story = $("#story"), rail = $("#rail"), langBtn = $("#lang"), loader = $("#loader");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]still\b/.test(location.search); // ?still = QA snapshots
const coarse = matchMedia("(pointer: coarse)").matches;
const mobile = coarse || innerWidth < 760;

// the Arabic page (/ar/) and the English page set their own language; elsewhere remember the visitor's choice
const pageLang = document.documentElement.dataset.pageLang;
let lang = pageLang || "en";
if (!pageLang) { try { lang = localStorage.getItem("aj-lang") || (navigator.language?.startsWith("ar") ? "ar" : "en"); } catch { /* storage may be blocked */ } }
let world = null, keyY = [], active = { scene: -1, step: -1 };

function render() {
  const u = ui[lang];
  document.documentElement.lang = u.lang; document.documentElement.dir = u.dir;
  langBtn.textContent = u.langSwitch; langBtn.lang = lang === "en" ? "ar" : "en";
  $$("[data-t]").forEach((el) => { el.textContent = u[el.dataset.t]; });
  story.innerHTML = storyHtml(lang);
  rail.innerHTML = railHtml(lang);
  $("#lb-close").setAttribute("aria-label", u.close); $("#lb-prev").setAttribute("aria-label", u.prev); $("#lb-next").setAttribute("aria-label", u.next);
  $$(".scene.deck .enlarge").forEach((b) => b.addEventListener("click", () => { const i = +b.closest(".scene").dataset.i; openLightbox(i, active.scene === i ? active.step : 0); }));
  $("#copy")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText($("#mail").textContent); b.textContent = u.copied; }
    catch { const r = document.createRange(); r.selectNodeContents($("#mail")); getSelection().removeAllRanges(); getSelection().addRange(r); }
    setTimeout(() => { b.textContent = u.copy; }, 1800);
  });
  active = { scene: -1, step: -1 };
  measure(); onScroll(true);
}

/* ---------- scroll → camera stops ---------- */
function measure() {
  keyY = [];
  const vh = innerHeight;
  $$(".scene").forEach((el, i) => {
    const n = stepsOf(scenes[i]), top = el.offsetTop, h = el.offsetHeight;
    for (let j = 0; j < n; j++) keyY.push({ y: top + (n > 1 ? (j * (h - vh)) / (n - 1) : 0), scene: i, step: j });
  });
}
function progressAt(y) {
  if (y <= keyY[0].y) return 0;
  for (let k = 0; k < keyY.length - 1; k++) if (y <= keyY[k + 1].y) return k + (y - keyY[k].y) / Math.max(1, keyY[k + 1].y - keyY[k].y);
  return keyY.length - 1;
}
function onScroll(jump) {
  if (!keyY.length) return;
  const f = progressAt(scrollY);
  world?.setProgress(f, jump === true);
  const k = keyY[Math.round(f)];
  if (k.scene !== active.scene || k.step !== active.step) activate(k.scene, k.step);
  // reveal copy slightly before a scene becomes the active one
  const ahead = keyY[Math.min(keyY.length - 1, Math.round(f + .35))].scene;
  $$(".scene").forEach((el, i) => { if (i <= ahead) el.setAttribute("data-on", ""); });
  $("#progress").style.width = (100 * scrollY) / Math.max(1, document.documentElement.scrollHeight - innerHeight) + "%";
}
function activate(si, step) {
  active = { scene: si, step };
  const s = scenes[si], el = $$(".scene")[si], u = ui[lang];
  el.dataset.step = step;
  $$(".caps li", el).forEach((li, k) => li.classList.toggle("on", k === step));
  $$(".ticks i", el).forEach((t, k) => t.classList.toggle("on", k <= step));
  $$(".layers li", el).forEach((li, k) => li.classList.toggle("on", k <= step));
  const count = $(".count", el); if (count) count.textContent = `${u.screen} ${step + 1} ${u.of} ${stepsOf(s)}`;
  $$("a", rail).forEach((a) => a.setAttribute("aria-current", String(a.dataset.g === s.group)));
}
function goTo(si, step = 0) {
  const k = keyY.find((x) => x.scene === si && x.step === step); if (k) scrollTo({ top: k.y + 1, behavior: reduce ? "auto" : "smooth" });
}

/* ---------- lightbox ---------- */
const lb = $("#lightbox"); let lbAt = null, lbFocus = null;
function openLightbox(si, step) {
  const s = scenes[si]; if (s?.type !== "deck") return;
  if (lb.hidden) lbFocus = document.activeElement;
  lbAt = { si, step: (step + s.list.length) % s.list.length };
  const sh = s.list[lbAt.step];
  $("#lb-img").src = sh.src; $("#lb-img").alt = sh[lang] || sh.en;
  $("#lb-count").textContent = `${s[lang].title} · ${lbAt.step + 1} / ${s.list.length}`;
  $("#lb-cap").textContent = sh[lang] || sh.en;
  lb.hidden = false; document.body.style.overflow = "hidden"; world?.pause(); $("#lb-close").focus();
}
function closeLightbox() { lb.hidden = true; document.body.style.overflow = ""; world?.resume(); lbFocus?.focus?.(); }
$("#lb-close").addEventListener("click", closeLightbox);
$("#lb-prev").addEventListener("click", () => openLightbox(lbAt.si, lbAt.step - 1));
$("#lb-next").addEventListener("click", () => openLightbox(lbAt.si, lbAt.step + 1));
lb.addEventListener("click", (e) => { if (e.target === lb) closeLightbox(); });
addEventListener("keydown", (e) => {
  if (lb.hidden) return;
  const rtl = document.documentElement.dir === "rtl";
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowRight") openLightbox(lbAt.si, lbAt.step + (rtl ? -1 : 1));
  if (e.key === "ArrowLeft") openLightbox(lbAt.si, lbAt.step + (rtl ? 1 : -1));
});

/* ---------- boot ---------- */
function webglOK() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }
const done = () => loader.classList.add("done");

async function boot() {
  render();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { world?.resize(); measure(); onScroll(true); }, { passive: true });
  addEventListener("hashchange", () => onScroll(true));
  langBtn.addEventListener("click", () => {
    const keep = { ...active };
    lang = lang === "en" ? "ar" : "en";
    try { localStorage.setItem("aj-lang", lang); } catch { /* ignore */ }
    render(); world?.setLang(lang); world?.setRTL(ui[lang].dir === "rtl");
    const k = keyY.find((x) => x.scene === keep.scene && x.step === keep.step); if (k) scrollTo(0, k.y + 1);
    onScroll(true);
  });
  if (!webglOK()) { document.documentElement.classList.add("no-webgl"); return done(); }
  try {
    const { createWorld } = await import("./world.js");
    await Promise.race([Promise.all([document.fonts.load('700 80px Alexandria', "Spec مجال"), document.fonts.ready]), new Promise((r) => setTimeout(r, 2500))]);
    world = createWorld($("#world"), { mobile, reduce });
    world.setRTL(ui[lang].dir === "rtl");
    const meta = scenes.map((s) => ({
      id: s.id, type: s.type, accent: s.accent, title: s.type === "redacted" ? { en: "Classified", ar: "سرّي" } : s.en.title ? { en: s.en.title, ar: s.ar.title } : null,
      shots: s.type === "deck" ? s.list.slice(0, stepsOf(s)) : null,
      layers: s.type === "layers" ? s.en.layers.map((l, k) => ({ en: l[0], ar: s.ar.layers[k][0] })) : null,
      cards: s.type === "redacted" ? s.en.cards.map((c, k) => ({ en: { title: c[0], chips: c[2] }, ar: { title: s.ar.cards[k][0], chips: s.ar.cards[k][2] } })) : null,
    }));
    const ready = world.build(meta, lang);
    let last = "";
    // text accent: the project colour, lifted so it reads on the dark ground
    const hsl = {}, lit = c0 => { c0.getHSL(hsl); return "#" + c0.clone().setHSL(hsl.h, Math.min(hsl.s, .8), Math.max(hsl.l, .66)).getHexString(); };
    world.onAccent((c) => { const hex = lit(c); if (hex !== last) { last = hex; document.documentElement.style.setProperty("--accent", hex); } });
    world.start(); onScroll(true);
    $("#loader .bar i").style.width = "60%";
    await Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]);
    $("#loader .bar i").style.width = "100%";
    document.addEventListener("visibilitychange", () => (document.hidden ? world.pause() : lb.hidden && world.resume()));
    // a lost GPU context usually comes back; fall back to the plain gallery only if it does not
    let lostTimer = 0;
    $("#world").addEventListener("webglcontextlost", (e) => { e.preventDefault(); world.pause(); lostTimer = setTimeout(() => document.documentElement.classList.add("no-webgl"), 5000); });
    $("#world").addEventListener("webglcontextrestored", () => { clearTimeout(lostTimer); document.documentElement.classList.remove("no-webgl"); world.resume(); });
    if (!coarse) addEventListener("pointermove", (e) => {
      world.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      const hit = !e.target.closest("a,button,.panel,.top") && world.pick(e.clientX, e.clientY, true); document.body.style.cursor = hit ? (hit.type === "shot" ? "zoom-in" : "pointer") : "";
    }, { passive: true });
    addEventListener("click", (e) => {
      if (!lb.hidden || e.target.closest("a,button,.panel,.top,.lightbox")) return;
      const p = world.pick(e.clientX, e.clientY); if (!p) return;
      if (p.type === "shot") openLightbox(p.si, p.step); else if (p.type === "step") goTo(p.si, p.step); else goTo(p.si, 0);
    });
  } catch (err) {
    console.error(err); document.documentElement.classList.add("no-webgl");
  }
  done();
}
boot();
