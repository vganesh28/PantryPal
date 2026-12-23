/* Cabinets
   Any element with data-bay becomes the front of a real, lit cabinet:

     <div data-bay="mint" data-stock="jarPasta jarOats potato" data-inches="10"></div>

   data-bay      paint color: pine, green, mint, amber, orange, charcoal or white
   data-stock    groceries, left to right (names are in groceries.js; +hub and so on are in parts.js)
   data-inches   how many inches tall the opening is, which sets how big everything looks
   data-from/to  the part of the shelf the groceries use, from 0 to 1 (data-from-small on phones)
   data-strip    green, amber or none
   data-level    how full the jars are, from 0 to 1
   Text inside with data-wall stays on the back wall. */

(function () {
  "use strict";

  const Pantry = window.Pantry;
  const T = window.THREE;
  if (!Pantry || !Pantry.make) return;

  const PAINT = { peach: 0xfba57c, pine: 0x0f4a37, green: 0x37ca90, mint: 0xaae2c7, amber: 0xf49e0b, orange: 0xe1662b, charcoal: 0x2a2f35, white: 0xf3f6f4 };
  const { clamp } = Pantry;

  /* Several shapes as one, so they're drawn in one step. Every shape needs the same attributes. */
  function join(shapes) {
    const g = new T.BufferGeometry(), index = [];
    let points = 0;
    shapes.forEach((s) => {
      const count = s.attributes.position.count;
      if (s.index) for (let i = 0; i < s.index.count; i++) index.push(points + s.index.getX(i));
      else for (let i = 0; i < count; i++) index.push(points + i);
      points += count;
    });
    Object.entries(shapes[0].attributes).forEach(([name, { itemSize }]) => {
      const all = new Float32Array(points * itemSize);
      let at = 0;
      shapes.forEach((s) => {
        all.set(s.attributes[name].array, at);
        at += s.attributes[name].array.length;
      });
      g.setAttribute(name, new T.BufferAttribute(all, itemSize));
    });
    g.setIndex(index);
    g.computeBoundingSphere();
    return g;
  }

  /* A whole group of cans, boxes and bags as one object, for groceries that never move */
  function fuse(group) {
    const shapes = [];
    group.updateMatrixWorld(true);
    group.traverse((m) => {
      if (m.isMesh && m.material === Pantry.sheetMaterial) shapes.push(m.geometry.clone().applyMatrix4(m.matrixWorld));
    });
    const mesh = new T.Mesh(join(shapes), Pantry.sheetMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /* Blocks light without being seen, so the inside of a cabinet is shaded like a real one */
  const unseen = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  function shade(w, h, d, x, y, z) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), unseen);
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  let oak;
  function oakMaterial() {
    if (oak) return oak;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const spot = Pantry.spots.wood, sheet = Pantry.sheetTexture.image, k = Pantry.sheetScale;
    c.getContext("2d").drawImage(sheet, spot.x * k, spot.y * k, spot.w * k, spot.h * k, 0, 0, 1024, 256);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
    oak = Pantry.skin(new T.MeshStandardMaterial({ map, roughness: 0.6, envMapIntensity: 0.4 }), { key: "wood" });
    return oak;
  }

  /* An oak board with the grain running along it. The front edge sits on z = 0. */
  function boardShape(w, thick, deep, S, seed = 0) {
    const g = new T.BoxGeometry(w, thick, deep);
    const uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / (S * 40), (Math.abs(n.getY(k)) > 0.5 ? p.getZ(k) : p.getY(k) + seed * 37) / (S * 10));
    return g;
  }
  function board(w, thick, deep, S, seed) {
    const m = new T.Mesh(boardShape(w, thick, deep, S, seed), oakMaterial());
    m.position.set(w / 2, -thick / 2, -deep / 2);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  /* The front of a cabinet: one board with openings cut out of it. Pass a paint color, or nothing for oak. */
  function face(w, h, holes, thick, S, paint) {
    const at = (x, y) => new T.Vector2(x, y);
    const shape = new T.Shape([at(0, 0), at(w, 0), at(w, h), at(0, h)]);
    holes.forEach((r) => shape.holes.push(new T.Path([at(r.x, r.y), at(r.x, r.y + r.h), at(r.x + r.w, r.y + r.h), at(r.x + r.w, r.y)])));
    const g = new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / (S * 40), (p.getY(k) + p.getZ(k)) / (S * 10));
    const m = new T.Mesh(g, paint == null ? oakMaterial() : Pantry.skin(new T.MeshStandardMaterial({ color: paint, roughness: 0.62, envMapIntensity: 0.55 }), { key: "paint" }));
    m.position.z = -thick;
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  /* Drawer fronts with bar handles, for the space under a shelf. Rows and columns of w by h. */
  function drawers(w, h, S, columns, rows, color) {
    const g = new T.Group();
    const paint = Pantry.skin(new T.MeshStandardMaterial({ color, roughness: 0.7, envMapIntensity: 0.5 }), { key: "paint" });
    const steel = Pantry.skin(new T.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.35, metalness: 0.2 }), { key: "paint" });
    const back = new T.Mesh(new T.PlaneGeometry(w + 80, h - 2), new T.MeshBasicMaterial({ color: 0x0f3a2c }));
    back.position.set(w / 2, h / 2, -16);
    g.add(back);
    const cw = w / columns, ch = h / rows, long = Math.min(cw * 0.34, 5.4 * S);
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      const front = new T.Mesh(new T.RoundedBoxGeometry(cw - 5, ch - 4, 14, 3, 5), paint);
      front.position.set(cw * (c + 0.5), ch * (r + 0.5) - 2, -7);
      const bar = new T.Mesh(new T.CapsuleGeometry(0.2 * S, long, 6, 14), steel);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(cw * (c + 0.5), ch * (r + (rows > 1 || ch > 110 ? 0.64 : 0.5)), 0.95 * S);
      const posts = [-1, 1].map((s) => {
        const post = new T.Mesh(new T.CylinderGeometry(0.15 * S, 0.15 * S, S, 12), steel);
        post.rotation.x = Math.PI / 2;
        post.position.set(bar.position.x + s * long * 0.42, bar.position.y, 0.45 * S);
        return post;
      });
      [front, bar, ...posts].forEach((m) => (m.castShadow = m.receiveShadow = true));
      g.add(front, bar, ...posts);
    }
    return g;
  }

  /* Sun through a kitchen window. You never see the bars, only their shadows across the room.
     x and y are where the middle of the window falls on the back wall. */
  function sunlight(stage, x, y, z, pane, bar) {
    const g = new T.Group(), far = 6000;
    const at = (dx, dy, w, h) => {
      const m = shade(w, h, bar, x + dx, y + dy, z);
      m.position.addScaledVector(stage.keyFrom, 640);
      g.add(m);
    };
    [-0.5, 0.5, 1.5].forEach((i) => at(i * pane, 0, bar, far));
    [-0.62, 0.62].forEach((i) => at(0, i * pane, far, bar));
    return g;
  }

  /* The inside of a cabinet, w by h, measured from its bottom left front corner */
  function room(w, h, deep, paint, options = {}) {
    const g = new T.Group();
    const wall = Pantry.wallMaterial(new T.Color(paint), new T.Vector3(w, h, deep), { board: options.board });
    const planes = [];
    const side = (sw, sh, x, y, z, rx, ry) => {
      const plane = new T.PlaneGeometry(sw, sh);
      plane.rotateX(rx);
      plane.rotateY(ry);
      plane.translate(x, y, z);
      planes.push(plane);
    };
    side(w, h, w / 2, h / 2, -deep, 0, 0);
    side(deep, h, 0, h / 2, -deep / 2, 0, Math.PI / 2);
    side(deep, h, w, h / 2, -deep / 2, 0, -Math.PI / 2);
    side(w, deep, w / 2, h, -deep / 2, Math.PI / 2, 0);
    if (options.floor) side(w, deep, w / 2, 0, -deep / 2, -Math.PI / 2, 0);
    const box = new T.Mesh(join(planes), wall);
    box.receiveShadow = true;
    g.add(box);
    if (options.shade !== false) {
      g.add(shade(w + deep * 2, 8, deep, w / 2, h + 5, -deep / 2 - deep * 0.12));
      g.add(shade(8, h, deep, -5, h / 2, -deep / 2 - deep * 0.12));
    }
    return g;
  }

  /* The potato watches you, and blinks. x and y run from -1 to 1. */
  function gaze(potato, x, y, now) {
    const { eyes } = potato.userData, shut = now % 4300 < 130 || (now + 900) % 9700 < 130;
    eyes.children.forEach((c, i) => i % 2 && c.position.set((i === 1 ? -0.42 : 0.42) + clamp(x, -1, 1) * 0.13, 1.62 + clamp(y, -1, 1) * 0.12, 1.33));
    eyes.scale.y = shut ? 0.08 : 1;
    eyes.position.y = shut ? 1.49 : 0;
  }

  /* ---------------------------------------------------------------------- */

  class Bay {
    constructor(stage, el, options = {}) {
      this.stage = stage;
      this.el = el;
      this.options = options;
      this.group = new T.Group();
      this.strips = [];
      this.items = [];
      this.words = el.querySelector("[data-wall]");
    }

    /* Move with the page. Build again only when the size changes. With wait, that's put off: returns true if it's needed. */
    place(r, wait) {
      const same = Math.abs((this.w || 0) - r.w) < 0.5 && Math.abs((this.h || 0) - r.h) < 0.5;
      if (wait && !same && this.h > 2 && r.h > 2) {
        Object.assign(this, { x: r.x, y: r.y + r.h - this.h });
        this.group.position.set(r.x, -(r.y + r.h), 0);
        return true;
      }
      Object.assign(this, r);
      this.group.position.set(r.x, -(r.y + r.h), 0);
      if (same || r.w < 2 || r.h < 2) return;
      this.empty();
      this.build();
    }

    empty() {
      if (this.inside) {
        this.group.remove(this.inside);
        this.inside.traverse((o) => o.geometry && !o.geometry.userData.shared && o.geometry.dispose());
      }
      this.inside = new T.Group();
      this.group.add(this.inside);
      this.strips.length = 0;
      this.items = [];
    }

    build() {
      const d = this.el.dataset;
      const inches = parseFloat(this.w < 420 && d.inchesSmall ? d.inchesSmall : d.inches) || 11;
      const S = (this.S = this.h / inches);
      const thick = (this.thick = Math.max(8, Math.round(S * 0.7)));
      const deep = (this.D = Math.min(S * (parseFloat(d.deep) || 13), 460));
      const wide = this.w / S;
      const cabinet = room(this.w, this.h - thick, deep, PAINT[d.bay] || PAINT.pine, { board: (parseFloat(d.board) || 0) * S, shade: false });
      cabinet.position.y = thick;
      if (d.sun) this.inside.add(sunlight(this.stage, this.w * d.sun, this.h * 0.56, -deep, 9 * S, 0.42 * S));
      this.measureWall();
      const shelf = board(this.w, thick, deep, S, this.stage.sets.length);
      shelf.position.y += thick;
      this.inside.add(cabinet, shelf);

      let stand = thick;
      if (d.strip !== "none") {
        const liner = (this.liner = Pantry.liner(wide - Math.min(1.6, wide * 0.05), Math.min(13, deep / S - 0.4)));
        liner.scale.setScalar(S);
        liner.position.set(this.w / 2, thick, 0.02 * S);
        liner.strip.set(d.strip || "green");
        liner.strip.power = 0.8;
        liner.strip.update();
        this.inside.add(liner);
        this.strips.push(liner.strip);
        stand += 0.9 * S;
      }
      this.stand = stand;
      this.el.style.setProperty("--stand", stand.toFixed(1) + "px");
      const small = this.w < 760;
      this.stock(small && d.stockSmall ? d.stockSmall : d.stock, parseFloat(small && d.fromSmall ? d.fromSmall : d.from) || 0, parseFloat(small && d.toSmall ? d.toSmall : d.to) || 1, stand);
    }

    /* Spread groceries along the shelf. Those that don't fit are left out, from the end. */
    stock(list, from, to, stand) {
      if (!list) return;
      const S = this.S, room = (to - from) * (this.w / S) - 1.8;
      let names = list.trim().split(/\s+/);
      const level = parseFloat(this.el.dataset.level);
      const get = (n) => (n[0] === "+" ? Pantry.piece(n.slice(1)) : Pantry.make(n, level && n.startsWith("jar") ? { level } : undefined));
      const size = (n) => get(n).userData.size;
      const sum = () => names.reduce((n, name) => n + size(name).w + 0.35, 0);
      while (names.length > 1 && sum() > room) names.pop();
      const gap = names.length > 1 ? Math.min(2.4, (room - sum()) / (names.length - 1)) : 0;
      const total = sum() - 0.35 + gap * (names.length - 1);
      let x = from * (this.w / S) + 0.9 + (room - total) / 2;
      names.forEach((name, i) => {
        const object = get(name), s = object.userData.size;
        object.scale.setScalar(S);
        const spot = { x: (x + s.w / 2) * S, y: stand, z: Math.max(-5.2, -this.D / S / 2) * S };
        object.position.set(spot.x, spot.y, spot.z);
        object.rotation.y = name[0] === "+" ? -0.32 : this.facing(s, spot.x, spot.z);
        this.inside.add(object);
        this.items.push({ name, object, spot, hop: 0, index: i });
        x += s.w + 0.35 + gap;
      });
    }

    /* Keep some HTML stuck to the back wall, so it shifts with the room when you move */
    hang(el) {
      const { eye } = this.stage, k = 1 - Pantry.DISTANCE / (Pantry.DISTANCE + this.D);
      const x = eye.x * k, y = -eye.y * k;
      if (Math.abs(x - (el.hangX || 0)) + Math.abs(y - (el.hangY || 0)) < 0.05) return;
      el.hangX = x;
      el.hangY = y;
      el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    }

    /* Where something drawn at a point on the screen has to stand, z behind the page. For when the cabinet
       is in the middle of the screen; as you scroll it shifts, like a real room would. */
    behind(sx, sy, z) {
      const k = (Pantry.DISTANCE - z) / Pantry.DISTANCE;
      return { x: this.w / 2 + (sx - this.w / 2) * k, y: this.h / 2 - (sy - this.h / 2) * k };
    }

    /* Tells the CSS where the back wall's top left corner shows up */
    measureWall(deep = this.D) {
      const k = Pantry.DISTANCE / (Pantry.DISTANCE + deep);
      this.el.style.setProperty("--wall-x", Math.round((this.w / 2) * (1 - k)) + "px");
      this.el.style.setProperty("--wall-y", Math.round((this.h / 2) * (1 - k)) + "px");
    }

    /* Round jars and cans turn a little, so their labels face you wherever they stand */
    facing(size, x, z) {
      return size.round ? Math.atan2(this.stage.width / 2 - this.x - x, Pantry.DISTANCE - z) : 0;
    }

    /* Any potato on the shelf keeps an eye on the pointer */
    watch(it) {
      const { eye, width, top, view } = this.stage;
      const x = (eye.x / 150 + 0.5) * width - this.x - it.spot.x;
      const y = (0.5 - eye.y / 90) * view - (this.y + this.h - it.spot.y - top - Pantry.SPILL);
      gaze(it.object, x / 260, -y / 220, 1000);
    }

    tick(dt) {
      let live = false;
      if (this.words) this.hang(this.words);
      for (const it of this.items) {
        if (it.name === "potato") this.watch(it);
        if (it.hop <= 0) continue;
        it.hop = Math.max(0, it.hop - dt * 1.9);
        const up = Math.abs(Math.sin(it.hop * Math.PI * 2)) * it.hop;
        it.object.position.y = it.spot.y + up * 0.8 * this.S;
        it.object.rotation.z = Math.sin(it.hop * 22) * it.hop * 0.09;
        live = true;
      }
      return live;
    }

    /* The grocery under the pointer, treating each one as a simple box */
    under(e, items = this.items) {
      const { camera, canvas } = this.stage;
      const box = canvas.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
      const local = ray.ray.clone(), shape = new T.Box3(), hit = new T.Vector3(), inverse = new T.Matrix4();
      let best = null, near = Infinity;
      for (const it of items) {
        if (!it.object.visible) continue;
        const { w, h, d } = it.object.userData.size;
        it.object.updateWorldMatrix(true, false);
        local.copy(ray.ray).applyMatrix4(inverse.copy(it.object.matrixWorld).invert());
        shape.min.set(-w / 2, 0, -d / 2);
        shape.max.set(w / 2, h, d / 2);
        if (!local.intersectBox(shape, hit)) continue;
        const far = hit.applyMatrix4(it.object.matrixWorld).distanceTo(camera.position);
        if (far < near) { near = far; best = it; }
      }
      return best;
    }

    /* Groceries hop when you touch them */
    lively() {
      this.el.addEventListener("pointermove", (e) => {
        const it = this.under(e);
        if (it && it !== this.over) { it.hop = 1; this.stage.wake(); }
        this.over = it;
      });
      this.el.addEventListener("pointerdown", (e) => {
        const it = this.under(e);
        if (it) { it.hop = 1; this.stage.wake(); }
      });
      return this;
    }

    /* Where a point inside the cabinet shows up on the page, in the element's own pixels */
    project(x, y, z) {
      const eye = this.stage.camera.position;
      const px = this.x + x, py = -(this.y + this.h) + y, k = Pantry.DISTANCE / (Pantry.DISTANCE - z);
      return { x: eye.x + (px - eye.x) * k - this.x, y: -(eye.y + (py - eye.y) * k) - this.y, k };
    }
  }

  Object.assign(Pantry, { Bay, room, drawers, sunlight, face, gaze, join, fuse, boardShape, board, oakMaterial, PAINT, clamp });
})();
