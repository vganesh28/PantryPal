/* Checkout: shows the cart, checks the form, saves the order in this browser
   and opens the receipt. Nothing is sent anywhere and no payment details are asked for. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const page = document.querySelector("[data-checkout]");
  if (!page) return;

  const form = page.querySelector("[data-form]");
  const summary = page.querySelector("[data-summary]");
  const empty = page.querySelector("[data-empty]");
  const DRAFT = "pantrypal.details";

  const STATES =
    "AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming";
  STATES.split(",").forEach((s) => form.elements.state.add(new Option(s.slice(3), s.slice(0, 2))));

  /* Order summary ---------------------------------------------------------- */

  let placed = false; // true while the receipt loads, so the emptied cart doesn't flash up

  function draw() {
    if (placed) return;
    const lines = PP.cart.lines();
    const removed = PP.cart.removed();
    page.classList.toggle("is-empty", !lines.length);
    empty.hidden = Boolean(lines.length);
    const total = PP.money(PP.cart.totals().today);
    form.querySelector("[data-button-total]").textContent = `, ${total}`;
    page.querySelector("#side-title").textContent = `Your order, ${total}`;

    const active = summary.contains(document.activeElement) ? document.activeElement.dataset : null;
    summary.innerHTML =
      (removed ? `<div class="cart-undo"><span>${removed.name} removed</span><button class="link-btn" type="button" data-cart="undo">Undo</button></div>` : "") +
      lines.map(PP.lineHTML).join("") +
      PP.totalsHTML();
    if (active && active.cart) {
      const same = summary.querySelector(`[data-cart="${active.cart}"][data-id="${active.id}"]:not(:disabled)`) || summary.querySelector("[data-cart]");
      if (same) same.focus();
    }
  }
  PP.cart.onChange(draw);
  draw();
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    placed = false;
    draw();
  });

  /* On phones the summary folds down to one line above the form */
  const fold = page.querySelector("[data-fold]");
  fold.addEventListener("click", () => {
    const open = fold.parentElement.classList.toggle("is-open");
    fold.setAttribute("aria-expanded", String(open));
    fold.textContent = open ? "Hide" : "Show or edit";
  });
  fold.textContent = "Show or edit";

  /* Form ---------------------------------------------------------------------- */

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

  /* Keep what was typed if the visitor leaves and comes back in this tab */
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
      localStorage.setItem("pantrypal.order", JSON.stringify(order));
      sessionStorage.removeItem(DRAFT);
    } catch (err) {
      form.querySelector("[data-blocked]").hidden = false; // the cart is left as it was
      return;
    }
    placed = true;
    PP.cart.clear();
    location.href = "order.html";
  });
})();
