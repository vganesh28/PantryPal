/* What's in the box: an oak shelf with a painted cubby for every part
   Each part floats in its cubby. Point at one and it turns around to show you the back. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.piece) return;

  /* How each part is held: turn it forward (rx), around (ry), lean (rz), and how much of the cubby it fills */
  const POSE = {
    pack: { rx: 0.12, ry: -0.42, rz: 0, fill: 0.92, up: 0.46, right: 0.72 },
    liners: { rx: 0.5, ry: -0.42, rz: 0.05, fill: 0.86, up: 0.36 },
    hub: { rx: 0.72, ry: -0.5, rz: 0.08, fill: 0.68 },
    battery: { rx: 0.62, ry: 0.5, rz: -0.1, fill: 0.74 },
    door: { rx: 0.16, ry: 0.55, rz: 0.12, fill: 0.62 },
    strip: { rx: 0.1, ry: 0.62, rz: 0, fill: 0.66 },
    cable: { rx: 0.05, ry: -0.35, rz: 0, fill: 0.7 }
  };

  class Cubbies extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.cells = [...el.querySelectorAll("[data-cubby]")].map((box, i) => ({ box, name: box.dataset.cubby, turn: 0, v: 0, i }));
      this.cells.forEach((c) => {
        const go = () => {
          if (c.v < 2) c.v = 7.4; // one full turn before it slows down
          stage.wake();
        };
        c.box.addEventListener("pointerenter", (e) => e.pointerType !== "touch" && go());
        c.box.addEventListener("click", go);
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
        const r = holes[i], pose = POSE[c.name], deep = Math.min(r.w, r.h, 330) * 0.86;
        const room = Pantry.room(r.w, r.h, deep, Pantry.PAINT[c.box.dataset.paint], { floor: true, shade: false });
        room.position.set(r.x, r.y, 0);
        const thing = c.name === "liners" ? Pantry.stack(2, 24, 13.6) : Pantry.piece(c.name);
        const { w: tw, h: th } = thing.userData.size, d = thing.userData.size.d;
        const across = Math.abs(Math.cos(pose.ry)), turned = Math.abs(Math.sin(pose.ry));
        const wide = tw * across + d * turned, tall = th * Math.cos(pose.rx) + (d * across + tw * turned) * Math.sin(pose.rx);
        const beside = pose.right && r.w > 520, part = beside ? 0.56 : 1; // the box shares its cubby with the heading
        let S = Math.min((r.w * part * pose.fill) / wide, ((r.h - 96) * pose.fill) / tall), y = r.y + r.h * (pose.up || 0.4);
        if (pose.right && !beside) { // on a phone it stands between the heading and the words under it
          const over = c.box.querySelector("h2").getBoundingClientRect().bottom, under = c.box.querySelector("p").getBoundingClientRect().top;
          S = Math.min(S * 0.84, (under - over - 64) / tall);
          y = h - ((over + under) / 2 - frame.top);
        }
        const hold = new T.Group(), spin = new T.Group(), z = -deep * 0.42;
        thing.position.set(0, -th / 2, c.name === "liners" ? d / 2 : 0);
        spin.add(thing);
        hold.add(spin);
        hold.scale.setScalar(S);
        hold.rotation.set(pose.rx, 0, pose.rz);
        hold.position.set(r.x + r.w * (beside ? pose.right : 0.5), y, z);
        Object.assign(c, { hold, spin, S, base: hold.position.y, pose });
        inside.add(room, hold);
        this.hold(c, 0);
      });
    }

    hold(c, now) {
      const drift = Pantry.reduced.matches ? 0 : Math.sin(now * 0.0011 + c.i * 1.7);
      c.spin.rotation.y = c.pose.ry + c.turn + drift * 0.09;
      c.hold.position.y = c.base + drift * 0.13 * c.S;
    }

    tick(dt, now) {
      this.cells.forEach((c) => {
        if (c.v > 0 || c.turn) {
          c.turn += c.v * dt;
          c.v = Math.max(0, c.v - dt * (c.v > 3 ? 1.6 : 0.6));
          const full = Math.PI * 2;
          if (c.v < 3 || c.turn > full * 0.75) { // ease back to where it started
            const left = (Math.ceil(c.turn / full - 0.001) || 1) * full - c.turn;
            c.v = Math.max(0.12, Math.min(c.v, left * 3.2));
            if (left < 0.012) { c.turn = 0; c.v = 0; }
          }
        }
        this.hold(c, now);
      });
      return !Pantry.reduced.matches; // they never quite sit still
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-cubbies]", (stage, el) => new Cubbies(stage, el)]);
})();
