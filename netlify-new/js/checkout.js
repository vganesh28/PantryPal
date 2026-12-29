/* Checkout and the receipt
   Checkout appears near the bottom of the page once there's something in the cart. Paying happens in the
   Virtual Enterprise portal: js/pay.js moves the cart there. VE sends the buyer back to /#order, and what was moved
   becomes the receipt. People without a VE account can place a demo order. Nothing is sent to anyone from here,
   and no payment details are asked for. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const page = document.querySelector("[data-checkout]");
  const receipt = document.querySelector("[data-order]");
  if (!page || !receipt) return;

  const ORDER = "pantrypal.store.order";
  const $ = (sel, root = page) => root.querySelector(sel);
  const summary = $("[data-summary]");
  const button = $("[data-pay]");

  const safe = (text) => {
    const el = document.createElement("i");
    el.textContent = text;
    return el.innerHTML;
  };
  const list = (rows) => rows.map(([id, n]) => (n > 1 ? `${n} × ${PP.product(id).name}` : PP.product(id).name)).join(" and ");

  /* Your order ----------------------------------------------------------------- */

  let wanted = false; // true once somebody has gone to checkout, so it doesn't vanish if they empty the cart there
  let moving = null; // the kit on its way to VE
  let trouble = "";

  function draw() {
    const lines = PP.cart.lines();
    const kits = lines.filter((l) => !l.product.monthly);
    const removed = PP.cart.removed();
    page.hidden = !lines.length && !wanted;
    $("[data-empty]").hidden = Boolean(lines.length);
    $("[data-check-in]").hidden = !lines.length && !removed;
    $("[data-check-pay]").hidden = !kits.length;
    $("[data-only-plus]").hidden = !lines.length || Boolean(kits.length);
    $("[data-plus-note]").hidden = !PP.cart.qty("plus");

    const active = summary.contains(document.activeElement) ? document.activeElement.dataset : null;
    summary.innerHTML =
      (removed ? `<div class="cart-undo"><span>${removed.name} removed</span><button class="link-btn" type="button" data-cart="undo">Undo</button></div>` : "") +
      lines.map(PP.lineHTML).join("") +
      (lines.length ? PP.totalsHTML() : "");
    if (active && active.cart) {
      const same = $(`[data-cart="${active.cart}"][data-id="${active.id}"]:not(:disabled)`, summary) || $("[data-cart]", summary);
      if (same) same.focus();
    }
    drawPay(kits);
  }

  /* The button says what pressing it will do now, and the lines under it say where every kit is */
  function drawPay(kits) {
    const { moved, missing, extra } = PP.pay;
    const there = moved(), left = missing(), over = extra(), some = kits.some((l) => there[l.product.id]);
    button.disabled = Boolean(moving);
    $("[data-pay-label]").textContent = moving ? "Moving your cart" : left.length ? "Continue to VE checkout" : "Go to your VE cart";
    $("[data-pay-sum]").textContent = moving || !left.length || some ? "" : PP.money(PP.cart.totals().today);

    const rows = moving || some ? kits.map(({ product: p, qty }) => {
      const n = Math.min(qty, there[p.id] || 0);
      const say = p.id === moving ? "On its way" : n === qty ? "In your VE cart" : n ? `${n} of ${qty} in your VE cart` : "Not there yet";
      return `<li class="${n === qty ? "is-there" : p.id === moving ? "is-moving" : ""}"><b>${qty > 1 ? `${qty} × ` : ""}${p.name}</b> <span>${say}</span></li>`;
    }) : [];
    $("[data-pay-list]").innerHTML = rows.join("");

    const say = [];
    if (!moving && trouble === "blocked") say.push(`Your browser blocked the new tab. Open each kit here instead: ${left.map(([id, n]) => `<a href="${PP.pay.link(id, n)}" target="${PP.pay.tab}" data-by-hand="${id}">${list([[id, n]])}</a>`).join(", ")}.`);
    if (!moving && trouble === "closed") say.push("The VE tab was closed before everything moved. Press the button to carry on.");
    if (!moving && trouble === "slow") say.push("VE isn't answering right now. Check your connection, then try again.");
    if (!moving && kits.length && !left.length) say.push(`Everything is in your VE cart. Sign in and pay there. If that cart looks empty, <button class="link-btn" type="button" data-pay-again>add it all again</button>.`);
    if (!moving && over.length) say.push(`Your VE cart still has ${list(over)}, which ${over.length > 1 || over[0][1] > 1 ? "aren't" : "isn't"} in your cart here. You can take ${over.length > 1 || over[0][1] > 1 ? "them" : "it"} out in the VE cart.`);
    const text = say.map((s) => `<p>${s}</p>`).join("");
    const box = $("[data-pay-say]");
    if (box.dataset.was !== text) {
      box.innerHTML = text;
      box.dataset.was = text;
    }
  }
  PP.cart.onChange(draw);

  async function pay() {
    trouble = "";
    const end = await PP.pay.move((id) => {
      moving = id;
      draw();
    });
    moving = null;
    trouble = end === "done" ? "" : end;
    draw();
  }
  button.addEventListener("click", pay);
  page.addEventListener("click", (e) => {
    if (e.target.closest("[data-pay-again]")) {
      PP.pay.forget();
      pay();
    }
    const byHand = e.target.closest("[data-by-hand]");
    if (byHand) {
      const [id, n] = PP.pay.missing().find((m) => m[0] === byHand.dataset.byHand);
      setTimeout(() => {
        PP.pay.note(id, n);
        if (!PP.pay.missing().length) trouble = "";
        draw();
      }, 300);
    }
  });

  /* Orders ----------------------------------------------------------------------------- */

  /* items: { kit: quantity } */
  function save(kind, items, name) {
    const now = new Date(), two = (n) => String(n).padStart(2, "0");
    const rows = Object.entries(items).map(([id, qty]) => ({ p: PP.product(id), qty })).filter(({ p }) => p);
    const kits = rows.reduce((sum, { p, qty }) => sum + (p.monthly ? 0 : p.price * qty), 0);
    const plus = rows.find(({ p }) => p.monthly);
    const order = {
      kind,
      name,
      number: `PP-${String(now.getFullYear()).slice(2)}${two(now.getMonth() + 1)}${two(now.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`,
      placed: now.toISOString(),
      items: rows.map(({ p, qty }) => ({ id: p.id, name: p.name, note: PP.lineNote(p), price: p.price, qty, monthly: Boolean(p.monthly), free: p.freeMonths || 0 })),
      totals: { kits, monthly: plus ? plus.p.price : 0, free: plus ? plus.p.freeMonths || 0 : 0, shipping: PP.settings.shipping, tax: 0, today: kits + PP.settings.shipping + (plus && !plus.p.freeMonths ? plus.p.price : 0) }
    };
    try {
      localStorage.setItem(ORDER, JSON.stringify(order));
    } catch (e) {
      last = order; // storage is blocked: the receipt lasts until the page closes
    }
    wanted = false;
    return order;
  }

  let last = null;
  PP.lastOrder = function () {
    try {
      const order = JSON.parse(localStorage.getItem(ORDER)) || last;
      return order && Array.isArray(order.items) && order.totals ? order : null;
    } catch (e) {
      return last;
    }
  };

  /* Back from VE after paying: what was moved there becomes the order, and leaves the cart here */
  function finish() {
    const items = PP.pay.moved();
    if (!Object.keys(items).length) return;
    const bought = { ...items };
    if (PP.cart.qty("plus")) bought.plus = 1;
    save("ve", bought);
    PP.pay.forget();
    Object.entries(bought).forEach(([id, n]) => PP.cart.set(id, PP.cart.qty(id) - n));
  }

  $("[data-demo]").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!PP.cart.count()) return;
    const field = e.target.elements["demo-name"];
    save("demo", Object.fromEntries(PP.cart.lines().map((l) => [l.product.id, l.qty])), field.value.trim());
    field.value = "";
    PP.cart.clear();
    PP.go("order");
  });

  /* The receipt ------------------------------------------------------------------------ */

  const o = (name) => receipt.querySelector(`[data-o="${name}"]`);

  function showReceipt() {
    const order = PP.lastOrder();
    receipt.hidden = false;
    document.body.classList.add("has-order");
    receipt.querySelector("[data-receipt]").hidden = receipt.querySelector("[data-print]").hidden = !order;
    if (!order) {
      /* Paid on another device, or this browser keeps nothing */
      o("title").textContent = "Thanks. Your order is in.";
      o("lead").textContent = "Your Virtual Enterprise account has the order number and the receipt.";
      o("ship").hidden = true;
      o("mail").href = `mailto:${PP.settings.email}`;
      return;
    }
    const demo = order.kind === "demo", ship = order.ship; // orders from the earlier checkout have an address
    const first = (order.name || (ship && ship.name) || "").split(/\s+/)[0];
    const date = new Date(order.placed).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    o("title").textContent = `Thanks${first ? `, ${first}` : ""}. ${demo ? "Your demo order is in." : "Your order is in."}`;
    const number = `<span class="nowrap">${safe(order.number)}</span>`;
    o("lead").innerHTML = demo ? `Demo order ${number}, placed ${date}. Nothing was charged and nothing will ship.` : `Order ${number}, placed ${date}. Your Virtual Enterprise account has the payment.`;
    o("number").innerHTML = `${demo ? "Demo receipt" : "Receipt"} for order ${number}`;
    o("ship").hidden = !ship;
    if (ship) o("address").textContent = [ship.name, ship.firm, ship.street, `${ship.city}, ${ship.state} ${ship.zip}`, ship.email].filter(Boolean).join("\n");
    o("mail").href = `mailto:${PP.settings.email}?subject=${encodeURIComponent(`Order ${order.number}`)}`;
    o("lines").innerHTML =
      order.items
        .map((i) => {
          const p = PP.product(i.id);
          return `<div class="line">
          <div class="line-pic">${p ? `<img src="${p.thumb}" alt="">` : ""}</div>
          <p class="line-name">${safe(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ""}<small>${safe(i.note)}</small></p>
          <p class="line-price">${i.free ? "Free" : PP.money(i.price * i.qty)}${i.free ? `<small>for ${PP.plural(i.free, "month")}</small>` : i.monthly ? "<small>a month</small>" : ""}</p>
        </div>`;
        })
        .join("") + PP.totalsHTML(order.totals);
  }

  receipt.querySelector("[data-print]").addEventListener("click", () => window.print());
  receipt.querySelector("[data-again]").addEventListener("click", () => {
    PP.closeReceipt();
    PP.go("shop");
  });

  /* Called by site.js just before the page moves to one of these, so there's something to move to.
     arriving is true when the visitor just came to the site with this place in the address, as VE does after payment. */
  PP.openCheckout = function (id, arriving) {
    if (id === "order") {
      if (arriving) finish();
      if (arriving || PP.lastOrder()) {
        showReceipt();
        draw();
        return receipt;
      }
    }
    wanted = true;
    draw();
    return page;
  };
  PP.closeReceipt = function () {
    receipt.hidden = true;
    document.body.classList.remove("has-order");
  };

  /* The VE tab came back to this site and finished the order: this tab shows it too */
  window.addEventListener("storage", (e) => {
    if (e.key === ORDER && e.newValue && !page.hidden) {
      wanted = false;
      showReceipt();
      receipt.scrollIntoView();
    }
    if (e.key === ORDER || e.key === "pantrypal.store.moved") draw();
  });

  draw();
})();
