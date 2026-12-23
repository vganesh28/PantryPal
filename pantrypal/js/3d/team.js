/* The team, one labeled jar each
   Every person's name is real text in the page. This puts a glass jar behind each name and a lit liner
   under each department. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.Bay) return;

  const { colors } = Pantry;
  const FILL = { peas: { fill: "peas" }, penne: { fill: "penne" }, lentils: { fill: "lentils" }, oats: { fill: "oats" }, tomato: { solid: 0xffffff, solidLabel: "sauce" }, rice: { fill: "rice" }, beans: { fill: "beans" } };
  const LIDS = [colors.INK, colors.GREEN, colors.ORANGE, colors.AMBER];
  const R = 2.3;

  class Team extends Pantry.Bay {
    constructor(stage, el) {
      super(stage, el);
      this.people = [...el.querySelectorAll("[data-jar]")];
      this.people.forEach((box, i) => {
        const hop = () => {
          const it = this.items[i];
          if (!it || it.hop > 0) return;
          it.hop = 1;
          stage.wake();
        };
        box.addEventListener("pointerenter", hop);
        box.addEventListener("click", hop);
      });
    }

    build() {
      const { el, w, h, inside } = this, frame = el.getBoundingClientRect();
      const spot = (node) => {
        const r = node.getBoundingClientRect();
        return { x: r.left - frame.left, y: h - (r.bottom - frame.top), w: r.width, h: r.height };
      };
      const boxes = this.people.map((box) => ({ box, ...spot(box), dept: box.closest("[data-fill]") }));
      const S = (this.S = Math.min(...boxes.map((b) => b.w)) / (R * 2 + 0.5));
      const D = (this.D = 7.2 * S), k = Pantry.DISTANCE / (Pantry.DISTANCE + D);
      el.style.setProperty("--wall-x", Math.round((w / 2) * (1 - k)) + "px");
      el.style.setProperty("--wall-y", Math.round((innerHeight / 2) * (1 - k)) + "px");

      /* One long shelf for every row of jars, with a liner under each department */
      const rows = [...new Set(boxes.map((b) => Math.round(b.y)))].sort((a, b) => b - a);
      let top = h;
      rows.forEach((y, i) => {
        const base = y - 0.9 * S, thick = Math.max(9, 0.3 * S);
        const room = Pantry.room(w, top - base, D, Pantry.PAINT.pine, { board: 2.6 * S, shade: false });
        room.position.y = base;
        const plank = Pantry.board(w, thick, D, S * 0.42, 2 + i);
        plank.position.y += base;
        inside.add(room, plank);
        top = base - thick;
        const depts = [...new Set(boxes.filter((b) => Math.round(b.y) === y).map((b) => b.dept))];
        depts.forEach((dept) => {
          const mine = boxes.filter((b) => b.dept === dept && Math.round(b.y) === y);
          const x0 = Math.min(...mine.map((b) => b.x)), x1 = Math.max(...mine.map((b) => b.x + b.w));
          const pad = dept.dataset.pad ? 0 : 0.14 * S;
          const liner = Pantry.liner((x1 - x0) / S + 0.5 - pad / S, 7, false); // the department's name goes where the camera would be
          liner.scale.setScalar(S);
          liner.position.set((x0 + x1) / 2, base, 0.02 * S);
          liner.strip.power = 0.85;
          liner.strip.reach = 4.4;
          liner.strip.update();
          inside.add(liner);
          this.strips.push(liner.strip);
        });
      });
      if (top > 4) { // whatever is left below the last shelf
        const wall = new T.Mesh(new T.PlaneGeometry(w + 60, top), new T.MeshBasicMaterial({ color: Pantry.PAINT.pine }));
        wall.position.set(w / 2, top / 2, -2);
        inside.add(wall);
      }

      this.items = boxes.map((b, i) => {
        const tall = b.h / S, kind = FILL[b.dept.dataset.fill];
        const object = Pantry.jar({ R, H: tall - 0.5, label: "blank", labelH: b.box.firstElementChild.offsetHeight / S, labelY: 0.42, labelTurn: 2.1, lid: LIDS[(i * 3 + (i >> 2)) % 4], level: 0.66 + ((i * 7) % 5) * 0.07, around: 48, ...kind });
        object.scale.setScalar(S);
        const x = b.x + b.w / 2, z = -(R + 0.05) * S, turn = this.facing({ round: true }, x, z);
        object.position.set(x, b.y, z);
        object.rotation.y = turn;
        inside.add(object);

        /* Set the name down where the jar's paper label shows up */
        const eye = this.stage.width / 2 - this.x, close = Pantry.DISTANCE / (Pantry.DISTANCE - z - Math.cos(turn) * R * S);
        b.box.style.setProperty("--paper-x", (eye + (x + Math.sin(turn) * R * S - eye) * close - x).toFixed(1) + "px");
        b.box.style.setProperty("--paper-y", (0.42 * (tall - 0.5) * S).toFixed(1) + "px");
        return { object, spot: { x, y: b.y, z }, hop: 0, label: b.box.firstElementChild };
      });
    }

    tick(dt) {
      const live = super.tick(dt);
      this.items.forEach((it) => {
        if (it.hop <= 0 && !it.up) return;
        it.up = it.hop > 0 ? it.object.position.y - it.spot.y : 0;
        it.label.style.translate = it.up ? `0 ${-it.up.toFixed(1)}px` : "";
        it.label.style.rotate = it.up ? `${-it.object.rotation.z.toFixed(4)}rad` : "";
      });
      return live;
    }
  }

  (Pantry.sets = Pantry.sets || []).push(["[data-team]", (stage, el) => new Team(stage, el)]);
})();
