/* Lights out
   A stocked shelf with a switch of its own. Flip it and the whole room goes dark, the pointer turns
   into a flashlight, and the potato keeps an eye on you. Scroll away and the lights come back on. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp } = Pantry;

  class Night extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.sw = el.querySelector("[data-night-switch]");
      this.dark = el.dataset.night === "dark"; // the page can start with the lights off
      this.level = this.dark ? 1 : 0;
      document.documentElement.classList.toggle("is-night", this.dark);
      this.at = { x: 0.62, y: 0.55, toX: 0.62, toY: 0.55 };
      if (this.sw) this.sw.addEventListener("click", () => this.flip(!this.dark));
      el.addEventListener("pointermove", (e) => this.aim(e));
      el.addEventListener("pointerdown", (e) => this.aim(e));
      new IntersectionObserver(([seen]) => {
        if (!seen.isIntersecting && this.dark && el.dataset.night !== "dark") this.flip(false, true);
      }).observe(el);
      this.lively();
    }

    aim(e) {
      const box = this.el.getBoundingClientRect();
      this.at.toX = (e.clientX - box.left) / box.width;
      this.at.toY = (e.clientY - box.top) / box.height;
      this.stage.wake();
    }

    flip(dark, now) {
      this.dark = dark;
      if (now) this.level = dark ? 1 : 0;
      document.documentElement.classList.toggle("is-night", dark);
      if (this.sw) this.sw.setAttribute("aria-pressed", String(dark));
      this.apply();
      this.stage.wake();
    }

    apply() {
      const { stage, level, at } = this;
      stage.light(1 - level);
      if (this.liner) {
        this.liner.strip.power = 0.8 * (1 - level);
        this.liner.strip.update();
      }
      stage.shine(level, this.x + at.x * this.w, this.y + at.y * this.h, clamp(this.w * 0.15, 120, 230), this.D * 0.6);
    }

    tick(dt, now) {
      let live = super.tick(dt);
      const { at } = this, k = 1 - Math.exp(-dt * 10);
      at.x += (at.toX - at.x) * k;
      at.y += (at.toY - at.y) * k;
      const to = this.dark ? 1 : 0;
      if (this.level !== to) this.level = clamp(this.level + Math.sign(to - this.level) * dt * 7);
      else if (!this.level) return live;
      this.items.forEach((it) => it.name === "potato" && Pantry.gaze(it.object, (at.x * this.w - it.spot.x) / 240, (this.h * (1 - at.y) - it.spot.y) / 240, now));
      this.apply();
      return true;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-night]", (stage, el) => (Pantry.night = new Night(stage, el))]);
})();
