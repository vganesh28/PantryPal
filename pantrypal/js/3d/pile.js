/* The pile
   Everything a household throws out in a year, dropped into the pantry as real groceries. One item is
   $100 of food. What PantryPal could save jumps up to a tidy shelf. You can grab things and throw them.
   Falling and bumping is worked out by matter.js; the numbers come from js/home.js. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  const M = window.Matter;
  if (!Pantry || !Pantry.Bay || !M) return;

  const { mix, clamp } = Pantry;
  const STEP = 1000 / 60;
  const LAYERS = [-3.6, -8.2]; // two rows, front and back, in inches behind the shelf edge
  const FOOD = ["tomatoes", "flour", "corn", "crackers", "soup", "jarPeanut", "pancake", "chickpeas", "onion", "spaghetti", "beans", "sugar", "tomatoes", "chips", "tuna", "corn", "coffee", "soup", "loops", "chickpeas", "potato", "jarTomato", "beans", "tea"];
  const ease = (t) => t * t * (3 - 2 * t);

  class Pile extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.words = el.querySelector("[data-wall]");
      this.total = 29;
      this.keep = 2;
      this.price = "$2,912";
      this.items = [];
      this.left = 0;
      this.hands();
    }

    build() {
      const { w, h, inside } = this;
      const small = (this.small = w < 760);
      const S = (this.S = small ? clamp(w / 31, 11, 17) : clamp(w / 53, 17, 34));
      const D = (this.D = 12.5 * S), thick = Math.max(9, Math.round(S * 0.75));
      const floor = (this.floor = thick);
      const room = Pantry.room(w, h - floor, D, Pantry.PAINT.amber, { board: small ? 0 : 3.4 * S, shade: false });
      room.position.y = floor;
      inside.add(room, Pantry.board(w, thick, D, S, 5));
      inside.children[1].position.y += floor;
      inside.add(Pantry.sunlight(this.stage, w * 0.3, h * 0.55, -D, 10 * S, 0.42 * S));

      this.measureWall();

      /* The number, painted on the back wall */
      const tall = small ? Math.min(w * 0.235, 150) : Math.min(w * 0.15, h * 0.34);
      this.sign = this.makeSign(tall);
      const spot = small ? this.behind(w * 0.075, h * 0.335, -D) : this.behind(w * 0.105, h * 0.53, -D);
      this.sign.position.set(spot.x + this.sign.wide / 2, spot.y, -D + 1);
      inside.add(this.sign);
      this.paint();

      /* The shelf for what gets eaten instead */
      const deep = 6.6, z = -D + deep * S, span = small ? w * 0.92 : Math.min(w * 0.4, 25 * S);
      const hang = this.behind(small ? w / 2 : w * 0.925 - span / 2, small ? h * 0.545 : h * 0.39, z);
      this.rack = { x: hang.x, y: hang.y, z, span };
      const plank = Pantry.board(span, thick, deep * S, S, 8);
      plank.position.add(new T.Vector3(this.rack.x - span / 2, this.rack.y, this.rack.z));
      const liner = (this.liner = Pantry.liner(span / S - 0.5, deep - 0.3));
      liner.scale.setScalar(S);
      liner.position.set(this.rack.x, this.rack.y, this.rack.z + 0.02 * S);
      liner.strip.reach = 7;
      inside.add(plank, liner);
      this.strips.push(liner.strip);
      this.lit = this.lit || 0;

      this.world(w, h);
      if (this.started) this.fillNow();
    }

    makeSign(tall) {
      const c = (this.paper = document.createElement("canvas"));
      c.width = 1400;
      c.height = 400;
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 8;
      const wide = tall * 3.5;
      const sign = new T.Mesh(new T.PlaneGeometry(wide, tall), Pantry.skin(new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, envMapIntensity: 0.5 }), { key: "sign" }));
      sign.receiveShadow = true;
      sign.wide = wide;
      return sign;
    }
    paint() {
      if (!this.paper) return;
      const g = this.paper.getContext("2d");
      g.clearRect(0, 0, 1400, 400);
      g.font = "800 400px Poppins";
      g.letterSpacing = "-18px";
      g.fillStyle = "#23272c";
      g.textBaseline = "alphabetic";
      g.fillText(this.price, 0, 342);
      this.sign.material.map.needsUpdate = true;
      this.stage.wake();
    }

    /* ------------------------------------------------------------------ */

    world(w, h) {
      this.engine = M.Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
      this.engine.gravity.scale = 0.0019;
      const wall = (x, y, ww, hh) => M.Bodies.rectangle(x, y, ww, hh, { isStatic: true, friction: 0.7 });
      M.Composite.add(this.engine.world, [wall(w / 2, 60, w * 3, 120), wall(-60, -h, 120, h * 6), wall(w + 60, -h, 120, h * 6)]);
      this.items = [];
    }

    /* How many items to throw out, how many of those to keep */
    show(total, keep, price) {
      const change = total !== this.total || keep !== this.keep;
      this.total = total;
      this.keep = keep;
      if (price !== this.price) {
        this.price = price;
        this.paint();
      }
      if (change && this.started) this.wakeAll();
      this.stage.wake();
    }

    start() {
      this.started = true;
      this.wait = 0;
      if (Pantry.reduced.matches) this.fillNow();
      this.stage.wake();
    }

    /* Skip the falling: work the whole thing out at once */
    fillNow() {
      while (this.items.length < this.total) this.drop(true);
      for (let k = 0; k < 260; k++) M.Engine.update(this.engine, STEP);
      this.items.forEach((it) => this.pose(it));
      this.pickKept();
      this.items.forEach((it) => it.move && (Object.assign(it.move, { t: 1, wait: 0 }), this.fly(it, 0)));
      this.lit = 1;
    }

    drop(high) {
      const { S, w } = this, n = this.items.length, name = FOOD[n % FOOD.length];
      const r = Pantry.random(n * 31 + 7);
      r();
      const object = Pantry.make(name), size = object.userData.size, layer = n % 2;
      object.scale.setScalar(S);
      const x = clamp(w * (0.04 + 0.92 * ((n * 0.618034 + 0.3) % 1)), size.w * S * 0.6, w - size.w * S * 0.6);
      const y = high ? -(this.h * (0.4 + n * 0.12)) : -(this.h + (60 + r() * 120));
      const it = { name, object, size, layer, z: (LAYERS[layer] + (r() - 0.5) * 0.7) * S, yaw: size.round ? (r() - 0.5) * 1 : (r() - 0.5) * 0.34, kept: false };
      const angle = (r() - 0.5) * 2.6;
      this.join(it, x, y, angle);
      M.Body.setAngularVelocity(it.body, (r() - 0.5) * 0.16);
      M.Body.setVelocity(it.body, { x: (r() - 0.5) * 3, y: 6 });
      this.inside.add(object);
      this.items.push(it);
      this.pose(it);
      return it;
    }

    join(it, x, y, angle) {
      const { S } = this, { w, h } = it.size, group = 2 << it.layer;
      it.body = M.Bodies.rectangle(x, y, w * S * 0.97, h * S * 0.985, {
        angle, density: 0.0012, friction: 0.55, frictionStatic: 0.9, restitution: 0.22, frictionAir: 0.004, sleepThreshold: 45,
        chamfer: { radius: Math.min(w, h) * S * (it.name === "potato" || it.name === "onion" ? 0.42 : 0.05) },
        collisionFilter: { category: group, mask: 1 | group }
      });
      M.Composite.add(this.engine.world, it.body);
    }

    leave(it) {
      if (!it.body) return;
      if (this.grab && this.grab.bodyB === it.body) this.letGo();
      M.Composite.remove(this.engine.world, it.body);
      it.body = null;
      this.wakeAll();
    }

    wakeAll() {
      this.items.forEach((it) => it.body && M.Sleeping.set(it.body, false));
    }

    pose(it) {
      const { body, object, size } = it, a = -body.angle, half = (size.h * this.S) / 2;
      object.position.set(body.position.x + Math.sin(a) * half, this.floor - body.position.y - Math.cos(a) * half, it.z);
      object.rotation.set(0, 0, a);
      object.rotateY(it.yaw);
    }

    /* ------------------------------------------------------------------ */
    /* The tidy shelf                                                       */

    pickKept() {
      const kept = this.items.filter((it) => it.kept);
      while (kept.length > this.keep) {
        const it = kept.pop();
        it.kept = false;
        it.move = null;
        this.join(it, it.object.position.x, this.floor - it.object.position.y - (it.size.h * this.S) / 2, 0);
        it.object.scale.setScalar(this.S);
        it.fromBack = 1;
        M.Body.setVelocity(it.body, { x: (kept.length % 2 ? 1 : -1) * 2, y: -3 });
      }
      if (kept.length < this.keep) {
        const free = this.items.filter((it) => !it.kept && it.body && it.size.h > 2).sort((a, b) => a.body.position.y - b.body.position.y || a.z - b.z);
        while (kept.length < this.keep && free.length) {
          const it = free.shift();
          this.leave(it);
          it.kept = true;
          kept.push(it);
        }
      }
      this.arrange(kept);
    }

    arrange(kept) {
      const { S, rack } = this, gap = 0.5, sum = kept.reduce((n, it) => n + it.size.w + gap, -gap);
      const k = Math.min(1, (rack.span / S - 2) / sum, 5.9 / Math.max(...kept.map((it) => it.size.d), 1));
      let x = rack.x - (sum * k * S) / 2;
      kept.forEach((it, i) => {
        const to = { x: x + (it.size.w * k * S) / 2, y: rack.y + 0.9 * S, z: rack.z - 3.4 * S, k };
        x += (it.size.w + gap) * k * S;
        if (it.goal && Math.abs(it.goal.x - to.x) + Math.abs(it.goal.k - to.k) < 0.5 && it.move === undefined) return;
        if (it.goal && !it.move && it.goal.x === to.x) return;
        it.goal = to;
        const p = it.object.position;
        it.move = { t: 0, wait: it.move ? 0 : i * 0.05, x: p.x, y: p.y, z: p.z, k: it.object.scale.x / S, a: it.object.rotation.z, spin: it.placed ? 0 : 1 };
      });
    }

    fly(it, dt) {
      const m = it.move, g = it.goal, S = this.S;
      if (m.wait > 0) return void (m.wait -= dt);
      m.t = Math.min(1, m.t + dt / (m.spin ? 0.95 : 0.4));
      const t = ease(m.t), o = it.object;
      o.position.set(mix(m.x, g.x, t), mix(m.y, g.y, t) + Math.sin(Math.PI * t) * m.spin * Math.max(3 * S, (g.y - m.y) * 0.3), mix(m.z, g.z, t) + Math.sin(Math.PI * t) * m.spin * 6 * S);
      const face = this.facing(it.size, g.x, g.z);
      o.rotation.set(0, 0, m.a * (1 - t) - Math.sin(Math.PI * t) * m.spin * 0.4);
      o.rotateY(mix(it.yaw, face, t));
      o.scale.setScalar(S * mix(m.k, g.k, t));
      if (m.t >= 1) {
        it.move = null;
        it.placed = true;
      }
    }

    /* ------------------------------------------------------------------ */

    tick(dt) {
      this.hang(this.words);
      const { liner } = this;
      let live = false;

      if (!this.started) {
        const box = this.el.getBoundingClientRect();
        if (box.top < innerHeight * 0.55 && box.bottom > innerHeight * 0.25) this.start();
        else return false;
      }

      /* Rain */
      if (this.items.length < this.total) {
        this.wait -= dt;
        while (this.wait <= 0 && this.items.length < this.total) {
          this.drop();
          this.wait += this.rained ? 0.05 : 0.075;
        }
        live = true;
      } else if (this.items.length > this.total) {
        const it = [...this.items].reverse().find((i) => !i.kept) || this.items[this.items.length - 1];
        this.leave(it);
        this.items.splice(this.items.indexOf(it), 1);
        this.gone = this.gone || [];
        this.gone.push({ it, v: 9 });
        live = true;
      } else if (!this.rained) {
        this.settle = (this.settle || 0) + dt;
        if (this.settle > 1.5) this.rained = true;
        live = true;
      }

      /* Too much food for this many people: it goes back up */
      if (this.gone && this.gone.length) {
        this.gone = this.gone.filter(({ it }) => {
          it.up = (it.up || 0) + dt * 60 * 60;
          it.object.position.y += it.up * dt;
          if (it.object.position.y < this.h * 1.4) return true;
          this.inside.remove(it.object);
          return false;
        });
        live = true;
      }

      /* Falling */
      const awake = this.items.some((it) => it.body && !it.body.isSleeping);
      if (awake) {
        this.left = Math.min(this.left + dt * 1000, STEP * 3);
        while (this.left >= STEP) {
          M.Engine.update(this.engine, STEP);
          this.left -= STEP;
        }
        this.items.forEach((it) => {
          if (!it.body) return;
          if (it.fromBack > 0) { // on its way off the tidy shelf, back into its row
            it.fromBack = Math.max(0, it.fromBack - dt * 2.4);
            const home = LAYERS[it.layer] * this.S;
            it.z = mix(home, this.rack.z - 3.4 * this.S, it.fromBack);
          }
          this.pose(it);
        });
        live = true;
      }

      if (this.rained) {
        const kept = this.items.filter((it) => it.kept).length;
        if (kept !== Math.min(this.keep, this.items.length)) this.pickKept();
      }
      this.items.forEach((it) => {
        if (!it.move) return;
        this.fly(it, dt);
        live = true;
      });

      /* The strip comes on when something lands */
      const want = this.items.some((it) => it.placed && it.kept) ? 1 : 0;
      if (this.lit !== want) {
        this.lit = clamp(this.lit + Math.sign(want - this.lit) * dt * 1.6);
        live = true;
      }
      liner.strip.sweep = ease(this.lit);
      liner.strip.power = this.lit > 0 ? 0.95 : 0;
      liner.strip.update();
      return live;
    }

    /* ------------------------------------------------------------------ */
    /* Hands                                                                */

    /* A point on the screen, at a certain depth, in physics coordinates */
    spot(e, z) {
      const box = this.el.getBoundingClientRect(), { eye } = this.stage, k = Pantry.DISTANCE / (Pantry.DISTANCE - z);
      const ex = this.stage.width / 2 - this.x + eye.x, ey = innerHeight / 2 - box.top - eye.y;
      return { x: ex + (e.clientX - box.left - ex) / k, y: ey + (e.clientY - box.top - ey) / k - (this.h - this.floor) };
    }

    letGo() {
      if (!this.grab) return;
      M.Composite.remove(this.engine.world, this.grab);
      this.grab = null;
      this.el.classList.remove("is-holding");
    }

    hands() {
      const { el } = this;
      const loose = () => this.items.filter((it) => it.body);
      el.addEventListener("pointerdown", (e) => {
        this.dragged = false;
        if (e.pointerType === "touch" || e.button) return;
        const it = this.under(e, loose());
        if (!it) return;
        e.preventDefault();
        const at = this.spot(e, it.z);
        this.wakeAll();
        this.grab = M.Constraint.create({ pointA: at, bodyB: it.body, pointB: M.Vector.sub(at, it.body.position), length: 0, stiffness: 0.16, damping: 0.12 });
        this.grab.z = it.z;
        M.Composite.add(this.engine.world, this.grab);
        el.classList.add("is-holding");
        el.setPointerCapture(e.pointerId);
        this.stage.wake();
      });
      el.addEventListener("pointermove", (e) => {
        if (this.grab) {
          this.dragged = true;
          this.grab.pointA = this.spot(e, this.grab.z);
          this.wakeAll();
        } else if (e.pointerType !== "touch") el.classList.toggle("is-near", Boolean(this.under(e, loose())));
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) => el.addEventListener(name, () => this.letGo()));

      /* A tap sends it flying */
      el.addEventListener("click", (e) => {
        if (this.dragged) return;
        const it = this.under(e, loose());
        if (!it) return;
        this.wakeAll();
        const side = Math.sign(this.w / 2 - it.body.position.x) || 1;
        M.Body.setVelocity(it.body, { x: side * (2 + Math.random() * 4), y: -Math.sqrt(this.h) * 0.62 });
        M.Body.setAngularVelocity(it.body, side * 0.14);
        this.stage.wake();
      });
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-pile]", (stage, el) => (Pantry.pile = new Pile(stage, el)), () => FOOD]);
})();
