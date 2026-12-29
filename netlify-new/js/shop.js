/* The store: counting shelves, choosing a kit, looking around it, the bar that follows along, checking that it fits, comparing */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
  const detail = $("[data-detail]");
  if (!detail) return;

  const kits = PP.products.filter((p) => p.shelves);
  const plus = PP.product("plus");
  const shelves = (n) => PP.plural(n, "shelf").replace("shelfs", "shelves");
  const perShelf = (p) => Math.round((p.price / p.shelves) * 100) / 100;

  $$("[data-each]").forEach((el) => (el.textContent = PP.money(perShelf(PP.product(el.dataset.each)))));

  /* "15% less per shelf": next to the smallest kit */
  $$("[data-less]").forEach((el) => {
    const less = Math.round((1 - perShelf(PP.product(el.dataset.less)) / perShelf(kits[0])) * 100);
    el.textContent = `${less}% less per shelf`;
    el.hidden = less < 1;
  });

  /* How many shelves do you have? -------------------------------------------------- */

  const count = $("[data-count]");
  count.addEventListener("change", () => {
    const n = Number($("input:checked", count).value);
    const best = kits.find((k) => k.shelves >= n);
    const spare = best.shelves - n;
    $("[data-count-say]", count).textContent = `The ${best.name} covers ${shelves(n)}${spare ? `, with ${PP.plural(spare, "liner")} to spare` : ""}.`;
    $$(".kit").forEach((el) => el.classList.toggle("is-pick", el.dataset.kit === best.id));
    choose(best.id);
  });

  /* One kit up close ------------------------------------------------------------------ */

  let kit = kits[0];
  let qty = 1;
  let wantPlus = false;

  function show() {
    const hasPlus = PP.cart.qty("plus") > 0;
    if (hasPlus) wantPlus = false;
    const add = $("[data-main-add]", detail);

    $("[data-kit-name]", detail).textContent = kit.name;
    $("[data-kit-price]", detail).textContent = PP.money(kit.price);
    $("[data-kit-about]", detail).textContent = kit.summary;
    $(`[name="kit"][value="${kit.id}"]`, detail).checked = true;
    ["shelves", "cameras", "clipOns", "strips", "batteries"].forEach((part) => ($(`[data-fact="${part}"]`, detail).textContent = kit[part]));

    const box = $("[data-plus]", detail);
    box.checked = hasPlus || wantPlus;
    box.disabled = hasPlus;
    $("[data-plus-label]", detail).textContent = hasPlus ? "PantryPal+ is in your cart" : `Add PantryPal+: ${PP.plusPrice()}`;

    $("[data-qty-out]", detail).textContent = qty;
    $('[data-qty="-1"]', detail).disabled = qty <= 1;
    $('[data-qty="1"]', detail).disabled = qty >= PP.cart.max;
    $("[data-sum]", detail).textContent = PP.money(kit.price * qty + (wantPlus && !plus.freeMonths ? plus.price : 0));
    add.dataset.add = kit.id;
    add.dataset.qty = qty;
    if (wantPlus) add.dataset.with = "plus";
    else delete add.dataset.with;

    const now = $("[data-buy-now]", detail);
    now.hidden = !kit.veBuyButton;
    now.href = `${kit.veBuyButton}?qty=${qty}`;

    /* The bar that follows along adds the same things as the big button */
    const bar = $("[data-bar]"), barAdd = $("[data-bar-add]", bar), many = qty > 1 ? `${qty} ${kit.name}s` : kit.name;
    $("[data-bar-pic]", bar).src = kit.thumb;
    $("[data-bar-name]", bar).textContent = many;
    $("[data-bar-price]", bar).textContent = $("[data-sum]", detail).textContent;
    $("[data-bar-say]", bar).textContent = `: ${many}`;
    ["add", "qty", "with"].forEach((key) => (add.dataset[key] ? (barAdd.dataset[key] = add.dataset[key]) : delete barAdd.dataset[key]));
  }
  /* Straight to the VE cart with this kit. The receipt will show it once it's paid. */
  $("[data-buy-now]", detail).addEventListener("click", () => PP.pay.note(kit.id, qty));

  function choose(id) {
    const next = PP.product(id);
    if (!next || !next.shelves || next === kit) return;
    kit = next;
    show();
    spin.show();
  }

  detail.addEventListener("change", (e) => {
    if (e.target.name === "kit") choose(e.target.value);
    if (e.target.matches("[data-plus]")) {
      wantPlus = e.target.checked;
      show();
    }
  });
  $$("[data-qty]", detail).forEach((btn) =>
    btn.addEventListener("click", () => {
      qty = Math.min(PP.cart.max, Math.max(1, qty + Number(btn.dataset.qty)));
      show();
    })
  );
  /* Every link to a kit picks it on the way down the page */
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-pick]");
    if (link) choose(link.dataset.pick);
  });
  PP.cart.onChange(show);

  /* Drag to look around ----------------------------------------------------------------- */

  /* Each kit was photographed from 21 angles. They load the first time a kit is looked at,
     and until then its ordinary picture stands in. */
  const spin = (() => {
    const ANGLES = 21;
    const box = $("[data-spin]", detail);
    const still = $("[data-spin-still]", box);
    const canvas = $("[data-spin-canvas]", box);
    const range = $("[data-turn]", box);
    const ctx = canvas.getContext("2d");
    const sets = {};
    let near = false, shown = Number(range.value), queued = false;

    function load(id) {
      if (sets[id]) return;
      const set = (sets[id] = { pics: [], done: false });
      Promise.all(
        Array.from({ length: ANGLES }, (_, i) => {
          const img = (set.pics[i] = new Image());
          img.src = `assets/spin/${id}-${String(i).padStart(2, "0")}.webp`;
          return img.decode();
        })
      ).then(() => {
        set.done = true;
        draw();
      }, () => {});
    }

    function draw() {
      const set = sets[kit.id];
      canvas.hidden = !(set && set.done);
      if (canvas.hidden) return;
      const { width, height } = canvas.getBoundingClientRect();
      const scale = Math.min(devicePixelRatio || 1, 2);
      const W = Math.round(width * scale), H = Math.round(height * scale);
      if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
      const at = (shown / 100) * (ANGLES - 1), a = Math.floor(at), b = Math.min(ANGLES - 1, a + 1), mix = at - a;
      const { naturalWidth: w, naturalHeight: h } = set.pics[a];
      const s = Math.max(W / w, H / h), box4 = [(W - w * s) / 2, (H - h * s) / 2, w * s, h * s];
      ctx.globalAlpha = 1;
      ctx.drawImage(set.pics[a], ...box4);
      if (mix > 0.01) {
        ctx.globalAlpha = mix;
        ctx.drawImage(set.pics[b], ...box4);
      }
    }

    /* Glide to where the slider is, resting on a real picture */
    function glide() {
      const rest = Math.round((range.value / 100) * (ANGLES - 1)) * (100 / (ANGLES - 1));
      const to = held ? Number(range.value) : rest;
      shown += (to - shown) * 0.25;
      if (Math.abs(to - shown) < 0.05) shown = to;
      draw();
      queued = shown !== to || held;
      if (queued) requestAnimationFrame(glide);
    }
    const wake = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(glide);
    };

    let held = false, from = 0, start = 0;
    range.addEventListener("input", wake);
    box.addEventListener("pointerdown", (e) => {
      if (e.target === range || e.button) return;
      held = true;
      from = e.clientX;
      start = Number(range.value);
      box.setPointerCapture(e.pointerId);
      box.classList.add("is-held");
    });
    box.addEventListener("pointermove", (e) => {
      if (!held) return;
      range.value = start + ((e.clientX - from) / box.offsetWidth) * 110;
      wake();
    });
    const drop = () => {
      if (!held) return;
      held = false;
      box.classList.remove("is-held");
      wake();
    };
    box.addEventListener("pointerup", drop);
    box.addEventListener("pointercancel", drop);
    still.addEventListener("dragstart", (e) => e.preventDefault());

    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near = true;
      load(kit.id);
    }, { rootMargin: "50% 0px" }).observe(box);
    new ResizeObserver(draw).observe(box);

    return {
      show() {
        still.src = kit.image;
        still.alt = `${kit.name}: a cabinet with ${kit.shelves} stocked shelves, a PantryPal liner on each and ${PP.plural(kit.clipOns, "camera")} clipped to the top`;
        draw();
        if (near) load(kit.id);
      }
    };
  })();

  /* Will it fit? -------------------------------------------------------------------------- */

  const LINER = { w: 24, d: 14 };
  const fit = $("[data-fit]");
  const inches = (n) => `${Math.round(n * 10) / 10} ${n === 1 ? "inch" : "inches"}`;

  function checkFit() {
    const w = Number($("#shelf-w").value), d = Number($("#shelf-d").value);
    const say = $("[data-fit-say]"), view = $("[data-fit-view]");
    if (!(w > 0) || !(d > 0)) {
      say.textContent = "Type both measurements to check.";
      view.innerHTML = "";
      return;
    }
    const across = d >= LINER.d ? Math.floor(w / LINER.w) : 0;
    const spare = w - across * LINER.w;

    if (!across) {
      const short = [];
      if (w < LINER.w) short.push(`${inches(LINER.w - w)} too narrow`);
      if (d < LINER.d) short.push(`${inches(LINER.d - d)} too shallow`);
      say.textContent = `No. This shelf is ${short.join(" and ")}.`;
    } else if (across === 1) {
      say.textContent = spare ? `Yes. One liner fits, with ${inches(spare)} of width to spare.` : "Yes. One liner fits exactly.";
    } else {
      say.textContent = `Yes. ${across} liners fit side by side, so count this shelf as ${across} when you choose a kit.`;
    }

    /* The shelf from above, to scale */
    const total = Math.max(w, LINER.w), deep = Math.max(d, LINER.d), u = 480 / total;
    const top = 8, left = 60, tall = deep * u;
    const liner = (i, cls) => `<rect class="${cls}" x="${left + i * LINER.w * u + 1.5}" y="${top + (d - LINER.d) * u * (cls === "liner" ? 1 : 0) + 1.5}" width="${LINER.w * u - 3}" height="${LINER.d * u - 3}" rx="4"/>` +
      (cls === "liner" ? `<rect class="edge" x="${left + i * LINER.w * u + 1.5}" y="${top + d * u - 7}" width="${LINER.w * u - 3}" height="5.5" rx="2"/>` : "");
    view.setAttribute("viewBox", `0 0 600 ${Math.round(tall + top + 34)}`);
    view.innerHTML =
      `<rect class="board" x="${left}" y="${top}" width="${w * u}" height="${d * u}" rx="2"/>` +
      (across ? Array.from({ length: across }, (_, i) => liner(i, "liner")).join("") : liner(0, "over")) +
      `<text x="${left + (w * u) / 2}" y="${top + tall + 22}">${Math.round(w * 10) / 10} in</text>` +
      `<text x="${left - 30}" y="${top + (d * u) / 2 + 5}">${Math.round(d * 10) / 10} in</text>`;
  }
  fit.addEventListener("input", checkFit);
  fit.addEventListener("submit", (e) => e.preventDefault());

  /* Compare: the numbers come from store-data.js -------------------------------------------- */

  $("[data-compare]").innerHTML = [
    ["Best for", (p) => p.bestFor, "is-for"],
    ["Shelves covered", (p) => p.shelves],
    ["Built-in cameras", (p) => p.cameras],
    ["Clip-on cameras", (p) => p.clipOns],
    ["Light strips", (p) => p.strips],
    ["Battery packs", (p) => p.batteries],
    ["Price per shelf", (p) => PP.money(perShelf(p))],
    ["Price", (p) => PP.money(p.price), "is-price"]
  ]
    .map(([label, cell, cls]) => `<tr${cls ? ` class="${cls}"` : ""}><th scope="row">${label}</th>${kits.map((p) => `<td>${cell(p)}</td>`).join("")}</tr>`)
    .join("");

  /* A link from outside can ask for a kit: index.html?kit=family#kit */
  choose(new URLSearchParams(location.search).get("kit"));
  show();
  checkFit();
})();
