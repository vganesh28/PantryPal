/* The film camera. Each frame is the average of many renders: the lens, the shutter, the sun and the sky
   all move a little between them, which gives real focus blur, motion blur, soft shadows and shaded corners. */
(function () {
  "use strict";
  const T = THREE, P = Pantry;
  /* Evenly spread samples: every lens, sun and sky position is used once, in a shuffled order */
  const GOLD = Math.PI * (3 - Math.sqrt(5)), order = (i, N, m, c) => (i * m + c) % N;
  const quad = new T.PlaneGeometry(2, 2), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const pass = (frag, uniforms, more = {}) => {
    const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: "varying vec2 vUv;\n" + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });
    const scene = new T.Scene(); const mesh = new T.Mesh(quad, mat); mesh.frustumCulled = false; scene.add(mesh); return { mat, scene, u: uniforms };
  };

  class FilmCamera {
    constructor(w, h) {
      this.w = w; this.h = h;
      const canvas = (this.canvas = document.createElement("canvas"));
      const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }));
      r.setPixelRatio(1); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.setClearColor(0x000000, 1);
      document.body.append(canvas);
      const rt = (w, h, type, depth) => new T.WebGLRenderTarget(w, h, { type, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: depth });
      this.one = rt(w, h, T.HalfFloatType, true); this.sum = rt(w, h, T.FloatType, false);
      r.extensions.get("EXT_float_blend"); r.extensions.get("OES_texture_float_linear");
      this.add = pass("uniform sampler2D a; uniform float k; void main() { vec4 c = texture2D(a, vUv); gl_FragColor = vec4(min(c.rgb, vec3(7.0)) * k, 1.0); }", { a: { value: null }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
      this.mips = Array.from({ length: 6 }, (_, i) => rt(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), T.HalfFloatType, false));
      this.ups = this.mips.map((m) => rt(m.width, m.height, T.HalfFloatType, false));
      this.down = pass(`uniform sampler2D a; uniform vec2 px; uniform float first; void main() { vec3 c = vec3(0.0); float n = 0.0;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float w = exp(-float(x * x + y * y) * 0.32); vec3 s = max(texture2D(a, vUv + vec2(x, y) * px).rgb, 0.0); if (first > 0.5) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(0.85, 2.0, l); } c += s * w; n += w; } gl_FragColor = vec4(c / n, 1.0); }`, { a: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
      this.up = pass(`uniform sampler2D a, b; uniform vec2 px; void main() { vec3 c = vec3(0.0); float n = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = exp(-float(x * x + y * y) * 0.5); c += texture2D(b, vUv + vec2(x, y) * px).rgb * w; n += w; } gl_FragColor = vec4(texture2D(a, vUv).rgb + c / n * 0.86, 1.0); }`, { a: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
      this.finish = pass(`uniform sampler2D a, b, words; uniform float bloom, expo, seed, black, vig; uniform vec2 size;
        vec3 neutral(vec3 color) { const float S = 0.8 - 0.04, D = 0.15; float x = min(color.r, min(color.g, color.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= o; float p = max(color.r, max(color.g, color.b)); if (p < S) return color; float d = 1.0 - S; float q = 1.0 - d * d / (p + d - S); color *= q / p; float g = 1.0 - 1.0 / (D * (p - q) + 1.0); return mix(color, vec3(q), g); }
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() { vec3 c = max(texture2D(a, vUv).rgb, 0.0) + texture2D(b, vUv).rgb * bloom; vec2 q = (vUv - 0.5) * vec2(1.0, size.y / size.x); c *= expo * mix(1.0, 1.0 - vig, smoothstep(0.24, 0.62, length(q))); c = neutral(c);
          c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c += (hash(gl_FragCoord.xy + seed * 61.7) + hash(gl_FragCoord.yx * 1.37 + seed * 17.3) - 1.0) * 0.011; c *= 1.0 - black;
          vec4 t = texture2D(words, vUv); c = c * (1.0 - t.a) + t.rgb; gl_FragColor = vec4(c, 1.0); }`,
        { a: { value: null }, b: { value: null }, words: { value: null }, bloom: { value: 0.1 }, expo: { value: 1 }, seed: { value: 0 }, black: { value: 0 }, vig: { value: 0.22 }, size: { value: new T.Vector2(w, h) } });
      const wc = (this.wordCanvas = document.createElement("canvas")); wc.width = w; wc.height = h; this.words = new T.CanvasTexture(wc); this.words.premultiplyAlpha = true; this.words.generateMipmaps = false; this.words.minFilter = T.LinearFilter;
      this.lens = new T.PerspectiveCamera(30, w / h, 1, 600);
    }

    /* shot: { eye, at, fov, focus, lens (radius, inches), roll }. world: sun, sky and torch settings. */
    async frame(t, look, N, shutter) {
      const { renderer: r, lens, w, h } = this;
      r.setRenderTarget(this.sum); r.setClearColor(0x000000, 0); r.clear(); r.setClearColor(0x000000, 1);
      let s0;
      for (let i = 0; i < N; i++) {
        const ts = t + shutter * ((i + 0.5) / N), s = look(ts, i === 0); if (!s0) s0 = s;
        const kl = order(i, N, 13, 5), ks = order(i, N, 7, 3), kd = order(i, N, 19, 11), R = Math.sqrt((kl + 0.5) / N), a = kl * GOLD;
        this.aim(s, Math.cos(a) * R * s.lens, Math.sin(a) * R * s.lens, ((i * 0.7548776662) % 1) - 0.5, ((i * 0.5698402910) % 1) - 0.5);
        this.light(s, (ks + 0.5) / N, (ks * GOLD) / (Math.PI * 2) % 1, (kd + 0.5) / N, (kd * 0.618033988749895) % 1);
        r.setRenderTarget(this.one); r.render(s.scene, lens);
        this.add.u.a.value = this.one.texture; this.add.u.k.value = 1 / N; r.autoClear = false; r.setRenderTarget(this.sum); r.render(this.add.scene, flat); r.autoClear = true;
        if (i % 16 === 15) r.getContext().flush();
      }
      let from = this.sum;
      this.mips.forEach((m, i) => { this.down.u.a.value = from.texture; this.down.u.px.value.set(1 / from.width, 1 / from.height); this.down.u.first.value = i ? 0 : 1; r.setRenderTarget(m); r.render(this.down.scene, flat); from = m; });
      let top = this.mips[this.mips.length - 1];
      for (let i = this.mips.length - 2; i >= 0; i--) { this.up.u.a.value = this.mips[i].texture; this.up.u.b.value = top.texture; this.up.u.px.value.set(1 / top.width, 1 / top.height); r.setRenderTarget(this.ups[i]); r.render(this.up.scene, flat); top = this.ups[i]; }
      const g = this.wordCanvas.getContext("2d"); g.clearRect(0, 0, w, h); if (s0.write) s0.write(g, w, h); this.words.needsUpdate = true;
      const u = this.finish.u; u.a.value = this.sum.texture; u.b.value = top.texture; u.words.value = this.words; u.bloom.value = s0.bloom; u.expo.value = s0.expo; u.black.value = s0.black || 0; u.seed.value = Math.round(t * 30) % 97;
      r.setRenderTarget(null); r.render(this.finish.scene, flat);
    }

    aim(s, lx, ly, px, py) {
      const { lens, w, h } = this, fwd = new T.Vector3().subVectors(s.at, s.eye), dist = s.focus || fwd.length();
      lens.up.set(Math.sin(s.roll || 0), Math.cos(s.roll || 0), 0); lens.position.copy(s.eye); lens.lookAt(s.at); lens.updateMatrixWorld(true);
      const near = 1.5, far = 500, half = Math.tan((s.fov * Math.PI) / 360) * near, wide = half * (w / h);
      const right = new T.Vector3().setFromMatrixColumn(lens.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(lens.matrixWorld, 1);
      lens.position.addScaledVector(right, lx).addScaledVector(up, ly); lens.updateMatrixWorld(true);
      const sx = (-lx * near) / dist + (px / w) * 2 * wide, sy = (-ly * near) / dist + (py / h) * 2 * half;
      lens.projectionMatrix.makePerspective(-wide + sx, wide + sx, half + sy, -half + sy, near, far); lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert(); lens.updateMatrixWorld(true);
      lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
    }

    light(s, a, b, c, d) {
      const { sun, dome, torch } = s.rig, L = s.light, box = s.box;
      const place = (light, dir, reach) => { light.target.position.copy(box.at); light.position.copy(box.at).addScaledVector(dir, 140); light.target.updateMatrixWorld(); light.updateMatrixWorld(); const k = light.shadow.camera; if (k.right !== reach) { k.left = k.bottom = -reach; k.right = k.top = reach; k.near = 1; k.far = 320; k.updateProjectionMatrix(); } };
      const dir = L.sunFrom.clone().normalize(), u = new T.Vector3(0, 1, 0).cross(dir).normalize(), v = dir.clone().cross(u), q = Math.sqrt(a) * L.sunSize, k = b * Math.PI * 2;
      place(sun, dir.addScaledVector(u, Math.cos(k) * q).addScaledVector(v, Math.sin(k) * q).normalize(), box.r); sun.color.copy(L.sunColor); sun.intensity = L.sun; sun.shadow.autoUpdate = L.sun > 0.001;
      /* the sky: light from anywhere in front of and above the shelves */
      const y = -0.12 + 1.02 * c, ang = (d - 0.5) * Math.PI * 1.06, rr = Math.sqrt(Math.max(0, 1 - y * y));
      place(dome, new T.Vector3(Math.sin(ang) * rr, y, Math.cos(ang) * rr + 0.12).normalize(), box.r); dome.color.setRGB(1, 1, 1).lerp(L.skyColor, 0.75); dome.intensity = L.sky; dome.shadow.autoUpdate = L.sky > 0.0005;
      s.scene.environmentIntensity = L.env; P.glassLight.value = L.glass;
      torch.intensity = L.torch || 0; torch.shadow.autoUpdate = torch.intensity > 0.001;
      if (torch.intensity) { const o = L.torchFrom; torch.position.set(o.x + (a - 0.5) * 1.1, o.y + (b - 0.5) * 1.1, o.z); torch.target.position.copy(L.torchAt); torch.angle = L.torchWide; torch.updateMatrixWorld(); torch.target.updateMatrixWorld(); }
      let n = 0; for (const strip of s.strips) { if (n >= P.STRIPS || strip.power <= 0.003) continue; strip.write(P.shared.uStripAt.value[n], P.shared.uStripGlow.value[n]); n++; } P.shared.uStripCount.value = n;
    }
  }

  /* The same kind of lamps in every set, so shaders are only built once */
  FilmCamera.rig = (scene, map) => {
    const sun = new T.DirectionalLight(0xffffff, 1), dome = new T.DirectionalLight(0xffffff, 1), torch = new T.SpotLight(0xffe9c4, 0, 0, 0.17, 0.35, 0);
    [sun, dome].forEach((l, i) => { l.castShadow = true; l.shadow.mapSize.set(i ? 2048 : 4096, i ? 2048 : 4096); l.shadow.bias = -0.0006; l.shadow.normalBias = i ? 0.07 : 0.04; l.shadow.radius = i ? 2.4 : 4; });
    torch.map = map; torch.castShadow = true; torch.shadow.mapSize.set(2048, 2048); torch.shadow.camera.near = 8; torch.shadow.camera.far = 160; torch.shadow.bias = -0.001; torch.shadow.normalBias = 0.04;
    scene.add(sun, sun.target, dome, dome.target, torch, torch.target); return { sun, dome, torch };
  };
  window.FilmCamera = FilmCamera;
})();
