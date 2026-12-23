/* Shop page: pick a kit, see it, check that it fits */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const shop = document.querySelector("[data-shop]");
  if (!shop) return;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  const plus = PP.product("plus");
  const view = $("[data-viewer]");
  const still = $("[data-kit-still]");

  let kit = PP.product(new URLSearchParams(location.search).get("kit"));
  if (!kit || !kit.shelves) kit = PP.product("starter");
  let qty = 1;
  let wantPlus = false;

  /* Picking a kit --------------------------------------------------------- */

  function show() {
    const hasPlus = PP.cart.qty("plus") > 0;
    if (hasPlus) wantPlus = false;
    const withPlus = wantPlus;
    const total = kit.price * qty + (withPlus ? plus.price : 0);

    $(`#kit-${kit.id}`).checked = true;
    $("[data-plus]").checked = hasPlus || wantPlus;
    $("[data-plus]").disabled = hasPlus;
    $("[data-plus-label]").textContent = hasPlus ? "PantryPal+ is in your cart" : `Add PantryPal+ for ${PP.money(plus.price)} a month`;
    $("[data-about]").textContent = kit.summary;
    $("[data-qty-out]").textContent = qty;
    $('[data-step="-1"]').disabled = qty <= 1;
    $('[data-step="1"]').disabled = qty >= PP.cart.max;
    $("[data-sum]").textContent = PP.money(total);
    $("[data-bar-name]").textContent = kit.name;
    $("[data-bar-sum]").textContent = PP.money(total);
    $$("[data-main-add], [data-bar-add]").forEach((btn) => {
      btn.dataset.add = kit.id;
      btn.dataset.qty = qty;
      if (withPlus) btn.dataset.with = "plus";
      else delete btn.dataset.with;
    });

    $('[data-fact="name"]').textContent = kit.name;
    $('[data-fact="per"]').textContent = PP.money(Math.round((kit.price / kit.shelves) * 100) / 100);
    ["shelves", "cameras", "strips", "batteries"].forEach((part) => {
      $(`[data-fact="${part}"]`).textContent = kit[part];
    });
    /* The cabinet in the picture gains or loses shelves to match */
    view.dataset.shelves = kit.shelves;
    if (window.Pantry && window.Pantry.viewer) window.Pantry.viewer.show(kit.shelves);
    if (still.getAttribute("src") !== kit.image) {
      still.src = kit.image;
      still.alt = `${kit.name}: a cabinet with ${kit.shelves} stocked shelves, a PantryPal liner on each`;
    }
  }

  $$('[name="kit"]', shop).forEach((radio) =>
    radio.addEventListener("change", () => {
      kit = PP.product(radio.value);
      try {
        history.replaceState(null, "", `?kit=${kit.id}`);
      } catch (e) {
        /* Not allowed when the page is opened straight from a folder */
      }
      show();
    })
  );
  $$("[data-step]", shop).forEach((btn) =>
    btn.addEventListener("click", () => {
      qty = Math.min(PP.cart.max, Math.max(1, qty + Number(btn.dataset.step)));
      show();
    })
  );
  $("[data-plus]").addEventListener("change", (e) => {
    wantPlus = e.target.checked;
    show();
  });
  PP.cart.onChange(show);

  /* Green when all is well, amber when something needs using */
  $$("[data-light]", shop).forEach((btn) =>
    btn.addEventListener("click", () => {
      const { light } = btn.dataset;
      $$("[data-light]", shop).forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      $("[data-show]").classList.toggle("is-amber", light === "amber");
      if (window.Pantry && window.Pantry.viewer) window.Pantry.viewer.color(light);
    })
  );

  /* Does it fit? -------------------------------------------------------------- */

  const LINER = { w: 24, d: 14 };
  const fit = $("[data-fit]");
  const wide = $("#shelf-w");
  const deep = $("#shelf-d");
  const inches = (n) => `${Math.round(n * 10) / 10} ${n === 1 ? "inch" : "inches"}`;

  function checkFit() {
    const w = Number(wide.value);
    const d = Number(deep.value);
    const say = $("[data-fit-say]");
    if (!(w > 0) || !(d > 0)) {
      say.textContent = "Type both measurements to check.";
      return;
    }
    const across = d >= LINER.d ? Math.floor(w / LINER.w) : 0;
    const spare = w - across * LINER.w;

    if (!across) {
      const short = [];
      if (w < LINER.w) short.push(`${inches(LINER.w - w)} too narrow`);
      if (d < LINER.d) short.push(`${inches(LINER.d - d)} too shallow`);
      say.textContent = `Not this one. The shelf is ${short.join(" and ")}.`;
    } else if (across === 1) {
      say.textContent = spare ? `Yes. One liner fits, with ${inches(spare)} of width to spare.` : "Yes. One liner fits exactly.";
    } else {
      say.textContent = `Yes. ${across} liners fit side by side, so count this shelf as ${across} when you pick a kit.`;
    }

    if (window.Pantry && window.Pantry.fit) window.Pantry.fit.show(w, d, across);
  }
  document.addEventListener("pantryready", checkFit);
  fit.addEventListener("input", checkFit);
  fit.addEventListener("submit", (e) => e.preventDefault());

  /* Comparison: numbers come from store-data.js, with a small drawing of each part --------- */

  const kits = PP.products.filter((p) => p.shelves);
  const perShelf = (p) => Math.round((p.price / p.shelves) * 100) / 100;
  const lowest = Math.min(...kits.map(perShelf));
  const parts = (n, kind) => `<span class="parts is-${kind}" aria-hidden="true">${"<i></i>".repeat(n)}</span>${n}`;
  $("[data-compare]").innerHTML = [
    ["Shelves covered", (p) => parts(p.shelves, "liner")],
    ["Barcode cameras", (p) => parts(p.cameras, "camera")],
    ["Light strips", (p) => parts(p.strips, "strip")],
    ["Battery packs", (p) => parts(p.batteries, "battery")],
    ["Price per shelf", (p) => (perShelf(p) === lowest ? "<small>Lowest</small>" : "") + PP.money(perShelf(p))],
    ["Price", (p) => PP.money(p.price), "is-price"]
  ]
    .map(([label, cell, cls]) => `<tr${cls ? ` class="${cls}"` : ""}><th scope="row">${label}</th>${kits.map((p) => `<td>${cell(p)}</td>`).join("")}</tr>`)
    .join("");

  /* Phone buy bar: shows once the main button has scrolled away, and stays clear of the footer --- */

  const bar = $("[data-buy-bar]");
  const mainAdd = $("[data-main-add]");
  const header = $(".header");
  const footer = $(".footer");
  function placeBar() {
    const passed = mainAdd.getBoundingClientRect().bottom < header.offsetHeight;
    bar.hidden = !passed || footer.getBoundingClientRect().top < innerHeight;
  }
  addEventListener("scroll", placeBar, { passive: true });
  addEventListener("resize", placeBar);
  placeBar();

  show();
  checkFit();
})();
