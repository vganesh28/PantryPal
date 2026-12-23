/* The stage
   The page is a window into a real 3D pantry. One canvas sits behind the page and scrolls with it.
   The camera is your eye, straight in front of the screen, so the front of every cabinet lines up
   with its HTML box to the pixel while everything inside has true depth.

   Units: one 3D unit is one CSS pixel. x runs right, y runs up (so page positions are negative),
   and the page itself is the plane z = 0. */

(function () {
  "use strict";

  const Pantry = (window.Pantry = window.Pantry || {});
  const T = window.THREE;
  if (!T) return;

  const DISTANCE = 1500; // how far the eye is from the page
  const SPILL = 120; // extra canvas above and below the screen, so fast scrolling never shows an edge
  const STRIPS = 10; // most light strips that can light a scene at once

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;

  /* ---------------------------------------------------------------------- */
  /* Shared lighting: light strips and corner shading, added to every material */

  const shared = {
    uStripAt: { value: Array.from({ length: STRIPS }, () => new T.Vector4()) }, // x from, x to, y, z
    uStripGlow: { value: Array.from({ length: STRIPS }, () => new T.Vector4()) }, // color, reach
    uStripCount: { value: 0 }
  };

  const STRIP_HEAD = `
    uniform vec4 uStripAt[${STRIPS}];
    uniform vec4 uStripGlow[${STRIPS}];
    uniform int uStripCount;
    varying vec3 vPlace;`;

  const STRIP_LIGHT = `
    for (int i = 0; i < ${STRIPS}; i++) {
      if (i >= uStripCount) break;
      vec4 at = uStripAt[i];
      vec3 to = vec3(clamp(vPlace.x, at.x, at.y), at.z, at.w) - vPlace;
      float far2 = dot(to, to);
      float reach = uStripGlow[i].w;
      float facing = max(dot(inverseTransformDirection(normal, viewMatrix), to / sqrt(far2 + 0.001)) * 0.62 + 0.38, 0.0);
      float fall = 1.0 / (1.0 + far2 / (reach * reach) * 9.0);
      reflectedLight.directDiffuse += diffuseColor.rgb * uStripGlow[i].rgb * facing * fall * smoothstep(0.004, 0.09, dot(diffuseColor.rgb, vec3(0.3333)));
    }`;

  /* The camera never turns, so view-space normals are world normals */
  function skin(material, extra = {}) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared, extra.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vPlace;\n${extra.vertexHead || ""}`)
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          #ifdef USE_INSTANCING
            vPlace = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif
          ${extra.vertex || ""}`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${STRIP_HEAD}\n${extra.head || ""}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${extra.rough || ""}`)
        .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${extra.metal || ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${extra.bump || ""}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${STRIP_LIGHT}\n${extra.light || ""}`);
      if (extra.finish) shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", extra.finish);
    };
    material.customProgramCacheKey = () => "pantry-" + (extra.key || "plain");
    return material;
  }

  /* Walls of a cabinet: painted wood that gets darker toward its corners, like the inside of a real box */
  function wallMaterial(color, box, options = {}) {
    const board = options.board || 0; // width of each plank, 0 for a flat wall
    const pale = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b > 0.2; // dark words sit on these, so their corners stay lighter
    const material = new T.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, envMapIntensity: 0.5, map: options.map || null });
    return skin(material, {
      key: "wall",
      uniforms: { uBox: { value: box }, uBoard: { value: board }, uCorner: { value: pale ? 0.26 : 0.5 } },
      vertexHead: "varying vec3 vInBox;",
      vertex: "vInBox = position;",
      head: `uniform vec3 uBox; uniform float uBoard; uniform float uCorner; varying vec3 vInBox;
        float corner(float away, float soft) { return 1.0 - uCorner * exp(-max(away, 0.0) / soft); }`,
      bump: `
        float groove = 0.0; vec3 nW = inverseTransformDirection(normal, viewMatrix);
        if (uBoard > 0.0 && abs(nW.y) < 0.5) {
          float along = abs(nW.z) > 0.5 ? vInBox.x : -vInBox.z;
          float at = (fract(along / uBoard + 0.5) - 0.5) * uBoard; // distance from the nearest groove
          float wide = max(uBoard * 0.05, fwidth(along) * 0.9);
          groove = exp(-at * at / (wide * wide));
          float tip = -at / wide * groove * 1.1 * min(1.0, uBoard * 0.05 / fwidth(along));
          nW = normalize(nW + (abs(nW.z) > 0.5 ? vec3(tip, 0.0, 0.0) : vec3(0.0, 0.0, -tip))); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`,
      light: `
        vec3 inBox = vec3(vInBox.x, vInBox.y, -vInBox.z);
        float soft = uBox.z * 0.2;
        float shade = 1.0;
        vec3 flat_ = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
        if (abs(flat_.x) < 0.5) shade *= corner(inBox.x, soft) * corner(uBox.x - inBox.x, soft);
        if (abs(flat_.y) < 0.5) shade *= corner(inBox.y, soft) * corner(uBox.y - inBox.y, soft * 1.5);
        if (abs(flat_.z) < 0.5) shade *= corner(uBox.z - inBox.z, soft) * mix(1.0 - uCorner * 0.4, 1.0, smoothstep(uBox.z, 0.0, inBox.z));
        if (flat_.y < -0.5) shade *= 1.6 - uCorner * 1.2; // the shelf below throws light back up at a pale ceiling
        shade *= 1.0 - groove * 0.42;
        reflectedLight.indirectDiffuse *= shade * mix(vec3(1.0), diffuseColor.rgb * 1.7 + 0.1, 0.35);
        reflectedLight.directDiffuse *= mix(shade, 1.0, 0.35);`
    });
  }

  /* ---------------------------------------------------------------------- */

  class Stage {
    constructor(holder, context) {
      this.holder = holder;
      this.canvas = context.canvas;
      this.canvas.className = "stage-canvas";
      this.canvas.setAttribute("aria-hidden", "true");
      holder.append(this.canvas);

      const renderer = new T.WebGLRenderer({ canvas: this.canvas, context });
      renderer.debug.checkShaderErrors = false; // ready() checks them all at once, without holding up the page
      renderer.capabilities.getMaxAnisotropy(); // asking later would mean waiting for the graphics card to finish its work first
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = T.NeutralToneMapping;
      renderer.toneMappingExposure = 1;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer = renderer;

      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera();
      this.camera.matrixAutoUpdate = true;
      this.eye = { x: 0, y: 0, toX: 0, toY: 0 };
      this.sets = [];
      this.dirty = true;
      this.quality = 1;
      this.slow = 0;

      this.lights();
      this.makeTorch();
      this.light(1);
      this.measure();

      addEventListener("resize", () => this.measure());
      addEventListener("scroll", () => this.wake(), { passive: true });
      new ResizeObserver(() => this.measure()).observe(document.body);
      if (!reduced.matches && matchMedia("(hover: hover)").matches) {
        addEventListener("pointermove", (e) => {
          this.eye.toX = (e.clientX / innerWidth - 0.5) * 150;
          this.eye.toY = -(e.clientY / innerHeight - 0.5) * 90;
          this.wake();
        }, { passive: true });
      }
      document.addEventListener("visibilitychange", () => this.wake());
      this.frame = this.frame.bind(this);
      requestAnimationFrame(this.frame);
    }

    /* Soft reflections of a window and two lamps */
    async reflections() {
      const { scene, renderer } = this;
      const room = new T.Scene();
      room.background = new T.Color(0.32, 0.33, 0.34);
      const panel = (w, h, x, y, z, power) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(power, power, power), side: T.DoubleSide }));
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        room.add(m);
      };
      panel(5, 13, -13, 5, 6, 7);
      panel(2.4, 12, 13, 5, 5, 5);
      panel(14, 9, 0, 15, 2, 3.4);
      panel(18, 6, 0, 3, 18, 1.1);
      const maker = new T.PMREMGenerator(renderer);

      /* Its shaders first, in the background, so the page doesn't have to wait for them */
      maker._setSize(256);
      const target = maker._allocateTargets(), square = new T.PlaneGeometry(1, 1), probe = new T.Group();
      [T.BackSide, T.DoubleSide].forEach((side) => probe.add(new T.Mesh(square, new T.MeshBasicMaterial({ side }))));
      probe.add(new T.Mesh(square, maker._blurMaterial));
      renderer.setRenderTarget(target);
      const built = renderer.compileAsync(probe, new T.OrthographicCamera());
      renderer.setRenderTarget(null);
      await built;

      scene.environment = maker.fromScene(room, 0.02, 0.1, 100).texture;
      target.dispose();
      maker.dispose();
    }

    lights() {
      const { scene } = this;
      this.sky = new T.HemisphereLight(0xffffff, 0xd9e6df, 1.15);
      this.key = new T.DirectionalLight(0xfff4e2, 2.5);
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(2048, 2048);
      this.key.shadow.bias = -0.0008;
      this.key.shadow.normalBias = 1.2;
      this.key.shadow.radius = 5;
      scene.add(this.sky, this.key, this.key.target);
      this.keyFrom = new T.Vector3(-0.42, 0.86, 1.15).normalize();
    }

    /* How bright the room is: 1 is a sunny kitchen, 0 is pitch dark. glow adds soft reflections from lit signs. */
    light(day, glow = 0) {
      this.sun = day;
      this.glow = glow;
      this.relight();
    }

    /* The nights that pass in the story, on top of whatever the switch says */
    dusk(dark) {
      this.dim = dark;
      this.relight();
    }

    relight() {
      const { glow } = this, day = (this.day = this.sun * (1 - (this.dim || 0)));
      this.sky.intensity = mix(0.004, 0.8, day);
      this.key.intensity = mix(0, 1.75, day);
      this.key.shadow.autoUpdate = day > 0.01;
      this.scene.environmentIntensity = mix(0.007, 0.95, Math.max(day, glow));
      if (Pantry.glassLight) Pantry.glassLight.value = Math.max(day, 0.02);
      this.dirty = true;
    }

    /* A flashlight for when the lights are out. It's held a little below your eyes, so shadows fall up and away. */
    makeTorch() {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const g = c.getContext("2d");
      const beam = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      [[0, 1], [0.16, 0.96], [0.3, 0.7], [0.42, 0.52], [0.5, 0.6], [0.56, 0.44], [0.76, 0.2], [0.93, 0.05], [1, 0]].forEach(([at, v]) =>
        beam.addColorStop(at, `rgb(${v * 255},${v * 250},${v * 236})`));
      g.fillStyle = beam;
      g.fillRect(0, 0, 256, 256);
      const torch = new T.SpotLight(0xffe9c4, 0, 0, 0.17, 0.35, 0);
      torch.map = new T.CanvasTexture(c);
      torch.castShadow = true;
      torch.shadow.mapSize.set(1024, 1024);
      torch.shadow.camera.near = 300;
      torch.shadow.camera.far = 2600;
      torch.shadow.bias = -0.002;
      torch.shadow.normalBias = 1;
      torch.shadow.autoUpdate = false;
      this.torch = torch;
      this.beam = { x: 0, y: 0 };
      this.scene.add(torch, torch.target);
    }

    /* Point the flashlight at a spot on the page. deep is how far behind the page it should focus. */
    shine(power, x, y, spread, deep) {
      const { torch, camera } = this;
      torch.intensity = power * 17;
      torch.shadow.autoUpdate = power > 0.01;
      if (power <= 0.01) return;
      this.beam.x = x;
      this.beam.y = y;
      const target = torch.target.position.set(x, -y, 0);
      target.sub(camera.position).multiplyScalar((DISTANCE + deep) / DISTANCE).add(camera.position);
      torch.position.set(mix(this.width / 2, x, 0.35) + 230, mix(camera.position.y, -y, 0.3) - 210, 1050);
      torch.angle = Math.atan(spread / 1250);
      torch.target.updateMatrixWorld();
      this.dirty = true;
    }

    /* Find every set again. While someone is still dragging the edge of the window, the sets are only moved;
       they're built again once it stops, or right away with now. */
    measure(now = !this.awake) {
      const width = document.documentElement.clientWidth;
      const ratio = Math.min(devicePixelRatio || 1, width < 700 ? 2 : 1.75) * this.quality;
      /* On phones the address bar slides away while scrolling. Keep the taller size, so nothing flickers. */
      const view = Math.max(innerHeight, matchMedia("(hover: none)").matches ? this.tallest() : 0);
      if (width !== this.width || ratio !== this.ratio || view !== this.view) {
        this.width = width;
        this.ratio = ratio;
        this.view = view;
        this.height = this.view + SPILL * 2;
        this.canvas.style.width = width + "px";
        this.canvas.style.height = this.height + "px";
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(width, this.height, false);
      }
      const page = this.holder.getBoundingClientRect();
      let waiting = false;
      this.sets.forEach((set) => {
        const box = set.el.getBoundingClientRect();
        if (set.place({ x: box.left - page.left, y: box.top - page.top, w: box.width, h: box.height }, !now)) waiting = true;
      });
      clearTimeout(this.later);
      if (waiting) this.later = setTimeout(() => this.measure(true), 140);
      this.wake();
    }

    /* The height of the screen once a phone's address bar is out of the way */
    tallest() {
      const ruler = document.createElement("i");
      ruler.style.cssText = "position:absolute;visibility:hidden;height:100lvh";
      this.holder.append(ruler);
      const tall = ruler.offsetHeight;
      ruler.remove();
      return tall;
    }

    /* A set is one cabinet: { el, group, place(rect), tick(dt, now) }.
       A set with pinned: true belongs to an element that sticks to the screen while the page scrolls.
       If something around it is what sticks, that's its pin. */
    add(set) {
      this.sets.push(set);
      this.scene.add(set.group);
      const page = this.holder.getBoundingClientRect();
      const box = set.el.getBoundingClientRect();
      set.place({ x: box.left - page.left, y: box.top - page.top, w: box.width, h: box.height });
      this.wake();
      return set;
    }

    wake() {
      this.dirty = true;
    }

    /* Building a material's shader takes a moment. The browser can do several at once in the background,
       so this asks for everything in the scene so far, without waiting. */
    warm() {
      const { renderer, scene, camera } = this;
      if (!this.shadowsAsked) { // three.js makes these by itself, one for things with a picture on them and one for the rest
        this.shadowsAsked = true;
        renderer.setRenderTarget(new T.WebGLRenderTarget(1, 1));
        [null, this.torch.map].forEach((map) =>
          renderer.compile(new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.BackSide, map })), camera, scene));
        renderer.setRenderTarget(null);
      }
      renderer.compile(scene, camera);
    }

    /* Resolves once every shader is built. Until then nothing is drawn, and the page stays quick. */
    async ready() {
      const { renderer, scene, camera } = this;
      await renderer.compileAsync(scene, camera);
      const gl = renderer.getContext();
      if (renderer.info.programs.some((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS))) throw new Error("This graphics card can't draw the 3D pantry");
      this.awake = true;
    }

    /* The window: the eye is off to one side of a frame that never moves */
    look() {
      const page = this.holder.getBoundingClientRect();
      const top = -page.top - SPILL;
      const { eye, camera, width, height } = this;
      const x = width / 2 + eye.x;
      const y = -(top + SPILL + this.view / 2) + eye.y;
      const near = DISTANCE * 0.18;
      const k = near / DISTANCE;
      camera.position.set(x, y, DISTANCE);
      camera.near = near;
      camera.far = DISTANCE + 2200;
      camera.projectionMatrix.makePerspective((0 - x) * k, (width - x) * k, (-top - y) * k, (-(top + height) - y) * k, near, camera.far);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld(true);
      this.top = top;

      /* Usually the canvas scrolls with the page. While a pinned set fills the screen, it holds still instead. */
      const hold = this.sets.some((set) => set.holds);
      if (hold !== this.held) {
        this.held = hold;
        this.canvas.style.position = hold ? "fixed" : "";
      }
      const move = hold ? -SPILL : top;
      if (move !== this.moved) {
        this.moved = move;
        this.canvas.style.transform = `translate3d(0, ${move}px, 0)`;
      }

      /* The big soft lamp follows the screen, in whole shadow-map steps so shadows don't shimmer */
      const reach = Math.max(width, height) * 0.62 + 200;
      const s = this.key.shadow.camera;
      if (s.right !== reach) {
        s.left = s.bottom = -reach;
        s.right = s.top = reach;
        s.near = 10;
        s.far = 5200;
        s.updateProjectionMatrix();
      }
      const step = (reach * 2) / this.key.shadow.mapSize.x * 8;
      const cx = Math.round(width / 2 / step) * step;
      const cy = Math.round((-(top + height / 2)) / step) * step;
      this.key.target.position.set(cx, cy, -150);
      this.key.position.copy(this.key.target.position).addScaledVector(this.keyFrom, 2400);
      this.key.target.updateMatrixWorld();
    }

    frame(now) {
      requestAnimationFrame(this.frame);
      const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
      this.last = now;
      if (document.hidden || !this.awake) return;

      const eye = this.eye;
      const ease = 1 - Math.exp(-dt * 7);
      const mx = (eye.toX - eye.x) * ease;
      const my = (eye.toY - eye.y) * ease;
      if (Math.abs(mx) + Math.abs(my) > 0.02) {
        eye.x += mx;
        eye.y += my;
        this.dirty = true;
      }

      /* Pinned sets move with the scroll, so find them again every frame */
      const page = this.holder.getBoundingClientRect();
      for (const set of this.sets) {
        if (!set.pinned) continue;
        const box = set.el.getBoundingClientRect();
        set.y = box.top - page.top;
        set.group.position.y = -(set.y + set.h);
        const pin = set.pin || set.el, held = set.pin ? pin.getBoundingClientRect() : box;
        const track = pin.parentElement.getBoundingClientRect();
        set.holds = held.top > track.top + 0.5 && held.bottom < track.bottom - 0.5;
      }

      this.look();
      const from = this.top;
      const to = this.top + this.height;
      let live = false;
      for (const set of this.sets) {
        const seen = set.w > 1 && set.h > 1 && set.y < to && set.y + set.h > from; // hidden parts of the page have no size
        set.group.visible = seen;
        if (seen !== set.seen) {
          set.seen = seen;
          if (!seen && set.offScreen) set.offScreen(); // whatever it was in the middle of
          this.dirty = true;
        }
        if ((seen || set.busy) && set.tick && set.tick(dt, now)) live = true;
      }
      if (!this.dirty && !live) return;
      this.dirty = false;

      this.collectStrips(from, to);
      this.renderer.render(this.scene, this.camera);
      this.pace(dt);
    }

    /* Only the strips on screen light the scene */
    collectStrips() {
      let n = 0;
      for (const set of this.sets) {
        if (!set.seen || !set.strips) continue;
        for (const strip of set.strips) {
          if (n >= STRIPS || strip.power <= 0.003) continue;
          strip.write(shared.uStripAt.value[n], shared.uStripGlow.value[n]);
          n++;
        }
      }
      shared.uStripCount.value = n;
    }

    /* If this computer can't keep up, draw fewer pixels instead of dropping frames */
    pace(dt) {
      if (dt <= 0) return;
      this.slow = mix(this.slow, dt > 0.026 ? 1 : 0, 0.05);
      if (this.slow > 0.75 && this.quality > 0.55) {
        this.quality = Math.max(0.55, this.quality - 0.15);
        this.slow = 0;
        this.measure();
      }
    }
  }

  Object.assign(Pantry, { shared, STRIPS, Stage, skin, wallMaterial, reduced, clamp, mix, DISTANCE, SPILL });
})();
