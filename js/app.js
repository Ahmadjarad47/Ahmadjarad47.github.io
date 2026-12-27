const $$ = (q) => [...document.querySelectorAll(q)];

// "What do you run?": one open answer, one visible screen
const opts = $$(".opt"), screens = $$(".stage img");
opts.forEach((o, i) => o.firstElementChild.addEventListener("click", () => {
  opts.forEach((x, k) => { x.classList.toggle("on", k === i); x.firstElementChild.setAttribute("aria-expanded", k === i); });
  screens.forEach((x, k) => x.classList.toggle("on", k === i));
}));

// Project sheets
$$("[data-open]").forEach((b) => b.addEventListener("click", () => {
  const d = document.getElementById("d-" + b.dataset.open);
  d.showModal();
  d.scrollTop = 0;
}));
$$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }));

document.getElementById("theme").addEventListener("click", () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
});

const copy = document.getElementById("copy"), label = copy.textContent;
copy.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(copy.dataset.mail); } catch { return; }
  copy.textContent = copy.dataset.done;
  setTimeout(() => { copy.textContent = label; }, 1800);
});
