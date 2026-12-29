/* The PantryPal app: what's in it, and what its screens look like
   Every screen is worked out from the app's state alone. The same code draws the phone people can use,
   the still ones further down the page and the one in the film. js/app.js keeps the state.
   1 Food and recipes   2 Reading the state   3 Small pieces   4 The four tabs   5 Pages you open
   6 The phone around it   7 Changing only what's different */

(function () {
  "use strict";

  const PP = window.PantryPal;

  /* 1 Food and recipes ------------------------------------------------------------ */

  const LOW = 20; // percent left that puts an item on the grocery list
  const SOON = 7; // days left that turn the light amber

  /* row and col: the picture's place in assets/app/food.webp. Jars have a row each, from empty to full.
     fresh: how many days it keeps. Shelf 1 is the one in the pictures on the page. */
  const FOOD = {
    pasta: { name: "Pasta", size: 16, unit: "oz", fresh: 240, shelf: 1, row: 0 },
    tomato: { name: "Tomato sauce", size: 24, unit: "oz", fresh: 11, shelf: 1, row: 1 },
    oats: { name: "Oats", size: 42, unit: "oz", fresh: 90, shelf: 1, row: 2 },
    beans: { name: "Black beans", size: 1, unit: "lb", fresh: 300, shelf: 1, row: 3 },
    rice: { name: "Rice", size: 2, unit: "lb", fresh: 365, shelf: 1, row: 4 },
    flour: { name: "Flour", size: 5, unit: "lb", fresh: 180, shelf: 2, row: 5, col: 0 },
    granola: { name: "Granola", size: 12, unit: "oz", fresh: 60, shelf: 2, row: 5, col: 1 },
    sugar: { name: "Sugar", size: 4, unit: "lb", fresh: 700, shelf: 2, row: 5, col: 2 }
  };

  /* Things people add to the grocery list themselves */
  const EXTRA = {
    eggs: { name: "Eggs", detail: "1 dozen", row: 5, col: 3 },
    spinach: { name: "Spinach", detail: "1 bag", row: 5, col: 4 }
  };

  const RECIPES = {
    pasta: {
      name: "Tomato basil pasta", uses: ["pasta", "tomato"], time: "20 min", also: "Fresh basil and parmesan",
      steps: ["Boil the pasta in salted water until it's just tender.", "Warm the tomato sauce in a wide pan.", "Toss the pasta through the sauce, then top with basil and parmesan."]
    },
    bowls: {
      name: "Black bean rice bowls", uses: ["beans", "rice"], time: "25 min", also: "A tomato, cumin and fresh basil",
      steps: ["Cook the rice.", "Warm some cooked beans with cumin and a pinch of salt.", "Spoon the beans over the rice and top with chopped tomato."]
    },
    soup: {
      name: "Pasta and bean soup", uses: ["pasta", "beans", "tomato"], time: "35 min", also: "Vegetable broth and fresh basil",
      steps: ["Bring the tomato sauce and three cups of broth to a simmer.", "Add the pasta and some cooked beans.", "Cook until the pasta is tender, then finish with basil."]
    },
    rice: {
      name: "Tomato rice", uses: ["tomato", "rice"], time: "30 min", also: "Olive oil, a tomato and fresh basil",
      steps: ["Stir the rice in a little oil over medium heat for two minutes.", "Add the tomato sauce and two cups of water. Cover and simmer for 18 minutes.", "Let it rest, then fluff it with a fork and add the tomato and basil."]
    },
    oats: {
      name: "Overnight oats", uses: ["oats"], time: "5 min", also: "Milk, blueberries and almonds",
      steps: ["Stir the oats into the same amount of milk.", "Leave them in the fridge overnight.", "Top with blueberries and almonds."]
    }
  };

  /* The dinners PantryPal+ would plan for this shelf, and what they need from the store */
  const WEEK = [["Mon", "pasta"], ["Tue", "bowls"], ["Wed", "soup"], ["Thu", "rice"], ["Fri", null]];
  const TO_BUY = ["Fresh basil", "Cumin", "Vegetable broth"];

  /* 2 Reading the state ------------------------------------------------------------ */

  const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
  const safe = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`); // for what people type
  const list = (names) => (names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

  const here = (s) => Object.keys(FOOD).filter((id) => FOOD[id].shelf > 1 || s.on.includes(id));
  const low = (s) => here(s).filter((id) => s.left[id] <= LOW);
  const soon = (s) => here(s).filter((id) => s.left[id] > 0 && s.days[id] <= SOON).sort((a, b) => s.days[a] - s.days[b]);

  function within(days) {
    if (days < 0) return "Past its date";
    if (days === 0) return "Use it today";
    if (days === 1) return "Use by tomorrow";
    return `Use within ${days} days`;
  }

  /* How much of something a percentage is */
  function amount(id, percent) {
    const { size, unit } = FOOD[id], n = (size * percent) / 100;
    if (unit === "lb" && n >= 1) return `${Math.round(n * 10) / 10} lb`;
    return `${Math.round(unit === "lb" ? n * 16 : n)} oz`;
  }

  /* Day 1 is today, unless the film has set its own */
  const first = PP.today || new Date();
  const date = (day, style) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day - 1).toLocaleDateString("en-US", style);

  const missing = (s, r) => RECIPES[r].uses.filter((id) => !here(s).includes(id) || !s.left[id]);
  const saves = (s, r) => soon(s).filter((id) => RECIPES[r].uses.includes(id));

  /* Whatever uses up the most urgent food comes first, and what can't be cooked comes last */
  function recipes(s) {
    const score = (r) => saves(s, r).length - missing(s, r).length * 10;
    return Object.keys(RECIPES).sort((a, b) => score(b) - score(a));
  }

  /* 3 Small pieces ------------------------------------------------------------------- */

  const ICONS = {
    pantry: '<path d="M7 3h10v3H7zM8 6c0 1.4-2 1.8-2 4v8.5A2.5 2.5 0 0 0 8.5 21h7a2.5 2.5 0 0 0 2.5-2.5V10c0-2.2-2-2.6-2-4M6 13h12"/>',
    grocery: '<path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.3 1.3L7.2 5M3.5 12l1.3 1.3L7.2 11M3.5 18l1.3 1.3L7.2 17"/>',
    recipes: '<path d="M3.5 11h17a8.5 8.5 0 0 1-5 7.6V20h-7v-1.4a8.5 8.5 0 0 1-5-7.6zM9 7.5c-1-1.3 1-2.2 0-3.7M14 7.5c-1-1.3 1-2.2 0-3.7"/>',
    plan: '<path d="M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8.5 3v3.5M15.5 3v3.5"/>',
    check: '<path d="m6 12.5 4 4 8-9"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    list: '<path d="M8 7h11M8 12h11M8 17h7M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
    bag: '<path d="M5.5 8.5h13l-1 11.5h-11zM9 11V7.5a3 3 0 0 1 6 0V11"/>',
    soon: '<path d="M12 6.5v6.5M12 17h.01"/>'
  };
  const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  const level = (left) => Math.min(5, Math.max(0, Math.round(left / 20)));
  const food = (item, left = 100) => (item.row === undefined ? `<i class="pic is-plain">${icon("bag")}</i>` : `<i class="pic" style="--col: ${item.col ?? level(left)}; --row: ${item.row}"></i>`);
  const meal = (id, more = "") => `<img src="assets/app/${id}.webp" width="840" height="630" alt="" draggable="false"${more}>`;
  const fill = (left, after = left) => `<i class="fill${left <= LOW ? " is-low" : ""}" style="--left: ${left / 100}; --after: ${after / 100}"></i>`;
  const head = (title, side = "", under = "") => `<header class="page-head"><h3>${title}</h3>${side}${under ? `<p>${under}</p>` : ""}</header>`;

  /* 4 The four tabs -------------------------------------------------------------------- */

  /* The same light as the one on the shelf */
  function light(s) {
    const due = soon(s);
    if (!due.length) return `<div class="light"><p><b>Nothing to use up yet</b><small>The light on your shelf is green</small></p></div>`;
    const id = due[0], ideas = Object.values(RECIPES).filter((r) => r.uses.includes(id)).length;
    const more = due.length > 1 ? `, and ${due.length - 1} more` : "";
    return `<div class="light"><p><b>Use the ${lower(FOOD[id].name)}</b><small>${within(s.days[id]).replace("Use w", "W")}${more}</small></p>
      ${ideas ? `<button type="button" data-tab="recipes">${ideas} ${ideas > 1 ? "recipes" : "recipe"}</button>` : ""}</div>`;
  }

  function foodRow(s, id) {
    const item = FOOD[id], left = s.left[id];
    const detail = !left ? "On your grocery list" : s.days[id] <= SOON ? `<em>${within(s.days[id])}</em>` : left <= LOW ? "Low, on your list" : `${item.size} ${item.unit}`;
    return `<li data-key="${id}"${s.touched === id ? ' class="is-new"' : ""}><button class="row" type="button" data-open="${id}">
      ${food(item, left)}<span class="row-name"><b>${item.name}</b><small>${detail}</small></span>
      <span class="level"><b>${left ? left + "%" : "Out"}</b>${fill(left)}</span></button></li>`;
  }

  function pantry(s) {
    const shelf = (n) => {
      const on = here(s).filter((id) => FOOD[id].shelf === n);
      return on.length ? `<h4>Shelf ${n}<span>${on.length} ${on.length > 1 ? "items" : "item"}</span></h4><ul class="rows">${on.map((id) => foodRow(s, id)).join("")}</ul>` : "";
    };
    return `${head("Pantry", `<time>${date(s.day, { weekday: "short", month: "short", day: "numeric" })}</time>`)}${light(s)}<div class="lists">${shelf(1)}${shelf(2)}</div>`;
  }

  function grocery(s) {
    const need = low(s), own = s.extra, ticked = s.ticked.filter((id) => need.includes(id) || own.includes(id));
    const row = (id, item, detail, side = "") => `<li data-key="${safe(id)}"><button class="row${ticked.includes(id) ? " is-got" : ""}" type="button" data-tick="${safe(id)}" aria-pressed="${ticked.includes(id)}">
      <i class="tick">${icon("check")}</i>${food(item)}<span class="row-name"><b>${safe(item.name)}</b>${detail ? `<small>${detail}</small>` : ""}</span><span class="side">${side}</span></button></li>`;
    const auto = need.map((id) => row(id, FOOD[id], s.left[id] ? `${s.left[id]}% left` : "All gone", `${FOOD[id].size} ${FOOD[id].unit}`));
    const added = own.map((id) => row(id, EXTRA[id] || { name: id }, EXTRA[id] ? EXTRA[id].detail : ""));
    const count = need.length + own.length - ticked.length;
    return `${head("Grocery list", "", count ? `${count} to buy` : ticked.length ? "That's everything" : "Nothing to buy")}
      <div class="lists">${auto.length ? `<h4>Running low<span>Added for you</span></h4><ul class="rows">${auto.join("")}</ul>` : ""}
      <h4>From you</h4><ul class="rows">${added.join("")}<li data-key="+"><form class="add">
        <input name="item" maxlength="32" autocomplete="off" enterkeyhint="done" placeholder="Add an item" aria-label="Add an item to the list"><button type="submit">Add</button></form></li></ul></div>
      ${ticked.length ? `<div class="page-do"><button class="do" type="button" data-putaway>Put away ${ticked.length}<span class="more"> ${ticked.length > 1 ? "items" : "item"}</span></button></div>` : ""}`;
  }

  function why(s, r) {
    const gone = missing(s, r), urgent = saves(s, r);
    if (gone.length) return `Needs ${list(gone.map((id) => lower(FOOD[id].name)))}`;
    return urgent.length ? `<em>Uses the ${lower(FOOD[urgent[0]].name)}</em>` : "";
  }

  function recipeRow(s, r) {
    return `<li data-key="${r}"><button class="row" type="button" data-recipe="${r}">${meal(r)}<span class="row-name"><b>${RECIPES[r].name}</b><small>${why(s, r) || RECIPES[r].time}</small></span></button></li>`;
  }

  function recipeList(s) {
    const [top, ...rest] = recipes(s), r = RECIPES[top], can = !missing(s, top).length;
    return `${head("Recipes", "", "From what you have")}
      <div class="lists"><article class="feature" data-key="${top}">
        <button type="button" data-recipe="${top}" aria-label="${r.name}, open the recipe">${meal(top)}</button>
        <div><p>${why(s, top) || "You have everything"}</p><h4>${r.name}</h4><small>${r.time}</small>${can ? `<button class="do" type="button" data-cook="${top}">Cook this</button>` : ""}</div>
      </article>
      <ul class="rows is-meals">${rest.map((id) => recipeRow(s, id)).join("")}</ul></div>`;
  }

  function plan(s) {
    const planned = WEEK.filter(([, r]) => r).length;
    const days = WEEK.map(([day, r]) => `<li data-key="${day}"><b class="day">${day}</b>${r
      ? `<button class="row" type="button" data-recipe="${r}">${meal(r)}<span class="row-name"><b>${RECIPES[r].name}</b><small>${(day === "Mon" && why(s, r)) || RECIPES[r].time}</small></span></button>`
      : `<span class="row is-open"><i></i><span class="row-name"><b>Free night</b><small>Nothing planned yet</small></span></span>`}</li>`);
    const plus = PP.product && PP.product("plus");
    return `${head("This week", '<span class="people" aria-hidden="true"><i>M</i><i>J</i><i>A</i></span>', `${planned} dinners planned`)}
      <div class="lists"><ul class="rows is-week">${days.join("")}</ul>
      <h4>Still to buy</h4><div class="card is-buy"><p>${list(TO_BUY.map((name, i) => (i ? lower(name) : name)))}</p>${TO_BUY.every((name) => s.extra.includes(name)) ? "<small>On your grocery list</small>" : '<button type="button" data-need>Add to list</button>'}</div>
      ${s.still || !plus ? "" : `<p class="aside">Weekly plans are part of PantryPal+. ${PP.plusPrice ? PP.plusPrice() : `$${plus.price} a month`}. <a href="#plus">See PantryPal+</a></p>`}</div>`;
  }

  /* 5 Pages you open ---------------------------------------------------------------------- */

  function back(s) {
    const { from } = s.page, to = from ? (FOOD[from.item] || RECIPES[from.recipe]).name : TABS[s.tab][0];
    return `<button class="back" type="button" data-back aria-label="Back to ${to}">${icon("back")}</button>`;
  }

  function itemPage(s, id) {
    const item = FOOD[id], left = s.left[id], due = left > 0 && s.days[id] <= SOON;
    const ideas = Object.keys(RECIPES).filter((r) => RECIPES[r].uses.includes(id));
    const photo = item.col === undefined ? `${id}-${level(left)}` : id;
    return `<figure class="photo is-shelf">${back(s)}<img src="assets/app/jars/${photo}.webp" width="720" height="560" alt="" draggable="false"></figure>
      <div class="about"><h3>${item.name}</h3>
        <p class="much"><b>${left}%</b> <span>${left ? `about ${amount(id, left)} left` : "all gone"}</span></p>${fill(left)}
        <button class="do" type="button" data-use="${id}"${left ? "" : " disabled"}>Use some</button>
        <dl>
          <div><dt>Best by</dt><dd>${due ? "<em>" : ""}${date(s.day + s.days[id], { weekday: "short", month: "short", day: "numeric" })}${due ? "</em>" : ""}</dd></div>
          <div><dt>Size</dt><dd>${item.size} ${item.unit}</dd></div>
          <div><dt>Where</dt><dd>Shelf ${item.shelf}</dd></div>
          <div><dt>${left <= LOW ? "Grocery list" : "Goes on your list at"}</dt><dd>${left <= LOW ? "On it now" : `${LOW}%`}</dd></div>
        </dl></div>
      ${ideas.length ? `<h4>Cook with it</h4><ul class="rows is-meals">${ideas.map((r) => recipeRow(s, r)).join("")}</ul>` : ""}`;
  }

  function recipePage(s, r) {
    const { name, uses, time, also, steps } = RECIPES[r], can = !missing(s, r).length;
    return `<figure class="photo">${back(s)}${meal(r)}</figure>
      <div class="about"><h3>${name}</h3><p class="much"><span>${time}. ${why(s, r) || "You have everything."}</span></p>
        ${can ? `<button class="do" type="button" data-cook="${r}">Cook this</button>` : ""}</div>
      <h4>From your shelves</h4>
      <ul class="rows">${uses.map((id) => {
        const left = s.left[id], after = Math.max(0, left - 20);
        return `<li data-key="${id}"><button class="row" type="button" data-open="${id}">${food(FOOD[id], left)}<span class="row-name"><b>${FOOD[id].name}</b><small>${left ? `Uses about ${amount(id, left - after)}` : "On your grocery list"}</small></span><span class="level"><b>${left ? `${after}% after` : "Out"}</b>${fill(left, after)}</span></button></li>`;
      }).join("")}</ul>
      <h4>Also</h4><p class="card">${also}</p>
      <h4>Steps</h4><ol class="card">${steps.map((step) => `<li>${step}</li>`).join("")}</ol>`;
  }

  /* 6 The phone around it --------------------------------------------------------------------- */

  const TABS = { pantry: ["Pantry", pantry], grocery: ["Grocery", grocery], recipes: ["Recipes", recipeList], plan: ["Plan", plan] };

  const FRAME = `<div class="phone-in">
    <div class="phone-page"></div>
    <div class="phone-time" aria-hidden="true"><b>9:41</b><svg viewBox="0 0 66 13"><path d="M1 8.5h2.4V12H1zM5.5 6.3h2.4V12H5.5zM10 3.8h2.4V12H10zM14.5 1.2h2.4V12h-2.4z"/><path d="M29.5 2.2c2.7 0 5.2 1 7 2.8l-1.5 1.6a7.9 7.9 0 0 0-11 0L22.5 5a10 10 0 0 1 7-2.8zm0 3.7c1.7 0 3.2.6 4.4 1.7l-1.5 1.6a4.3 4.3 0 0 0-5.8 0l-1.5-1.6a6.4 6.4 0 0 1 4.4-1.7zm0 3.6c.7 0 1.3.3 1.8.7l-1.8 1.9-1.8-1.9c.5-.4 1.1-.7 1.8-.7z"/><rect x="42.5" y="1.5" width="20" height="10" rx="3" fill="none" stroke="currentColor" opacity=".45"/><rect x="44" y="3" width="17" height="7" rx="1.7"/><path d="M64 4.8v3.4c.8-.3 1.3-1 1.3-1.7s-.5-1.4-1.3-1.7z" opacity=".45"/></svg></div>
    <div class="phone-tabs"></div>
    <div class="phone-notes" role="status"></div>
  </div>`;

  function tabs(s) {
    const need = low(s).length + s.extra.length - s.ticked.length;
    return Object.entries(TABS).map(([id, [name]]) => `<button type="button" data-tab="${id}"${s.tab === id ? ' aria-current="page"' : ""}>${icon(id)}<span>${name}</span>${id === "grocery" && need > 0 ? `<em>${need}<span class="sr-only"> to buy</span></em>` : ""}</button>`).join("");
  }

  /* A line at the bottom for what just happened, or a banner at the top when food needs using */
  function note({ kind, title, text, banner }) {
    const [first, more] = text.replace(". ", ".\n").split("\n"); // small phones have room for one sentence
    if (banner) return `<button class="banner" type="button" data-tab="recipes" data-key="${title} ${text}"><img src="assets/brand/favicon.svg" width="36" height="36" alt=""><span><b>${title}</b>${text}</span><small>now</small></button>`;
    return `<p class="toast is-${kind}" data-key="${title} ${text}"><i>${icon(kind)}</i><span><b>${title}</b>${first}${more ? `<span class="more"> ${more}</span>` : ""}</span></p>`;
  }

  /* Screens are drawn for a phone 320 wide and scaled to fit. Where there isn't room for a whole phone,
     css/app.css turns the lists into rows of pictures you slide sideways. */
  function fit(phone) {
    const still = phone.dataset.screen, short = !still && phone.clientHeight < 420;
    const least = still ? 0.5 : 0.8; // what people tap stays bigger
    phone.classList.toggle("is-short", short);
    phone.style.setProperty("--z", short ? 1 : Math.min(1.5, Math.max(least, (phone.clientWidth * 0.947) / 320)).toFixed(3));
    phone.style.setProperty("--tile", `${phone.clientHeight - 150}px`);
  }
  const sizes = new ResizeObserver((seen) => seen.forEach(({ target }) => fit(target)));

  /* Draw a state onto a phone */
  function draw(phone, s) {
    if (!phone.firstElementChild) {
      phone.innerHTML = FRAME;
      fit(phone);
      sizes.observe(phone);
    }
    const [box, , bottom, notes] = phone.firstElementChild.children;
    const page = s.page;
    const name = page ? (page.item ? FOOD[page.item].name : RECIPES[page.recipe].name) : TABS[s.tab][0];
    const html = page ? (page.item ? itemPage(s, page.item) : recipePage(s, page.recipe)) : TABS[s.tab][1](s);
    patch(box, `<div class="page${page ? " is-open" : ""}" data-key="${name}" role="region" tabindex="0" aria-label="${name}">${html}</div>`);
    patch(bottom, tabs(s));
    patch(notes, s.note ? note(s.note) : "");
    phone.classList.toggle("is-amber", soon(s).length > 0);
    phone.classList.toggle("has-photo", Boolean(page));
  }

  /* 7 Changing only what's different --------------------------------------------------------------
     The page stays as it is and takes on only the differences, so pictures don't flicker, bars slide
     from where they were, and scrolling and keyboard focus stay put. */

  const drawn = new WeakMap();

  function patch(box, html) {
    if (drawn.get(box) === html) return;
    drawn.set(box, html);
    const next = document.createElement("template");
    next.innerHTML = html;
    match(box, next.content);
  }

  const key = (node) => (node.dataset ? node.dataset.key : undefined);

  function match(old, next) {
    const keyed = new Map([...old.children].filter(key).map((node) => [key(node), node]));
    let at = old.firstChild;
    [...next.childNodes].forEach((want) => {
      const have = key(want) ? keyed.get(key(want)) : at;
      if (!have || have.nodeName !== want.nodeName || key(have) !== key(want)) return old.insertBefore(want, at);
      if (have === at) at = at.nextSibling;
      else old.insertBefore(have, at);
      if (have.nodeType !== 1) {
        if (have.data !== want.data) have.data = want.data;
        return;
      }
      [...have.attributes].forEach(({ name }) => want.hasAttribute(name) || have.removeAttribute(name));
      [...want.attributes].forEach(({ name, value }) => have.getAttribute(name) === value || have.setAttribute(name, value));
      match(have, want);
    });
    while (at) {
      const next = at.nextSibling;
      at.remove();
      at = next;
    }
  }

  PP.screens = { FOOD, EXTRA, RECIPES, TO_BUY, draw, soon, low, within, lower, list };
})();
