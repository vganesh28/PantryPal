/* What's inside a liner: the top lifts off, and a line runs from each part to its name */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay || !Pantry.slab) return;

  const { Parts, move, solid, slab, clamp, mix, colors } = Pantry;
  const W = 24, DEEP = 13.6, WHITE = 0xf5f6f3, DARK = 0x1b1e22, STEEL = 0xb9c0c4;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  class Inside extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.names = [...el.parentElement.querySelectorAll("[data-part]")];
      this.lines = el.querySelector("[data-lines]");
      this.sw = el.querySelector("[data-lift]");
      this.open = Pantry.reduced.matches ? 1 : 0;
      this.to = 1;
      this.yaw = 0;
      if (this.sw) this.sw.addEventListener("click", () => {
        this.to = this.to ? 0 : 1;
        this.sw.setAttribute("aria-pressed", String(!this.to));
        this.sw.textContent = this.to ? "Put the top back" : "Lift the top off";
        stage.wake();
      });
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const box = el.getBoundingClientRect();
        this.lean = ((e.clientX - box.left) / box.width - 0.5) * 0.36;
        stage.wake();
      });
    }

    build() {
      const { w, h, inside } = this, small = (this.small = w < 1080);
      const thick = 12, D = (this.D = Math.min(420, w * 0.4));
      const room = Pantry.room(w, h - thick, D, Pantry.PAINT.mint, { board: 84, shade: false });
      room.position.y = thick;
      const floor = Pantry.board(w, thick, D, 13, 7);
      floor.position.y += thick;
      inside.add(room, floor, Pantry.sunlight(this.stage, w * 0.4, h * 0.6, -D, 230, 9));
      this.measureWall();

      /* On a small screen the liner gets the space under the words, whatever their height */
      let S = Math.min((w * 0.43) / W, h / 29);
      this.base = h * 0.25;
      if (small) {
        const k = Pantry.DISTANCE / (Pantry.DISTANCE + D * 0.45), eye = this.stage.view / 2 - this.y; // the middle of the screen, before any scrolling
        const over = this.words.offsetTop + this.words.offsetHeight + 14, under = h - 46;
        S = Math.min((w * 0.84) / W, (under - over) / k / 17.8);
        this.base = h - eye - ((over + under) / 2 - eye) / k - 3.9 * S;
      }
      this.S = S;
      const g = (this.model = new T.Group());
      g.scale.setScalar(S);
      g.position.set(w * (small ? 0.5 : 0.56), this.base, -D * 0.45);
      inside.add(g);

      const add = (name, parts, lift) => {
        const group = solid(parts, W, 1, DEEP);
        g.add(group);
        return { name, group, lift };
      };
      const tray = new Parts();
      tray.add(slab(W, DEEP, 0.75, 0.18, 0.05), { color: 0xe6e8e4, rough: 0.6 });
      tray.add(new T.BoxGeometry(W - 1.4, 0.62, 0.26), { color: WHITE, rough: 0.45 }, move(0, 0.42, -DEEP / 2 + 0.13));
      [-1, 1].forEach((s) => {
        tray.add(new T.BoxGeometry(0.26, 0.62, DEEP - 1.4), { color: WHITE, rough: 0.45 }, move(s * (W / 2 - 0.13), 0.42, 0));
        tray.add(new T.CylinderGeometry(0.72, 0.72, 0.62, 28), { color: WHITE, rough: 0.45 }, move(s * (W / 2 - 0.72), 0.42, -DEEP / 2 + 0.72));
      });
      tray.add(new T.RoundedBoxGeometry(W, 0.8, 1.6, 3, 0.14), { color: DARK, rough: 0.34 }, move(0, 0.4, DEEP / 2 - 0.8));
      [[0.28, 0x8d959b, 0.25, 1, 0], [0.23, 0x07090d, 0.06, 0, 0.012], [0.1, 0x1b3f7a, 0.1, 0, 0.022]].forEach(([r, color, rough, metal, out]) =>
        tray.add(new T.CylinderGeometry(r, r, 0.04, 28), { color, rough, metal }, move(0, 0.5, DEEP / 2 + out, Math.PI / 2)));
      add("tray", tray, 0);

      const cells = new Parts();
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
        const x = sx * 9.4, z = sz * 4.2 - 0.4;
        cells.add(new T.CylinderGeometry(1.2, 1.26, 0.34, 48), { color: STEEL, rough: 0.3, metal: 0.9 }, move(x, 0.36, z));
        cells.add(new T.TorusGeometry(0.84, 0.1, 12, 48), { color: colors.GREEN, rough: 0.4 }, move(x, 0.55, z, Math.PI / 2));
        cells.add(new T.CylinderGeometry(0.5, 0.56, 0.3, 36), { color: 0x2a2e33, rough: 0.4 }, move(x, 0.66, z));
      }));
      const board = new Parts();
      board.add(new T.RoundedBoxGeometry(6.4, 0.16, 4.2, 2, 0.06), { color: 0x0f6b4c, rough: 0.5 }, move(-3.7, 0.4, -0.6));
      [[1.3, 1.3, -0.6, -0.4, 0.24], [0.8, 0.6, 1.6, 0.8, 0.2], [0.5, 0.9, 1.8, -1, 0.2], [0.9, 0.35, -2.2, 1.2, 0.2]].forEach(([cw, cd, x, z, ch]) =>
        board.add(new T.BoxGeometry(cw, ch, cd), { color: 0x1d2126, rough: 0.4 }, move(-3.7 + x, 0.48 + ch / 2, -0.6 + z)));
      board.add(new T.BoxGeometry(1.5, 0.24, 1.1), { color: STEEL, rough: 0.3, metal: 1 }, move(-5.8, 0.6, -1.6));
      for (let i = 0; i < 9; i++) board.add(new T.BoxGeometry(0.16, 0.1, 0.34), { color: 0xc77a34, rough: 0.35, metal: 1 }, move(-4.9 + i * 0.3, 0.52, 1.25));
      const power = new Parts();
      power.add(new T.RoundedBoxGeometry(6, 0.6, 3.6, 3, 0.18), { color: colors.AMBER, rough: 0.5 }, move(4.2, 0.62, -0.6));
      const top = new Parts();
      top.add(slab(W, DEEP - 0.02, 0.75, 0.24, 0.07), { color: 0xf6f6f2, rough: 0.4 });

      this.pieces = [add("cells", cells, 2), add("board", board, 0.9), add("power", power, 1.1), add("top", top, 7.6)];
      this.pieces[3].rest = 0.74;

      const strip = (this.strip = new Pantry.Strip(W));
      strip.group.position.set(0, 0, DEEP / 2);
      strip.power = 1;
      strip.update();
      g.add(strip.group);

      /* Where each line starts, in the model's own inches, and the part it moves with */
      this.spots = {
        sensor: [new T.Vector3(-9.4 - 1.1, 0.5, 3.8), 0],
        reader: [new T.Vector3(-6.9, 0.5, 0.6), 1],
        top: [new T.Vector3(W / 2 - 0.4, 0.86, -2), 3],
        battery: [new T.Vector3(7.2, 0.7, -0.4), 2],
        camera: [new T.Vector3(0, 0.3, DEEP / 2 + 0.05), -1],
        light: [new T.Vector3(W / 2 - 1.2, 0.12, DEEP / 2), -1]
      };
      this.pose();
    }

    pose() {
      const { model, open } = this, t = ease(open);
      model.rotation.set(0.52, -0.3 + this.yaw, 0);
      this.pieces.forEach((p) => (p.group.position.y = (p.rest || 0) + p.lift * t));
      model.position.y = this.base + (1 - t) * 2.4 * this.S;
      if (!this.lines) return;
      const show = clamp((open - 0.75) * 4);
      this.lines.style.opacity = show;
      if (this.small || !show) return;
      model.updateMatrixWorld(true);
      const home = this.group.position, v = new T.Vector3(), paths = [];
      this.names.forEach((name) => {
        const [at, lift] = this.spots[name.dataset.part];
        v.copy(at);
        if (lift >= 0) v.y += this.pieces[lift].lift * t;
        v.applyMatrix4(model.matrixWorld).sub(home);
        const p = this.project(v.x, v.y, v.z), l = name.offsetLeft, r = l + name.offsetWidth, y = name.offsetTop + 13;
        const under = name.dataset.side === "under";
        const x = under ? l + name.offsetWidth / 2 : name.dataset.side === "left" ? r + 12 : l - 12;
        paths.push(under ? `M${p.x.toFixed(1)} ${p.y.toFixed(1)}V${name.offsetTop - 8}` : `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${mix(x, p.x, 0.25).toFixed(1)} ${y}H${x}`);
      });
      this.lines.setAttribute("viewBox", `0 0 ${this.w} ${this.h}`);
      this.lines.firstElementChild.setAttribute("d", paths.join(""));
    }

    tick(dt) {
      if (this.words) this.hang(this.words);
      let live = false;
      if (this.open !== this.to) {
        this.open = Pantry.reduced.matches ? this.to : clamp(this.open + Math.sign(this.to - this.open) * dt * 0.75);
        live = true;
      }
      const away = (this.lean || 0) - this.yaw;
      if (Math.abs(away) > 0.0005) {
        this.yaw += away * (1 - Math.exp(-dt * 5));
        live = true;
      }
      if (live || this.stage.eye.x !== this.eyeWas) this.pose();
      this.eyeWas = this.stage.eye.x;
      return live;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-inside]", (stage, el) => new Inside(stage, el)]);
})();
