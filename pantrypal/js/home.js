/* Home page: the light switch, and everything that isn't 3D */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const root = document.documentElement;

  /* The opening ------------------------------------------------------------ */

  const open = document.querySelector("[data-open]");
  const lit = open.querySelector("[data-lit]");
  const sw = open.querySelector("[data-switch]");
  const say = open.querySelector("[data-switch-say]");
  const ask = open.querySelector("[data-ask]");
  const why = open.querySelector("[data-why]");
  const note = open.querySelector("[data-note]");
  const first = [ask.textContent, why.textContent];
  const dark = () => root.classList.contains("is-dark");

  function label() {
    say.textContent = dark() ? "Turn on the lights" : "Turn off the lights";
    lit.inert = dark();
  }
  label();

  function flip(on) {
    root.classList.toggle("is-dark", !on);
    if (!on) [ask.textContent, why.textContent] = first;
    note.classList.remove("is-on");
    label();
    try {
      if (on) sessionStorage.setItem("pantrypal.lights", "on");
    } catch (e) {
      /* Private mode: the game just starts again next time */
    }
  }

  sw.addEventListener("click", () => {
    const { opening } = window.Pantry || {};
    if (!opening || !root.classList.contains("has-3d")) return flip(dark());
    if (dark()) opening.lightsOn(true);
    else {
      scrollTo({ top: 0, behavior: "smooth" });
      opening.lightsOff();
    }
  });

  open.addEventListener("lights", (e) => flip(e.detail.on));
  open.addEventListener("ricefound", (e) => {
    const { seconds, byHand } = e.detail;
    ask.textContent = byHand ? `Found it in ${seconds} ${seconds === 1 ? "second" : "seconds"}.` : "There it is.";
    why.textContent = "And there's half a cup left. PantryPal would have told you that at the store.";
  });
  open.addEventListener("hint", (e) => (why.textContent = e.detail.text));
  open.addEventListener("settled", () => {
    setTimeout(() => note.classList.add("is-on"), 500);
    setTimeout(() => note.classList.remove("is-on"), 8500);
  });

  /* Nobody has to play. Scrolling on turns the lights on. */
  addEventListener("scroll", () => {
    if (!dark() || scrollY < open.offsetHeight * 0.3) return;
    const { opening } = window.Pantry || {};
    if (opening && root.classList.contains("has-3d")) opening.lightsOn(false);
    else flip(true);
  }, { passive: true });
  document.addEventListener("pantryready", () => {
    label();
    /* The switch works while the 3D is still loading, so the room may have some catching up to do */
    if (dark()) window.Pantry.opening.lightsOff();
    else window.Pantry.opening.lightsOn(false);
  });

  /* The pile ---------------------------------------------------------------- */

  const calc = document.querySelector("#savings");
  if (calc) {
    const PER_PERSON = 728; // dollars of food wasted per person each year, EPA, April 2025
    const PER_ITEM = 100;
    const WHO = ["", "One person throws out", "Two people throw out", "A family of three throws out", "A family of four throws out", "A family of five throws out", "A family of six throws out"];
    const people = calc.querySelector("#people");
    const less = calc.querySelector("#less");
    const out = (name) => calc.querySelector(`[data-out="${name}"]`);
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
      people.setAttribute("aria-valuetext", PP.plural(Number(people.value), "person").replace("persons", "people"));
      less.setAttribute("aria-valuetext", less.value + " percent");
      const pile = window.Pantry && window.Pantry.pile;
      if (pile) pile.show(Math.round(waste / PER_ITEM), Math.max(1, Math.round(keep / PER_ITEM)), PP.money(waste));
    };
    people.addEventListener("input", update);
    less.addEventListener("input", update);
    document.addEventListener("pantryready", update);
    update();

    /* The strip along the header is a liner's light, so it turns amber above the waste */
    const strip = document.querySelector(".header");
    new IntersectionObserver(([e]) => strip.classList.toggle("is-amber", e.isIntersecting), { rootMargin: "-12% 0px -87% 0px" }).observe(calc);
  }

  /* The doors: open one for each shelf, and find the kit that fits --------- */

  const doors = document.querySelector("#shelves");
  if (doors) {
    const kits = PP.products.filter((p) => p.shelves);
    const part = (name) => doors.querySelector(`[data-fit="${name}"]`);
    const shelves = (n) => PP.plural(n, "shelf").replace("shelfs", "shelves");

    const pick = () => {
      const n = Number(doors.querySelector("input:checked").value);
      const kit = kits.find((k) => k.shelves >= n);
      const spare = kit.shelves - n;
      const extra = `${PP.plural(kit.cameras, "camera")} and free shipping.`;
      part("name").textContent = part("add-name").textContent = kit.name;
      part("price").textContent = PP.money(kit.price);
      part("why").textContent = spare
        ? `It covers your ${shelves(n)} with ${PP.plural(spare, "liner")} to spare, plus ${extra}`
        : `A liner for each of your ${shelves(n)}, plus ${extra}`;
      part("add").dataset.add = kit.id;
      document.querySelectorAll("[data-kit]").forEach((el) => el.classList.toggle("is-pick", el.dataset.kit === kit.id));
      const { Pantry } = window;
      if (Pantry && Pantry.doors) Pantry.doors.show(n);
      if (Pantry && Pantry.kits) Pantry.kits.pick(kit.id);
    };
    doors.addEventListener("change", pick);
    document.addEventListener("pantryready", pick);
    pick();
  }
})();
