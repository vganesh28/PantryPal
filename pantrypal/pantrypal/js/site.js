/* Getting around the page, and the smaller things on it
   1 Moving around   2 Phone menu   3 Prices and policies   4 Reviews   5 Savings   6 Film   7 Privacy */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  /* 1 Moving around ---------------------------------------------------------------- */

  /* Everything is on one page, so every link is a place on it. The browser does the scrolling.
     Some places have to be opened first. */
  function prepare(id) {
    if (id === "checkout" || id === "order") return PP.openCheckout(id);
    const place = document.getElementById(id);
    if (!place) return null;
    if (place.matches("details")) place.open = true;
    if (place.matches(".faq-main > section")) place.querySelector("details").open = true;
    return place;
  }

  const focusHeading = (place) => {
    const heading = place && place.querySelector("h2[tabindex]");
    if (heading) heading.focus({ preventScroll: true });
  };

  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented) return;
    const place = prepare(link.hash.slice(1));
    setTimeout(focusHeading, 0, place);
  });

  /* The same, for scripts */
  PP.go = function (id) {
    const place = prepare(id);
    location.hash = id;
    focusHeading(place);
  };

  /* The Back button may lead to a part that has been put away since */
  addEventListener("hashchange", () => {
    const id = location.hash.slice(1);
    const place = document.getElementById(id);
    if (!place) return;
    const away = place.hidden;
    prepare(id);
    if (away && !place.hidden) place.scrollIntoView();
  });

  /* Links from other sites and from the old separate pages arrive with a place in the address */
  if (location.hash) {
    const id = location.hash.slice(1);
    const place = prepare(id);
    const [entry] = performance.getEntriesByType("navigation");
    if (place && (!entry || entry.type === "navigate")) {
      const jump = () => place.scrollIntoView({ behavior: "instant" });
      jump();
      addEventListener("load", jump);
    }
  }

  /* The menu underlines the part of the page you're in */
  const places = $$("[data-nav]");
  const links = Object.fromEntries($$(".nav a").map((a) => [a.hash.slice(1), a]));
  let current = null, waiting = false;
  function spy() {
    waiting = false;
    const line = innerHeight * 0.4;
    let here = null;
    places.forEach((el) => {
      if (el.offsetParent !== null && el.getBoundingClientRect().top <= line) here = el.dataset.nav;
    });
    if (here === current) return;
    if (links[current]) links[current].removeAttribute("aria-current");
    if (links[here]) links[here].setAttribute("aria-current", "true");
    current = here;
  }
  const look = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(spy);
  };
  addEventListener("scroll", look, { passive: true });
  addEventListener("resize", look);
  spy();

  /* 2 Phone menu ------------------------------------------------------------------------ */

  const menu = $(".menu-btn");
  const nav = $("#nav");
  const toggle = (show) => {
    nav.classList.toggle("is-open", show);
    menu.setAttribute("aria-expanded", String(show));
    menu.setAttribute("aria-label", show ? "Close menu" : "Open menu");
  };
  menu.addEventListener("click", () => toggle(menu.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", () => toggle(false));
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".header")) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !nav.classList.contains("is-open")) return;
    toggle(false);
    menu.focus();
  });

  /* 3 Prices and policies, all from store-data.js ------------------------------------------ */

  $$("[data-price]").forEach((el) => {
    const p = PP.product(el.dataset.price);
    if (p) el.textContent = PP.money(p.price);
  });

  const { returnWindowDays, warrantyYears } = PP.settings;
  $$("[data-return-window]").forEach((el) => {
    if (!returnWindowDays) return;
    el.textContent = `You have ${returnWindowDays} days from delivery to start a return.`;
    el.hidden = false;
  });
  $$("[data-warranty]").forEach((el) => {
    if (warrantyYears) el.textContent = `Every kit has a ${warrantyYears}-year warranty against defects.`;
  });
  $$("[data-if-warranty]").forEach((el) => (el.hidden = !warrantyYears));

  /* 4 Reviews stay hidden until there are real ones in store-data.js -------------------------- */

  const reviews = $("[data-reviews]");
  if (reviews && PP.reviews.length) {
    const list = $("[data-review-list]", reviews);
    PP.reviews.forEach((r) => {
      const item = document.createElement("li");
      const quote = document.createElement("blockquote");
      const who = document.createElement("p");
      quote.textContent = r.text;
      who.textContent = [r.name, r.kit].filter(Boolean).join(", ");
      if (r.stars) {
        const stars = document.createElement("p");
        stars.textContent = "★".repeat(r.stars) + "☆".repeat(5 - r.stars);
        stars.setAttribute("aria-label", `${r.stars} out of 5 stars`);
        item.append(stars);
      }
      item.append(quote, who);
      list.append(item);
    });
    reviews.hidden = false;
  }

  /* 5 Savings --------------------------------------------------------------------------------- */

  const calc = $("[data-savings]");
  if (calc) {
    const PER_PERSON = 728; // dollars of food wasted per person each year, EPA, April 2025
    const WHO = ["", "One person throws out", "Two people throw out", "A family of three throws out", "A family of four throws out", "A family of five throws out", "A family of six throws out"];
    const people = $("#people", calc);
    const less = $("#less", calc);
    const out = (name) => $(`[data-out="${name}"]`, calc);
    const starter = PP.product("starter");

    const update = () => {
      const waste = people.value * PER_PERSON;
      const keep = Math.round((waste * less.value) / 100);
      const months = Math.ceil(starter.price / (keep / 12));
      out("who").textContent = WHO[people.value];
      out("waste").textContent = PP.money(waste);
      out("people").textContent = people.value;
      out("less").textContent = less.value + "%";
      out("keep").textContent = PP.money(keep);
      out("payback").textContent =
        months > 36
          ? `At that rate a ${PP.money(starter.price)} Starter Kit takes more than three years to pay for itself.`
          : `At that rate a ${PP.money(starter.price)} Starter Kit pays for itself in about ${PP.plural(months, "month")}.`;
      $("[data-out-bar]", calc).style.width = 100 - less.value + "%";
      people.setAttribute("aria-valuetext", PP.plural(Number(people.value), "person").replace("persons", "people"));
      less.setAttribute("aria-valuetext", less.value + " percent");
    };
    people.addEventListener("input", update);
    less.addEventListener("input", update);
    update();
  }

  /* 6 Film: one clear play button over the first picture, then the browser's own controls -------- */

  $$("[data-film]").forEach((frame) => {
    const video = $("video", frame);
    const play = document.createElement("button");
    play.type = "button";
    play.className = "film-play";
    play.innerHTML = `<span class="btn btn-white"><svg width="13" height="15" viewBox="0 0 13 15" fill="currentColor" aria-hidden="true"><path d="M0 0v15l13-7.5L0 0Z"/></svg>Play with sound</span>`;
    video.controls = false;
    frame.append(play);
    play.addEventListener("click", () => {
      play.hidden = true;
      video.controls = true;
      video.play();
      video.focus();
    });
    video.addEventListener("ended", () => {
      video.controls = false;
      video.load();
      play.hidden = false;
    });
  });

  /* 7 Privacy: one button that clears everything this page saved ------------------------------------ */

  $("[data-forget]").addEventListener("click", () => {
    PP.cart.clear();
    PP.closeReceipt();
    try {
      ["pantrypal.store.cart", "pantrypal.store.order"].forEach((key) => localStorage.removeItem(key));
      sessionStorage.removeItem("pantrypal.store.details");
    } catch (e) {
      /* Storage is blocked, so there was nothing to clear */
    }
    $("[data-forgot]").textContent = "Done. Your cart, receipt and checkout details are gone from this browser.";
  });
})();
