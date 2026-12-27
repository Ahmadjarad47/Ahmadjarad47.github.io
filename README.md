# Ahmad Jarad · Portfolio

I build the software businesses run on: factory planning, online stores, clinic booking, project approvals and mobile apps, Arabic first.

See 13 real systems, screen by screen: https://ahmadjarad47.github.io (Arabic: https://ahmadjarad47.github.io/ar/)

Every screen comes from a live site or from the running system filled with demo data.

## Editing

Plain HTML, CSS and a few lines of JavaScript, no dependencies.

1. Change the copy in `js/content.js` or the screens in `js/shots.js`.
2. Run `node build.mjs`. It rewrites the body of `index.html` and `ar/index.html`; each page's `<head>` is edited by hand.
3. Lead screens use a 1200px WebP copy in `shots/sm/`. `node build.mjs --leads` lists which ones are needed.
