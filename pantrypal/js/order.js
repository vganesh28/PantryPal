/* Order page: shows the receipt for the last order placed in this browser */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const page = document.querySelector("[data-order]");
  if (!page) return;

  let order = null;
  try {
    order = JSON.parse(localStorage.getItem("pantrypal.order"));
  } catch (e) {
    /* No order saved, or storage is blocked */
  }
  if (!order || !Array.isArray(order.items) || !order.ship) {
    document.querySelector("[data-no-order]").hidden = false;
    return;
  }

  const at = (name) => page.querySelector(`[data-o="${name}"]`);
  const safe = (text) => {
    const el = document.createElement("i");
    el.textContent = text;
    return el.innerHTML;
  };
  const { ship } = order;
  const kits = order.items.filter((i) => !i.monthly && PP.product(i.id));

  document.getElementById("order-title").textContent = `Thanks, ${ship.name.split(/\s+/)[0]}. Your order is in.`;
  page.querySelectorAll('[data-o="number"]').forEach((el) => (el.textContent = order.number));
  at("date").textContent = new Date(order.placed).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const biggest = Math.max(0, ...kits.map((i) => PP.product(i.id).shelves));
  page.querySelector("[data-viewer]").dataset.shelves = biggest || 2;
  if (window.Pantry && window.Pantry.viewer) window.Pantry.viewer.show(biggest || 2);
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
  if (pay.length) {
    const links = page.querySelector("[data-pay-links]");
    pay.forEach((i) => {
      const a = document.createElement("a");
      a.className = "btn";
      a.href = PP.product(i.id).veBuyButton;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = `Pay for ${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}`;
      links.append(a);
    });
    page.querySelector("[data-pay]").hidden = false;
  }

  page.querySelector("[data-print]").addEventListener("click", () => window.print());
  page.hidden = false;
  document.getElementById("order-title").focus({ preventScroll: true });
})();
