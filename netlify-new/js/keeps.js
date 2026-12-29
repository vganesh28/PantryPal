/* How long does it keep once it's open?
   Picking a food plays its time forward until the light under it turns amber. The slider does the same by hand.

   The times are for opened packages kept in a cupboard, in days, from North Dakota State University Extension's
   Food Storage Guide (FN579, reviewed January 2023):
   https://www.ndsu.edu/agriculture/extension/publications/food-storage-guide-answers-question
   "to" is for foods the guide gives a range for, such as 2 to 3 months. */

(function () {
  "use strict";

  const PP = window.PantryPal;
  const root = document.querySelector("[data-keeps]");
  if (!root) return;

  const FOODS = {
    coffee: { name: "Ground coffee", light: "left", from: 14, keeps: "about 2 weeks" },
    crackers: { name: "Crackers", many: true, light: "left", from: 30, keeps: "about a month" },
    cereal: { name: "Cereal", light: "left", from: 61, to: 91, keeps: "2 to 3 months" },
    peanut: { name: "Peanut butter", light: "left", from: 61, to: 91, keeps: "2 to 3 months", note: "The natural kind belongs in the fridge." },
    oil: { name: "Vegetable oil", light: "right", from: 91, to: 152, keeps: "3 to 5 months" },
    flour: { name: "White flour", light: "right", from: 183, to: 243, keeps: "6 to 8 months" },
    beans: { name: "Dried beans", many: true, light: "right", from: 365, keeps: "about a year" },
    pasta: { name: "Dried pasta", light: "right", from: 365, keeps: "about a year" },
    rice: { name: "Rice", light: "right", from: 365, to: 730, keeps: "1 to 2 years" }
  };
  const WARN = 7; // days before the first of those times when the light turns amber

  const $ = (name) => root.querySelector(`[data-keeps-${name}]`);
  const view = $("view"), spot = $("spot"), foods = $("foods"), slider = $("days");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let id = "crackers", playing = 0;

  /* "5 days", "3 weeks", "4 months", "2 years" */
  function span(days) {
    if (days < 14) return PP.plural(days, "day");
    if (days < 60) return PP.plural(Math.round(days / 7), "week");
    if (days < 700) return PP.plural(Math.round(days / 30.4), "month");
    return PP.plural(Math.round(days / 365), "year");
  }
  const ago = (days) => (days ? `${span(days)} ago` : "today");

  function state(food, day) {
    const them = food.many ? "them" : "it";
    if (day < food.from - WARN) return `Good for ${span(food.from - day)} more.`;
    if (day < food.from) return `Use ${them} this week.`;
    if (day < food.to) return `Use ${them} soon.`;
    return `Past ${food.many ? "their" : "its"} best.`;
  }

  function draw() {
    const food = FOODS[id], day = Number(slider.value), soon = day >= food.from - WARN;
    $("ago").textContent = ago(day);
    $("state").textContent = state(food, day);
    slider.setAttribute("aria-valuetext", `Opened ${ago(day)}. ${state(food, day)}`);
    root.classList.toggle("is-soon", soon);
    spot.classList.toggle("is-soon", soon);
    ["left", "right"].forEach((side) => root.classList.toggle(`amber-${side}`, soon && food.light === side));
  }

  /* Move the frame, the slider's scale and the words to one food */
  function choose(next) {
    id = next;
    const food = FOODS[id], box = foods.querySelector(`[value="${id}"]`).parentElement.style;
    const [l, t, r, b] = ["l", "t", "r", "b"].map((side) => Number(box.getPropertyValue(`--${side}`)));
    spot.style.cssText = `left:${l - 0.5}%;top:${t - 1.6}%;width:${r - l + 1}%;height:${b - t + 2.6}%`;
    spot.classList.add("is-on");

    const last = food.to || food.from, end = Math.round(last * 1.16);
    slider.max = end;
    slider.style.setProperty("--soon", (food.from - WARN) / end);
    slider.style.setProperty("--past", last / end);
    $("name").textContent = food.name;
    $("end").textContent = ago(end);
    $("why").textContent = `${food.name} ${food.many ? "keep" : "keeps"} ${food.keeps} once ${food.many ? "they're" : "it's"} open.${food.note ? ` ${food.note}` : ""}`;
    return { middle: (l + r) / 200, end: food.from - 4 };
  }

  /* On small windows the shelf slides until the food is in the middle */
  function center(middle, smooth) {
    view.scrollTo({ left: view.scrollWidth * middle - view.clientWidth / 2, behavior: smooth && !still ? "smooth" : "instant" });
  }

  function play(to) {
    cancelAnimationFrame(playing);
    if (still) {
      slider.value = to;
      return draw();
    }
    const time = 1500, begun = performance.now();
    (function step(now) {
      const t = Math.min(1, Math.max(0, now - begun) / time);
      slider.value = Math.round(to * (t * t * (3 - 2 * t)));
      draw();
      if (t < 1) playing = requestAnimationFrame(step);
    })(begun);
  }

  foods.addEventListener("change", (e) => {
    const { middle, end } = choose(e.target.value);
    center(middle, true);
    play(end);
  });
  slider.addEventListener("input", () => {
    cancelAnimationFrame(playing);
    draw();
  });

  /* The first food plays once, when the shelf comes into view */
  const first = choose(id);
  slider.value = still ? first.end : 0;
  draw();
  center(first.middle);
  new ResizeObserver(() => center(first.middle)).observe(view);
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    watch.disconnect();
    if (Number(slider.value) === 0) play(first.end);
  }, { threshold: 0.6 }).observe(view);
})();
