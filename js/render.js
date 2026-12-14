// Pure rendering shared by the page script and the static build (no DOM access here).
import { ui, scenes as allScenes, captions } from "./content.js";
import { shots } from "./shots.js";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// A deck only exists if its screens were captured.
// "list" is every screen of the project (the lightbox shows them all); the scroll walks through the first "max".
// A deck fed by two folders (live site + local app) leads with "mix" screens of the first, then the second.
const gather = (s) => {
  const src = [].concat(s.shots).map((k) => shots[k] || []);
  let list = src.length > 1 && src[1].length ? [...src[0].slice(0, s.mix || 2), ...src[1], ...src[0].slice(s.mix || 2)] : src[0];
  if (s.skip) list = list.filter((x) => !s.skip.includes(parseInt(x.src.split("/").pop(), 10)));
  // "pick": file-number prefixes to lead the scroll with, in this order (e.g. [1, 2, 4]); the rest follow in the lightbox
  if (s.pick) { const no = (x) => parseInt(x.src.split("/").pop(), 10); const first = s.pick.map((p) => list.find((x) => no(x) === p)).filter(Boolean); list = [...first, ...list.filter((x) => !first.includes(x))]; }
  return list.map((x) => (captions[x.src] ? { ...x, ...captions[x.src] } : x));
};
export const scenes = allScenes
  .map((s) => (s.type === "deck" ? { ...s, list: gather(s) } : s))
  .filter((s) => s.type !== "deck" || s.list.length);
export const stepsOf = (s) => (s.type === "deck" ? Math.min(s.max || 6, s.list.length) : s.type === "layers" ? s.en.layers.length : s.type === "redacted" ? s.en.cards.length : 1);

/* ---------- render ---------- */
const beat = (html, tag = "div", cls = "") => `<${tag} class="beat ${cls}">${html}</${tag}>`;
const statsHtml = (list) => `<div class="stats beat more">${list.map(([b, s]) => `<div><b><bdi>${esc(b)}</bdi></b><span>${esc(s)}</span></div>`).join("")}</div>`;
const ticks = (n) => `<div class="ticks" aria-hidden="true">${"<i></i>".repeat(n)}</div>`;

export function sceneHtml(s, i, lang) {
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


export function railHtml(lang) {
  const u = ui[lang], groups = [...new Set(scenes.map((s) => s.group))];
  return groups.map((g) => `<li><a href="#${scenes.find((s) => s.group === g).id}" data-g="${g}">${esc(u.nav[g])}</a></li>`).join("");
}
export const storyHtml = (lang) => scenes.map((s, i) => sceneHtml(s, i, lang)).join("");
