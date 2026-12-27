// Rebuilds the <body> of index.html and ar/index.html from js/content.js and js/shots.js.
// The <head> of each page is left alone: edit it by hand.   Run: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { scenes, captions } from "./js/content.js";
import { shots } from "./js/shots.js";

const CV = "https://github.com/Ahmadjarad47/Ahmadjarad47/raw/main/docs/Ahmad_Jarad_CV.pdf";
const FEATURED = ["rawaq", "itqan", "jawhara", "ipm"];
// Lead screen of each project; a 1000px copy of it lives in shots/sm/ (see README)
const LEAD = {
  rawaq: "rawaq/01-public-home.jpg", itqan: "itqan/03-bom-tree-diagram.jpg", jawhara: "jawhara-admin/01-admin-dashboard.jpg", ipm: "ipm/01-dashboard.jpg",
  hr: "hr/06-org-chart.jpg", medical: "medical/01-home.jpg", netinv: "netinv/02-topology-editor.jpg",
  safarplus: "safarplus/03-trips-list.jpg", bydshare: "bydshare/08-headunit-mirror.jpg", routerlens: "routerlens/02-dashboard-light.png",
  corsa: "corsa/01-home.jpg", algobytes: "algobytes/05-permission-graph.jpg",
};
// "What do you run?": business, project, screen
const PICK = [
  { en: "A factory", ar: "مصنع", id: "rawaq", shot: "rawaq/02-configurator-3d-walnut.jpg" },
  { en: "An online store", ar: "متجر إلكتروني", id: "jawhara", shot: "jawhara/01-home.jpg" },
  { en: "A medical lab", ar: "مخبر طبي", id: "medical", shot: "medical/05-tests-catalog.jpg" },
  { en: "A transport company", ar: "شركة نقل", id: "safarplus", shot: "safarplus/02-company-dashboard.jpg" },
  { en: "A team that signs off decisions", ar: "فريق يعتمد قراراته", id: "ipm", shot: "ipm/02-kanban-board.jpg" },
];
// The YouTube channel
const CHANNEL = "https://youtube.com/@algorithmbytes";
const YT = {
  en: {
    nav: "YouTube", tag: "My YouTube channel", title: "I also teach it, in Arabic",
    body: "On Algorithm Bytes I build complete projects in front of you, step by step, from the empty folder to a working product. The lessons are free and in Arabic.",
    watch: "Watch the channel", sub: "Subscribe", stats: [["2,000+", "subscribers"], ["230+", "videos"], ["Free", "every lesson"]],
    courses: [["Build a complete online store", "183 lessons"], ["Build a real-time chat app", "20 videos"]],
  },
  ar: {
    nav: "يوتيوب", tag: "قناتي على يوتيوب", title: "وأعلّمها أيضاً، بالعربي",
    body: "على قناة Algorithm Bytes أبني أمامك مشاريع كاملة خطوة بخطوة، من المجلد الفارغ حتى منتج يعمل. الدروس مجانية وبالعربية.",
    watch: "شاهد القناة", sub: "اشترك", stats: [["+2,000", "مشترك"], ["+230", "فيديو"], ["مجاناً", "كل الدروس"]],
    courses: [["بناء متجر إلكتروني كامل", "183 درساً"], ["بناء تطبيق دردشة فوري", "20 فيديو"]],
  },
};
const COURSES = [["shop", "PLroxM4FSDWG3F0F51Ov6a2LcTulpMkv1Y"], ["chat", "PLroxM4FSDWG3CFyKNsd17fN8pgoFfNiHR"]];

// Systems first built for a government body (never named here)
const GOV = { en: "Built for a government body. In official use today, and we are still working on it.", ar: "بُني لجهة حكومية، ويعمل اليوم بشكل رسمي، وما زلنا نشتغل عليه." };
const WHATSAPP = "+4915207610021";
const WA = { en: { btn: "WhatsApp", note: "Messages only, on WhatsApp" }, ar: { btn: "واتساب", note: "التواصل على الرقم عبر واتساب فقط" } };

