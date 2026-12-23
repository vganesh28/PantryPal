/* The four kits, as pantries with 2, 3, 5 and 8 shelves
   Each stands above its own price tag. The one that fits you has its lights on. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp } = Pantry;
  const WIDE = 25.6, RISE = 5.7, DEEP = 11; // inches: one cabinet, one shelf
  const FOOD = [
    ["tomatoes", "tomatoes", "tea", "corn", "corn", "cumin"],
    ["soup", "beans", "chickpeas", "cookies", "tuna", "tuna"],
    ["paprika", "thyme", "cinnamon", "onion", "onion", "tomatoes", "soup", "soup"],
    ["tea", "chickpeas", "chickpeas", "beans", "fruitcake", "cumin"],
    ["corn", "corn", "tomatoes", "tuna", "beans", "beans", "paprika"],
    ["cookies", "soup", "soup", "cumin", "thyme", "chickpeas"],
    ["onion", "tea", "tomatoes", "corn", "beans", "beans"],
    ["chickpeas", "fruitcake", "tuna", "tomatoes", "tomatoes", "cinnamon"]
  ];

  class Kits extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.words = el.querySelector("[data-wall]");
      this.towers = [...el.querySelectorAll("[data-tower]")].map((box) => ({ box, id: box.dataset.tower, count: Number(box.dataset.shelves), power: 0 }));
      this.towers.forEach((t) => {
        const kit = t.box.closest("[data-kit]");
        kit.addEventListener("pointerenter", () => { this.near = t.id; stage.wake(); });
        kit.addEventListener("pointerleave", () => { this.near = null; stage.wake(); });
      });
    }

    build() {
      const { el, w, h, inside } = this, frame = el.getBoundingClientRect();
      const places = this.towers.map((t) => {
        const r = t.box.getBoundingClientRect();
        const top = t.box.closest("[data-kit]").getBoundingClientRect().top - frame.top;
        return { x: r.left - frame.left, top, bottom: Math.round(r.bottom - frame.top), w: r.width, h: r.height };
      });
      const S = (this.S = Math.min(places[0].w / (WIDE + 1.4), ...places.map((p, i) => (p.h - 6) / (this.towers[i].count * RISE + 1.2))));
      const thick = Math.max(8, Math.round(0.8 * S)), D = (this.D = 15 * S);
      this.measureWall();

      /* A room for each row of kits: one on wide screens, two on phones */
      const rows = [...new Set(places.map((p) => p.bottom))];
      rows.forEach((bottom, i) => {
        const top = i ? places.find((p) => p.bottom === bottom).top : 0;
        const room = Pantry.room(w, bottom - top, D, Pantry.PAINT.green, { shade: false });
        room.position.y = h - bottom;
        const floor = Pantry.board(w, thick, D, S * 1.4, 3 + i);
        floor.position.y += h - bottom;
        inside.add(room, floor);
      });

      this.towers.forEach((t, i) => {
        const p = places[i], g = (t.group = new T.Group());
        g.position.set(p.x + p.w / 2, h - p.bottom, -1.2 * S);
        this.tower(t, g, S);
        inside.add(g);
        t.strips = Array.from({ length: t.count }, (_, k) => ({
          power: 0,
          write: (at, glow) => {
            const cx = this.x + g.position.x, y = -(this.y + h) + g.position.y + this.level(k) + 0.45 * S;
            at.set(cx - 11.6 * S, cx + 11.6 * S, y, g.position.z + 1.4 * S);
            glow.set(0.14 * t.power, 1.2 * t.power, 0.6 * t.power, 7 * S);
          }
        }));
        this.strips.push(...t.strips);
      });
      this.light(1);
    }

    level(k) {
      return (0.6 + k * RISE) * this.S;
    }

    tower(t, g, S) {
      const high = t.count * RISE + 0.6, planks = [], put = (w, th, d, x, y, z, turn) => {
        const s = Pantry.boardShape(w * S, th * S, d * S, S, planks.length);
        if (turn) s.rotateZ(Math.PI / 2);
        s.translate(x * S, y * S, z * S);
        planks.push(s);
      };
      [-1, 1].forEach((s) => put(high + 0.6, 0.6, DEEP, s * (WIDE / 2 - 0.3), (high + 0.6) / 2, -DEEP / 2, true));
      for (let k = 0; k <= t.count; k++) put(WIDE - 1.2, 0.6, DEEP - (k && k < t.count ? 0.3 : 0), 0, k * RISE + 0.3, -DEEP / 2 - (k && k < t.count ? 0.15 : 0));
      const wood = new T.Mesh(Pantry.join(planks), Pantry.oakMaterial());
      wood.castShadow = wood.receiveShadow = true;
      const back = new T.Mesh(new T.PlaneGeometry((WIDE - 1) * S, high * S), Pantry.skin(new T.MeshStandardMaterial({ color: Pantry.PAINT.pine, roughness: 0.8, envMapIntensity: 0.4 }), { key: "paint" }));
      back.position.set(0, (high / 2) * S, (-DEEP + 0.1) * S);
      back.receiveShadow = true;

      /* Food and liners never move here, so they're joined into one object */
      const things = new T.Group(), r = Pantry.random(t.count);
      for (let k = 0; k < t.count; k++) {
        const y = k * RISE + 0.6, liner = Pantry.liner(WIDE - 1.4, DEEP - 0.6);
        liner.position.set(0, y, -0.15);
        things.add(liner);
        const names = FOOD[(k * 3 + t.count) % FOOD.length];
        const sizes = names.map((n) => Pantry.make(n).userData.size);
        const gap = Math.min(1.5, (WIDE - 3 - sizes.reduce((n, s) => n + s.w, 0)) / (names.length - 1));
        let x = -(sizes.reduce((n, s) => n + s.w, 0) + gap * (names.length - 1)) / 2;
        names.forEach((name, i) => {
          const item = Pantry.make(name), s = sizes[i];
          item.position.set(x + s.w / 2, y + 0.9, -4.6 - r() * 0.8);
          item.rotation.y = s.round ? this.facing(s, g.position.x + item.position.x * S, -5 * S) : 0;
          x += s.w + gap;
          things.add(item);
        });
      }
      const all = Pantry.fuse(things);
      all.scale.setScalar(S);

      /* The light strips: thin bars with a soft glow around them */
      const bars = [], glows = [], long = WIDE - 2.6;
      for (let k = 0; k < t.count; k++) {
        const y = k * RISE + 0.72;
        bars.push(new T.BoxGeometry(long, 0.13, 0.06).translate(0, y, -0.13));
        glows.push(new T.PlaneGeometry(long + 2.6, 2.6).translate(0, y, -0.05));
      }
      t.bars = new T.Mesh(Pantry.join(bars), new T.MeshBasicMaterial({ toneMapped: false }));
      t.glow = new T.Mesh(Pantry.join(glows), new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { uPower: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform float uPower; varying vec2 vUv; void main() { float up = 1.0 - abs(vUv.y - 0.5) * 2.0, end = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x); gl_FragColor = vec4(vec3(0.1, 0.95, 0.48) * pow(up, 2.6) * end * 0.6 * uPower, 0.0); }"
      }));
      t.bars.scale.setScalar(S);
      t.glow.scale.setScalar(S);
      t.glow.renderOrder = 5;
      g.add(wood, back, all, t.bars, t.glow);
    }

    pick(id) {
      this.picked = id;
      this.stage.wake();
    }

    /* step is how much the lights may change: 1 is at once */
    light(step) {
      let live = false;
      this.towers.forEach((t) => {
        const to = t.id === this.picked || t.id === this.near ? 1 : 0;
        if (t.power !== to) {
          t.power = clamp(t.power + Math.sign(to - t.power) * step);
          live = true;
        }
        if (!t.bars) return;
        t.bars.material.color.setRGB(0.05 + 0.45 * t.power, 0.09 + 0.91 * t.power, 0.07 + 0.7 * t.power);
        t.glow.material.uniforms.uPower.value = t.power;
        t.glow.visible = t.power > 0;
        t.strips.forEach((s) => (s.power = t.power));
      });
      return live;
    }

    tick(dt) {
      this.hang(this.words);
      return this.light(dt * 3.2);
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-kits]", (stage, el) => (Pantry.kits = new Kits(stage, el)), () => FOOD.flat()]);
})();
