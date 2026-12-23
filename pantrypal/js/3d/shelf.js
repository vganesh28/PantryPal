/* The shelf that keeps count
   A pinned scene that plays as you scroll: a liner slides onto an oak shelf, groceries get scanned on
   their way in, dinner gets cooked, days go by and the light turns amber. Then it's the visitor's turn.
   js/app.js holds the numbers and draws the phone. This file moves everything that has weight. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  const PP = window.PantryPal;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp, mix } = Pantry;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => t * t * (3 - 2 * t);
  const out = (t) => 1 - Math.pow(1 - t, 3);

  /* When things happen, from 0 (section arrives) to 1 (section leaves) */
  const WHEN = {
    liner: [0.03, 0.13],
    scan: 0.17, scanStep: 0.056, scanFor: 0.085,
    cook: 0.5, cookStep: 0.045, cookFor: 0.075,
    pot: [0.47, 0.51, 0.71, 0.75],
    days: [0.75, 0.83],
    live: 0.9
  };
  const STEPS = [0, 0.03, 0.15, 0.475, 0.74, WHEN.live]; // when each caption takes over
  const COOK = ["pasta", "tomato", "beans", "rice"];

  const JARS = { pasta: "jarPasta", tomato: "jarTomato", oats: "jarOats", beans: "jarBeans", rice: "jarRice" };
  const GRAIN = { pasta: [0xeea12a, 0.17, 2.6], tomato: [0xa92a0e, 0.2, 1.3], oats: [0xe9d3a4, 0.15, 1], beans: [0x34313a, 0.17, 1.5], rice: [0xf7efdd, 0.08, 2] };

  class Shelf extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.pinned = true;
      this.track = el.parentElement;
      this.app = PP.app;
      this.captions = [...el.querySelectorAll("[data-step]")];
      this.copy = el.querySelector("[data-wall]");
      this.phone = el.querySelector("[data-phone]");
      this.hits = el.querySelector("[data-hits]");
      this.pour = {}; // live pours in progress, by item
      this.night = 0;
      this.live = false;
      this.p = -1;
      this.app.on((what, detail) => {
        if (what === "pour" && this.live) detail.forEach((id, i) => (this.pour[id] = -i * 0.35));
        if (what === "skip") this.night = 1;
        if (what === "restock") this.jars.forEach((j) => (j.hop = 1));
        if (what === "draw") this.sync();
        this.stage.wake();
      });
    }

    build() {
      const { w, h, inside, el } = this;
      const stacked = (this.stacked = matchMedia("(max-width: 899px) and (min-height: 521px), (max-width: 599px)").matches); // the phone goes under the shelf instead of beside it
      const short = h < 460; // a phone held sideways
      const side = clamp(w * 0.044, 20, 72);
      const beside = stacked ? w : el.querySelector("[data-phone]").getBoundingClientRect().left - el.getBoundingClientRect().left; // the phone's left edge
      const ids = this.app.ids, sizes = ids.map((id) => Pantry.make(JARS[id]).userData.size), tall = Math.max(...sizes.map((s) => s.h)) + 0.9;
      let S = stacked ? Math.min((w * 0.95) / 25, (h * 0.25) / 8.2) : Math.min((w * 0.6) / 25, (beside - side - 20) / 25, (h * (short ? 0.36 : 0.5)) / 8.6);
      let floor = Math.max(short ? 46 : 104, h * 0.17);

      /* Where the ceiling meets the back wall. The words start there. */
      const corner = () => {
        const at = this.local(0, h, -13 * S);
        el.style.setProperty("--wall-x", Math.round(at.x) + "px");
        el.style.setProperty("--wall-y", Math.round(at.y) + "px");
        return at.y;
      };

      /* Stacked, the words come first, then the jars, and the app gets what's left */
      if (stacked) {
        const steps = [...el.querySelectorAll(".story-steps [data-step]")];
        const room = h - corner() - 24 - Math.max(...steps.map((step) => step.offsetHeight));
        S = Math.min(S, Math.max(9, (room - 215) / tall));
        floor = clamp(room - tall * S, 200, h * 0.6);
      }
      corner();
      floor = this.floor = Math.round(floor);
      this.S = S;
      const D = (this.D = 13 * S), thick = Math.max(9, Math.round(S * 0.75));
      const cx = (this.cx = stacked ? w / 2 : Math.max(side + 12.4 * S, Math.min(w * 0.33, beside - 20 - 12.4 * S)));
      el.style.setProperty("--floor", floor + "px");
      el.style.setProperty("--beside", Math.round(beside) + "px");

      const room = Pantry.room(w, h - floor, D, Pantry.PAINT.mint, { board: 3.4 * S, shade: false });
      room.position.y = floor;
      inside.add(Pantry.sunlight(this.stage, w * 0.66, floor + (h - floor) * 0.5, -D, 9 * S, 0.42 * S));
      const shelf = Pantry.board(w, thick, D, S, 2);
      shelf.position.y += floor;
      inside.add(room, shelf);

      inside.add(Pantry.drawers(w, floor - thick, S, stacked ? 1 : 2, stacked ? 2 : 1, 0x9fdcc0));

      const liner = (this.liner = Pantry.liner(24, 13));
      liner.scale.setScalar(S);
      liner.position.set(cx, floor, 0.02 * S);
      inside.add(liner);
      this.strips.push(liner.strip);

      /* Five jars, spread across the liner */
      const gap = (24 - 1.9 - sizes.reduce((n, s) => n + s.w, 0)) / (ids.length - 1);
      let x = -12 + 0.95;
      this.jars = ids.map((id, i) => {
        const object = Pantry.make(JARS[id], { loose: true }), s = sizes[i];
        object.scale.setScalar(S);
        inside.add(object);
        const home = new T.Vector3(cx + (x + s.w / 2) * S, floor + 0.9 * S, -5.2 * S);
        x += s.w + gap;
        const jar = { id, object, size: s, home, face: this.facing(s, home.x, home.z), level: -1, hop: 0, tall: object.userData.size.h };
        jar.heap = object.children.find((c) => c !== object.lid && c.isMesh && (c.material === Pantry.fillMaterial || (id === "tomato" && c !== object.children[0] && c.material === Pantry.sheetMaterial)));
        jar.stream = this.makeStream(id);
        inside.add(jar.stream);
        return jar;
      });
      this.items = this.jars;

      this.makePot(S);
      this.makeBeam();
      this.p = -1; // draw everything again
      this.placeHits();
    }

    /* Food falling out of a jar */
    makeStream(id) {
      const [color, r, long] = GRAIN[id];
      const g = new T.CapsuleGeometry(r, r * (long - 1) * 2 + 0.001, 4, 8);
      const m = new T.InstancedMesh(g, Pantry.skin(new T.MeshStandardMaterial({ color, roughness: 0.5 }), { key: "plain" }), id === "rice" ? 60 : 30);
      m.scale.setScalar(this.S);
      m.visible = false;
      m.frustumCulled = false;
      return m;
    }

    /* A cast-iron pot in brand orange */
    makePot(S) {
      const p = new Pantry.Parts(), R = 4.7, H = 4;
      const wall = [[0.001, 0], [R - 0.9, 0], [R - 0.35, 0.2], [R, 0.9], [R + 0.06, H - 0.1], [R + 0.16, H], [R + 0.02, H + 0.08], [R - 0.22, H], [R - 0.26, 1], [R - 0.8, 0.4], [0.001, 0.4]];
      p.add(Pantry.lathe(wall, 56), { color: Pantry.PAINT.orange, rough: 0.24 });
      p.add(new T.CylinderGeometry(R - 0.27, R - 0.27, 0.05, 40), { color: 0x9c2a10, rough: 0.35 }, Pantry.move(0, H - 1.1, 0));
      [-1, 1].forEach((s) => p.add(new T.TorusGeometry(0.85, 0.2, 10, 24, Math.PI), { color: Pantry.PAINT.orange, rough: 0.24 }, Pantry.move(s * (R + 0.02), H - 1, 0, Math.PI / 2, 0, -s * Math.PI / 2)));
      this.pot = Pantry.solid(p, R * 2, H, R * 2);
      this.pot.scale.setScalar(S);
      this.pot.visible = false;
      this.inside.add(this.pot);
      this.potUp = 0;
    }

    /* The camera's light, from the lens in the front edge to whatever is going past */
    makeBeam() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(15), 3));
      g.setAttribute("glow", new T.BufferAttribute(new Float32Array([1, 0.16, 0.16, 0.16, 0.16]), 1));
      g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
      this.beam = new T.Mesh(g, new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
        uniforms: { uPower: { value: 0 } },
        vertexShader: "attribute float glow; varying float vGlow; void main() { vGlow = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform float uPower; varying float vGlow; void main() { gl_FragColor = vec4(vec3(0.1, 1.0, 0.5) * vGlow * uPower * 0.55, 1.0); }"
      }));
      this.beam.frustumCulled = false;
      this.beam.renderOrder = 6;
      this.inside.add(this.beam);
    }

    /* ------------------------------------------------------------------ */
    /* The story, as numbers. Everything below is worked out from p alone,  */
    /* so it plays backwards just as well.                                  */

    moment(p) {
      const { app } = this;
      const m = app.fresh(app.start, 1);
      m.on = app.ids.filter((_, i) => p >= WHEN.scan + i * WHEN.scanStep + WHEN.scanFor * (i ? 0.5 : 0.4));
      if (!m.on.length) return app.fresh(app.start, 1); // the phone isn't up yet, and an empty one is no use to anybody
      const last = m.on[m.on.length - 1];
      if (p < WHEN.cook) m.note = `Got it: ${app.items[last].name.toLowerCase()}, ${app.items[last].size}.`;
      COOK.forEach((id, i) => {
        if (p < WHEN.cook + i * WHEN.cookStep + WHEN.cookFor * 0.6) return;
        m.left[id] -= 20;
        m.note = id === "rice" ? "Rice is running low, so it's on the list." : `${app.items[id].name}, ${m.left[id]}% left.`;
      });
      const days = Math.round(seg(p, ...WHEN.days) * 5);
      if (days) {
        m.note = "";
        m.day += days;
        app.ids.forEach((id) => (m.days[id] -= days));
      }
      if (p > WHEN.days[1] + 0.025) m.tab = "meals";
      return m;
    }

    progress() {
      const track = this.track.getBoundingClientRect(), box = this.el.getBoundingClientRect();
      const room = track.height - box.height;
      return room > 10 ? clamp((box.top - track.top) / room) : 1;
    }

    tick(dt, now) {
      const p = this.progress();
      const moved = p !== this.p;
      this.hang(this.copy);
      let live = false;

      if (moved) {
        const step = STEPS.filter((s) => p >= s).length - 1;
        if (step !== this.step) {
          this.step = step;
          this.captions.forEach((c) => c.classList.toggle("is-on", Number(c.dataset.step) === step));
        }
        const mine = p >= WHEN.live;
        if (!mine) this.app.show(this.moment(p));
        if (mine !== this.live) {
          this.live = mine;
          if (mine) this.app.show(this.moment(WHEN.live - 0.001));
          this.el.classList.toggle("is-live", mine);
          this.hits.inert = !mine;
          this.pour = {};
          if (mine) this.jars.forEach((j, i) => (j.wait = 0.25 + i * 0.12));
        }
        /* The app comes up as the first jar is read, so there's always something in it */
        const first = WHEN.scan + WHEN.scanFor * 0.4, phone = ease(seg(p, first, first + 0.07));
        this.phone.style.setProperty("--up", phone.toFixed(4));
        this.p = p;
      }

      /* Liner */
      const inn = ease(seg(p, ...WHEN.liner));
      this.liner.position.x = mix(-13 * this.S, this.cx, inn);
      const strip = this.liner.strip;
      const amber = this.app.amber().length > 0;
      if ((strip.name === "amber") !== amber) strip.set(amber ? "amber" : "green");
      const lit = seg(p, WHEN.liner[1] - 0.005, WHEN.liner[1] + 0.03);
      const pulse = amber ? 1.15 + Math.sin(now * 0.003) * 0.25 : 0.95;
      if (amber && !Pantry.reduced.matches) live = true;
      strip.sweep = ease(lit);
      strip.power = lit > 0 ? pulse : 0;
      strip.update();

      /* Jars: on their way in, pouring, or standing still */
      let potWanted = this.live ? 0 : seg(p, WHEN.pot[0], WHEN.pot[1]) * (1 - seg(p, WHEN.pot[2], WHEN.pot[3]));
      let scanning = null;
      this.jars.forEach((jar, i) => {
        const inn = seg(p, WHEN.scan + i * WHEN.scanStep, WHEN.scan + i * WHEN.scanStep + WHEN.scanFor);
        let pour = 0;
        const k = COOK.indexOf(jar.id);
        if (!this.live && k >= 0) pour = seg(p, WHEN.cook + k * WHEN.cookStep, WHEN.cook + k * WHEN.cookStep + WHEN.cookFor);
        if (this.pour[jar.id] != null) {
          this.pour[jar.id] += dt / 1.7;
          pour = clamp(this.pour[jar.id]);
          potWanted = 1;
          if (this.pour[jar.id] >= 1.15) delete this.pour[jar.id];
          live = true;
        }
        if (jar.wait > 0 && (jar.wait -= dt) <= 0) jar.hop = 1;
        if (jar.wait > 0) live = true;
        if (jar.hop > 0) {
          jar.hop = Math.max(0, jar.hop - dt * 1.9);
          live = true;
        }

        /* How full it looks. While pouring, it goes down with the food. */
        const goal = this.app.state.left[jar.id] / 100;
        const target = this.live ? goal : k >= 0 ? this.app.start[jar.id] / 100 - 0.2 * seg(pour || (p > WHEN.cook + 0.3 ? 1 : 0), 0.36, 0.7) : this.app.start[jar.id] / 100;
        if (jar.level < 0 || !this.live) this.fill(jar, target);
        else if (Math.abs(jar.level - target) > 0.002) {
          if (this.pour[jar.id] == null || pour > 0.36) this.fill(jar, jar.level + clamp(target - jar.level, -dt * 0.5, dt * 0.9));
          live = true;
        }

        if (inn > 0.3 && inn < 0.62) scanning = [jar, inn];
        this.poseJar(jar, inn, pour, now);
      });

      /* Pot */
      if (this.live) {
        this.potUp += clamp(potWanted - this.potUp, -dt * 1.6, dt * 3.4);
        if (this.potUp > 0.001 && this.potUp < 0.999) live = true;
      } else this.potUp = potWanted;
      this.pot.visible = this.potUp > 0.002 && !this.stacked;
      this.pot.position.set(this.cx, this.floor + mix(-12, -3.2, out(this.potUp)) * this.S, 7 * this.S);

      this.scan(scanning, now);

      /* Days go by: the kitchen gets dark and light again */
      let dark = p > WHEN.days[0] && p < WHEN.days[1] ? Math.pow(Math.sin(seg(p, ...WHEN.days) * Math.PI * 2), 2) : 0;
      if (this.night > 0) {
        this.night = Math.max(0, this.night - dt / 1.8);
        dark = Math.pow(Math.sin(this.night * Math.PI * 2), 2);
        live = true;
      }
      if (dark !== (this.dark || 0)) {
        this.dark = dark;
        this.stage.dusk(dark * 0.86);
        this.el.classList.toggle("is-dim", dark > 0.77); // from here on, white words are easier to read than dark ones
      }
      return live;
    }

    /* Gone from the screen: don't leave the rest of the page in the dark */
    offScreen() {
      this.night = this.dark = 0;
      this.stage.dusk(0);
      this.el.classList.remove("is-dim");
    }

    fill(jar, level) {
      level = Math.max(0, level);
      if (Math.abs(level - jar.level) < 0.0015) return;
      jar.level = level;
      jar.object.setLevel(level);
    }

    poseJar(jar, inn, pour, now) {
      const { S, cx, floor } = this, o = jar.object, H = jar.tall;
      o.visible = inn > 0;
      jar.stream.visible = false;
      if (!o.visible) return;
      const spot = new T.Vector3().copy(jar.home);
      let tilt = 0, turn = jar.face, pop = 0;

      if (inn < 1) { // from your hand, past the camera, onto the liner
        const a = out(seg(inn, 0, 0.42)), x = ease(seg(inn, 0.52, 0.84)), z = ease(seg(inn, 0.68, 0.96));
        const from = [cx + 15 * S, floor + 8 * S, 10 * S], lens = [cx + 3 * S, floor + 3 * S, 5 * S];
        spot.set(
          mix(mix(from[0], lens[0], a), jar.home.x, x),
          mix(mix(from[1], lens[1], a), jar.home.y, ease(seg(inn, 0.8, 1))) + Math.sin(Math.PI * seg(inn, 0.5, 1)) * 0.9 * S,
          mix(mix(from[2], lens[2], a), jar.home.z, z)
        );
        tilt = -0.25 * (1 - a) + 0.12 * Math.sin(Math.PI * seg(inn, 0.42, 0.9));
        turn = mix(1.4 * (1 - a), jar.face, x);
      }

      if (pour > 0 && pour < 1) { // over the pot, and back
        const go = ease(seg(pour, 0, 0.32)) * (1 - ease(seg(pour, 0.72, 1)));
        const tip = ease(seg(pour, 0.2, 0.42)) * (1 - ease(seg(pour, 0.68, 0.86)));
        const way = jar.home.x <= cx ? -1 : 1;
        tilt = way * tip * 2.02;
        const mouth = [cx + way * 0.8 * S, floor + (this.stacked ? 2 : 3.4) * S, 7 * S];
        const over = [mouth[0] + Math.sin(tilt) * H * S, mouth[1] - Math.cos(tilt) * H * S];
        const high = [mouth[0] + way * H * 0.6 * S, mouth[1] - 0.2 * S];
        spot.x = mix(jar.home.x, mix(high[0], over[0], tip), go);
        spot.y = mix(jar.home.y, mix(high[1], over[1], tip), go) + Math.sin(Math.PI * seg(pour, 0, 0.3)) * 1.6 * S;
        spot.z = mix(jar.home.z, mouth[2], go);
        turn = mix(jar.face, 0, go);
        pop = ease(seg(pour, 0.04, 0.2)) * (1 - ease(seg(pour, 0.86, 0.98)));
        this.flow(jar, seg(pour, 0.36, 0.72), mouth);
      }

      const hop = jar.hop > 0 ? Math.abs(Math.sin(jar.hop * Math.PI * 2)) * jar.hop : 0;
      o.position.copy(spot);
      o.position.y += hop * 0.7 * S;
      o.rotation.set(0, turn, tilt + (jar.hop > 0 ? Math.sin(jar.hop * 22) * jar.hop * 0.07 : 0));
      o.lid.visible = pop < 0.96;
      o.lid.position.y = pop * 2.4;
      o.lid.scale.setScalar(1 - pop * 0.5);
      if (jar.heap) jar.heap.position.y = 0.07 + Math.abs(Math.sin(tilt)) * Math.max(0, (H - 1.4) * (1 - jar.level)) * 0.85; // food slides toward the mouth
    }

    /* Grains falling from the mouth of the jar */
    flow(jar, t, mouth) {
      if (t <= 0 || t >= 1) return;
      const m = jar.stream, n = m.count, at = new T.Object3D(), r = Pantry.random(jar.id.length * 7);
      m.visible = true;
      m.position.set(mouth[0], mouth[1], mouth[2]);
      const drop = this.stacked ? 9 : 4.6;
      for (let k = 0; k < n; k++) {
        const start = (k / n) * 0.72, q = (t - start) / 0.28, a = r(), b = r(), c = r();
        if (q < 0 || q > 1) at.position.set(0, -999, 0);
        else at.position.set((a - 0.5) * 0.9 - Math.sign(jar.home.x - this.cx || 1) * q * 0.9, -q * q * drop + 0.2, (b - 0.5) * 0.9);
        at.rotation.set(a * 6 + q * 5, b * 6, c * 6 + q * 4);
        at.updateMatrix();
        m.setMatrixAt(k, at.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

    scan(which, now) {
      const { beam, S, cx, floor } = this;
      beam.visible = Boolean(which);
      if (!which) return;
      const [jar, inn] = which, o = jar.object.position, r = jar.size.w / 2;
      const P = beam.geometry.attributes.position;
      const y = o.y + jar.tall * 0.42 * S;
      P.setXYZ(0, cx, floor + 0.47 * S, 0.1 * S);
      [[-1, 0.7], [1, 0.7], [1, -0.7], [-1, -0.7]].forEach(([a, b], i) => P.setXYZ(i + 1, o.x + a * r * 0.8 * S, y + b * 1.1 * S, o.z - r * 0.4 * S));
      P.needsUpdate = true;
      beam.material.uniforms.uPower.value = Math.sin(Math.PI * seg(inn, 0.3, 0.62)) * (0.85 + 0.15 * Math.sin(now * 0.05));
    }

    /* ------------------------------------------------------------------ */

    /* Real buttons sit on top of the jars, so they work with a finger, a mouse or a keyboard */
    placeHits() {
      const { S } = this;
      this.jars.forEach((jar) => {
        const btn = this.hits.querySelector(`[data-use="${jar.id}"]`);
        const a = this.local(jar.home.x - (jar.size.w / 2) * S, jar.home.y + jar.tall * S, jar.home.z);
        const b = this.local(jar.home.x + (jar.size.w / 2) * S, jar.home.y, jar.home.z);
        Object.assign(btn.style, { left: a.x - 4 + "px", top: a.y - 4 + "px", width: b.x - a.x + 8 + "px", height: b.y - a.y + 12 + "px" });
        btn.onpointerenter = () => {
          jar.hop = Math.max(jar.hop, 0.7);
          this.stage.wake();
        };
      });
      this.sync();
    }

    /* A point inside the cabinet, as pixels in the pinned element, with your eye in the middle of the screen */
    local(x, y, z) {
      const head = this.stage.view - this.h, k = Pantry.DISTANCE / (Pantry.DISTANCE - z);
      const ex = this.w / 2, ey = this.stage.view / 2 - head;
      return { x: ex + (x - ex) * k, y: ey + (this.h - y - ey) * k };
    }

    sync() {
      const { app } = this;
      if (!this.jars) return;
      this.jars.forEach(({ id }) => {
        const btn = this.hits.querySelector(`[data-use="${id}"]`), left = app.state.left[id], name = app.items[id].name;
        btn.setAttribute("aria-label", left ? `Use some ${name.toLowerCase()}, ${left}% left` : `${name}, empty`);
      });
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-shelf]", (stage, el) => (Pantry.shelf = new Shelf(stage, el)), () => Object.values(JARS)]);
})();
