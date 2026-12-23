/* The opening
   The site starts in a dark, messy pantry. The pointer is a flashlight, and there's rice in there
   somewhere. Find it (or use the light switch) and PantryPal comes on: the sign flickers awake,
   the groceries float out, the liners slide in, and everything lands where it belongs. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp, mix, reduced } = Pantry;
  const DEEP = 14; // inches from front to back

  /* What you find in the dark, and what the app would have told you */
  const NOTES = {
    chickpeas: ["Chickpeas. You own six cans of these.", "Chickpeas: 6 cans. Don't buy more."],
    tomatoes: ["Tomatoes. Not rice.", "Tomatoes: 4 cans, good until 2028"],
    corn: ["Corn. You don't remember buying corn.", "Corn: 4 cans, good until 2028"],
    beans: ["Beans. So close to rice.", "Beans: 2 cans. Goes well with rice."],
    soup: ["Soup. It's always soup.", "Soup: 4 cans, good until 2027"],
    tuna: ["Tuna. Or cat food. Hard to say.", "Tuna: 2 cans, good until 2029"],
    mystery: ["No label. Feeling lucky?", "The one can even we can't read"],
    loops: ["Cereal. The box is empty. Who does that?", "Loops: 0.1 oz left. On your list."],
    pancake: ["Pancake mix. Open since spring.", "Pancake mix: 9 oz left. Use it this month."],
    crackers: ["Crackers. Stale, probably.", "Crackers: 7 oz left, use by Friday"],
    spaghetti: ["Spaghetti. Four strands of it.", "Spaghetti: 0.3 oz left. On your list."],
    tea: ["Tea. For a cold you had in 2023.", "Tea: 14 bags left"],
    flour: ["Flour. There's a second one behind it.", "Flour: 3 lb left across 2 bags"],
    sugar: ["Sugar. Now it's a brick.", "Sugar: 2.2 lb left"],
    coffee: ["Coffee. Okay, that's a good find.", "Coffee: 5 oz left. On your list."],
    chips: ["Chips. Mostly air.", "Chips: 1.5 oz left"],
    cookies: ["Butter cookies. It's full of sewing supplies.", "Butter cookies: weighs like sewing supplies"],
    fruitcake: ["Fruitcake. Nobody knows how old.", "Fruitcake: 1 lb. Still nobody knows."],
    syrup: ["Syrup. Sticky.", "Syrup: 4 oz left"],
    oil: ["Olive oil. Two spoonfuls left.", "Olive oil: 1 oz left. On your list."],
    soy: ["Soy sauce. Plus 200 packets of it.", "Soy sauce: 6 oz left"],
    hot: ["Hot sauce. One of nine.", "Hot sauce: 3 oz left"],
    cinnamon: ["Cinnamon. Older than your phone.", "Cinnamon: 0.4 oz left"],
    paprika: ["Paprika. Used once.", "Paprika: 1.9 oz left"],
    cumin: ["Cumin. You bought it last week, again.", "Cumin: 2 jars, 3 oz left"],
    thyme: ["Thyme. You're running out of time.", "Thyme: 0.6 oz left"],
    potato: ["That's a potato. It was looking at you.", "Potato: use it soon. It's growing eyes."],
    onion: ["Onion. No tears, please.", "Onion: 2 left, use this week"],
    jarPasta: ["Pasta. Not rice, but it's something.", "Pasta: 12 oz left"],
    jarOats: ["Oats. From a very healthy January.", "Oats: 1.6 lb left"],
    jarBeans: ["Black beans. They'd be great with rice.", "Black beans: 11 oz left"],
    jarPeas: ["Dried peas. Why?", "Dried peas: 14 oz left"],
    jarLentils: ["Lentils. You meant to.", "Lentils: 13 oz left"],
    jarTomato: ["Tomato sauce. Getting warmer.", "Tomato sauce: 24 oz, use by Sunday"],
    jarHoney: ["Honey. It outlives us all.", "Honey: 8 oz left. It never goes bad."],
    jarPeanut: ["Peanut butter. Someone left a spoon in it.", "Peanut butter: 5 oz left"],
    jarJam: ["Jam. Best not to open it.", "Jam: 2 oz left, use by Friday"]
  };

  /* The tidy pantry, from the middle outward. Every pair goes one left, one right. */
  const MIDDLE = {
    center: "rice",
    pairs: ["jarTomato", "jarBeans", "jarOats", "jarPeas", "jarPasta", "jarPeanut", "jarLentils", ["oil", "syrup"], "jarHoney", ["soy", "hot"], "jarJam", "coffee"]
  };
  const BOTTOM = {
    center: "potato",
    pairs: [["cookies", "fruitcake"], "cans", "crackers", ["flour", "sugar"], "pancake", "tuna", "loops", "spaghetti", "chips", "onion"]
  };
  const PHONE = [
    { center: "rice", pairs: ["jarTomato", "jarBeans", "jarPeas", "jarHoney"] },
    { center: "jarOats", pairs: ["jarPasta", ["oil", "syrup"], "jarJam", ["soy", "hot"]] },
    { center: "potato", pairs: ["chickpeas", ["tomatoes", "corn"], ["pancake", "loops"], ["crackers", "coffee"]] }
  ];
  const TOP = ["cinnamon", "paprika", "cumin", "thyme", "tea"]; // beside the sign, if there's room
  const CANS = ["chickpeas", "tomatoes", "corn", "soup"]; // stacked three wide

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const land = (t) => (t < 0.78 ? ease(t / 0.78) : 1 - Math.sin(((t - 0.78) / 0.22) * Math.PI) * 0.012); // one small bounce
  const FLY = 1.5; // seconds each item is in the air

  class Opening extends Pantry.Bay {
    constructor(stage, el, lit) {
      super(stage, el);
      this.tag = el.querySelector("[data-tag]");
      this.state = lit ? "lit" : "dark"; // dark, waking or lit
      this.clock = 0;
      this.beam = { x: 0.5, y: 0.45, toX: 0.62, toY: 0.5 };
      this.touched = false;
      this.found = false;
      this.round = 0;
      this.makeSign();
      this.listen();
    }

    /* The PantryPal name as one glowing tube per letter, bent from the logo's own lines */
    makeSign() {
      const { word, strokes: letters } = Pantry.logo;
      const strokes = word.split("M").filter((s) => s.trim()).map((s) => "M" + s);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const sign = (this.sign = new T.Group());
      const R = 21;
      let k = 0;
      this.letters = letters.map((count, n) => {
        const parts = new Pantry.Parts();
        for (let i = 0; i < count; i++) {
          path.setAttribute("d", strokes[k++]);
          const long = path.getTotalLength(), steps = Math.max(8, Math.round(long / 9)), points = [];
          for (let j = 0; j <= steps; j++) {
            const p = path.getPointAtLength((long * j) / steps);
            points.push(new T.Vector3(p.x - 704, 822.5 - p.y, 0));
          }
          parts.add(new T.TubeGeometry(new T.CatmullRomCurve3(points, false, "catmullrom", 0.35), steps * 2, R, 18, false), {});
          [points[0], points[points.length - 1]].forEach((p) => parts.add(new T.SphereGeometry(R, 18, 14), {}, Pantry.move(p.x, p.y, p.z)));
        }
        const on = { value: 0 };
        const material = Pantry.skin(new T.MeshStandardMaterial({ color: 0xe9efe9, roughness: 0.3, envMapIntensity: 0.6 }), {
          key: "tube",
          uniforms: { uOn: on },
          head: "uniform float uOn;",
          light: `float core = pow(clamp(normal.z, 0.0, 1.0), 1.6);
            totalEmissiveRadiance += mix(vec3(0.02, 0.62, 0.28), vec3(0.72, 1.0, 0.84), core) * uOn * 1.15;
            reflectedLight.indirectDiffuse *= 1.0 - uOn * 0.8;
            reflectedLight.directDiffuse *= 1.0 - uOn * 0.8;`
        });
        const mesh = new T.Mesh(parts.build(), material);
        mesh.castShadow = true;
        sign.add(mesh);
        return { on, start: 0.12 + [0, 0.42, 0.18, 0.58, 0.3, 0.5, 0.08, 0.66, 0.36][n] };
      });

      /* The glow on the wall behind it */
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 384;
      const g = c.getContext("2d"), s = 1024 / 1700, line = new Path2D(word);
      g.setTransform(s, 0, 0, s, (1700 / 2 - 704) * s, 192 - 750 * s);
      g.lineCap = g.lineJoin = "round";
      [[150, 0.11], [104, 0.18], [70, 0.26], [48, 0.35]].forEach(([w, a]) => {
        g.filter = `blur(${w * 0.26}px)`;
        g.strokeStyle = `rgba(60,255,150,${a})`;
        g.lineWidth = w;
        g.stroke(line);
      });
      const glow = new T.CanvasTexture(c);
      glow.colorSpace = T.SRGBColorSpace;
      this.halo = new T.Mesh(new T.PlaneGeometry(1700, 637.5), new T.MeshBasicMaterial({ map: glow, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      this.halo.position.set(0, 72, -30);
      this.halo.renderOrder = 2;
      sign.add(this.halo);
    }

    /* ------------------------------------------------------------------ */

    build() {
      const { w, h, inside } = this;
      const narrow = w < 700;
      const lower = narrow ? (h < 370 ? 2 : 3) : h < 260 ? 1 : 2; // fewer shelves on a short screen
      const top = Math.round(narrow ? Math.max(104, h * 0.2) : h * 0.42);
      const each = (h - top) / lower;
      const S = (this.S = each / 9.35), D = (this.D = DEEP * S), thick = Math.round(S * 0.75);
      this.rows = Array.from({ length: lower + 1 }, (_, i) => (i ? { top: top + each * (i - 1), h: each } : { top: 0, h: top }));
      this.rows.forEach((row, i) => {
        const tall = row.h - thick;
        row.floor = h - (row.top + tall); // measured up from the bottom of the box
        const bay = Pantry.room(w, tall, D, Pantry.PAINT.pine);
        bay.position.y = row.floor;
        const shelf = Pantry.board(w, thick, D, S, i);
        shelf.position.y += row.floor;
        inside.add(bay, shelf);
      });

      /* The sign stands on the very edge of the top shelf, so the tail of the y hangs over the front */
      const signW = Math.min(w * 0.92, ((top - thick) * 0.94) / 0.18), k = signW / 1361;
      this.sign.scale.setScalar(k);
      this.sign.position.set(w / 2, this.rows[0].floor + 20 * k, 24 * k);
      inside.add(this.sign);
      this.neon = {
        power: 0,
        write: (at, glow) => {
          at.set(this.x + w / 2 - signW * 0.42, this.x + w / 2 + signW * 0.42, -(this.y + h) + this.rows[0].floor + 90 * k, -D * 0.2);
          glow.set(0.1 * this.neon.power, 0.95 * this.neon.power, 0.45 * this.neon.power, 13 * S);
        }
      };
      this.strips.push(this.neon);

      this.liners = this.rows.slice(1).map((row) => {
        const liner = Pantry.liner(w / S - (narrow ? 0.7 : 1.6), 13);
        liner.scale.setScalar(S);
        liner.position.set(w / 2, row.floor, 0.02 * S);
        inside.add(liner);
        this.strips.push(liner.strip);
        return liner;
      });

      this.arrange(w / S, narrow, signW / S);
      this.show();
    }

    /* Decide what goes where, once tidy and once messy. Sizes are in inches. */
    arrange(wide, narrow, signWide) {
      const list = [];
      const size = (name) => (name === "cans" ? { w: 8.5, h: 7.3 } : Pantry.make(name).userData.size);
      const add = (name, row, x, y = 0) => list.push({ name, row, x, y, size: size(name) });

      const line = (plan, row, room, levels) => {
        const side = [[], []], gap = narrow ? 0.5 : 0.75;
        let used = size(plan.center).w + gap;
        for (const pair of plan.pairs) {
          const two = Array.isArray(pair) ? pair : [pair, pair];
          const w = size(two[0]).w + size(two[1]).w + gap * 2;
          if (used + w > room) continue;
          used += w;
          side[0].push(two[0]);
          side[1].push(two[1]);
        }
        const spare = (room - used) / (side[0].length * 2 + 2);
        add(plan.center, row, wide / 2);
        side.forEach((names, s) => {
          const way = s ? 1 : -1;
          let x = size(plan.center).w / 2 + gap + spare;
          names.forEach((name) => {
            const w = size(name).w, at = wide / 2 + way * (x + w / 2);
            if (name === "cans") {
              for (let level = 0; level < levels; level++)
                for (let i = 0; i < 3; i++) add(CANS[(i + level + (s ? 2 : 0)) % 4], row, at - (i - 1) * 2.82 * way, level * 3.62);
            } else add(name, row, at);
            x += w + gap + spare;
          });
        });
      };

      const inner = wide - (narrow ? 1.6 : 3.4), lower = this.rows.length - 1;
      if (narrow) (lower < 3 ? [PHONE[0], PHONE[2]] : PHONE).forEach((plan, i) => line(plan, i + 1, inner, 1));
      else {
        line(MIDDLE, 1, inner, 1);
        if (lower > 1) line(BOTTOM, 2, inner, 2);
        const room = (wide - signWide) / 2 - 1.6;
        let x = 1.4;
        for (const name of TOP) {
          const w = size(name).w;
          if (x + w > room) break;
          add(name, 0, x + w / 2);
          add(name, 0, wide - x - w / 2);
          x += w + 0.5;
        }
      }

      this.mess(list, wide);

      this.items = list.map((it, i) => {
        const object = Pantry.make(it.name);
        object.scale.setScalar(this.S);
        this.inside.add(object);
        const random = Pantry.random(i * 13 + 5);
        return Object.assign(it, { object, face: this.facing(it.size, it.x * this.S, -5.4 * this.S), delay: (Math.abs(it.x - wide / 2) / (wide / 2)) * 0.42 + random() * 0.22, spin: (random() - 0.5) * 2.4, out: 3 + random() * 7, hop: 0 });
      });
    }

    /* The same groceries, in all the wrong places */
    mess(list, wide) {
      const random = Pantry.random(29 + this.round * 7), lower = this.rows.length - 1;
      const rice = list.find((it) => it.name === "rice");
      const others = list.filter((it) => it !== rice);
      const shuffle = (a) => {
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };

      const spread = (pool, back) => {
        shuffle(pool);
        for (let row = 1; row <= lower; row++) {
          const mine = pool.filter((_, i) => i % lower === row - 1);
          const slack = (wide - 2.4 - mine.reduce((n, it) => n + it.size.w, 0)) / (mine.length + 1);
          let x = 1.2 + slack;
          mine.forEach((it) => {
            const round = /^(chickpeas|tomatoes|corn|soup|beans|hot|soy|cinnamon|paprika|cumin|thyme)$/.test(it.name);
            const lie = !back && round && random() < 0.5; // knocked over
            const lean = lie ? 0 : (random() - 0.5) * (back ? 0.34 : 0.14);
            const turn = (random() - 0.5) * (back ? 0.9 : 1.5) + (lie ? random() * 2.6 - 1.3 : 0);
            it.from = {
              row,
              x: x + it.size.w / 2 + (random() - 0.5) * Math.max(0.4, Math.abs(slack)) + (lie ? (it.size.h / 2) * Math.cos(turn) : 0),
              y: lie ? it.size.w / 2 : Math.abs(Math.sin(lean)) * it.size.w * 0.5,
              z: (back ? -9.6 : -3.6) + (random() - 0.5) * 2.4,
              turn,
              lean: lie ? Math.PI / 2 : lean
            };
            x += it.size.w + slack;
          });
        }
      };
      spread(others.filter((it) => it.size.h > 4.6), true);
      spread(others.filter((it) => it.size.h <= 4.6), false);

      /* The rice hides at the back, a little off to one side, with nothing tall right in front of it */
      const row = 1 + ((this.round + Math.floor(random() * lower)) % lower);
      rice.from = { row, x: wide * [0.24, 0.72, 0.8, 0.33][this.round % 4], y: 0, z: -11.4, turn: 0.16, lean: 0.05 };
      others.forEach((it) => {
        const away = it.from.x - rice.from.x;
        if (it.from.row !== row || it.size.h <= 4.6 || Math.abs(away) > (it.size.w + rice.size.w) / 2) return;
        it.from.x += away < 0 ? -2.2 : 2.2;
        it.from.z = -10.8;
      });
      this.rice = rice;
    }

    /* Put one item where it belongs. t runs from 0 (messy) to 1 (tidy). */
    pose(it, t) {
      const { S, rows } = this, a = it.from, o = it.object;
      const e = land(t), slide = ease(clamp(t)), lift = Math.sin(Math.PI * clamp(t));
      const y0 = rows[a.row].floor + a.y * S, y1 = rows[it.row].floor + (it.y + (it.row ? 0.9 : 0)) * S;
      const hop = it.hop > 0 ? Math.abs(Math.sin(it.hop * Math.PI * 2)) * it.hop * 0.7 : 0;
      o.position.set(mix(a.x, it.x, slide) * S, mix(y0, y1, e) + (lift * 0.9 + hop) * S, (mix(a.z, it.row ? -5.4 : -3.2, slide) + lift * (it.out + 8)) * S);
      o.rotation.set(lift * 0.25, mix(a.turn, it.face, e) + lift * it.spin, mix(a.lean, 0, e) + lift * it.spin * 0.2 + (it.hop > 0 ? Math.sin(it.hop * 22) * it.hop * 0.08 : 0));
    }

    /* ------------------------------------------------------------------ */

    listen() {
      const { el } = this;
      const aim = (e) => {
        const box = el.getBoundingClientRect();
        this.beam.toX = (e.clientX - box.left) / box.width;
        this.beam.toY = (e.clientY - box.top) / box.height;
        this.touched = true;
        this.idle = 0;
        this.stage.wake();
      };
      el.addEventListener("pointermove", (e) => {
        aim(e);
        if (this.state === "waking" || e.pointerType === "touch") return;
        const it = this.under(e);
        el.style.cursor = it ? "pointer" : "";
        if (this.state === "lit") {
          if (it && it !== this.over) this.poke(it);
          this.say(it, e);
        }
        this.over = it;
      });
      el.addEventListener("pointerdown", aim);
      el.addEventListener("pointerleave", () => this.say(null));
      el.addEventListener("click", (e) => {
        if (e.target.closest("button, a") || this.state === "waking") return;
        const it = this.under(e);
        if (!it) return;
        this.poke(it);
        if (this.state === "dark" && it === this.rice) this.win(true);
        else this.say(it, e);
      });
    }

    poke(it) {
      it.hop = 1;
      this.stage.wake();
    }

    /* The little tag beside the pointer */
    say(it, e) {
      const { tag } = this;
      if (!tag) return;
      clearTimeout(this.hush);
      if (!it) return tag.classList.remove("is-on");
      const lit = this.state === "lit";
      const text = it === this.rice ? "Rice: half a cup left. On your list." : NOTES[it.name][lit ? 1 : 0];
      if (tag.textContent !== text) tag.textContent = text;
      const box = this.el.getBoundingClientRect(), half = tag.offsetWidth / 2 + 12;
      tag.style.left = clamp(e.clientX - box.left, half, box.width - half) + "px";
      tag.style.top = Math.max(tag.offsetHeight + 26, e.clientY - box.top) + "px";
      tag.classList.add("is-on");
      if (!lit || e.pointerType === "touch") this.hush = setTimeout(() => tag.classList.remove("is-on"), 2600);
    }

    tell(name, detail) {
      this.el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
    }

    win(byHand) {
      if (this.found) return;
      this.found = true;
      this.say(null);
      this.poke(this.rice);
      this.tell("ricefound", { byHand, seconds: Math.max(1, Math.round((performance.now() - this.began) / 1000)) });
      setTimeout(() => this.lightsOn(byHand), byHand ? 2400 : 1800);
    }

    lightsOn(byHand) {
      if (this.state !== "dark") return;
      this.say(null);
      this.state = "waking";
      this.clock = 0;
      this.el.style.cursor = "";
      this.tell("lights", { on: true, byHand });
      this.stage.wake();
    }

    /* The lights keep coming on for someone who has already jumped further down the page */
    get busy() {
      return this.state === "waking";
    }

    lightsOff() {
      if (this.state !== "lit") return;
      this.state = "dark";
      this.found = this.touched = false;
      this.began = 0;
      this.round++;
      this.empty();
      this.build(); // a new mess
      this.tell("lights", { on: false, byHand: true });
      this.stage.wake();
    }

    /* Everything that depends on the clock */
    show() {
      const t = this.state === "lit" ? 99 : this.state === "dark" ? -1 : this.clock;
      const day = ease(clamp((t - 2.5) / 1.1));
      this.stage.light(day, clamp((t - 0.6) / 2) * 0.4);

      let sign = 0;
      this.letters.forEach((l) => {
        const u = t - l.start;
        l.on.value = u < 0 ? 0 : u > 0.5 ? 1 : (Math.sin(u * 61) > 0.1 ? 0.85 : 0.12) * clamp(u * 5);
        sign += l.on.value / this.letters.length;
      });
      this.halo.material.opacity = sign * mix(1, 0.75, day);
      this.halo.visible = sign > 0.01;
      this.neon.power = sign * mix(1.7, 0.5, day);

      this.liners.forEach((liner, i) => {
        const from = 0.95 + i * 0.16, inn = ease(clamp((t - from) / 0.8));
        liner.visible = inn > 0.001;
        liner.position.x = mix(-this.w * 0.52, this.w / 2, inn);
        liner.strip.power = clamp((t - from) * 6) * mix(1.25, 0.62, day);
        liner.strip.update();
      });

      this.items.forEach((it) => {
        const at = t < 0 ? 0 : clamp((t - 0.85 - it.delay) / FLY);
        this.pose(it, at);
        if (at >= 0.78 && !it.down && this.state === "waking") this.tell("landed", { x: it.x / (this.w / this.S) });
        it.down = at >= 0.78;
      });
    }

    tick(dt, now) {
      let live = false;
      this.items.forEach((it) => {
        if (it.hop <= 0) return;
        it.hop = Math.max(0, it.hop - dt * 1.9);
        live = true;
        if (this.state !== "waking") this.pose(it, this.state === "lit" ? 1 : 0);
      });

      if (this.state === "waking") {
        this.clock = this.seen ? this.clock + dt : Math.max(2.5, this.clock) + dt * 2; // no show if nobody's looking
        if (this.clock > 4) this.state = "lit";
        this.show();
        if (this.state === "lit") this.tell("settled");
        live = true;
      }

      if (this.state === "dark") this.sweepBeam(dt, now);
      else if (this.stage.torch.intensity) this.stage.shine(clamp(1 - this.clock / 0.08), this.x + this.beam.x * this.w, this.y + this.beam.y * this.h, this.spread, this.D * 0.6);
      return live || this.state === "dark";
    }

    /* Move the flashlight. If nobody is holding it, it looks around by itself and finds the rice in the end. */
    sweepBeam(dt, now) {
      const { beam } = this;
      this.items.forEach((it) => it.name === "potato" && Pantry.gaze(it.object, (beam.x * this.w - it.from.x * this.S) / 260, (this.h * (1 - beam.y) - this.rows[it.from.row].floor) / 260, now));
      if (!this.began) {
        this.began = now;
        this.idle = 0;
        this.hints = 0;
      }
      this.idle += dt;
      const seconds = (now - this.began) / 1000, alone = !this.touched || this.idle > 14;
      if (alone && !this.found) {
        if (this.idle > 13) {
          beam.toX = this.rice.from.x / (this.w / this.S);
          beam.toY = 1 - (this.rows[this.rice.from.row].floor + 2.4 * this.S) / this.h;
          if (this.idle > 15.5) this.win(false);
        } else {
          beam.toX = 0.5 + 0.36 * Math.sin(now * 0.00043);
          beam.toY = 0.64 + 0.2 * Math.sin(now * 0.00071 + 1);
        }
      }
      const step = this.touched ? (seconds > 16 ? 1 : 0) + (seconds > 30 ? 1 : 0) : 0;
      if (step > this.hints && !this.found) {
        this.hints = step;
        const row = this.rice.from.row, last = this.rows.length - 1;
        const shelf = row === last ? "bottom" : last === 2 ? "middle" : row === 1 ? "second" : "third";
        this.tell("hint", { text: step === 1 ? `Hint: it's on the ${shelf} shelf.` : `Hint: ${shelf} shelf, ${this.rice.from.x * this.S < this.w / 2 ? "left" : "right"} side. Or just use the light switch.` });
      }
      const k = 1 - Math.exp(-dt * (alone ? 2.4 : 11));
      beam.x += (beam.toX - beam.x) * k;
      beam.y += (beam.toY - beam.y) * k;
      this.spread = clamp(this.w * 0.17, 118, 250);
      const sway = reduced.matches ? 0 : 1;
      this.stage.shine(1, this.x + beam.x * this.w + Math.sin(now * 0.0013) * 5 * sway, this.y + beam.y * this.h + Math.sin(now * 0.0017 + 2) * 4 * sway, this.spread, this.D * 0.6);
    }
  }

  const all = (...plans) => plans.flatMap((plan) => [plan.center, ...plan.pairs.flat()]).flatMap((name) => (name === "cans" ? CANS : name));
  const needs = (small) => (small ? all(...PHONE) : [...all(MIDDLE, BOTTOM), ...TOP]);
  (Pantry.sets = Pantry.sets || []).push(["[data-opening]", (stage, el) => (Pantry.opening = new Opening(stage, el, !document.documentElement.classList.contains("is-dark"))), needs]);
})();
