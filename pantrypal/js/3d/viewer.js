/* The kit on the shop page, and the one you bought on the order page
   A real cabinet with one lit shelf for every liner in the kit. Pick another kit and shelves drop in or
   lift out. Drag to turn it around, and switch its lights between green and amber. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp, mix } = Pantry;
  const WIDE = 25.8, RISE = 7.5, DEEP = 13; // inches: the cabinet, one shelf, front to back
  const FOOD = [
    ["jarOats", "tomatoes", "tomatoes", "jarBeans", "corn", "jarRice"],
    ["coffee", "jarPeanut", "soup", "soup", "jarTomato", "cumin"],
    ["rice", "jarHoney", "jarJam", "chickpeas", "chickpeas", "sugar"],
    ["jarLentils", "tea", "beans", "beans", "potato", "hot"],
    ["cookies", "tuna", "jarPeas", "tomatoes", "corn", "thyme"],
    ["sugar", "soup", "soup", "jarTomato", "paprika", "onion"],
    ["jarBeans", "fruitcake", "chickpeas", "corn", "jarJam", "cinnamon"],
    ["jarRice", "beans", "tomatoes", "tomatoes", "coffee", "tuna"]
  ];
  const drop = (t) => (t < 0.7 ? Math.pow(t / 0.7, 2) : 1 - Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.035); // falls, then settles

  class Viewer extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.count = 0;
      this.want = Number(el.dataset.shelves) || 2;
      const show = el.closest("[data-show]");
      this.turnBy = show && show.querySelector("[data-turn]");
      this.pinned = Boolean(show);
      this.pin = show;
      this.yaw = this.toYaw = -0.36;
      this.levels = [];
      this.light = "green";
      this.hands();
    }

    build() {
      const { w, h, inside } = this;
      const beside = (this.beside = this.words && w > 860); // words on the wall, kit to their right
      const thick = 12;
      const biggest = Math.min((w * (beside ? 0.42 : 0.7)) / (WIDE + 2), 30) * 1.12, round = Math.hypot(WIDE, DEEP) * 0.5 * biggest; // room to turn all the way around
      const D = (this.D = Math.round(round * 1.74 + 8));
      this.back = -round * 0.74;
      const room = Pantry.room(w, h - thick, D, Pantry.PAINT.mint, { board: 74, shade: false });
      this.measureWall();
      room.position.y = thick;
      const floor = Pantry.board(w, thick, D, 13, 4);
      floor.position.y += thick;
      inside.add(room, floor, Pantry.sunlight(this.stage, w * 0.62, h * 0.6, -D, 210, 9));
      this.floor = thick;
      const old = this.levels;
      this.cabinet = new T.Group();
      this.cabinet.position.set(w * (beside ? 0.76 : 0.5), thick, this.back);
      inside.add(this.cabinet);
      this.levels = [];
      old.forEach((l) => this.addLevel(l.at));
      this.cap = this.plank(WIDE, 0.6, DEEP, 0, 0.3, 0);
      this.cabinet.add(this.cap);
      this.size = null;
      this.top = this.count * RISE;
      this.strips.push(...this.levels.map((l) => l.strip));
      if (this.count !== this.want) this.show(this.want);
    }

    plank(w, h, d, x, y, z, seed = 1) {
      const g = Pantry.boardShape(w, h, d, 1, seed);
      g.translate(x, y, z);
      const m = new T.Mesh(g, Pantry.oakMaterial());
      m.castShadow = m.receiveShadow = true;
      return m;
    }

    /* One shelf: sides, back, board, liner and food, all in inches */
    addLevel(at = 0) {
      const k = this.levels.length, g = new T.Group(), planks = [];
      const put = (w, h, d, x, y, z, up) => {
        const s = Pantry.boardShape(up ? h : w, up ? w : h, d, 1, k * 3 + planks.length);
        if (up) s.rotateZ(Math.PI / 2);
        s.translate(x, y, z);
        planks.push(s);
      };
      put(WIDE - 1.2, 0.6, DEEP - 0.2, 0, 0.3, 0);
      [-1, 1].forEach((s) => put(0.6, RISE, DEEP, s * (WIDE / 2 - 0.3), RISE / 2, 0, true));
      const wood = new T.Mesh(Pantry.join(planks), Pantry.oakMaterial());
      const back = new T.Mesh(new T.BoxGeometry(WIDE - 1.2, RISE, 0.3), Pantry.skin(new T.MeshStandardMaterial({ color: Pantry.PAINT.pine, roughness: 0.8, envMapIntensity: 0.4 }), { key: "paint" }));
      back.position.set(0, RISE / 2, -DEEP / 2 + 0.16);
      [wood, back].forEach((m) => (m.castShadow = m.receiveShadow = true));

      const liner = Pantry.liner(WIDE - 1.4, DEEP - 0.6);
      liner.position.set(0, 0.6, DEEP / 2 - 0.12);
      g.add(wood, back, liner);
      const names = FOOD[k % FOOD.length], sizes = names.map((n) => Pantry.make(n).userData.size);
      const gap = (WIDE - 3 - sizes.reduce((n, s) => n + s.w, 0)) / (names.length - 1);
      let x = -(WIDE - 3) / 2;
      names.forEach((name, i) => {
        const item = Pantry.make(name), s = sizes[i];
        item.position.set(x + s.w / 2, 1.5, DEEP / 2 - 4.9 - (i % 2) * 0.7);
        x += s.w + gap;
        g.add(item);
      });

      const strip = liner.strip, level = { g, at, wait: 0, to: 1, liner };
      level.strip = {
        power: 0,
        write: (spot, glow) => {
          const S = this.cabinet.scale.x, half = 11.4 * S * Math.max(0.2, Math.abs(Math.cos(this.yaw))), out = (DEEP / 2 + 1.2) * S;
          const cx = this.x + this.cabinet.position.x + Math.sin(this.yaw) * out;
          spot.set(cx - half, cx + half, -(this.y + this.h) + this.floor + g.position.y * S + 0.9 * S, this.cabinet.position.z + Math.cos(this.yaw) * out);
          glow.set(strip.color.r * 1.15 * level.strip.power, strip.color.g * 1.15 * level.strip.power, strip.color.b * 1.15 * level.strip.power, 7 * S);
        }
      };
      strip.set(this.light);
      this.cabinet.add(g);
      this.levels.push(level);
      return level;
    }

    show(n) {
      const from = this.count;
      this.want = n;
      if (!this.cabinet) return;
      this.count = n;
      while (this.levels.length < n) this.strips.push(this.addLevel(0).strip);
      this.levels.forEach((l, i) => {
        const to = i < n ? 1 : 0;
        if (to === l.to && l.at === to) return;
        l.to = to;
        l.wait = to ? Math.max(0, i - from) * 0.09 : Math.max(0, from - 1 - i) * 0.05;
        if (Pantry.reduced.matches) Object.assign(l, { at: to, wait: 0 });
      });
      this.stage.wake();
    }

    color(name) {
      this.light = name;
      this.levels.forEach((l) => l.liner.strip.set(name));
      this.stage.wake();
    }

    tick(dt) {
      let live = false;
      if (this.count !== this.want) this.show(this.want);

      /* Big enough to fill the picture, whatever the kit */
      const { w, h, cabinet, words } = this;
      if (words) this.hang(words);
      const room = h - this.floor - (words && !this.beside ? words.offsetTop + words.offsetHeight : 0);
      const size = Math.min((w * (this.beside ? 0.42 : 0.7)) / (WIDE + 2), (room * 0.88) / (this.count * RISE + 0.6), 30) * ((Pantry.DISTANCE - this.back * 0.4) / Pantry.DISTANCE);
      const k = this.size && !Pantry.reduced.matches ? 1 - Math.exp(-dt * 5.5) : 1;
      if (!this.size || Math.abs(size - this.size) > 0.004) {
        this.size = mix(this.size || size, size, k);
        live = true;
      }
      cabinet.scale.setScalar(this.size);

      const top = this.count * RISE;
      if (Math.abs(top - this.top) > 0.01) {
        this.top = mix(this.top, top, Pantry.reduced.matches ? 1 : 1 - Math.exp(-dt * 7));
        live = true;
      }
      this.levels.forEach((l, i) => {
        if (l.wait > 0) {
          l.wait -= dt;
          live = true;
        } else if (l.at !== l.to) {
          l.at = clamp(l.at + Math.sign(l.to - l.at) * dt * 1.9);
          live = true;
        }
        l.g.visible = l.at > 0.001;
        l.g.position.y = i * RISE + (1 - drop(l.at)) * (h / this.size + 6);
        l.strip.power = l.at > 0.95 ? 1 : 0;
        l.liner.strip.power = l.at > 0.95 ? 0.95 : 0;
        l.liner.strip.update();
      });
      const flying = this.levels.some((l) => l.at < 0.7 && l.at > 0 && l.to);
      this.cap.position.y = this.top + (flying ? 1.4 : 0);

      if (!this.drag && Math.abs(this.v || 0) > 0.01) {
        this.toYaw += this.v * dt;
        this.v *= Math.exp(-dt * 3.4);
        live = true;
      }
      const turn = this.toYaw - this.yaw;
      if (Math.abs(turn) > 0.0006) {
        this.yaw += turn * (Pantry.reduced.matches ? 1 : 1 - Math.exp(-dt * 14));
        live = true;
        if (this.turnBy && document.activeElement !== this.turnBy) this.turnBy.value = Math.round((((this.toYaw * 180) / Math.PI) % 360 + 540) % 360) - 180;
      }
      cabinet.rotation.y = this.yaw;
      return live;
    }

    hands() {
      const { el } = this;
      el.addEventListener("pointerdown", (e) => {
        if (e.button || e.target.closest("button, a, input, label")) return;
        this.drag = { x: e.clientX, yaw: this.toYaw, last: e.clientX, at: performance.now() };
        this.v = 0;
        el.setPointerCapture(e.pointerId);
        el.classList.add("is-holding");
      });
      el.addEventListener("pointermove", (e) => {
        const d = this.drag;
        if (!d) return;
        const now = performance.now();
        this.toYaw = d.yaw + (e.clientX - d.x) * 0.0085;
        this.v = ((e.clientX - d.last) * 0.0085) / Math.max(0.008, (now - d.at) / 1000);
        d.last = e.clientX;
        d.at = now;
        this.stage.wake();
      });
      ["pointerup", "pointercancel"].forEach((name) =>
        el.addEventListener(name, () => {
          if (this.drag && performance.now() - this.drag.at > 90) this.v = 0;
          this.v = clamp(this.v || 0, -7, 7);
          this.drag = null;
          el.classList.remove("is-holding");
          this.stage.wake();
        }));
      if (this.turnBy) this.turnBy.addEventListener("input", () => {
        this.v = 0;
        this.toYaw = (this.turnBy.value * Math.PI) / 180;
        this.stage.wake();
      });
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-viewer]", (stage, el) => (Pantry.viewer = new Viewer(stage, el)), () => FOOD.flat()]);
})();
