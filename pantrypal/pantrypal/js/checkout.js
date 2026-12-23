/* Checkout and the receipt
   Checkout appears near the bottom of the page once there's something in the cart. It checks the form,
   saves the order in this browser and turns into the receipt. Nothing is sent anywhere,
   and no payment details are asked for. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const page = document.querySelector("[data-checkout]");
  const receipt = document.querySelector("[data-order]");
  if (!page || !receipt) return;

  const form = page.querySelector("[data-form]");
  const summary = page.querySelector("[data-summary]");
  const DRAFT = "pantrypal.store.details";
  const ORDER = "pantrypal.store.order";

  const STATES =
    "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming";
  STATES.split(",").forEach((s) => form.elements.state.add(new Option(s.slice(3), s.slice(0, 2))));

  /* Your order ----------------------------------------------------------------- */

  let wanted = false; // true once somebody has gone to checkout, so it doesn't vanish if they empty the cart there

  function draw() {
    const lines = PP.cart.lines();
    const removed = PP.cart.removed();
    page.hidden = !lines.length && !wanted;
    page.querySelector("[data-empty]").hidden = Boolean(lines.length);
    page.querySelector("[data-check-in]").hidden = !lines.length && !removed;
    form.hidden = !lines.length;
    form.querySelector("[data-button-total]").textContent = `, ${PP.money(PP.cart.totals().today)}`;

    const active = summary.contains(document.activeElement) ? document.activeElement.dataset : null;
    summary.innerHTML =
      (removed ? `<div class="cart-undo"><span>${removed.name} removed</span><button class="link-btn" type="button" data-cart="undo">Undo</button></div>` : "") +
      lines.map(PP.lineHTML).join("") +
      (lines.length ? PP.totalsHTML() : "");
    if (active && active.cart) {
      const same = summary.querySelector(`[data-cart="${active.cart}"][data-id="${active.id}"]:not(:disabled)`) || summary.querySelector("[data-cart]");
      if (same) same.focus();
    }
  }
  PP.cart.onChange(draw);

  /* Form --------------------------------------------------------------------------- */

  const CHECKS = {
    email: (v) => (!v ? "Enter your email address." : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Enter an email address like name@example.com."),
    name: (v) => (v ? "" : "Enter your full name."),
    street: (v) => (v ? "" : "Enter your street address."),
    city: (v) => (v ? "" : "Enter your city."),
    state: (v) => (v ? "" : "Choose your state."),
    zip: (v) => (!v ? "Enter your ZIP code." : /^\d{5}(-\d{4})?$/.test(v) ? "" : "Enter a ZIP code with 5 digits, like 08840.")
  };
  const value = (name) => form.elements[name].value.trim();

  function check(name) {
    const field = form.elements[name];
    const message = CHECKS[name](value(name));
    const box = document.getElementById(`${name}-error`);
    box.textContent = message;
    box.hidden = !message;
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    return !message;
  }

  /* Keep what was typed if the visitor reloads the page or comes back in this tab */
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT)) || {};
    Object.keys(saved).forEach((k) => form.elements[k] && (form.elements[k].value = saved[k]));
  } catch (e) {
    /* Nothing saved */
  }
  form.addEventListener("input", (e) => {
    if (e.target.getAttribute("aria-invalid")) check(e.target.name);
    try {
      sessionStorage.setItem(DRAFT, JSON.stringify(Object.fromEntries(new FormData(form))));
    } catch (err) {
      /* Private mode */
    }
  });
  form.addEventListener("focusout", (e) => {
    if (CHECKS[e.target.name] && value(e.target.name)) check(e.target.name);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const wrong = Object.keys(CHECKS).filter((name) => !check(name));
    if (wrong.length) {
      form.elements[wrong[0]].focus();
      return;
    }
    if (!PP.cart.count()) return;

    const now = new Date();
    const two = (n) => String(n).padStart(2, "0");
    const order = {
      number: `PP-${String(now.getFullYear()).slice(2)}${two(now.getMonth() + 1)}${two(now.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`,
      placed: now.toISOString(),
      items: PP.cart.lines().map(({ product: p, qty }) => ({ id: p.id, name: p.name, note: PP.lineNote(p), price: p.price, qty, monthly: Boolean(p.monthly) })),
      totals: PP.cart.totals(),
      ship: Object.fromEntries(["email", "name", "firm", "street", "city", "state", "zip"].map((k) => [k, value(k)]))
    };
    try {
      localStorage.setItem(ORDER, JSON.stringify(order));
      sessionStorage.removeItem(DRAFT);
    } catch (err) {
      form.querySelector("[data-blocked]").hidden = false; // the cart is left as it was
      return;
    }
    form.reset();
    wanted = false;
    PP.cart.clear();
    PP.go("order");
  });

  /* The receipt ------------------------------------------------------------------------ */

  PP.lastOrder = function () {
    try {
      const order = JSON.parse(localStorage.getItem(ORDER));
      return order && Array.isArray(order.items) && order.ship && order.totals ? order : null;
    } catch (e) {
      return null; // none saved, or storage is blocked
    }
  };

  const safe = (text) => {
    const el = document.createElement("i");
    el.textContent = text;
    return el.innerHTML;
  };

  function showReceipt() {
    const order = PP.lastOrder();
    receipt.hidden = !order;
    document.body.classList.toggle("has-order", Boolean(order));
    if (!order) return false;

    const { ship } = order;
    const at = (name) => receipt.querySelector(`[data-o="${name}"]`);
    receipt.querySelector("#order-title").textContent = `Thanks, ${ship.name.split(/\s+/)[0]}. Your order is in.`;
    receipt.querySelectorAll('[data-o="number"]').forEach((el) => (el.textContent = order.number));
    at("date").textContent = new Date(order.placed).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    at("address").textContent = [ship.name, ship.firm, ship.street, `${ship.city}, ${ship.state} ${ship.zip}`, ship.email].filter(Boolean).join("\n");
    at("mail").href = `mailto:${PP.settings.email}?subject=${encodeURIComponent(`Order ${order.number}`)}`;
    at("lines").innerHTML =
      order.items
        .map((i) => {
          const p = PP.product(i.id);
          return `<div class="line">
          <div class="line-pic">${p ? `<img src="${p.thumb}" alt="">` : ""}</div>
          <p class="line-name">${safe(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ""}<small>${safe(i.note)}</small></p>
          <p class="line-price">${PP.money(i.price * i.qty)}${i.monthly ? "<small>a month</small>" : ""}</p>
        </div>`;
        })
        .join("") + PP.totalsHTML(order.totals);

    /* Virtual Enterprise Buy Button links, when they are set in store-data.js */
    const pay = order.items.filter((i) => (PP.product(i.id) || {}).veBuyButton);
    receipt.querySelector("[data-pay]").hidden = !pay.length;
    receipt.querySelector("[data-pay-links]").replaceChildren(
      ...pay.map((i) => {
        const a = document.createElement("a");
        a.className = "btn";
        a.href = PP.product(i.id).veBuyButton;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = `Pay for ${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}`;
        return a;
      })
    );
    return true;
  }

  receipt.querySelector("[data-print]").addEventListener("click", () => window.print());
  receipt.querySelector("[data-again]").addEventListener("click", () => {
    PP.closeReceipt();
    PP.go("shop");
  });

  /* Called by site.js just before the page moves to one of these, so there's something to move to */
  PP.openCheckout = function (id) {
    if (id === "order" && showReceipt()) return receipt;
    wanted = true;
    draw();
    return page;
  };
  PP.closeReceipt = function () {
    receipt.hidden = true;
    document.body.classList.remove("has-order");
    form.reset();
  };

  draw();
})();
