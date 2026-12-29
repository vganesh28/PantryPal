/* Paying in the Virtual Enterprise portal
   Every kit has a Buy Button there (veBuyButton in store-data.js). Opening it with ?qty=2 puts two of that kit in the
   visitor's VE cart. The whole cart moves over by opening each kit's button in the same new tab, one after another.
   What has moved is remembered in this browser for a few hours, so going back and forth never adds anything twice. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const KEY = "pantrypal.store.moved";
  const HOURS = 3;
  const TAB = "pantrypal-ve"; // the new tab's name, so every visit to VE uses the same one
  const WAIT = 20000; // how long VE gets to answer

  /* What's already in the VE cart: { kit: quantity } ---------------------------------- */

  let memory = null; // for browsers that block storage

  function moved() {
    let saved = memory;
    try {
      saved = JSON.parse(localStorage.getItem(KEY)) || memory;
    } catch (e) {
      /* Storage is blocked or the note is damaged */
    }
    return saved && saved.items && Date.now() - saved.at < HOURS * 3600000 ? saved.items : {};
  }

  function note(id, qty) {
    const items = moved();
    items[id] = (items[id] || 0) + qty;
    memory = { at: Date.now(), items };
    try {
      localStorage.setItem(KEY, JSON.stringify(memory));
    } catch (e) {
      /* It still works until the page closes */
    }
  }

  function forget() {
    memory = null;
    try {
      localStorage.removeItem(KEY);
    } catch (e) {
      /* Nothing was saved */
    }
  }

  const kits = () => PP.cart.lines().filter((l) => l.product.veBuyButton);
  const missing = () => kits().map((l) => [l.product.id, l.qty - (moved()[l.product.id] || 0)]).filter(([, n]) => n > 0);
  const extra = () => Object.entries(moved()).map(([id, n]) => [id, n - PP.cart.qty(id)]).filter(([, n]) => n > 0);
  const link = (id, qty) => `${PP.product(id).veBuyButton}?qty=${qty}`;

  /* Moving the cart ------------------------------------------------------------------------ */

  /* Pages in the background get slow timers. A worker's clock keeps going. */
  function until(test, ms) {
    return new Promise((done) => {
      const end = Date.now() + ms;
      let stop;
      const check = () => {
        const yes = test();
        if (!yes && Date.now() < end) return;
        stop();
        done(yes);
      };
      try {
        const clock = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 60)"])));
        clock.onmessage = check;
        stop = () => clock.terminate();
      } catch (e) {
        const timer = setInterval(check, 60);
        stop = () => clearInterval(timer);
      }
    });
  }

  /* This page can read the new tab's address until VE's page is in it. That's how it knows a kit has arrived. */
  function ours(tab) {
    try {
      return Boolean(tab.location.href);
    } catch (e) {
      return false;
    }
  }

  function cover(tab, text) {
    try {
      tab.document.title = "Moving your cart";
      tab.document.body.innerHTML = `<p style="margin:0;display:grid;place-items:center;height:90vh;font:600 1.3rem/1.5 Poppins,'Segoe UI',system-ui,sans-serif;color:#23272c;text-align:center">${text}</p>`;
    } catch (e) {
      /* Only the words are missing */
    }
  }

  /* Ends with "done", "blocked", "closed" or "slow". Everything that arrived before a problem is remembered. */
  async function move(step) {
    const todo = missing();
    const tab = window.open(todo.length ? "" : PP.settings.veCart, TAB);
    if (!tab) return "blocked";
    tab.focus();
    for (const [i, [id, qty]] of todo.entries()) {
      step(id);
      if (!ours(tab)) {
        tab.location.replace("about:blank");
        await until(() => tab.closed || ours(tab), WAIT);
      }
      if (tab.closed) return "closed";
      cover(tab, `Moving your cart to Virtual Enterprise${todo.length > 1 ? `,<br>${i + 1} of ${todo.length}` : ""}`);
      tab.location.replace(link(id, qty));
      const there = await until(() => tab.closed || !ours(tab), WAIT);
      if (tab.closed) return "closed";
      if (!there) return "slow";
      note(id, qty);
    }
    return "done";
  }

  PP.pay = { moved, note, forget, missing, extra, link, move, tab: TAB };
})();