const T = {
  en: {
    dir: "ltr", other: "ar/", otherLabel: "عربي", otherLang: "ar", skip: "Skip to content", theme: "Switch light or dark theme", nav: "Sections",
    work: "Work", method: "How I work", contact: "Contact", run: "What do you run?", see: "See", screens: "See all {n} screens", open: "Open",
    selected: "Selected work", more: "More systems", visit: "Visit", close: "Close", copy: "Copy email", copied: "Copied",
    note: { real: "Real screens from the running system, filled with demo data.", live: "Captured from the live site.", mixed: "From the live site and the running system with demo data." },
  },
  ar: {
    dir: "rtl", other: "../", otherLabel: "English", otherLang: "en", skip: "انتقل إلى المحتوى", theme: "بدّل بين الفاتح والداكن", nav: "الأقسام",
    work: "الأعمال", method: "طريقتي", contact: "تواصل", run: "ماذا تدير؟", see: "شاهد", screens: "شاهد كل الشاشات ({n})", open: "افتح",
    selected: "أعمال مختارة", more: "أنظمة أخرى", visit: "زيارة", close: "إغلاق", copy: "انسخ البريد", copied: "تم النسخ",
    note: { real: "شاشات حقيقية من النظام وهو يعمل، ببيانات تجريبية.", live: "ملتقطة من الموقع المباشر.", mixed: "من الموقع المباشر ومن النظام وهو يعمل ببيانات تجريبية." },
  },
};

