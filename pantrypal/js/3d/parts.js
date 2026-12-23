/* What's in the box: the hub, battery pack, door sensor, light strip, cable and the box itself */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.make) return;

  const { Parts, move, liner } = Pantry;
  const TAU = Math.PI * 2;
  const DARK = 0x1b1e22, WHITE = 0xf5f6f3, LIGHT = 0x7df0c0, STEEL = 0xc9ced2;

  function solid(parts, w, h, d) {
    const mesh = new T.Mesh(parts.build(), Pantry.sheetMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new T.Group();
    group.add(mesh);
    group.userData.size = { w, h, d };
    return group;
  }

  /* A flat, round-cornered slab */
  function slab(w, d, corner, h, soft) {
    const s = new T.Shape(), x = w / 2 - soft, y = d / 2 - soft, r = corner;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = new T.ExtrudeGeometry(s, { depth: h - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, soft);
    g.rotateX(-Math.PI / 2);
    return g;
  }

  const PIECES = {
    hub() {
      const p = new Parts();
      p.add(slab(5.2, 5.2, 1.2, 0.5, 0.06), { color: DARK, rough: 0.35 });
      p.add(slab(5.2, 5.2, 1.2, 0.85, 0.16), { color: WHITE, rough: 0.4 }, move(0, 0.5, 0));
      p.add(new T.BoxGeometry(3, 0.11, 0.06), { color: LIGHT, glow: 1.4 }, move(0, 0.27, 2.6));
      p.add(new T.TorusGeometry(0.62, 0.05, 8, 40), { color: 0xd9ddda, rough: 0.5 }, move(0, 1.35, 0, Math.PI / 2));
      return solid(p, 5.2, 1.35, 5.2);
    },
    battery() {
      const p = new Parts();
      p.add(new T.RoundedBoxGeometry(6.4, 1.3, 3.1, 4, 0.26), { color: DARK, rough: 0.42 }, move(0, 0.65, 0));
      p.add(new T.PlaneGeometry(3.6, 1.2), { label: "battery", rough: 0.6 }, move(-0.8, 1.306, 0, -Math.PI / 2));
      p.add(new T.RoundedBoxGeometry(0.7, 0.26, 0.06, 2, 0.03), { color: STEEL, rough: 0.3, metal: 1 }, move(2.1, 0.62, 1.56));
      [0, 1, 2, 3].forEach((i) => p.add(new T.CylinderGeometry(0.07, 0.07, 0.03, 12), { color: i < 3 ? LIGHT : 0x39424a, glow: i < 3 ? 1.2 : 0 }, move(-2.2 + i * 0.32, 0.62, 1.56, Math.PI / 2)));
      return solid(p, 6.4, 1.3, 3.1);
    },
    door() {
      const p = new Parts();
      p.add(new T.RoundedBoxGeometry(1.25, 3.9, 0.8, 4, 0.22), { color: WHITE, rough: 0.42 }, move(-0.78, 1.95, 0));
      p.add(new T.RoundedBoxGeometry(0.85, 2.1, 0.8, 4, 0.22), { color: WHITE, rough: 0.42 }, move(0.62, 1.95, 0));
      p.add(new T.CylinderGeometry(0.12, 0.12, 0.05, 20), { color: LIGHT, glow: 1.4 }, move(-0.78, 3.25, 0.4, Math.PI / 2));
      p.add(new T.BoxGeometry(0.5, 0.04, 0.02), { color: 0xcfd5d1 }, move(-0.78, 1.95, 0.402));
      p.add(new T.BoxGeometry(0.34, 0.04, 0.02), { color: 0xcfd5d1 }, move(0.62, 1.95, 0.402));
      return solid(p, 2.9, 3.9, 0.8);
    },
    strip() { // a roll of light, with its end trailing along the shelf
      const p = new Parts(), points = [];
      for (let i = 0; i <= 150; i++) {
        const a = (i / 150) * TAU * 3.4 - Math.PI / 2, r = 1.05 + (i / 150) * 1.05;
        points.push(new T.Vector3(-Math.cos(a) * r, 2.15 + Math.sin(a) * r, 0));
      }
      const ribbon = (width, lift, look, z) => {
        const pos = [], idx = [], n = points.length;
        const center = new T.Vector3(0, 2.15, 0);
        points.forEach((pt) => {
          const out = pt.clone().sub(center).normalize().multiplyScalar(lift);
          pos.push(pt.x + out.x, pt.y + out.y, z - width / 2, pt.x + out.x, pt.y + out.y, z + width / 2);
        });
        for (let i = 0; i < n - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k, k + 2, k + 1, k + 1, k + 2, k + 3); }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        p.add(g, look);
      };
      ribbon(1.1, 0, { color: DARK, rough: 0.5 }, 0);
      ribbon(0.95, 0.05, { color: LIGHT, glow: 0.75 }, 0);
      const edge = new T.CatmullRomCurve3(points.map((q) => q.clone().setZ(0.53)));
      p.add(new T.TubeGeometry(edge, 220, 0.055, 6), { color: LIGHT, glow: 1.3 });
      return solid(p, 4.4, 4.3, 1.1);
    },
    cable() {
      const p = new Parts(), pts = [];
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TAU * 2.6 + 0.5, r = 1.75 + 0.1 * Math.sin(i * 0.7);
        pts.push(new T.Vector3(Math.cos(a) * r, 2.05 + Math.sin(a) * r, -0.35 + (i / 90) * 0.7));
      }
      pts.push(new T.Vector3(2.2, 0.75, 0.6), new T.Vector3(2.75, 0.22, 0.95));
      p.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 260, 0.13, 10), { color: 0x2a2f34, rough: 0.55 });
      p.add(new T.RoundedBoxGeometry(1, 0.36, 0.55, 3, 0.12), { color: DARK, rough: 0.5 }, move(3.2, 0.19, 1.05, 0, -0.3));
      p.add(new T.RoundedBoxGeometry(0.34, 0.15, 0.36, 2, 0.05), { color: STEEL, rough: 0.25, metal: 1 }, move(3.8, 0.19, 1.24, 0, -0.3));
      p.add(new T.RoundedBoxGeometry(0.5, 0.62, 0.34, 3, 0.1), { color: Pantry.colors.GREEN, rough: 0.5 }, move(0, 3.85, 0));
      return solid(p, 5, 3.9, 1.6);
    },
    pack() {
      const p = new Parts(), W = 12.6, H = 8.4, D = 3.4;
      p.add(new T.RoundedBoxGeometry(W, H, D, 2, 0.05), { color: 0x23272c, rough: 0.6 }, move(0, H / 2, 0));
      p.add(new T.PlaneGeometry(W - 0.06, H - 0.06), { label: "pack", rough: 0.5 }, move(0, H / 2, D / 2 + 0.006));
      return solid(p, W, H, D);
    }
  };

  /* Liners stacked like trays, each with its light on */
  function stack(count, width = 24, depth = 13) {
    const group = new T.Group();
    group.strips = [];
    for (let i = 0; i < count; i++) {
      const one = liner(width, depth);
      one.position.set(((i * 7) % 3 - 1) * 0.12, i * 0.93, ((i * 5) % 3) * -0.1);
      one.strip.power = 0.7;
      one.strip.reach = 5;
      one.strip.update();
      group.add(one);
      group.strips.push(one.strip);
    }
    group.userData.size = { w: width, h: count * 0.93, d: depth };
    return group;
  }

  Object.assign(Pantry, { piece: (name) => PIECES[name](), stack, solid, slab });
})();
