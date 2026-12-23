/* Eight cupboard doors, numbered like the shelves in your pantry
   Pick a number and that many swing open, one after another, onto lit shelves. The doors line up with
   real radio buttons (js/home.js works out which kit fits), so keyboards and screen readers work too. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { colors, move } = Pantry;
  const WIDE = 6.7; // inches across one opening
  const OPEN = 1.8; // how far a door swings, in radians
  const STOCK = [["jarPasta", "soy"], ["loops"], ["tomatoes", "spaghetti"], ["jarOats", "hot"], ["sugar", "thyme"], ["potato", "oil"], ["jarPeas", "syrup"], ["pancake", "paprika"]];

  class Doors extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.labels = [...el.querySelectorAll("[data-door]")];
      this.count = 0;
      this.want = 2;
      this.labels.forEach((label, i) => {
        label.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "touch") return;
          this.near = i;
          stage.wake();
        });
        label.addEventListener("pointerleave", () => {
          if (this.near === i) this.near = null;
          stage.wake();
        });
      });
      this.swing = this.labels.map(() => ({ at: 0, v: 0, wait: 0, to: 0 }));
    }

    build() {
      const { el, w, h, inside } = this, frame = el.getBoundingClientRect();
      const holes = (this.holes = this.labels.map((label) => {
        const r = label.getBoundingClientRect();
        return { x: r.left - frame.left, y: h - (r.bottom - frame.top), w: r.width, h: r.height };
      }));
      const S = (this.S = holes[0].w / WIDE), D = (this.D = 11 * S);

      /* The face of the cabinet: painted wood with eight openings */
      inside.add(Pantry.face(w, h, holes, 0.8 * S, S, Pantry.PAINT.white));

      const wide = holes[0].w, tall = holes[0].h;
      const room = Pantry.room(wide, tall, D, 0x1a7257, { floor: true, shade: false });
      this.doors = holes.map((r, i) => {
        const cubby = new T.Group();
        cubby.position.set(r.x, r.y, 0);
        const walls = room.clone();
        const liner = Pantry.liner(WIDE - 0.1, 9);
        liner.scale.setScalar(S);
        liner.position.set(r.w / 2, 0, -0.8 * S);
        cubby.add(walls, liner);
        const names = STOCK[i], sizes = names.map((n) => Pantry.make(n).userData.size);
        const free = WIDE - sizes.reduce((n, s) => n + s.w, 0), gap = free / (names.length + 1);
        let x = 0;
        names.forEach((name, k) => {
          const item = Pantry.make(name), s = sizes[k];
          x += gap;
          item.scale.setScalar(S);
          item.position.set((x + s.w / 2) * S, 0.9 * S, (-4.6 - (k ? 0.8 : 0)) * S);
          item.rotation.y = this.facing(s, r.x + item.position.x, item.position.z);
          x += s.w;
          cubby.add(item);
        });
        cubby.visible = false;

        const right = i % 2 === 1; // doors hang in pairs and open away from each other
        const door = new T.Mesh(this.doorShape(i + 1, WIDE - 0.1, r.h / S - 0.1, right ? -1 : 1), Pantry.sheetMaterial);
        door.castShadow = door.receiveShadow = true;
        const hinge = new T.Group();
        hinge.scale.setScalar(S);
        hinge.position.set(right ? r.x + r.w - 0.05 * S : r.x + 0.05 * S, r.y + 0.05 * S, 0.02 * S);
        hinge.add(door);
        inside.add(cubby, hinge);
        return { cubby, hinge, liner, sign: right ? 1 : -1 };
      });

      /* One light for each row of doors, as long as the row of open ones */
      this.rows = [...new Set(holes.map((r) => Math.round(r.y)))].map((y) => {
        const row = holes.map((r, i) => ({ r, i })).filter(({ r }) => Math.round(r.y) === y);
        return { row, y, power: 0, write: (at, glow) => this.write(row, y, at, glow) };
      });
      this.strips.push(...this.rows);
      this.pose();
    }

    doorShape(n, W, H, way) {
      const p = new Pantry.Parts(), paint = { color: colors.GREEN, rough: 0.42 }, x = (way * W) / 2, edge = 0.72, lip = 0.24;
      p.add(new T.BoxGeometry(W, H, 0.5), paint, move(x, H / 2, -0.25));
      [[edge, H, x - W / 2 + edge / 2, H / 2], [edge, H, x + W / 2 - edge / 2, H / 2], [W - edge * 2, edge, x, edge / 2], [W - edge * 2, edge, x, H - edge / 2]].forEach(([w, h, cx, cy]) =>
        p.add(new T.RoundedBoxGeometry(w, h, lip * 2, 2, 0.05), paint, move(cx, cy, 0)));
      const room = Math.min(W - edge * 2 - 0.5, (H - edge * 2 - 0.5) * 0.8);
      p.add(new T.PlaneGeometry(room, room * 1.25), { label: "door" + n, rough: 0.42 }, move(x, H / 2, 0.012));
      p.add(new T.PlaneGeometry(W - 0.06, H - 0.06), { color: colors.MINT, rough: 0.6 }, move(x, H / 2, -0.51, 0, Math.PI));
      const kx = way * (W - edge / 2);
      p.add(new T.CylinderGeometry(0.1, 0.13, 0.4, 16), { color: colors.INK, rough: 0.3 }, move(kx, H * 0.5, 0.4, Math.PI / 2));
      p.add(new T.SphereGeometry(0.25, 20, 14), { color: colors.INK, rough: 0.3 }, move(kx, H * 0.5, 0.66));
      return p.build();
    }

    /* Open the first n doors */
    show(n) {
      const from = this.count, now = Pantry.reduced.matches;
      this.want = n;
      if (!this.started) return;
      this.count = n;
      this.swing.forEach((d, i) => {
        const to = i < n ? 1 : 0;
        if (to === d.to) return;
        d.to = to;
        d.wait = to ? (i - Math.min(from, n - 1)) * 0.075 : (from - 1 - i) * 0.05;
        if (now) Object.assign(d, { at: to, v: 0, wait: 0 });
      });
      this.stage.wake();
    }

    write(row, y, at, glow) {
      const { S, x, y: top, h } = this, base = -(top + h);
      const open = row.filter(({ i }) => this.swing[i].at > 0.12), a = open[0].r, b = open[open.length - 1].r;
      at.set(x + a.x + 0.7 * S, x + b.x + b.w - 0.7 * S, base + y + 0.4 * S, 0.8 * S);
      glow.set(0.2, 1.7, 0.85, 9 * S);
    }

    pose() {
      this.doors.forEach((d, i) => {
        const s = this.swing[i];
        d.hinge.rotation.y = d.sign * Math.max(0, s.at) * OPEN;
        d.cubby.visible = s.at > 0.01;
        d.liner.strip.power = Math.min(1, Math.max(0, s.at * 1.4 - 0.2)) * 0.9;
        d.liner.strip.update();
      });
      this.rows.forEach((r) => (r.power = r.row.some(({ i }) => this.swing[i].at > 0.12) ? 1 : 0));
    }

    tick(dt) {
      if (!this.started) {
        const box = this.el.getBoundingClientRect();
        if (box.top > innerHeight * 0.45) return false;
        this.started = true;
        this.show(this.want);
      }
      let live = false;
      this.swing.forEach((d, i) => {
        if (d.wait > 0) {
          d.wait -= dt;
          live = true;
          return;
        }
        const to = d.to || (this.near === i ? 0.13 : 0), away = to - d.at;
        if (Math.abs(away) < 0.0008 && Math.abs(d.v) < 0.004) return;
        for (let k = 0; k < 4; k++) { // a light door on a soft hinge
          d.v += ((to - d.at) * 95 - d.v * 11.5) * (dt / 4);
          d.at += d.v * (dt / 4);
          if (d.at < 0) { d.at = 0; d.v *= -0.25; } // it knocks against the frame
        }
        live = true;
      });
      if (live || this.moved) this.pose();
      this.moved = live;
      return live;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-doors]", (stage, el) => (Pantry.doors = new Doors(stage, el)), () => STOCK.flat()]);
})();
