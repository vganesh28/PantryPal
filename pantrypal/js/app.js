/* The PantryPal app, as a working model
   A small shelf of five jars and the phone screen that goes with it. Using an item lowers it,
   low items join the grocery list, and items close to their date turn the light amber.
   The 3D shelf (js/3d/shelf.js) listens to this and moves the jars. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const phone = document.querySelector("[data-phone]");
  if (!phone) return;

  const STEP = 20; // percent used each time
  const LOW = 20; // percent left that puts an item on the grocery list
  const SOON = 7; // days left that turn the light amber

  const FULL = {
    pasta: { name: "Pasta", size: "16 oz", fresh: 240 },
    tomato: { name: "Tomato sauce", size: "24 oz", fresh: 11 },
    oats: { name: "Oats", size: "42 oz", fresh: 90 },
    beans: { name: "Black beans", size: "1 lb", fresh: 300 },
    rice: { name: "Rice", size: "2 lb", fresh: 365 }
  };
  const START = { pasta: 100, tomato: 100, oats: 80, beans: 60, rice: 40 };
  const MEALS = [
    { name: "Tomato basil pasta", uses: ["pasta", "tomato"], time: 20 },
    { name: "Black bean rice bowls", uses: ["beans", "rice"], time: 25 },
    { name: "Pasta and bean soup", uses: ["pasta", "beans", "tomato"], time: 35 },
    { name: "Tomato rice", uses: ["tomato", "rice"], time: 30 },
    { name: "Overnight oats", uses: ["oats"], time: 5 }
  ];

  const ids = Object.keys(FULL);
  const listeners = [];
  const tell = (what, detail) => listeners.forEach((fn) => fn(what, detail));

  /* on: what's on the shelf. left: percent. days: until its date. */
  const fresh = (left, day = 1) => ({ day, on: [...ids], left: { ...left }, days: Object.fromEntries(ids.map((id) => [id, FULL[id].fresh - day + 1])) });

  let state = fresh(START);
  let tab = "pantry";
  let note = "";
  let drawn = "";

  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const list = (names) => (names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);
  const here = (id) => state.on.includes(id);
  const soon = () => ids.filter((id) => here(id) && state.left[id] > 0 && state.days[id] <= SOON).sort((a, b) => state.days[a] - state.days[b]);
  const low = () => ids.filter((id) => here(id) && state.left[id] <= LOW);

  function when(days) {
    if (days < 0) return "past its date";
    if (days === 0) return "use it today";
    if (days === 1) return "use it by tomorrow";
    return `use it within ${days} days`;
  }

  function useSome(use) {
    const before = low();
    use.forEach((id) => (state.left[id] = Math.max(0, state.left[id] - STEP)));
    tell("pour", use);
    const added = low().filter((id) => !before.includes(id));
    if (added.length) return `${list(added.map((id) => FULL[id].name))} ${added.length > 1 ? "are" : "is"} running low, so ${added.length > 1 ? "they're" : "it's"} on the list.`;
    return `${list(use.map((id) => `${FULL[id].name}, ${state.left[id]}% left`))}.`;
  }

  /* Drawing --------------------------------------------------------------- */

  function pantryHTML() {
    if (!state.on.length) return `<p class="phone-empty">Nothing here yet. Put something on the shelf and it shows up.</p>`;
    return ids
      .filter(here)
      .map((id) => {
        const left = state.left[id], days = state.days[id];
        const detail = left > 0 && days <= SOON ? `<span class="is-soon">${when(days).replace(/^./, (c) => c.toUpperCase())}</span>` : `<span>${FULL[id].size}</span>`;
        return `<div class="phone-row"><b>${FULL[id].name}</b><span>${left ? left + "%" : "Out"}</span>${detail}
          <div class="phone-bar"><i class="${left <= LOW ? "is-low" : ""}" style="transform: scaleX(${left / 100})"></i></div></div>`;
      })
      .join("");
  }

  function groceryHTML() {
    const need = low();
    if (!need.length) return `<p class="phone-empty">Nothing is running low. Use something from the shelf and it will show up here.</p>`;
    return need.map((id) => `<div class="phone-row"><b>${FULL[id].name}</b><span>${FULL[id].size}</span><span>${state.left[id] ? state.left[id] + "% left" : "All gone"}</span></div>`).join("");
  }

  function mealsHTML() {
    const first = soon();
    const rescues = (m) => m.uses.filter((id) => first.includes(id));
    const can = MEALS.filter((m) => m.uses.every((id) => here(id) && state.left[id] > 0)).sort((a, b) => rescues(b).length - rescues(a).length);
    if (!can.length) return `<p class="phone-empty">Not enough left for a meal. Restock the shelf to start again.</p>`;
    return can
      .map((m) => {
        const saves = rescues(m);
        return `<div class="phone-meal"><b>${m.name}</b>
          <p>${saves.length ? `<span class="is-soon">Uses up the ${lower(FULL[saves[0]].name)}.</span> ` : ""}You have everything. ${m.time} minutes.</p>
          <button class="btn" type="button" data-cook="${MEALS.indexOf(m)}">Cook this</button></div>`;
      })
      .join("");
  }

  function draw() {
    const first = soon(), need = low();
    const status = first.length
      ? `${FULL[first[0]].name}: ${when(state.days[first[0]])}.${first.length > 1 ? ` ${first.length - 1} more to use soon.` : ""}`
      : "You're good. Nothing needs using up.";
    const title = { pantry: "Pantry", grocery: "Grocery list", meals: "Meals" }[tab];
    const html = `
      <div class="phone-top"><p class="phone-day">Day ${state.day}</p><h3>${title}</h3><p role="status">${note || status}</p></div>
      <div class="phone-body" tabindex="0" aria-label="${title}">${{ pantry: pantryHTML, grocery: groceryHTML, meals: mealsHTML }[tab]()}</div>
      <div class="phone-tabs">
        <button type="button" data-tab="pantry" aria-pressed="${tab === "pantry"}">Pantry</button>
        <button type="button" data-tab="grocery" aria-pressed="${tab === "grocery"}">Grocery${need.length ? `<em>${need.length}</em>` : ""}</button>
        <button type="button" data-tab="meals" aria-pressed="${tab === "meals"}">Meals</button>
      </div>`;
    phone.classList.toggle("is-amber", first.length > 0);
    if (html !== drawn) {
      /* Bars slide from where they were, and keyboard focus stays put */
      const body = phone.querySelector(".phone-body"), top = body ? body.scrollTop : 0;
      const was = phone.contains(document.activeElement) ? document.activeElement.dataset : null;
      const back = was && (was.tab ? `[data-tab="${was.tab}"]` : was.cook ? `[data-cook="${was.cook}"]` : null);
      const bars = [...phone.querySelectorAll(".phone-bar i")].map((i) => i.style.transform);
      phone.innerHTML = drawn = html;
      phone.querySelector(".phone-body").scrollTop = top;
      if (tab === "pantry" && bars.length === state.on.length) {
        phone.querySelectorAll(".phone-bar i").forEach((i, k) => {
          const to = i.style.transform;
          if (to === bars[k]) return;
          i.style.transform = bars[k];
          i.getBoundingClientRect();
          i.style.transform = to;
        });
      }
      if (back) (phone.querySelector(back) || phone.querySelector('[aria-pressed="true"]')).focus({ preventScroll: true });
    }
    tell("draw");
  }

  /* After a moment the app goes back to its normal status line */
  let clear;
  function say(text) {
    note = text;
    clearTimeout(clear);
    clear = setTimeout(() => {
      note = "";
      draw();
    }, 3600);
  }

  /* Actions --------------------------------------------------------------- */

  const app = (PP.app = {
    ids,
    items: FULL,
    start: START,
    on: (fn) => listeners.push(fn),
    get state() { return state; },
    amber: () => soon(),
    draw,

    /* Show one moment of the scroll story */
    show(moment) {
      state = moment;
      tab = moment.tab || "pantry";
      note = moment.note || "";
      clearTimeout(clear);
      draw();
    },
    fresh,

    use(id) {
      if (state.left[id] === 0) say(`The ${lower(FULL[id].name)} is gone. It's on your grocery list.`);
      else say(useSome([id]));
      draw();
    },
    skip() {
      state.day += 5;
      ids.forEach((id) => (state.days[id] -= 5));
      const first = soon();
      if (first.length) say(`${FULL[first[0]].name}: ${when(state.days[first[0]])}. Check Meals for ideas.`);
      else note = "";
      tell("skip");
      draw();
    },
    restock() {
      const day = state.day;
      state = fresh(Object.fromEntries(ids.map((id) => [id, 100])));
      state.day = day;
      tab = "pantry";
      say("Everything is full again. The camera read each barcode on the way in.");
      tell("restock");
      draw();
    }
  });

  phone.addEventListener("click", (e) => {
    const pick = e.target.closest("[data-tab]"), cook = e.target.closest("[data-cook]");
    if (pick) {
      tab = pick.dataset.tab;
      note = "";
      tell("touch");
    } else if (cook) {
      const meal = MEALS[cook.dataset.cook];
      tell("touch");
      useSome(meal.uses);
      say(`Enjoy the ${lower(meal.name)}! The shelf and the list are up to date.`);
    } else return;
    draw();
  });

  document.addEventListener("click", (e) => {
    const use = e.target.closest("[data-use]");
    if (use) app.use(use.dataset.use);
    else if (e.target.closest("[data-app-skip]")) app.skip();
    else if (e.target.closest("[data-app-restock]")) app.restock();
  });

  draw();
})();