// Changes with the file, so returning visitors never get an old cached copy
const ver = (f) => f + "?v=" + createHash("sha1").update(readFileSync(f, "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 8);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const OUT = icon('<path d="M7 17 17 7M8 7h9v9"/>');
const X = icon('<path d="M18 6 6 18M6 6l12 12"/>');
const PLAY = '<svg class="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l11-6.500z"/></svg>';
const MOON = icon('<path class="moon" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500Z"/><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/></g>');

const byId = Object.fromEntries(scenes.map((s) => [s.id, s]));
const all = Object.values(shots).flat();
const shot = (path) => {
  const x = all.find((s) => s.src === "shots/" + path);
  if (!x) throw new Error("missing shot " + path);
  return { ...x, ...captions[x.src] };
};
// Every screen of a project, chosen ones first
const gallery = (s) => {
  const no = (x) => parseInt(x.src.split("/").pop(), 10);
  const list = [].concat(s.shots).flatMap((k) => shots[k] || []).filter((x) => !s.skip?.includes(no(x)));
  const first = Array.isArray(s.shots) ? [] : (s.pick || []).map((p) => list.find((x) => no(x) === p)).filter(Boolean);
  return [...first, ...list.filter((x) => !first.includes(x))].map((x) => ({ ...x, ...captions[x.src] }));
};
const small = (path) => "shots/sm/" + path.replace("/", "-").replace(/\.\w+$/, ".webp");
const decks = scenes.filter((s) => s.type === "deck" && gallery(s).length);

function body(lang) {
  const t = T[lang], base = lang === "ar" ? "../" : "", c = (id) => byId[id][lang];
  const img = (path, attrs = 'loading="lazy"') => { const x = shot(path); return `<img src="${base}${small(path)}" alt="${esc(x[lang])}" width="${x.w}" height="${x.h}" ${attrs}>`; };
  const stats = (s) => `<dl class="stats">${s[lang].stats.map(([b, x]) => `<div><dt>${esc(x)}</dt><dd><bdi>${esc(b)}</bdi></dd></div>`).join("")}</dl>`;
  const links = (s) => [
    s.url && `<a class="link" href="${esc(s.url)}" target="_blank" rel="noopener">${t.visit} <bdi>${esc(s.url.replace("https://", ""))}</bdi>${OUT}</a>`,
    ...(s.links || []).map(([n, h]) => `<a class="link" href="${esc(h)}" target="_blank" rel="noopener"><bdi>${esc(n)}</bdi>${OUT}</a>`),
  ].filter(Boolean).join("");
  const y = YT[lang], hero = c("start"), m = c("method"), sys = c("systems"), con = c("contact");
  const rest = decks.filter((s) => !FEATURED.includes(s.id));

  return `<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top"><div class="wrap">
  <a class="name" href="#main">${lang === "ar" ? "أحمد جراد" : "Ahmad Jarad"}</a>
  <nav aria-label="${t.nav}"><a href="#work">${t.work}</a><a class="yt-nav" href="#youtube">${PLAY}${y.nav}</a><a href="#method">${t.method}</a><a href="#contact">${t.contact}</a></nav>
  <div class="tools"><a class="lang" href="${t.other}" lang="${t.otherLang}" hreflang="${t.otherLang}">${t.otherLabel}</a><button type="button" class="round" id="theme" aria-label="${t.theme}">${MOON}</button></div>
</div></header>

<main id="main">
<section class="hero wrap">
  <h1>${esc(hero.title)}</h1>
  <div class="hero-side">
    <p class="lead">${esc(hero.lead)}</p>
    <div class="btns"><a class="btn main" href="#contact">${esc(con.eyebrow)}</a><a class="btn" href="#youtube">${PLAY}${y.tag}</a><a class="btn" href="${CV}" target="_blank" rel="noopener">${esc(hero.cv)}</a></div>
  </div>
</section>

<section class="pick wrap" aria-labelledby="run">
  <div class="pick-list">
    <h2 id="run">${t.run}</h2>
    ${PICK.map((p, i) => `<div class="opt${i ? "" : " on"}"><button type="button" aria-expanded="${!i}" aria-controls="p${i}">${p[lang]}</button>
      <div class="ans" id="p${i}"><div><p>${esc(c(p.id).sub)}</p><button type="button" class="link" data-open="${p.id}">${t.see} <bdi>${esc(c(p.id).title)}</bdi></button></div></div></div>`).join("\n    ")}
  </div>
  <div class="stage">${PICK.map((p, i) => img(p.shot, i ? 'loading="lazy"' : 'class="on" fetchpriority="high"')).join("")}</div>
</section>

<section class="yt wrap" id="youtube" aria-labelledby="yt-h"><div class="yt-box">
  <div class="yt-text">
    <p class="yt-who"><img src="${base}shots/yt/avatar.webp" alt="" width="176" height="176" loading="lazy"><span><bdi>Algorithm Bytes</bdi><small>${y.tag}</small></span></p>
    <h2 id="yt-h">${y.title}</h2>
    <p class="lead">${y.body}</p>
    <dl class="stats">${y.stats.map(([b, x]) => `<div><dt>${x}</dt><dd><bdi>${b}</bdi></dd></div>`).join("")}</dl>
    <div class="btns"><a class="btn main" href="${CHANNEL}" target="_blank" rel="noopener">${PLAY}${y.watch}</a><a class="btn" href="${CHANNEL}?sub_confirmation=1" target="_blank" rel="noopener">${y.sub}</a></div>
  </div>
  <div class="yt-courses">${COURSES.map(([img, list], i) => `
    <a href="https://www.youtube.com/playlist?list=${list}" target="_blank" rel="noopener">
      <span class="yt-thumb"><img src="${base}shots/yt/${img}.webp" alt="" width="640" height="360" loading="lazy">${PLAY}</span>
      <b>${y.courses[i][0]}</b><small>${y.courses[i][1]}</small></a>`).join("")}
  </div>
</div></section>

<section class="work wrap" id="work" aria-labelledby="work-h">
  <h2 id="work-h">${t.selected}</h2>
  ${FEATURED.map((id) => { const s = byId[id], x = s[lang]; return `<article class="case" id="${id}">
    <div class="case-text">
      <p class="meta">${esc(x.eyebrow)}</p>
      <h3>${esc(x.title)}</h3>
      <p class="sub">${esc(x.sub)}</p>
      ${s.gov ? `<p class="gov">${GOV[lang]}</p>` : ""}
      <p>${esc(x.body)}</p>
      <div class="links">${links(s)}</div>
    </div>
    <div class="case-shot">
      <button type="button" class="shot" data-open="${id}" aria-label="${esc(t.screens.replace("{n}", gallery(s).length))} · ${esc(x.title)}">${img(LEAD[id])}<span class="shot-tag">${t.screens.replace("{n}", gallery(s).length)}</span></button>
      ${stats(s)}
    </div>
  </article>`; }).join("\n  ")}
</section>

<section class="more wrap" aria-labelledby="more-h">
  <h2 id="more-h">${t.more}</h2>
  <div class="rows">${rest.map((s) => { const x = s[lang]; return `
    <article class="row" id="${s.id}">
      ${img(LEAD[s.id])}
      <div><h3><button type="button" data-open="${s.id}">${esc(x.title)}</button></h3><p class="meta">${esc(x.eyebrow)}</p></div>
      <div><p>${esc(x.sub)}</p>${s.gov ? `<p class="gov">${GOV[lang]}</p>` : ""}</div>
    </article>`; }).join("")}
  </div>
</section>

<section class="method" id="method" aria-labelledby="method-h"><div class="wrap">
  <h2 id="method-h">${esc(m.title)}</h2>
  <p class="lead">${esc(m.body)}</p>
  <ol>${m.layers.map(([a, b]) => `<li><h3>${esc(a)}</h3><p>${esc(b)}</p></li>`).join("")}</ol>
</div></section>

<section class="covered wrap" id="systems" aria-labelledby="systems-h">
  <div><h2 id="systems-h">${esc(sys.title)}</h2><p class="lead">${esc(sys.body)}</p></div>
  <div>${sys.cards.map(([a, b, chips]) => `<article><h3>${esc(a)}</h3><p>${esc(b)}</p><p class="meta">${chips.map((x) => `<bdi>${esc(x)}</bdi>`).join(" · ")}</p></article>`).join("")}</div>
</section>

<footer class="contact" id="contact"><div class="wrap">
  <h2>${esc(con.title)}</h2>
  <p class="lead">${esc(con.body)}</p>
  <div class="wa"><a class="btn main" href="https://wa.me/${WHATSAPP.slice(1)}" target="_blank" rel="noopener">${WA[lang].btn} <bdi dir="ltr">${WHATSAPP}</bdi></a><span>${WA[lang].note}</span></div>
  <div class="mail"><a href="mailto:${con.email}" dir="ltr">${con.email}</a><button type="button" class="btn" id="copy" data-mail="${con.email}" data-done="${t.copied}">${t.copy}</button></div>
  <div class="foot"><p>${esc(con.foot)}</p><div class="links">${con.links.map(([n, h]) => `<a class="link" href="${esc(h)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}</div></div>
</div></footer>
</main>

${decks.map((s) => { const x = s[lang]; return `<dialog id="d-${s.id}" aria-labelledby="dt-${s.id}">
  <div class="d-head"><h2 id="dt-${s.id}">${esc(x.title)}</h2><button type="button" class="round" data-close aria-label="${t.close}">${X}</button></div>
  <div class="d-body">
    <p class="meta">${esc(x.eyebrow)}</p><p class="sub">${esc(x.sub)}</p>${s.gov ? `<p class="gov">${GOV[lang]}</p>` : ""}<p class="d-copy">${esc(x.body)}</p>
    ${stats(s)}<div class="links">${links(s)}</div>
    <p class="meta d-note">${t.note[s.note] || ""}</p>
    ${gallery(s).map((g) => `<figure${g.h > g.w ? ' class="tall"' : ""}><img loading="lazy" src="${base}${esc(g.src)}" alt="" width="${g.w}" height="${g.h}"><figcaption>${esc(g[lang] || g.en)}</figcaption></figure>`).join("")}
  </div>
</dialog>`; }).join("\n")}
<script src="${base}${ver("js/app.js")}" defer></script>
</body>
</html>
`;
}

if (process.argv[2] === "--leads") console.log([...new Set([...Object.values(LEAD), ...PICK.map((p) => p.shot)])].map((p) => `shots/${p}|${small(p)}`).join("\n"));
else for (const [file, lang] of [["index.html", "en"], ["ar/index.html", "ar"]]) {
  const html = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  writeFileSync(file, html.slice(0, html.indexOf("</head>") + 8).replace(/styles\.css(\?v=\w+)?/, ver("styles.css")) + body(lang));
}
