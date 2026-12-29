/* Getting around the page, and the smaller things on it
   1 Moving around   2 Phone menu   3 Prices and policies   4 Reviews   5 Savings   6 Film   7 Sharing   8 Privacy */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  /* 1 Moving around ---------------------------------------------------------------- */

  /* Everything is on one page, so every link is a place on it. The browser does the scrolling.
     Some places have to be opened first. */
  function prepare(id, arriving) {
    if (id === "checkout" || id === "order") return PP.openCheckout(id, arriving);
    if (id === "see-it" && PP.seeIt) return PP.seeIt();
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

  /* Places nearby scroll into view. Far ones cross-fade, like a new page, so nobody flies past everything in between. */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const far = (place) => Math.abs(place.getBoundingClientRect().top) > innerHeight * 2.5;
  function jump(id, place) {
    const go = () => {
      if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
      place.scrollIntoView({ behavior: "instant" });
      spy();
    };
    if (document.startViewTransition && !still) document.startViewTransition(go).ready.catch(() => {}); // a newer jump may cut a fade short
    else go();
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const id = link.hash.slice(1), place = prepare(id);
    if (place && far(place)) {
      e.preventDefault();
      jump(id, place);
    }
    setTimeout(focusHeading, 0, place);
  });

  /* The place an address leads to. VE may add things after "#order". */
  const placeIn = (hash) => hash.slice(1).split(/[?&/]/)[0];

  /* The same, for scripts */
  PP.go = function (id) {
    const place = prepare(id);
    if (place && far(place)) jump(id, place);
    else location.hash = id;
    focusHeading(place);
  };

  /* The Back button may lead to a part that has been put away since */
  addEventListener("hashchange", () => {
    const id = placeIn(location.hash);
    const place = document.getElementById(id);
    if (!place) return id === "see-it" && prepare(id);
    const away = place.hidden;
    prepare(id);
    if (away && !place.hidden) place.scrollIntoView();
  });

  /* Links from other sites and from the old separate pages arrive with a place in the address */
  if (location.hash) {
    const [entry] = performance.getEntriesByType("navigation");
    const arriving = !entry || entry.type === "navigate";
    const place = prepare(placeIn(location.hash), arriving);
    if (place && arriving) {
      const jump = () => place.scrollIntoView({ behavior: "instant" });
      jump();
      addEventListener("load", jump);
    }
  }

  /* The menu underlines the part of the page you're in. So does the bar about the kits. */
  const places = $$("[data-nav]");
  const links = Object.fromEntries($$(".nav a").map((a) => [a.hash.slice(1), a]));
  const barLinks = $$("[data-bar-nav] a"), barPlaces = barLinks.map((a) => $(a.hash));
  let current = null, waiting = false;
  function spy() {
    waiting = false;
    const line = innerHeight * 0.4;
    let here = null;
    places.forEach((el) => {
      if (el.offsetParent !== null && el.getBoundingClientRect().top <= line) here = el.dataset.nav;
    });
    const at = here === "shop" ? barPlaces.findLastIndex((el) => el.getBoundingClientRect().top <= line) : -1;
    barLinks.forEach((a, i) => (i === at ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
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
    $(".header").classList.toggle("is-menu", show);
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

  /* The same film over the page, for the button at the top. Without JavaScript that button goes to the film further down. */
  const watch = $("[data-watch]");
  if (watch && typeof HTMLDialogElement === "function") {
    watch.addEventListener("click", (e) => {
      e.preventDefault();
      const box = document.createElement("dialog");
      box.className = "cinema";
      box.setAttribute("aria-label", "The PantryPal film");
      box.innerHTML = `<button class="close-btn" type="button" aria-label="Close the film"><svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg></button>`;
      const video = $("[data-film] video").cloneNode(true);
      Object.assign(video, { controls: true, preload: "auto" });
      box.append(video);
      document.body.append(box);
      const close = () => box.close();
      $("button", box).addEventListener("click", close);
      box.addEventListener("click", (e) => e.target === box && close());
      video.addEventListener("ended", close);
      box.addEventListener("close", () => {
        video.pause();
        box.remove();
        document.documentElement.style.overflow = "";
        watch.focus({ preventScroll: true });
      });
      document.documentElement.style.overflow = "hidden";
      box.showModal();
      video.play().catch(() => {}); // if the browser says no, its own play button is right there
    });
  }

  /* 7 Sharing: the phone's own share sheet, or a copied address ------------------------------------------ */

  const share = $("[data-share]"), shared = $("[data-shared]");
  share.addEventListener("click", async () => {
    const url = $('link[rel="canonical"]').href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "PantryPal", text: "Know what you have. Cook what you love!", url });
      await navigator.clipboard.writeText(url);
      shared.textContent = "Link copied. Paste it anywhere.";
    } catch (e) {
      if (e.name !== "AbortError") shared.textContent = `Copy this address: ${url}`;
    }
  });

  /* 8 Privacy: one button that clears everything this page saved ------------------------------------ */

  $("[data-forget]").addEventListener("click", () => {
    PP.cart.clear();
    PP.closeReceipt();
    try {
      ["pantrypal.store.cart", "pantrypal.store.order", "pantrypal.store.moved", "pantrypal.store.poll"].forEach((key) => localStorage.removeItem(key));
      sessionStorage.removeItem("pantrypal.store.details");
    } catch (e) {
      /* Storage is blocked, so there was nothing to clear */
    }
    $("[data-forgot]").textContent = "Done. Your cart and receipt are gone from this browser.";
  });
})();
