/* Will it fit? Your shelf, to scale, with liners dropping onto it as you type */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { clamp, mix } = Pantry;
  const LINER = { w: 24, d: 14 };
  const land = (t) => (t < 0.62 ? 1 - Math.pow(t / 0.62, 2) : Math.sin(((t - 0.62) / 0.38) * Math.PI) * 0.06);

  /* An amber tape measure, a foot at a time */
  function ruler() {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = 768;
    c.height = 64;
    g.fillStyle = "#ffc247";
    g.fillRect(0, 0, 768, 64);
    g.fillStyle = "#23272c";
    for (let i = 0; i < 24; i++) g.fillRect(i * 32, 0, i ? 3 : 7, i === 0 ? 64 : i % 2 ? 18 : 34);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = T.RepeatWrapping;
    map.anisotropy = 8;
    return map;
  }

  class Fit extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.want = { w: 36, d: 16 };
      this.now = { w: 36, d: 16 };
    }

    /* Called with what you typed. across is how many liners fit side by side, 0 if none do. */
    show(w, d, across) {
      this.want = { w: Math.min(w, 120), d: Math.min(d, 48) };
      if (across !== this.across) {
        this.across = across;
        this.fresh = true;
      }
      this.stage.wake();
    }

    build() {
      const { w, h, inside } = this;
      const D = (this.D = Math.min(260, w * 0.36));
      inside.add(Pantry.room(w, h, D, Pantry.PAINT.mint, { floor: true, board: 58, shade: false }), Pantry.sunlight(this.stage, w * 0.5, h * 0.6, -D, 190, 8));
      this.model = new T.Group();
      this.model.position.set(w / 2, h * 0.36, -D * 0.4);
      this.model.rotation.set(0.74, 0, 0);
      inside.add(this.model);
      this.tape = new T.Mesh(new T.PlaneGeometry(1, 0.86), Pantry.skin(new T.MeshStandardMaterial({ map: ruler(), roughness: 0.5 }), { key: "paint" }));
      this.tape.receiveShadow = true;
      this.model.add(this.tape);
      this.wood = new T.Mesh(Pantry.boardShape(1, 1, 1, 1), Pantry.oakMaterial());
      this.wood.castShadow = this.wood.receiveShadow = true;
      this.model.add(this.wood);
      this.liners = [];
      this.fresh = true;
      this.S = 0;
    }

    stockUp() {
      this.liners.forEach((l) => this.model.remove(l.object));
      const n = Math.max(1, Math.min(5, this.across == null ? 1 : this.across));
      this.liners = Array.from({ length: n }, (_, i) => {
        const object = Pantry.liner(LINER.w - 0.2, LINER.d - 0.1);
        object.strip.set(this.across === 0 ? "amber" : "green");
        object.strip.power = 0;
        this.model.add(object);
        return { object, t: Pantry.reduced.matches ? 9 : -i * 0.14 };
      });
      this.fresh = false;
    }

    tick(dt) {
      const { model, now, want, wood, w, h } = this;
      if (this.fresh) this.stockUp();
      let live = false;
      const k = Pantry.reduced.matches ? 1 : 1 - Math.exp(-dt * 9);
      ["w", "d"].forEach((side) => {
        if (Math.abs(want[side] - now[side]) < 0.02) now[side] = want[side];
        else {
          now[side] = mix(now[side], want[side], k);
          live = true;
        }
      });
      if (live || !this.S) {
        wood.geometry.dispose();
        wood.geometry = Pantry.boardShape(now.w, 0.9, now.d, 1, 2);
        wood.position.set(0, -0.45, -now.d / 2);
        this.tape.geometry.dispose();
        this.tape.geometry = new T.PlaneGeometry(now.w, 0.88);
        const uv = this.tape.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * now.w) / 12);
        this.tape.position.set(0, -0.45, 0.02);
        const wide = Math.max(now.w, LINER.w), deep = Math.max(now.d, LINER.d);
        this.S = Math.min((w * 0.8) / wide, (h * 0.66) / (deep * 0.68 + 1.5), 26);
        model.scale.setScalar(this.S);
        model.position.y = h * 0.5 - deep * 0.34 * this.S;
      }
      const n = this.liners.length;
      this.liners.forEach((l, i) => {
        if (l.t < 1.2) {
          l.t += dt;
          live = true;
        }
        const t = clamp(l.t / 0.7), { object } = l;
        object.visible = l.t > 0;
        object.position.set((i - (n - 1) / 2) * LINER.w, 0.02 + (t < 1 ? Math.max(0, land(t)) * 16 : 0), now.d < LINER.d ? (LINER.d - now.d) / 2 : 0);
        object.strip.power = clamp((l.t - 0.62) * 4) * 0.95;
        object.strip.update();
      });
      return live;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-fit-view]", (stage, el) => (Pantry.fit = new Fit(stage, el))]);
})();
