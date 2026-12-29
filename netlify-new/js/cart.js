/* Cart
   Keeps the cart in this browser, draws the cart drawer, and handles every
   "Add to cart" button on the site (any element with data-add="product-id"). */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const KEY = "pantrypal.store.cart"; // not the earlier version's name, so the two carts never mix
  const MAX = 10;
  const UPGRADE = { starter: "standard", standard: "family", family: "walkin" };

  const byId = Object.fromEntries(PP.products.map((p) => [p.id, p]));
  const listeners = [];

  PP.product = (id) => byId[id];
  PP.money = (n) =>
    n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2
    });
  PP.plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

  /* State: { productId: quantity }, in the order things were added */
  let items = load();

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY)) || {};
      const clean = {};
      Object.keys(saved).forEach((id) => {
        const qty = Math.floor(Number(saved[id]));
        if (byId[id] && qty > 0) clean[id] = Math.min(qty, limit(id));
      });
      return clean;
    } catch (e) {
      return {};
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch (e) {
      /* Private mode: the cart still works until the page closes */
    }
    listeners.forEach((fn) => fn());
  }

  function limit(id) {
    return byId[id].monthly ? 1 : MAX;
  }

  function set(id, qty) {
    if (!byId[id]) return;
    if (qty > 0) items[id] = Math.min(qty, limit(id));
    else delete items[id];
    save();
  }

  const cart = (PP.cart = {
    max: MAX,
    limit,
    set,
    qty: (id) => items[id] || 0,
    add: (id, qty) => set(id, (items[id] || 0) + (qty || 1)),
    remove: (id) => set(id, 0),
    clear() {
      items = {};
      save();
    },
    /* Trade one kit for the next size up, keeping its place in the list */
    swap(from, to) {
      const next = {};
      Object.keys(items).forEach((id) => {
        if (id !== from) next[id] = (next[id] || 0) + items[id];
        else next[to] = Math.min((next[to] || 0) + items[id], limit(to));
      });
      items = next;
      save();
    },
    lines: () => Object.keys(items).map((id) => ({ product: byId[id], qty: items[id] })),
    count: () => Object.values(items).reduce((a, b) => a + b, 0),
    totals() {
      const sum = (monthly) =>
        cart
          .lines()
          .filter((l) => Boolean(l.product.monthly) === monthly)
          .reduce((a, l) => a + l.product.price * l.qty, 0);
      const kits = sum(false);
      const monthly = sum(true);
      const shipping = kits ? PP.settings.shipping : 0;
      const free = monthly ? byId.plus.freeMonths || 0 : 0; // months before PantryPal+ costs anything
      const now = kits + (free ? 0 : monthly);
      const tax = Math.round(now * PP.settings.taxRate * 100) / 100;
      return { kits, monthly, free, shipping, tax, today: Math.round((now + shipping + tax) * 100) / 100 };
    },
    onChange: (fn) => listeners.push(fn)
  });

  /* The kit to suggest: the smallest kit in the cart that has a bigger size not already there */
  cart.upgrade = function () {
    const from = Object.keys(UPGRADE).find((id) => items[id] && !items[UPGRADE[id]]);
    if (!from) return null;
    const a = byId[from];
    const b = byId[UPGRADE[from]];
    const extra = [];
    if (b.shelves > a.shelves) extra.push(PP.plural(b.shelves - a.shelves, "more shelf").replace("shelfs", "shelves"));
    if (b.clipOns > a.clipOns) extra.push(PP.plural(b.clipOns - a.clipOns, "more clip-on camera"));
    return { from: a, to: b, cost: b.price - a.price, extra: extra.join(" and ") };
  };

  /* Shared pieces of markup, also used at checkout and on the receipt */
  PP.stepper = (id, qty, name) => `
    <div class="stepper" role="group" aria-label="${name} quantity">
      <button type="button" data-cart="less" data-id="${id}" aria-label="One fewer ${name}">&minus;</button>
      <output>${qty}</output>
      <button type="button" data-cart="more" data-id="${id}" aria-label="One more ${name}" ${qty >= limit(id) ? "disabled" : ""}>+</button>
    </div>`;

  /* "6 months free, then $4.99 a month" */
  PP.plusPrice = () => `${byId.plus.freeMonths ? `${PP.plural(byId.plus.freeMonths, "month")} free, then ` : ""}${PP.money(byId.plus.price)} a month`;

  PP.lineNote = (p) =>
    p.monthly
      ? `Meal plans and household sharing. ${PP.plusPrice()}. Cancel anytime.`
      : `${PP.plural(p.shelves, "smart liner")}, ${PP.plural(p.cameras, "built-in camera")}, ${PP.plural(p.clipOns, "clip-\u2060on camera")}, hub, ${PP.plural(p.strips, "light strip")}, door sensor, ${PP.plural(p.batteries, "battery pack")}, USB-\u2060C cable` /* \u2060 keeps clip-on and USB-C on one line */;

  PP.totalsHTML = function (t = cart.totals()) {
    const rows = [];
    if (t.kits) rows.push(["Kits", PP.money(t.kits)]);
    if (t.monthly) rows.push(t.free ? [`PantryPal+, first ${PP.plural(t.free, "month")}`, "Free"] : ["PantryPal+, first month", PP.money(t.monthly)]);
    if (t.kits) rows.push(["Shipping", t.shipping ? PP.money(t.shipping) : "Free"]);
    if (t.tax) rows.push(["Tax", PP.money(t.tax)]);
    return `<dl class="totals">
      ${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
      <div class="total"><dt>Total today</dt><dd data-total>${PP.money(t.today)}</dd></div>
    </dl>
    ${t.monthly ? `<p class="fine">Then ${PP.money(t.monthly)} a month for PantryPal+. Cancel anytime.</p>` : ""}`;
  };

  /* Drawer --------------------------------------------------------------- */

  const drawer = document.createElement("dialog");
  drawer.className = "cart";
  drawer.setAttribute("aria-labelledby", "cart-title");
  drawer.innerHTML = `
    <div class="cart-head">
      <h2 id="cart-title" tabindex="-1">Your cart</h2>
      <button class="close-btn" type="button" data-close-cart aria-label="Close cart">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg>
      </button>
    </div>
    <div class="cart-body"></div>
    <div class="cart-foot"></div>`;

  const live = document.createElement("p");
  live.className = "sr-only";
  live.setAttribute("role", "status");

  let undo = null;
  cart.removed = () => undo;

  function draw() {
    const count = cart.count();
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = count;
    });
    document.querySelectorAll("[data-open-cart]").forEach((el) => {
      el.setAttribute("aria-label", `Cart, ${PP.plural(count, "item")}`);
    });

    const active = drawer.contains(document.activeElement) ? document.activeElement : null;
    const wanted = active && active.dataset.cart ? [active.dataset.cart, active.dataset.id] : null;

    drawer.querySelector(".cart-body").innerHTML =
      (undo ? `<div class="cart-undo"><span>${undo.name} removed</span><button class="link-btn" type="button" data-cart="undo">Undo</button></div>` : "") +
      (count ? cart.lines().map(PP.lineHTML).join("") + offerHTML() : emptyHTML());

    drawer.querySelector(".cart-foot").innerHTML = count
      ? `${PP.totalsHTML()}<a class="btn btn-wide" href="#checkout">Check out</a>`
      : "";

    /* Keep keyboard focus where it was after redrawing */
    if (wanted) {
      const same = drawer.querySelector(`[data-cart="${wanted[0]}"][data-id="${wanted[1]}"]:not(:disabled)`);
      (same || drawer.querySelector("#cart-title")).focus();
    }
  }

  PP.lineHTML = function ({ product: p, qty }) {
    return `
      <div class="line">
        <div class="line-pic"><img src="${p.thumb}" alt=""></div>
        <p class="line-name">${p.name}<small>${PP.lineNote(p)}</small>${qty >= MAX ? `<small><strong>${MAX} is the most you can order at once.</strong></small>` : ""}</p>
        <p class="line-price">${p.freeMonths ? "Free" : PP.money(p.price * qty)}${p.freeMonths ? `<small>for ${PP.plural(p.freeMonths, "month")}</small>` : p.monthly ? "<small>a month</small>" : qty > 1 ? `<small>${PP.money(p.price)} each</small>` : ""}</p>
        <div class="line-tools">
          ${p.monthly ? "<span></span>" : PP.stepper(p.id, qty, p.name)}
          <button class="link-btn" type="button" data-cart="remove" data-id="${p.id}" aria-label="Remove ${p.name}">Remove</button>
        </div>
      </div>`;
  };

  function offerHTML() {
    const up = cart.upgrade();
    const hasKit = cart.lines().some((l) => !l.product.monthly);
    return (
      (up
        ? `<div class="offer">
            <p><strong>Have more shelves?</strong><br>The ${up.to.name} adds ${up.extra} for ${PP.money(up.cost)} more.</p>
            <button class="btn" type="button" data-cart="swap" data-id="${up.from.id}" data-to="${up.to.id}">Upgrade</button>
          </div>`
        : "") +
      (hasKit && !items.plus
        ? `<div class="offer">
            <p><strong>Add PantryPal+</strong><br>Meal plans and household sharing. ${PP.plusPrice()}. Optional.</p>
            <button class="btn" type="button" data-cart="add" data-id="plus">Add</button>
          </div>`
        : "")
    );
  }

  function emptyHTML() {
    return `
      <div class="cart-empty">
        <p>Your cart is empty. Count your shelves and choose the kit that matches.</p>
        <a class="btn" href="#shop">Shop kits</a>
        ${PP.lastOrder && PP.lastOrder() ? '<a href="#order">See your last receipt</a>' : ""}
      </div>`;
  }

  function say(text) {
    live.textContent = "";
    setTimeout(() => (live.textContent = text), 60);
  }

  function open() {
    if (drawer.open) return;
    if (typeof drawer.showModal !== "function") {
      location.hash = "checkout";
      return;
    }
    draw();
    drawer.showModal();
    drawer.querySelector("#cart-title").focus();
    document.documentElement.style.overflow = "hidden";
  }
  cart.open = open;

  function close() {
    drawer.close();
    document.documentElement.style.overflow = "";
  }
  drawer.addEventListener("close", () => {
    document.documentElement.style.overflow = "";
    if (undo) {
      undo = null;
      listeners.forEach((fn) => fn());
    }
  });
  drawer.addEventListener("click", (e) => {
    /* Links in the cart lead to another part of the page, so the cart gets out of the way */
    if (e.target === drawer || e.target.closest("[data-close-cart], a")) close();
  });

  /* Buttons inside the drawer and at checkout */
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cart]");
    if (!btn) return;
    const { cart: act, id, to } = btn.dataset;
    const p = byId[id];
    const before = undo;
    undo = null;

    if (act === "more") cart.add(id);
    if (act === "less" && items[id] > 1) set(id, items[id] - 1);
    else if (act === "less" || act === "remove") {
      undo = { id, qty: items[id], name: p.name };
      cart.remove(id);
      say(`${p.name} removed.`);
    }
    if (act === "swap") {
      cart.swap(id, to);
      say(`Changed to the ${byId[to].name}.`);
    }
    if (act === "add") {
      cart.add(id);
      say(`${p.name} added.`);
    }
    if (act === "undo" && before) cart.add(before.id, before.qty);
  });

  /* Add-to-cart and cart links anywhere on the site */
  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open-cart]");
    if (opener) {
      e.preventDefault();
      open();
      return;
    }
    const btn = e.target.closest("[data-add]");
    if (!btn || btn.dataset.busy) return;

    const extra = (btn.dataset.with || "").split(" ").filter((id) => byId[id] && !items[id]);
    cart.add(btn.dataset.add, Number(btn.dataset.qty) || 1);
    extra.forEach((id) => cart.add(id));
    say(`${byId[btn.dataset.add].name} added to your cart.`);

    const label = btn.querySelector("[data-label]") || btn;
    const before = label.innerHTML;
    btn.dataset.busy = "1";
    btn.classList.add("is-done");
    label.textContent = "Added";
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.classList.remove("is-bumped");
      void el.offsetWidth;
      el.classList.add("is-bumped");
    });
    setTimeout(open, 420);
    setTimeout(() => {
      delete btn.dataset.busy;
      btn.classList.remove("is-done");
      label.innerHTML = before;
    }, 1500);
  });

  /* Another tab changed the cart, or the visitor came back with the Back button */
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    items = load();
    listeners.forEach((fn) => fn());
  });
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    items = load();
    if (drawer.open) close();
    listeners.forEach((fn) => fn());
  });

  document.body.append(drawer, live);
  cart.onChange(draw);
  draw();
})();
