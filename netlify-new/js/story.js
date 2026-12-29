/* The scrolling shelf
   As the page scrolls this plays a row of rendered pictures, with the words and the app moving along.
   It ends on a shelf people can use: tapping a jar lowers it and updates the app.
   assets/story holds the pictures for scrolling, assets/shelf the same shelf at every fill level.
   People who ask their device for less motion get the steps as a list, and the shelf to try. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const { app } = PP;
  const root = document.querySelector("[data-story]");
  if (!root || !app) return;

  const stage = root.querySelector("[data-stage]");
  const view = root.querySelector("[data-view]");
  const canvas = root.querySelector("[data-canvas]");
  const hits = root.querySelector("[data-hits]");
  const phone = root.querySelector("[data-phone]");
  const bar = root.querySelector("[data-story-bar]");
  const copy = root.querySelector("[data-copy-box]");
  const steps = [...root.querySelectorAll("[data-step]")];
  const ctx = canvas.getContext("2d");

  const FRAMES = 110;
  const PLAY = 0.86; // the share of the scrolling that plays the story. The rest is for trying the shelf.

  /* When things happen, from 0 to 1 through the pictures. The first few show an empty shelf, so scrolling starts a little way in. */
  const START = 9 / (FRAMES - 1);
  const STEPS = [0, 0.128, 0.28, 0.575, 0.775, 0.975];
  const LAND = { pasta: 0.3, tomato: 0.35, oats: 0.4, beans: 0.45, rice: 0.5 };
  const COOK = { pasta: 0.585, tomato: 0.603, beans: 0.64, rice: 0.658 };
  const DAYS = [0.745, 0.8];
  const LIVE = STEPS[5];
  const READ = 0.07; // from a jar setting off to its barcode being read
  const FIRST = LAND.pasta + READ; // the app comes up with the first jar

  /* Where each jar is in the picture, in percent: left, top, right, bottom */
  const JARS = { pasta: [12.4, 32.4, 21.6, 71.6], tomato: [22.2, 42, 31.6, 72.2], oats: [32.8, 39.4, 42.2, 71.6], beans: [42.7, 46.8, 52.4, 72.2], rice: [52.9, 39.4, 62.5, 71.6] };

  /* On tall windows the words, the shelf and the app are stacked. css/story.css checks for the same shape.
     Phones also get smaller pictures, cut down to the left 76%. */
  const stacked = matchMedia("(max-aspect-ratio: 6/5)");
  const CUT = 0.76;
  const kind = () => (stacked.matches && innerWidth <= 700 ? "small" : "full");

  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
  const between = (n, a, b) => clamp((n - a) / (b - a));
  const ease = (n) => n * n * (3 - 2 * n);
  /* Every step on the page at once, for people who want less motion or less data, and for pages zoomed in until there's no room to watch */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(navigator.connection?.saveData) || innerHeight < 280;

  /* Pictures ------------------------------------------------------------------- */

  /* Pages opened straight from a folder can't fetch, so those load pictures the ordinary way */
  const viaImage = location.protocol === "file:";

  const get = viaImage
    ? (url) => new Promise((done, fail) => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = fail;
        img.src = url;
      })
    : (url) => fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url))));

  /* Every picture is downloaded once. Only the ones near the current moment stay unpacked, to save memory. */
  function reel(folder) {
    const files = new Array(FRAMES);
    const ready = new Map();
    const busy = new Set();
    let started = false;

    return {
      async load() {
        if (started) return;
        started = true;
        /* A few spread across the story first, then the gaps */
        const order = [];
        for (let gap = 16; gap >= 1; gap /= 2) for (let i = 0; i < FRAMES; i += gap) if (!order.includes(i)) order.push(i);
        const next = async () => {
          while (order.length) {
            const i = order.shift();
            try {
              files[i] = await get(`${folder}/${String(i).padStart(3, "0")}.webp`);
              wake();
            } catch (e) {
              /* One missing picture isn't noticeable. Its neighbors stand in. */
            }
          }
        };
        await Promise.all(Array.from({ length: 6 }, next));
      },
      /* Unpack the pictures around this moment, and let go of the rest */
      near(at) {
        const want = [];
        for (let i = Math.max(0, Math.floor(at) - 6); i <= Math.min(FRAMES - 1, Math.ceil(at) + 6); i++) want.push(i);
        if (!want.some((i) => files[i])) {
          let best = -1;
          files.forEach((f, i) => f && (best < 0 || Math.abs(i - at) < Math.abs(best - at)) && (best = i));
          if (best >= 0) want.push(best);
        }
        want
          .filter((i) => files[i] && !ready.has(i) && !busy.has(i))
          .sort((a, b) => Math.abs(a - at) - Math.abs(b - at))
          .slice(0, 4)
          .forEach((i) => {
            busy.add(i);
            createImageBitmap(files[i])
              .then((map) => {
                ready.set(i, map);
                wake();
              })
              .catch(() => (files[i] = null))
              .finally(() => busy.delete(i));
          });
        if (ready.size > 18) {
          [...ready.keys()]
            .sort((a, b) => Math.abs(b - at) - Math.abs(a - at))
            .slice(0, ready.size - 18)
            .forEach((i) => {
              ready.get(i).close();
              ready.delete(i);
            });
        }
      },
      /* The two pictures to mix, and how much of the second */
      at(at) {
        const a = Math.floor(at), b = Math.min(FRAMES - 1, a + 1);
        if (ready.has(a) && ready.has(b)) return [ready.get(a), ready.get(b), at - a];
        let best = null;
        ready.forEach((map, i) => {
          if (best === null || Math.abs(i - at) < Math.abs(best - at)) best = i;
        });
        return best === null ? null : [ready.get(best), null, 0];
      }
    };
  }

  const reels = {};
  const pick = () => (reels[kind()] ||= reel(kind() === "small" ? "assets/story/small" : "assets/story"));

  /* The shelf at the end, at every fill level from 0 to 5 */
  const SHELF = ["0", "1", "2", "3", "4", "5", "4-amber"];
  const shelves = {};
  function shelf() {
    const size = kind();
    if (!shelves[size]) {
      const set = (shelves[size] = {});
      SHELF.forEach((name) =>
        get(`assets/shelf/${size === "small" ? "small/" : ""}${name}.webp`)
          .then((file) => createImageBitmap(file))
          .then((map) => {
            set[name] = map;
            set.full = SHELF.every((n) => set[n]);
            if (set.full) (window.requestIdleCallback || setTimeout)(() => ready(set));
            wake();
          })
          .catch(() => {})
      );
    }
    return shelves[size];
  }

  /* Cut out the jars that start at another level while there's time, so the scrolling doesn't stop for it */
  function ready(set) {
    const { left } = moment(LIVE - 0.001);
    app.ids.forEach((id) => {
      const level = Math.round(left[id] / 20);
      if (level === 4) return;
      createImageBitmap(cut(set, id, level))
        .then((map) => (set.cuts[`${id} ${level}`] = map))
        .catch(() => {});
    });
  }

  /* Drawing -------------------------------------------------------------------- */

  let W = 0, H = 0, scale = 1;
  let painted = "", begun = false;
  let up = 0; // how far the app has come up, from 0 to 1
  let straight = 0; // how far the camera has turned to face the shelf, from 0 to 1
  let close = 0; // and how far it has moved in on the amber light
  const WIDEST = 2.1;
  const room = { top: 0, full: 0, left: 0, app: 0 }; // the space around the shelf: under the words, above the app and beside it

  /* Where a picture goes: left, top, width, height */
  function place(map) {
    if (stacked.matches) {
      /* As wide as the window, with the shelf halfway between the words and the app */
      const seen = W * (1.05 + 0.13 * straight - 0.15 * close);
      const w = kind() === "small" ? seen : seen / CUT, h = (w * map.height) / map.width;
      const middle = (room.top + room.full + (room.left - room.full) * up) / 2;
      return [W / 2 - seen * (0.52 - 0.04 * straight + 0.0165 * close), middle * scale - h * 0.56, w, h];
    }
    /* Fill the space. Very wide windows leave wall on both sides instead of cutting off the shelf. */
    const wide = Math.min(W, H * WIDEST);
    const s = Math.max(wide / map.width, H / map.height);
    const w = map.width * s, h = map.height * s, spare = wide - w;
    /* The five jars stay between the window's edge and the app */
    const from = 12 * scale - (w * JARS.pasta[0]) / 100, to = (room.app - 14) * scale - (w * JARS.rice[2]) / 100;
    const x = Math.min(Math.max((W - wide) / 2 + spare * 0.42, from), to);
    return [clamp(x, (W - wide) / 2 + spare, (W - wide) / 2), (H - h) * 0.32, w, h];
  }

  /* On phones the wall carries on above and below the picture */
  function paint(map, [x, y, w, h]) {
    ctx.drawImage(map, x, y, w, h);
    if (y > 0) ctx.drawImage(map, 0, 0, map.width, 2, x, 0, w, y + 1);
    if (y + h < H) ctx.drawImage(map, 0, map.height - 2, map.width, 2, x, y + h - 1, w, H - y - h + 1);
  }

  function size() {
    const box = view.getBoundingClientRect();
    scale = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(box.width * scale));
    H = Math.max(1, Math.round(box.height * scale));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
      canvas.classList.toggle("is-wide", !stacked.matches && W > H * WIDEST);
      canvas.style.setProperty("--edge", `${((W - H * WIDEST) / 2 / scale).toFixed(0)}px`);
      painted = "";
    }
    room.top = still ? 0 : copy.offsetHeight;
    room.full = box.height;
    room.left = still ? box.height : box.height - phone.offsetHeight;
    room.app = phone.offsetLeft;
    if (begun) pick().load();
    aim();
    wake();
  }

  /* The jars' buttons sit exactly over the jars */
  function aim() {
    const [x, y, w, h] = place({ width: kind() === "small" ? 1600 * CUT : 1600, height: 900 });
    app.ids.forEach((id) => {
      const [l, t, r, b] = jarBox(id);
      const btn = hits.querySelector(`[data-use="${id}"]`);
      btn.style.cssText = `left:${(x + w * l) / scale}px;top:${(y + h * t) / scale}px;width:${(w * (r - l)) / scale}px;height:${(h * (b - t)) / scale}px`;
    });
  }

  /* A jar's place in the picture on screen now, from 0 to 1 */
  function jarBox(id) {
    const [l, t, r, b] = JARS[id];
    const across = (n) => n / 100 / (kind() === "small" ? CUT : 1);
    return [across(l), t / 100, across(r), b / 100];
  }

  function show() {
    if (root.classList.contains("has-picture")) return;
    root.classList.add("has-picture");
  }

  function drawStory(at) {
    const r = pick();
    r.near(at);
    const pair = r.at(at);
    if (!pair) return;
    const [a, b, mix] = pair;
    ctx.globalAlpha = 1;
    paint(a, place(a));
    if (b && mix > 0.01) {
      ctx.globalAlpha = mix;
      paint(b, place(b));
      ctx.globalAlpha = 1;
    }
    painted = "story";
    show();
  }

  /* Each jar fades from its old level to its new one, and the light from green to amber */
  const levels = Object.fromEntries(app.ids.map((id) => [id, { from: 5, to: 5, t: 1 }]));
  const light = { from: false, to: false, t: 1 };
  let settle = 1; // fades from the last scrolling picture to the sharper shelf

  /* One jar at one level, cut out with soft edges so it blends into the shelf around it */
  function cut(set, id, level) {
    const key = `${id} ${level}`;
    set.cuts ||= {};
    if (!set.cuts[key]) {
      const map = set[level], [l, t, r, b] = jarBox(id);
      const piece = (set.cuts[key] = document.createElement("canvas")), g = piece.getContext("2d");
      const w = (piece.width = Math.round(map.width * (r - l))), h = (piece.height = Math.round(map.height * (b - t)));
      g.drawImage(map, map.width * l, map.height * t, map.width * (r - l), map.height * (b - t), 0, 0, w, h);
      g.globalCompositeOperation = "destination-in";
      [[w, 0], [0, h]].forEach(([x, y]) => {
        const fade = g.createLinearGradient(0, 0, x, y), edge = (map.width * 0.0045) / (x || y);
        [[0, "transparent"], [edge, "#000"], [1 - edge, "#000"], [1, "transparent"]].forEach((stop) => fade.addColorStop(...stop));
        g.fillStyle = fade;
        g.fillRect(0, 0, w, h);
      });
    }
    return set.cuts[key];
  }

  function drawShelf(set) {
    const box = place(set["4"]);
    const jar = (id, level, alpha) => {
      const [l, t, r, b] = jarBox(id);
      ctx.globalAlpha = alpha;
      ctx.drawImage(cut(set, id, level), box[0] + box[2] * l, box[1] + box[3] * t, box[2] * (r - l), box[3] * (b - t));
    };
    const base = (amber, alpha) => {
      ctx.globalAlpha = alpha;
      paint(set[amber ? "4-amber" : "4"], box);
    };
    const all = settle < 1 ? ease(settle) : 1;
    base(light.from, all);
    if (light.t < 1 || light.to !== light.from) base(light.to, all * ease(light.t));
    app.ids.forEach((id) => {
      const { from, to, t } = levels[id];
      if (t < 1) {
        jar(id, from, all);
        jar(id, to, all * ease(t));
      } else if (to !== 4) jar(id, to, all);
    });
    ctx.globalAlpha = 1;
    painted = "shelf";
    show();
  }

  /* The app keeps up with the shelf ------------------------------------------------ */

  /* What the app shows at one moment. Worked out from the moment alone, so it plays backwards too. */
  function moment(p) {
    const m = app.fresh();
    m.on = app.ids.filter((id) => p >= LAND[id] + READ);
    if (!m.on.length) return app.fresh();
    m.touched = m.on[m.on.length - 1];
    if (p < COOK.pasta) m.note = { kind: "check", title: app.items[m.touched].name, text: "Barcode read. It's on Shelf 1." };
    Object.keys(COOK).forEach((id) => {
      if (p < COOK[id] + 0.085) return;
      m.left[id] -= 20;
      m.touched = id;
      m.note = id === "rice"
        ? { kind: "list", title: "Rice: running low", text: "Added to your list." }
        : { kind: "check", title: `You used some ${app.items[id].name.toLowerCase()}`, text: `${m.left[id]}% left` };
    });
    const days = Math.round(between(p, ...DAYS) * 5);
    if (days) {
      app.pass(m, days);
      m.touched = null;
      m.note = p < 0.86 ? app.warning(m) : null;
    }
    if (p > 0.86) m.tab = "recipes";
    return m;
  }

  /* The app is only redrawn when there's something new to show */
  let told = "";
  function tell(p) {
    const m = moment(p), now = JSON.stringify(m);
    if (now === told) return;
    told = now;
    app.show(m);
  }

  let live = false;
  function goLive(on) {
    if (on === live) return;
    live = on;
    told = "";
    root.classList.toggle("is-live", on);
    hits.hidden = !on;
    if (on) {
      app.show({ ...moment(LIVE - 0.001), tab: "pantry" });
      phone.querySelector(".lists")?.scrollTo({ left: 0, behavior: "instant" }); // the first jars again, wherever the story left the row
      sync(true);
      settle = painted === "story" ? 0 : 1;
      aim();
    }
    painted = "";
  }

  /* Match the jars and the light to what the app says is left */
  function sync(now) {
    const { left } = app.state;
    app.ids.forEach((id) => {
      const jar = levels[id], to = clamp(Math.round(left[id] / 20), 0, 5);
      if (to !== jar.to) Object.assign(jar, { from: jar.to, to, t: 0 });
      if (now) jar.t = 1;
      const name = app.items[id].name, btn = hits.querySelector(`[data-use="${id}"]`);
      const label = left[id] ? `Use some ${name.toLowerCase()}` : `${name}: none left`;
      if (btn.textContent !== label) btn.innerHTML = `<span>${label}</span>`;
    });
    const amber = app.amber().length > 0;
    if (amber !== light.to) Object.assign(light, { from: light.to, to: amber, t: 0 });
    if (now) Object.assign(light, { from: light.to, t: 1 });
    wake();
  }
  app.on(() => {
    if (live) sync(still);
  });

  /* Scrolling ------------------------------------------------------------------------ */

  const progress = () => {
    const track = root.getBoundingClientRect();
    const room = track.height - stage.offsetHeight;
    return room > 10 ? START + (1 - START) * clamp((stage.getBoundingClientRect().top - track.top) / (room * PLAY)) : 1;
  };

  let shown = null, target = 0, moved = 0, step = 0, was = -1;
  let running = false, seen = false, last = 0;

  function wake() {
    if (running || !seen) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let busy = false;

    if (!still) {
      const p = progress();
      if (p !== was) {
        was = p;
        moved = now;
        const to = STEPS.filter((s) => p >= s).length - 1;
        if (to !== step) {
          step = to;
          steps.forEach((el) => el.classList.toggle("is-on", Number(el.dataset.step) === step));
        }
        goLive(p >= LIVE);
        if (!live) tell(p);
        const rise = ease(between(p, FIRST, FIRST + 0.05));
        if (rise !== up) phone.style.setProperty("--up", rise.toFixed(3));
        up = rise;
        straight = ease(between(p, 0.2, 0.32));
        close = ease(between(p, 0.74, 0.815)) - ease(between(p, 0.88, 0.97));
        if (phone.inert !== p < FIRST) phone.inert = p < FIRST;
        bar.style.transform = `scaleX(${between(p, START, 1).toFixed(4)})`;
      }
      /* Follow the scroll smoothly, and come to rest on a whole picture */
      target = p * (FRAMES - 1);
      if (now - moved > 140) target = Math.round(target);
      if (shown === null || Math.abs(target - shown) > 30) shown = target;
      shown += (target - shown) * (1 - Math.exp(-dt * 14));
      if (Math.abs(target - shown) < 0.01) shown = target;
      busy = shown !== target || now - moved < 200;
      if (p > 0.6) shelf();
    }

    const set = live ? shelf() : null;
    if (live && set.full) {
      if (settle < 1) {
        if (settle === 0) drawStory(FRAMES - 1);
        settle = Math.min(1, settle + dt / 0.5);
        busy = true;
      }
      app.ids.forEach((id) => {
        if (levels[id].t < 1) {
          levels[id].t = Math.min(1, levels[id].t + dt / 0.55);
          busy = true;
        }
      });
      if (light.t < 1) {
        light.t = Math.min(1, light.t + dt / 0.7);
        if (light.t === 1) light.from = light.to;
        busy = true;
      }
      drawShelf(set);
    } else if (!still) drawStory(shown);

    running = busy && seen;
    if (running) requestAnimationFrame(tick);
  }

  /* Starting ---------------------------------------------------------------------------- */

  function begin() {
    begun = true;
    pick().load();
  }

  if (still) {
    up = straight = 1;
    /* Show each step with its own picture */
    [["1", 14], ["2", 62], ["3", 69], ["4", 90]].forEach(([n, frame]) => {
      const img = new Image(1600, 900);
      img.loading = "lazy";
      img.alt = "";
      img.src = `assets/story/${String(frame).padStart(3, "0")}.webp`;
      root.querySelector(`[data-step="${n}"]`).prepend(img);
    });
    /* "App" in the menu leads to the part people can try */
    root.querySelector('[data-step="5"]').prepend(root.querySelector(".story-end"));
  } else {
    root.classList.remove("is-still");
    hits.hidden = phone.inert = true;
    phone.style.setProperty("--up", 0);
    addEventListener("scroll", wake, { passive: true });
  }

  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (!seen) return;
    if (still) goLive(true);
    else begin();
    wake();
  }, { rootMargin: "60% 0px" }).observe(root);

  /* Get the pictures ready once the rest of the page has loaded */
  addEventListener("load", () => {
    if (!still) setTimeout(begin, 400);
  });

  new ResizeObserver(size).observe(view);
  stacked.addEventListener("change", size);
  size();
})();
