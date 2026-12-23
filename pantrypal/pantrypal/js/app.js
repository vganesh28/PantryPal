/* The PantryPal app, as a working model
   Keeps the shelf, the app and the grocery list in step. Using an item lowers it, low items join the
   grocery list, and items close to their date turn the light amber.
   js/app-screens.js draws the screens. js/story.js listens in, and changes the jars and the light.
   1 The state   2 What people do   3 Taps   4 The still phones */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const { FOOD, EXTRA, RECIPES, TO_BUY, draw, soon, low, within, lower, list } = PP.screens;

  /* 1 The state -------------------------------------------------------------------- */

  const STEP = 20; // percent used each time
  const START = { pasta: 100, tomato: 100, oats: 80, beans: 60, rice: 40, flour: 60, granola: 20, sugar: 80 };

  const all = Object.keys(FOOD);
  const ids = all.filter((id) => FOOD[id].shelf === 1); // the five jars in the pictures

  /* on: which jars are on the shelf. left: percent. days: until its date.
     extra: what people added to the list themselves. ticked: what's in the basket.
     page: an open item or recipe. touched: the item that just changed. */
  const fresh = (left = START) => ({
    day: 1,
    on: [...ids],
    left: { ...left },
    days: Object.fromEntries(all.map((id) => [id, FOOD[id].fresh])),
    extra: Object.keys(EXTRA),
    ticked: [],
    tab: "pantry",
    page: null,
    touched: null,
    note: null
  });

  function pass(s, days) {
    s.day += days;
    all.forEach((id) => (s.days[id] -= days));
    return s;
  }

  let state = fresh();
  const phone = document.querySelector("[data-phone]");
  const listeners = [];

  function redraw() {
    if (!phone) return;
    const had = phone.contains(document.activeElement);
    draw(phone, state);
    if (had && !phone.contains(document.activeElement)) phone.querySelector(".page").focus({ preventScroll: true });
    /* On a small phone the list slides sideways, so bring what changed into view */
    const changed = phone.classList.contains("is-short") && phone.querySelector(".is-new");
    if (changed) {
      const row = changed.closest(".lists"), a = row.getBoundingClientRect(), b = changed.getBoundingClientRect();
      row.scrollBy({ left: (b.left + b.right - a.left - a.right) / 2, behavior: "smooth" });
    }
    listeners.forEach((fn) => fn());
  }

  /* A message that goes away by itself */
  let clear;
  function say(kind, title, text, banner) {
    state.note = { kind, title, text, banner };
    clearTimeout(clear);
    clear = setTimeout(() => {
      state.note = state.touched = null;
      redraw();
    }, banner ? 6500 : 3600);
  }

  /* 2 What people do ------------------------------------------------------------------ */

  function useSome(use) {
    const before = low(state);
    use.forEach((id) => (state.left[id] = Math.max(0, state.left[id] - STEP)));
    return low(state).filter((id) => !before.includes(id));
  }

  /* What to say about the tomato sauce, or whatever is closest to its date */
  function warning(s) {
    const [id] = soon(s), ideas = Object.values(RECIPES).filter((r) => r.uses.includes(id)).length;
    if (!id) return null;
    const by = s.days[id] < 0 ? "It's past its date." : `${within(s.days[id]).replace("Use w", "W")}.`;
    return { kind: "soon", title: `Use the ${lower(FOOD[id].name)} soon`, text: `${by}${ideas ? ` See ${ideas} ${ideas > 1 ? "recipes" : "recipe"}.` : ""}`, banner: true };
  }

  const app = (PP.app = {
    ids,
    items: FOOD,
    fresh,
    pass,
    warning,
    on: (fn) => listeners.push(fn),
    get state() { return state; },
    amber: () => soon(state),

    /* Show one moment of the scroll story */
    show(moment) {
      state = moment;
      clearTimeout(clear);
      redraw();
    },

    use(id) {
      const { name } = FOOD[id];
      state.touched = id;
      if (!state.left[id]) say("list", `The ${lower(name)} is gone`, "It's on your list.");
      else {
        const [added] = useSome([id]);
        if (!state.left[id]) say("list", `${name}: all gone`, "It's on your list.");
        else if (added) say("list", `${name}: running low`, "Added to your list.");
        else say("check", `You used some ${lower(name)}`, `${state.left[id]}% left`);
      }
      redraw();
    },

    cook(r) {
      const added = useSome(RECIPES[r].uses);
      Object.assign(state, { tab: "pantry", page: null, touched: null });
      say(added.length ? "list" : "check", `You cooked ${lower(RECIPES[r].name)}`, added.length ? `${list(added.map((id) => FOOD[id].name))} ${added.length > 1 ? "are" : "is"} low, and on your list.` : "Your shelf is up to date.");
      redraw();
    },

    tick(id) {
      state.ticked = state.ticked.includes(id) ? state.ticked.filter((other) => other !== id) : [...state.ticked, id];
      redraw();
    },

    /* Things people want that aren't on a shelf */
    add(names) {
      const more = names.map((name) => name.trim()).filter((name, i, every) => name && every.indexOf(name) === i && !state.extra.includes(name));
      state.extra = [...state.extra, ...more];
      if (more.length) say("list", `${list(more.map((name, i) => (i ? lower(name) : name)))}`, more.length > 1 ? "They're on your grocery list." : "It's on your grocery list.");
      redraw();
    },

    /* What's been bought goes back on the shelf. Eggs and spinach go in the fridge. */
    putAway() {
      const bought = state.ticked, back = bought.filter((id) => FOOD[id]);
      back.forEach((id) => {
        state.left[id] = 100;
        state.days[id] = FOOD[id].fresh;
      });
      state.extra = state.extra.filter((id) => !bought.includes(id));
      state.ticked = [];
      say("check", back.length ? `${list(back.map((id) => FOOD[id].name))}: full again` : "Ticked off your list", back.length ? "The camera read each barcode." : "Enjoy the groceries.");
      redraw();
    },

    skip() {
      pass(state, 5);
      Object.assign(state, { tab: "pantry", page: null, touched: null });
      const due = warning(state);
      if (due) say(due.kind, due.title, due.text, true);
      else say("check", "Five days later", "Nothing needs using up yet.");
      redraw();
    },

    restock() {
      const { day } = state;
      state = fresh(Object.fromEntries(all.map((id) => [id, 100])));
      state.day = day;
      say("check", "Everything is full again", "The camera read each barcode.");
      redraw();
    }
  });

  /* 3 Taps ------------------------------------------------------------------------------ */

  if (phone) {
    phone.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      const { tab, open, recipe, cook, tick, use, back, putaway, need } = button.dataset;
      const go = (to) => {
        Object.assign(state, { note: null, touched: null }, to);
        redraw();
      };
      if (tab) go({ tab, page: null });
      else if (open) go({ page: { item: open, from: state.page } });
      else if (recipe) go({ page: { recipe, from: state.page } });
      else if (back !== undefined) go({ page: state.page.from });
      else if (cook) app.cook(cook);
      else if (tick) app.tick(tick);
      else if (putaway !== undefined) app.putAway();
      else if (need !== undefined) app.add(TO_BUY);
      else if (use) app.use(use);
    });

    phone.addEventListener("submit", (e) => {
      e.preventDefault();
      app.add([e.target.item.value]);
      e.target.reset();
    });

    /* The jars in the picture, and the two buttons under them */
    document.addEventListener("click", (e) => {
      if (phone.contains(e.target)) return;
      const jar = e.target.closest("[data-use]");
      if (jar) {
        Object.assign(state, { tab: "pantry", page: null });
        app.use(jar.dataset.use);
      } else if (e.target.closest("[data-app-skip]")) app.skip();
      else if (e.target.closest("[data-app-restock]")) app.restock();
    });

    redraw();
  }

  /* 4 The still phones -------------------------------------------------------------------- */

  /* The same kitchen at the end of the week, one screen on each phone */
  document.querySelectorAll("[data-screen]").forEach((el) => {
    const tab = el.dataset.screen, left = { ...START, pasta: 60, tomato: 80, beans: 40, rice: 20 };
    if (tab === "grocery") left.pasta = 20;
    draw(el, { ...pass(fresh(left), 5), tab, still: true, ticked: tab === "grocery" ? ["granola"] : [] });
    el.firstElementChild.inert = true;
  });
})();
