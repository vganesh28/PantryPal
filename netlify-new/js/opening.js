/* The opening: a pantry at night
   The lights come on from the far end of the shelves. A frame picks out three things on the front shelf, and the light
   under the last one turns amber. After that, pointing at anything on the shelves says what it is and how much is left. */

(function () {
  "use strict";

  const hero = document.querySelector("[data-hero]");
  const header = document.querySelector("[data-header]");
  if (!hero) return;

  const scene = hero.querySelector("[data-scene]");
  const lit = hero.querySelector("[data-lit]");
  const spot = hero.querySelector("[data-spot]");
  const tall = matchMedia("(max-aspect-ratio: 11/10)"); // css/opening.css checks for the same shape
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* What PantryPal says about each thing. The amounts match how full the jars are in the pictures. */
  const SAYS = {
    sauce: ["Tomato basil", "Use it within 6 days", true],
    penne: ["Penne", "60% left"],
    lentils: ["Red lentils", "Full"],
    granola: ["Granola", "55% left"],
    honey: ["Honey", "80% left"],
    oats: ["Rolled oats", "40% left"],
    beans: ["Black beans", "80% left"],
    rice: ["Jasmine rice", "20% left. It's on your list"],
    tomatoes: ["Whole tomatoes", "1 can"],
    flour: ["Flour", "70% left"],
    oil: ["Olive oil", "Half left"],
    coffee: ["Coffee beans", "75% left"],
    chickpeas: ["Chickpeas", "Full"],
    broth: ["Vegetable broth", "Unopened"],
    spaghetti: ["Spaghetti", "Full"],
    coconut: ["Coconut milk", "1 can"],
    almonds: ["Almonds", "Full"],
    peanut: ["Peanut butter", "90% left"]
  };

  /* Where things stand in the two pictures, nearest first, in percent: left, top, right, bottom */
  const WIDE = [
    ["penne", 89.5, 47.4, 99, 81.5], ["lentils", 81.3, 58.2, 89.3, 78.3], ["sauce", 74.6, 55.6, 80.6, 74.6], ["honey", 64, 54.8, 67.8, 68], ["granola", 69.7, 45.8, 80.3, 69.8],
    ["oats", 61.1, 49.2, 66.1, 66.2], ["beans", 56.3, 52, 61, 64.6], ["rice", 55, 48.1, 59.2, 62.8], ["tomatoes", 50.5, 53, 53.6, 61], ["flour", 49.6, 46.8, 54, 59.6],
    ["coffee", 86.4, 3.2, 95.3, 30.6], ["flour", 80.5, 7.9, 89.7, 31.4], ["chickpeas", 71.4, 16.6, 77.9, 32.8], ["broth", 68.8, 14.4, 75, 33.4], ["spaghetti", 65, 11.6, 69.8, 33.8],
    ["coconut", 60.2, 25.2, 64.4, 34.4], ["almonds", 56.3, 23.2, 61, 35], ["peanut", 58.9, 83.6, 62.9, 95.8]
  ];
  const TALL = [
    ["sauce", 87.8, 61.6, 98, 73.2], ["lentils", 74.7, 60, 85.6, 70.4], ["honey", 59.3, 57.8, 66, 65.6], ["oats", 66.3, 55.8, 76.1, 67.6], ["beans", 51.9, 56, 60.4, 64.4],
    ["rice", 46, 52.9, 53.8, 62.5], ["oil", 44.8, 50, 49.4, 60.8], ["chickpeas", 68, 78.2, 77.8, 88.6], ["flour", 82.4, 80.2, 95.9, 93.2], ["broth", 62.5, 74.4, 72.6, 84.2],
    ["spaghetti", 56.6, 72, 63, 81.4], ["coconut", 48.6, 73.4, 54.8, 79.6], ["almonds", 41.6, 69.6, 48.9, 77.4]
  ];
  const things = () => (tall.matches ? TALL : WIDE);
  const find = (id) => things().find((thing) => thing[0] === id);

  /* The label ----------------------------------------------------------------------- */

  function show([id, left, top, right, bottom]) {
    const [name, say, soon] = SAYS[id];
    spot.querySelector("[data-spot-name]").textContent = name;
    spot.querySelector("[data-spot-say]").textContent = say;
    spot.style.cssText = `left:${left}%;top:${top}%;width:${right - left}%;height:${bottom - top}%`;
    spot.classList.toggle("is-soon", Boolean(soon));
    /* Near the right edge the words line up with the frame's right side instead */
    const box = scene.getBoundingClientRect();
    spot.classList.toggle("is-end", box.left + (box.width * left) / 100 + spot.querySelector("p").offsetWidth > hero.clientWidth - 12);
    if (!spot.classList.contains("is-on")) {
      void spot.offsetWidth; // so the first one fades in where it is, without gliding there
      spot.classList.add("is-on");
    }
  }

  /* Pointing at things ------------------------------------------------------------------ */

  const view = scene.parentElement;
  let pointed = false, back;
  const rest = () => find("sauce");

  function look(e) {
    const box = scene.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100, y = ((e.clientY - box.top) / box.height) * 100;
    const thing = things().find(([, l, t, r, b]) => x >= l && x <= r && y >= t && y <= b);
    if (!thing) return;
    pointed = true;
    hero.classList.add("has-pointed");
    clearTimeout(back);
    show(thing);
  }
  const leave = () => {
    clearTimeout(back);
    if (pointed) back = setTimeout(() => show(rest()), 1400);
  };
  view.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && hero.classList.contains("is-lit") && !e.target.closest("a")) look(e);
  });
  view.addEventListener("pointerleave", leave);
  view.addEventListener("click", (e) => {
    if (!e.target.closest("a")) look(e);
  });

  /* Turning on the lights ----------------------------------------------------------------- */

  const wait = (ms) => new Promise((go) => setTimeout(go, ms));

  async function open() {
    try {
      await lit.decode();
    } catch (e) {
      /* The picture didn't load. The dark one stays. */
    }
    if (still) {
      hero.classList.add("is-lit", "is-settled", "is-amber", "is-ready");
      show(rest());
      return;
    }
    await wait(400);
    hero.classList.add("is-lit");
    await wait(2000);
    hero.classList.add("is-settled");
    for (const id of tall.matches ? ["oats", "lentils"] : ["penne", "lentils"]) {
      if (pointed) break;
      show(find(id));
      await wait(1050);
    }
    if (!pointed) show(rest());
    await wait(450);
    hero.classList.add("is-amber", "is-ready");
  }
  open();
  tall.addEventListener("change", () => spot.classList.contains("is-on") && show(rest()));

  /* The header is see-through at the very top, dark while the pantry passes under it, and white after that ---------- */

  new IntersectionObserver(([e]) => header.classList.toggle("is-over", e.isIntersecting), { rootMargin: `-${header.offsetHeight}px 0px 0px` }).observe(hero);
  const low = () => header.classList.toggle("is-low", scrollY > 30);
  addEventListener("scroll", low, { passive: true });
  low();
})();
