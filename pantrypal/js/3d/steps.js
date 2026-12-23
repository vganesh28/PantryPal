/* Setup, acted out: an oak shelf with a cubby for each step
   data-does says what happens in it: slide (a liner goes in), place (the hub and door sensor land),
   fill (groceries land) or amber (the light turns). Each one plays when you reach it, and again when
   you point at it. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.piece) return;

  const { clamp } = Pantry;
  const PLAY = { slide: 1.1, place: 1.3, fill: 1.9, amber: 2.4 }; // seconds
  const STOCK = { fill: ["jarPasta", "soup", "jarOats", "tomatoes", "jarPeanut"], amber: ["jarTomato", "jarLentils", "jarRice"] };
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const land = (t) => (t < 0.62 ? 1 - Math.pow(t / 0.62, 2) : Math.sin(((t - 0.62) / 0.38) * Math.PI) * 0.05); // drops, then one small bounce

  class Steps extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.cells = [...el.querySelectorAll("[data-does]")].map((box) => ({ box, does: box.dataset.does, t: Pantry.reduced.matches ? 99 : -1, parts: [] }));
      const play = (c) => {
        if (c.t > 0 && c.t < PLAY[c.does]) return;
        c.t = Pantry.reduced.matches ? 99 : 0;
        stage.wake();
      };
      const seen = new IntersectionObserver((list) => list.forEach((e) => {
        if (!e.isIntersecting) return;
        const c = this.cells.find((cell) => cell.box === e.target);
        c.t = Pantry.reduced.matches ? 99 : -0.15 - this.cells.indexOf(c) * 0.45; // one after another
        seen.unobserve(e.target);
        stage.wake();
      }), { threshold: 0.55 });
      this.cells.forEach((c) => {
        seen.observe(c.box);
        c.box.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && play(c));
        c.box.addEventListener("click", () => play(c));
      });
    }

    build() {
      const { el, w, h, inside } = this, frame = el.getBoundingClientRect();
      const holes = this.cells.map(({ box }) => {
        const r = box.getBoundingClientRect();
        return { x: r.left - frame.left, y: h - (r.bottom - frame.top), w: r.width, h: r.height };
      });
      inside.add(Pantry.face(w, h, holes, 26, 16));
      this.cells.forEach((c, i) => {
        const r = holes[i], small = c.does === "place", S = (c.S = Math.min(r.w / (small ? 15 : 26.5), r.h / (small ? 14 : 19)));
        const deep = Math.min(14.5 * S, 340), room = Pantry.room(r.w, r.h, deep, Pantry.PAINT[c.box.dataset.paint], { floor: true, shade: false });
        const g = new T.Group();
        g.position.set(r.x + r.w / 2, r.y, 0);
        g.scale.setScalar(S);
        room.position.set(r.x, r.y, 0);
        inside.add(room, g);
        c.parts = [];
        if (small) {
          [["hub", -2.7, -4.6, -0.5], ["door", 3.6, -3.4, -0.3]].forEach(([name, x, z, ry]) => {
            const o = Pantry.piece(name);
            o.position.set(x, 0, z);
            o.rotation.y = ry;
            g.add(o);
            c.parts.push(o);
          });
        } else {
          const liner = (c.liner = Pantry.liner(24, Math.min(13, deep / S - 0.6)));
          liner.position.z = -0.35;
          g.add(liner);
          const x0 = r.x + r.w / 2, strip = liner.strip;
          this.strips.push({ write: (a, b) => strip.write(a, b), get power() { return strip.power; } });
          const names = STOCK[c.does] || [], sizes = names.map((n) => Pantry.make(n).userData.size);
          const gap = names.length > 1 ? Math.min(2.6, (21.5 - sizes.reduce((n, s) => n + s.w, 0)) / (names.length - 1)) : 0;
          let x = -(sizes.reduce((n, s) => n + s.w, 0) + gap * (names.length - 1)) / 2;
          names.forEach((name, k) => {
            const o = Pantry.make(name, c.does === "amber" ? { level: [0.24, 0.62, 0.8][k] } : undefined);
            o.position.set(x + sizes[k].w / 2, 0.9, -5.4);
            o.rotation.y = this.facing({ round: sizes[k].round }, x0 + o.position.x * S, -5.4 * S);
            x += sizes[k].w + gap;
            g.add(o);
            c.parts.push(o);
          });
        }
        this.act(c);
      });
    }

    /* Where everything in a cubby is, t seconds into its little play */
    act(c) {
      const t = c.t, { liner } = c;
      if (c.does === "slide") {
        const k = out(clamp(t / 0.9));
        liner.position.z = -0.35 + (1 - k) * 15;
        liner.position.y = (1 - k) * 0.6;
        liner.visible = t > 0;
        liner.strip.power = clamp((t - 0.85) * 4) * 0.95;
      } else if (c.does === "amber") {
        const soon = t > 0.8;
        if (c.soon !== soon) liner.strip.set(soon ? "amber" : "green");
        c.soon = soon;
        liner.strip.power = soon ? 0.95 * clamp((t - 0.8) * 3) : 0.95 * clamp((0.8 - t) * 5);
      } else {
        const high = c.does === "place" ? 12 : 17, base = c.does === "place" ? 0 : 0.9;
        c.parts.forEach((o, i) => {
          const k = clamp((t - i * 0.18) / 0.62);
          o.visible = k > 0;
          o.position.y = base + (k < 1 ? Math.max(0, land(k)) * high : 0);
        });
        if (liner) liner.strip.power = 0.95;
      }
      if (liner) liner.strip.update();
    }

    tick(dt) {
      let live = false;
      this.cells.forEach((c) => {
        if (c.t === -1 || c.t >= PLAY[c.does]) return;
        c.t += dt;
        if (c.t === -1) c.t = -0.999;
        this.act(c);
        live = true;
      });
      return live;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-steps]", (stage, el) => new Steps(stage, el), () => Object.values(STOCK).flat()]);
})();
