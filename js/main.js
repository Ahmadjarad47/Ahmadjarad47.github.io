import { ui, scenes as allScenes } from "./content.js";
import { shots } from "./shots.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const story = $("#story"), rail = $("#rail"), langBtn = $("#lang"), loader = $("#loader");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]still\b/.test(location.search); // ?still = QA snapshots
const coarse = matchMedia("(pointer: coarse)").matches;
const mobile = coarse || innerWidth < 760;

// A deck only exists if its screens were captured.
// "list" is every screen of the project (the lightbox shows them all); the scroll walks through the first "max".
// A deck fed by two folders (live site + local app) leads with "mix" screens of the first, then the second.
const gather = (s) => {
  const src = [].concat(s.shots).map((k) => shots[k] || []);
  let list = src.length > 1 && src[1].length ? [...src[0].slice(0, s.mix || 2), ...src[1], ...src[0].slice(s.mix || 2)] : src[0];
  if (s.skip) list = list.filter((x) => !s.skip.includes(parseInt(x.src.split("/").pop(), 10)));
  // "pick": file-number prefixes to lead the scroll with, in this order (e.g. [1, 2, 4]); the rest follow in the lightbox
  if (s.pick) { const no = (x) => parseInt(x.src.split("/").pop(), 10); const first = s.pick.map((p) => list.find((x) => no(x) === p)).filter(Boolean); list = [...first, ...list.filter((x) => !first.includes(x))]; }
  return list;
};
const scenes = allScenes
  .map((s) => (s.type === "deck" ? { ...s, list: gather(s) } : s))
  .filter((s) => s.type !== "deck" || s.list.length);
const stepsOf = (s) => (s.type === "deck" ? Math.min(s.max || 6, s.list.length) : s.type === "layers" ? s.en.layers.length : s.type === "redacted" ? s.en.cards.length : 1);

let lang = "en";
try { lang = localStorage.getItem("aj-lang") || (navigator.language?.startsWith("ar") ? "ar" : "en"); } catch { /* storage may be blocked */ }
let world = null, keyY = [], active = { scene: -1, step: -1 };

/* ---------- render ---------- */
const beat = (html, tag = "div", cls = "") => `<${tag} class="beat ${cls}">${html}</${tag}>`;
const statsHtml = (list) => `<div class="stats beat more">${list.map(([b, s]) => `<div><b><bdi>${esc(b)}</bdi></b><span>${esc(s)}</span></div>`).join("")}</div>`;
const ticks = (n) => `<div class="ticks" aria-hidden="true">${"<i></i>".repeat(n)}</div>`;

function sceneHtml(s, i) {
  const t = s[lang], u = ui[lang], n = stepsOf(s);
  const open = `<section class="scene ${s.type}" id="${s.id}" data-i="${i}" style="--steps:${n}"><div class="frame"><div class="panel">`;
  const close = `</div></div></section>`;
  if (s.type === "hero") return open + `
    <p class="eyebrow beat">${esc(t.eyebrow)}</p>
    <h1 class="beat">${esc(t.title)}</h1>
    <p class="lead beat">${esc(t.lead)}</p>
    <div class="btns beat"><a class="btn main" href="#${scenes[2]?.id || "contact"}">${esc(t.cta)}</a><a class="btn" href="https://github.com/Ahmadjarad47/Ahmadjarad47/raw/main/docs/Ahmad_Jarad_CV.pdf" target="_blank" rel="noopener">${esc(t.cv)}</a></div>
    <div class="facts beat">${t.facts.map(([b, x]) => `<div><b><bdi>${esc(b)}</bdi></b><span>${esc(x)}</span></div>`).join("")}</div>
    <p class="hint beat">${esc(u.scrollHint)}</p>` + close;
  if (s.type === "layers") return open + `
    <p class="eyebrow beat">${esc(t.eyebrow)}</p>
    <h2 class="beat long">${esc(t.title)}</h2>
    <p class="body beat" style="margin-top:14px">${esc(t.body)}</p>
    <ol class="layers beat">${t.layers.map(([b, x]) => `<li><b><bdi>${esc(b)}</bdi></b><span>${esc(x)}</span></li>`).join("")}</ol>` + close;
  if (s.type === "deck") return open + `
    <p class="eyebrow beat">${esc(t.eyebrow)}</p>
    <h2 class="beat">${esc(t.title)}</h2>
    <p class="sub beat">${esc(t.sub)}</p>
    <p class="body beat more">${esc(t.body)}</p>
    ${statsHtml(t.stats)}
    <div class="links beat more">${(s.links || []).map(([x, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(x)} ↗</a>`).join("")}${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(u.visit)} ${esc(s.url.replace("https://", ""))} ↗</a>` : ""}</div>
    <div class="cap beat">
      ${ticks(n)}
      <span class="count"></span>
      <ol class="caps">${s.list.slice(0, n).map((sh) => `<li>${esc(sh[lang] || sh.en)}</li>`).join("")}</ol>
      <div class="cap-row"><button type="button" class="enlarge">${esc(u.enlarge.replace("{n}", s.list.length))}</button><span class="note">${esc(u[s.note] || "")}</span></div>
      <div class="fallback">${s.list.map((sh) => `<img loading="lazy" src="${esc(sh.src)}" alt="${esc(sh[lang] || sh.en)}" width="${sh.w}" height="${sh.h}">`).join("")}</div>
    </div>` + close;
  if (s.type === "redacted") return open + `
    <p class="eyebrow beat">${esc(t.eyebrow)}</p>
    <h2 class="beat long">${esc(t.title)}</h2>
    <p class="body beat more" style="margin-top:14px">${esc(t.body)}</p>
    <div class="cap beat">
      ${ticks(n)}
      <ol class="caps">${t.cards.map(([a, b, chips]) => `<li>${esc(a)}<p>${esc(b)}</p><small>${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</small></li>`).join("")}</ol>
    </div>` + close;
  return open + `
    <p class="eyebrow beat">${esc(t.eyebrow)}</p>
    <h2 class="beat long">${esc(t.title)}</h2>
    <p class="lead beat">${esc(t.body)}</p>
    <div class="mail beat"><code id="mail">${esc(t.email)}</code><button type="button" class="enlarge" id="copy">${esc(u.copy)}</button></div>
    <div class="links beat">${t.links.map(([x, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(x)} ↗</a>`).join("")}</div>
    <p class="foot beat">${esc(t.foot)}</p>` + close;
}

function render() {
  const u = ui[lang];
  document.documentElement.lang = u.lang; document.documentElement.dir = u.dir;
  langBtn.textContent = u.langSwitch; langBtn.lang = lang === "en" ? "ar" : "en";
  $$("[data-t]").forEach((el) => { el.textContent = u[el.dataset.t]; });
  story.innerHTML = scenes.map(sceneHtml).join("");
  const groups = [...new Set(scenes.map((s) => s.group))];
  rail.innerHTML = groups.map((g) => `<li><a href="#${scenes.find((s) => s.group === g).id}" data-g="${g}">${esc(u.nav[g])}</a></li>`).join("");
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
