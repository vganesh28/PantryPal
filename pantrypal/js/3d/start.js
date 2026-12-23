/* Turns the 3D pantry on
   Each set file adds [selector, maker] to Pantry.sets. This builds one stage for the page, stocks it,
   and swaps it in for the still pictures. If anything goes wrong, the pictures simply stay. */

(function () {
  "use strict";

  const root = document.documentElement;
  const Pantry = window.Pantry;
  const holder = document.querySelector(".stage-holder");
  const stay = () => window.no3d && window.no3d();
  if (!holder) return;

  if (!Pantry || !Pantry.Bay) return stay();

  /* Getting the pantry ready is a lot of small jobs. After about a frame's worth of work this lets the browser
     scroll, draw and answer clicks before the next one. */
  const channel = new MessageChannel();
  let since = performance.now();
  const pause = (Pantry.pause = async () => {
    if (performance.now() - since < 12) return;
    await new Promise((go) => { channel.port1.onmessage = go; channel.port2.postMessage(0); });
    since = performance.now();
  });

  /* The words and pictures come first */
  const painted = () => new Promise((go) => {
    new PerformanceObserver((list, watcher) => { watcher.disconnect(); go(); }).observe({ type: "paint", buffered: true });
    setTimeout(go, 1500);
  });

  /* A tab nobody has looked at yet can wait */
  const seen = () => document.hidden && new Promise((go) => document.addEventListener("visibilitychange", go, { once: true }));

  /* The next frame, or a moment later if the browser isn't drawing this page right now */
  const frame = () => new Promise((go) => { requestAnimationFrame(go); setTimeout(go, 300); });

  (async () => {
    await seen();
    await painted();
    await pause();

    /* No graphics card, no 3D: drawing it all on the processor would be far too slow */
    const context = document.createElement("canvas").getContext("webgl2", {
      alpha: true, antialias: true, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true
    });
    if (!context) return stay();
    await pause();

    const small = innerWidth < 700;
    const stage = (Pantry.stage = new Pantry.Stage(holder, context));
    stage.canvas.addEventListener("webglcontextlost", stay);
    await stage.reflections();
    await Pantry.stock(stage.renderer, small);

    const kinds = [...(Pantry.sets || []), ["[data-bay]:not([data-night])", (stage, el) => new Pantry.Bay(stage, el).lively()]];
    for (const [selector, , needs] of kinds) {
      if (!needs || !document.querySelector(selector)) continue;
      for (const name of needs(small)) {
        Pantry.make(name);
        await pause();
      }
    }
    for (const [selector, make] of kinds) {
      for (const el of document.querySelectorAll(selector)) {
        stage.add(make(stage, el));
        stage.warm();
        await pause();
      }
    }
    await stage.ready();

    stage.look();
    await frame();
    await frame();

    /* Too late: the pictures are up and someone may be reading, so don't move the page under them */
    if (root.classList.contains("no-3d")) {
      stage.awake = false;
      return stage.canvas.remove();
    }

    root.classList.add("has-3d");
    stage.measure(true);
    document.dispatchEvent(new CustomEvent("pantryready"));
  })().catch((error) => {
    console.error(error);
    stay();
  });
})();
