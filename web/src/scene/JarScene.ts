import * as T from "three";
import { INK_FRAG, INK_VERT, JAR_FRAG, JAR_VERT, LABEL_FRAG, LABEL_VERT } from "./shaders";

export interface Artwork { src: string; w: number; h: number; spots?: { x: number; y: number; w: number; h: number }[] }
export interface Macro { src: string; box: [number, number, number, number]; word: { x: number; y: number; w: number; h: number }; base: number; xHeight: number; need: number }
export interface Energy { parts: { kJ: number; mm: number; color: string }[]; claimed: number; at: { x: number; y: number } }
interface Key { x: number; y: number; dist: number; pitch: number; yaw: number; macro: number }

const WALL = "#c9dc8a", WASH = "#ffd160";
const FOV = 32, TAN = Math.tan((FOV / 2) * (Math.PI / 180)), R = 3.6;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const bell = (a: number, b: number, c: number, d: number, v: number) => ss(a, b, v) * (1 - ss(c, d, v));

/** A jar of honey wearing a label. Lengths inside are in units of 10 mm; everything public is in mm or CSS pixels. */
export class JarScene {
  /** Where the story is: 0 jar, 1 ink dots, 2 type size, 3 hidden allergen, 4 energy, 5 laid flat. */
  stage = 0;
  /** Peels the label off regardless of the story; used when a check runs. */
  peelTo: number | null = null;
  /** Where the flat label should sit, in CSS pixels. */
  flat = { cx: 0, cy: 0, w: 400 };
  /** How far the jar sits from the middle of the canvas, as a share of it. */
  shift: [number, number] = [0, 0];
  zoomOut = 1;
  lit: boolean[] = [];
  found = -1;
  onFrame?: (viewMm: number) => void;
  spin = 0.12;
  spinGoal: number | null = null;
  /** No idle movement, for people who ask for less motion. */
  still = false;
  settle() { this.drift = false; }
  private spinV = 0;
  private drift = true;
  private s = 0; private peel = 0;
  private lampAt = new T.Vector2(0.1, 0.1); private lampGoal = new T.Vector2(0.1, 0.1); private lastMove = -9;
  private gl: T.WebGLRenderer; private cam = new T.PerspectiveCamera(FOV, 1, 0.1, 100);
  private back: T.WebGLRenderTarget; private jarScene = new T.Scene(); private front = new T.Scene(); private quad = new T.Scene(); private flatCam = new T.Camera();
  private jarU; private labelU; private inkMesh: T.Mesh; private bars = new T.Group(); private barMeshes: T.Mesh[] = []; private energy?: Energy; private macro?: Macro;
  private raf = 0; private last = 0; private time = 0; private w = 1; private h = 1; private quality = 0.75; private slow = 0; private aspectMm = { w: 132, h: 60 }; private px = new T.Vector3(); private keys: Key[] = [];
  private dead = false;
  private seat: [number, number] = [0, 0];

  constructor(private canvas: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.outputColorSpace = T.LinearSRGBColorSpace; // the shaders do their own
    this.gl.autoClear = false;
    this.back = new T.WebGLRenderTarget(2, 2, { depthBuffer: false });
    this.jarU = { uInv: { value: new T.Matrix4() }, uCam: { value: new T.Vector3() }, uLamp: { value: new T.Vector3() }, uTime: { value: 0 }, uSpin: { value: 0 }, uSlosh: { value: 0 }, uLabel: { value: 1 }, uGlow: { value: 1 }, uWall: { value: new T.Color(WALL) }, uWash: { value: new T.Color(WASH) }, uWashed: { value: 0 }, uSize: { value: new T.Vector2(13.2, 6) } };
    const tri = () => new T.PlaneGeometry(2, 2), full = (m: T.Material) => { const q = new T.Mesh(tri(), m); q.frustumCulled = false; return q; };
    this.jarScene.add(full(new T.ShaderMaterial({ vertexShader: JAR_VERT, fragmentShader: JAR_FRAG, uniforms: this.jarU, depthTest: false, depthWrite: false })));
    this.quad.add(full(new T.ShaderMaterial({ uniforms: { t: { value: this.back.texture } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, .9999, 1.); }", fragmentShader: "varying vec2 v; uniform sampler2D t; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } void main(){ vec2 d = v-.5; gl_FragColor = vec4(texture2D(t, v).rgb*(1.-dot(d,d)*.12)+(h(gl_FragCoord.xy)-.5)*.022, 1.); }", depthTest: false, depthWrite: false })));
    const none = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); none.needsUpdate = true;
    const v4 = () => ({ value: new T.Vector4(0, 0, 0.001, 0.001) }), n = (v = 0) => ({ value: v });
    this.labelU = {
      uMap: { value: none as T.Texture }, uInk: { value: none as T.Texture }, uHidden: { value: this.word("milk") as T.Texture }, uSize: { value: new T.Vector2(13.2, 6) }, uSpin: n(), uPeel: n(), uLift: n(), uFlat: { value: new T.Matrix4() },
      uInkBox: v4(), uLaser: v4(), uWord: v4(), uBoxes: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uBoxOn: { value: [0, 0, 0, 0, 0, 0] }, uHalf: n(6.2), uRise: n(), uTime: n(), uOpen: n(), uReveal: n(1), uDive: n(), uTall: n(0.052), uFocus: n(),
      uLamp: { value: new T.Vector3() }, uEye: { value: new T.Vector3() }, uSpot: n(2.4), uGlow: n(1), uFlatLight: n(),
    };
    const label = new T.Mesh(new T.PlaneGeometry(1, 1, 200, 16), new T.ShaderMaterial({ vertexShader: LABEL_VERT, fragmentShader: LABEL_FRAG, uniforms: this.labelU, side: T.DoubleSide }));
    label.frustumCulled = false;
    this.front.add(label);
    // Hides the far side of the label behind the jar.
    const solid = new T.Mesh(new T.CylinderGeometry(3.5, 3.5, 10, 64), new T.MeshBasicMaterial({ colorWrite: false })); solid.renderOrder = -1; this.front.add(solid);
    const flat = new T.PlaneGeometry(1, 1, 60, 6), layers = 30, g = new T.InstancedBufferGeometry();
    g.index = flat.index; g.setAttribute("position", flat.getAttribute("position")); g.setAttribute("uv", flat.getAttribute("uv"));
    g.setAttribute("aLayer", new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: layers }, (_, i) => (i + 1) / layers)), 1)); g.instanceCount = layers;
    this.inkMesh = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: INK_VERT, fragmentShader: INK_FRAG, uniforms: this.labelU, side: T.DoubleSide }));
    this.inkMesh.frustumCulled = false; this.inkMesh.visible = false;
    this.front.add(this.inkMesh, this.bars);
    this.front.add(new T.HemisphereLight(0xffffff, 0x553344, 1.6));
    const sun = new T.DirectionalLight(0xfff0dd, 2.4); sun.position.set(3, 6, 8); this.front.add(sun);
    this.setKeys();
  }

  /** The allergen inside the word, drawn big. */
  private word(text: string) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 410;
    const x = c.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, 1024, 410); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = "800 440px Arial, sans-serif"; x.fillText(text, 512, 190, 1000);
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  private async texture(src: string) {
    const t = await new T.TextureLoader().loadAsync(src);
    t.anisotropy = this.gl.capabilities.getMaxAnisotropy(); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.colorSpace = T.NoColorSpace;
    return t;
  }
  async setArtwork(a: Artwork) {
    const t = await this.texture(a.src);
    if (this.dead) return t.dispose();
    const old = this.labelU.uMap.value; this.labelU.uMap.value = t; if (old.image) old.dispose();
    const k = Math.min(21 / a.w, 8.2 / a.h, 0.1); // shrink anything too big for the jar
    this.aspectMm = { w: a.w, h: a.h };
    for (const u of [this.labelU.uSize, this.jarU.uSize]) u.value.set(a.w * k, a.h * k);
    const m = k * 10;
    this.labelU.uBoxes.value.forEach((v, i) => { const s = a.spots?.[i]; if (s) v.set(s.x * m, s.y * m, s.w * m, s.h * m); else v.set(0, 0, 0, 0); });
    this.lit = (a.spots ?? []).map(() => false);
  }
  async setMacro(m: Macro, e: Energy) {
    const t = await this.texture(m.src);
    if (this.dead) return t.dispose();
    const u = this.labelU; u.uInk.value = t; u.uInkBox.value.set(...m.box); u.uWord.value.set(m.word.x, m.word.y, m.word.w, m.word.h);
    u.uLaser.value.set(m.base, m.base - m.xHeight, m.base - m.need, 0);
    this.macro = m; this.energy = e;
    const add = (kJ: number, color: string, ghost = false) => { const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: new T.Color(color).convertLinearToSRGB(), roughness: 0.25, transparent: ghost, opacity: ghost ? 0.75 : 1, emissive: color, emissiveIntensity: ghost ? 0.9 : 0.45 })); mesh.userData.kJ = kJ; this.bars.add(mesh); this.barMeshes.push(mesh); };
    e.parts.forEach((p) => add(p.kJ, p.color)); add(e.claimed, "#ff5c9a", true);
    this.setKeys();
  }
  private setKeys() {
    const w = this.macro?.word ?? { x: 14.5, y: 8.4, w: 4.1, h: 1.8 }, narrow = Math.max(1, 1.15 / this.cam.aspect);
    const tall = this.cam.aspect < 1, mid = Math.min(narrow, 1.55);
    this.keys = [
      { x: 66, y: 30, dist: (tall ? 400 : 300) * this.zoomOut, pitch: -0.07, yaw: 0, macro: 0 },
      { x: 57.9, y: 21.6, dist: 1.8, pitch: 0.2, yaw: 0.1, macro: 1 },
      { x: w.x + w.w * 0.85, y: w.y + 1.1, dist: 12 * mid, pitch: 0.8, yaw: -0.12, macro: 1 },
      { x: w.x + w.w / 2, y: w.y + 1.7, dist: 11.5 * mid, pitch: 0.62, yaw: 0.16, macro: 1 },
      { x: this.energy?.at.x ?? 112, y: 18, dist: 112 * mid, pitch: -0.16, yaw: 0.95, macro: 1 },
      { x: 66, y: 30, dist: (tall ? 360 : 300) * this.zoomOut, pitch: -0.07, yaw: 0, macro: 0 },
    ];
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, w); this.h = Math.max(1, h); this.cam.aspect = this.w / this.h;
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(this.w, this.h, false); this.sizeBack(); this.setKeys();
  }
  private sizeBack() { const d = Math.max(1.5, Math.min(devicePixelRatio, 2)) * this.quality; this.back.setSize(Math.max(2, Math.round(this.w * d)), Math.max(2, Math.round(this.h * d))); }
  pointer(x: number, y: number) { this.lampGoal.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2); this.lastMove = this.time; }
  drag(dx: number) { const d = (dx / Math.min(this.w, 900)) * 4.2; this.spin += d; this.spinV = d * 60; this.drift = false; this.spinGoal = null; }
  /** Turns a spot on the label to face the viewer. */
  face(mm: number) { let g = -(mm - this.aspectMm.w / 2) * this.k / R / 10; while (g - this.spin > Math.PI) g -= 2 * Math.PI; while (g - this.spin < -Math.PI) g += 2 * Math.PI; this.spinGoal = g; this.drift = false; }
  private get k() { return (this.labelU.uSize.value.x * 10) / this.aspectMm.w; }
  jump() { this.seat = [...this.shift]; this.s = this.stage; this.peel = this.peelTo ?? ss(4.35, 5, this.stage); }

  /** Where a point of the label is on screen. facing is 1 straight on and below 0 round the back. */
  project(x: number, y: number): { x: number; y: number; facing: number } {
    const u = this.labelU.uSize.value, mx = x * this.k / 10 - u.x / 2, my = u.y / 2 - y * this.k / 10;
    if (this.peel > 0.97) { this.px.set(mx, my, 0).applyMatrix4(this.labelU.uFlat.value); const f = this.px.project(this.cam); return { x: (f.x * 0.5 + 0.5) * this.w, y: (0.5 - f.y * 0.5) * this.h, facing: 1 }; }
    const a = mx / R + this.labelU.uSpin.value; this.px.set(Math.sin(a) * R, my, Math.cos(a) * R);
    const p = this.px.project(this.cam); return { x: (p.x * 0.5 + 0.5) * this.w, y: (0.5 - p.y * 0.5) * this.h, facing: Math.cos(a) };
  }

  /** Where the ends of the energy bars are on screen: what the rows make, then what the table claims. */
  tips() { this.bars.updateMatrixWorld(); return this.barMeshes.slice(-2).map((m) => { const p = this.px.set(0, 0, m.position.z + m.scale.z / 2).setY(m.position.y).applyMatrix4(this.bars.matrixWorld).project(this.cam); return { x: (p.x * 0.5 + 0.5) * this.w, y: (0.5 - p.y * 0.5) * this.h }; }); }

  start() { if (!this.raf && !this.dead) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose() { this.dead = true; this.stop(); this.front.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); (m.material as T.Material | undefined)?.dispose(); }); for (const u of [this.labelU.uMap, this.labelU.uInk, this.labelU.uHidden]) u.value.dispose(); this.back.dispose(); this.gl.dispose(); }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const raw = (now - this.last) / 1000, dt = Math.min(0.05, raw); this.last = now;
    // Too slow for this machine: draw the glass at a lower resolution.
    this.slow = raw < 0.06 ? this.slow * 0.95 + raw * 0.05 : this.slow;
    if (this.slow > 0.026 && this.quality > 0.3 && this.time > 2) { this.quality *= 0.8; this.slow = 0.016; this.sizeBack(); }
    this.draw(dt);
  };

  draw(dt: number) {
    this.time += dt;
    this.seat[0] += (this.shift[0] - this.seat[0]) * (1 - Math.exp(-dt * 4)); this.seat[1] += (this.shift[1] - this.seat[1]) * (1 - Math.exp(-dt * 4));
    const ease = 1 - Math.exp(-dt * 7);
    this.s += (this.stage - this.s) * ease;
    const S = this.s, want = this.peelTo ?? ss(4.35, 4.98, S);
    this.peel = this.peelTo === null ? want : this.peel + clamp(want - this.peel, -dt * 0.75, dt * 0.62);
    const P = this.peel;

    // Camera
    const i = Math.min(4, Math.floor(S)), f = ss(0.16, 0.94, S - i), A = this.keys[i], B = this.keys[i + 1], lift = [0, 3.4, 0.25, 1.1, 0][i] * Math.sin(Math.PI * f);
    const x = mix(A.x, B.x, i === 0 ? ss(0, 0.5, f) : i === 4 ? ss(0.3, 1, f) : f), y = mix(A.y, B.y, f), dist = Math.exp(mix(Math.log(A.dist), Math.log(B.dist), f) + lift) / 10, pitch = mix(A.pitch, B.pitch, f), yaw = mix(A.yaw, B.yaw, f), macro = mix(A.macro, B.macro, i === 0 ? ss(0, 0.6, f) : f);

    // Spin: yours on the jar, the story's up close.
    if (this.spinGoal !== null) { this.spin += (this.spinGoal - this.spin) * (1 - Math.exp(-dt * 4)); this.spinV = 0; }
    else { this.spin += this.spinV * dt; this.spinV *= Math.exp(-dt * 2.6); if (this.drift) this.spin += (Math.sin(this.time * 0.33) * 1.05 - this.spin) * (1 - Math.exp(-dt * 0.9)); }
    let mine = this.spin % (2 * Math.PI); if (mine > Math.PI) mine -= 2 * Math.PI; if (mine < -Math.PI) mine += 2 * Math.PI;
    const own = (1 - ss(0.02, 0.45, S)), spin = mix(-((x - 66) / 36), mine, S < 4 ? own : 0);

    const uy = this.labelU.uSize.value.y, ty = mix(0.45, uy / 2 - y / 10, macro), tz = mix(0, R, macro) + bell(3.3, 3.9, 4.1, 4.5, S) * 1.5, c = this.cam, d = dist + (1 - macro) * 0;
    const dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), target = new T.Vector3(0, ty, tz);
    c.position.copy(target).addScaledVector(dir, d); if (macro < 0.5) { c.position.x += this.lampAt.x * 0.9; c.position.y += this.lampAt.y * 0.5; }
    c.up.set(0, 1, 0); c.lookAt(target); c.near = Math.max(0.004, (d - macro * 0.0) * 0.06); c.far = d + 60; c.fov = FOV;
    const away = 1 - ss(0.05, 0.7, S) + ss(4.3, 5, S), [sx, sy] = this.seat;
    c.setViewOffset(this.w, this.h, -sx * this.w * Math.min(1, away) * (1 - P), -sy * this.h * Math.min(1, away) * (1 - P), this.w, this.h);
    c.updateMatrixWorld(); c.updateProjectionMatrix();

    // Lamp: follows the pointer, or wanders by itself.
    if (!this.still && this.time - this.lastMove > 3.5) this.lampGoal.set(Math.sin(this.time * 0.7) * 0.42 + sx * 2 * away, Math.sin(this.time * 0.43 + 1) * 0.3 - sy);
    this.lampAt.lerp(this.lampGoal, 1 - Math.exp(-dt * 9));
    const right = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1), depth = macro < 0.5 ? c.position.z - R : d;
    const hh = TAN * depth, lamp = this.jarU.uLamp.value;
    lamp.copy(c.position).addScaledVector(dir, -depth).addScaledVector(right, (this.lampAt.x - sx * 2 * Math.min(1, away) * (1 - P)) * hh * c.aspect).addScaledVector(up, (this.lampAt.y + sy * 2 * Math.min(1, away) * (1 - P)) * hh).addScaledVector(dir, Math.min(4.5, d * 0.55));
    const spot = Math.min(2.5, 0.5 * d);

    const u = this.labelU, j = this.jarU;
    j.uInv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); j.uCam.value.copy(c.position); j.uTime.value = u.uTime.value = this.time; j.uSpin.value = u.uSpin.value = spin; j.uSlosh.value = clamp(this.spinV, -3, 3); j.uLabel.value = P < 0.3 ? 1 : 0;
    u.uLamp.value.copy(lamp); u.uEye.value.copy(c.position); u.uSpot.value = spot; u.uPeel.value = P; u.uFlatLight.value = ss(0.55, 1, P);
    u.uDive.value = bell(0.15, 0.8, 4.0, 4.5, S); u.uRise.value = bell(1.35, 1.9, 3.3, 3.75, S); u.uOpen.value = bell(2.62, 3.0, 3.22, 3.5, S); u.uFocus.value = bell(2.2, 2.8, 3.4, 3.7, S); u.uLaser.value.w = bell(1.75, 2.0, 2.3, 2.55, S); u.uReveal.value = 1 - bell(0.15, 0.6, 4.6, 4.9, S);
    for (let q = 0; q < 6; q++) { const goal = this.lit[q] && S < 0.5 ? 1 : 0; u.uBoxOn.value[q] += (goal - u.uBoxOn.value[q]) * ease; }
    this.inkMesh.visible = u.uRise.value > 0.01;

    // The flat proof, held square to the camera.
    const D = 13, wpp = (2 * TAN * D) / this.h, off = c.view!, fx = (this.flat.cx + off.offsetX - this.w / 2) * wpp, fy = (this.h / 2 - this.flat.cy - off.offsetY) * wpp, sc = (this.flat.w * wpp) / u.uSize.value.x;
    u.uFlat.value.copy(c.matrixWorld).multiply(new T.Matrix4().makeTranslation(fx, fy, -D)).multiply(new T.Matrix4().makeScale(sc, sc, sc));

    // Energy: each nutrient's share slides out of its own row and joins the line; the claim is the pink bar.
    const show = bell(3.45, 3.95, 4.15, 4.45, S); this.bars.visible = show > 0.001;
    if (this.bars.visible && this.energy) {
      const e = this.energy, k = 4.2 / e.claimed, join = ss(3.72, 4.0, S), ang = (e.at.x - 66) / 36 + spin; let z = 0;
      this.bars.rotation.y = ang;
      e.parts.forEach((p, q) => { const len = Math.max(0.02, p.kJ * k * show), m = this.barMeshes[q]; m.scale.set(0.5, 0.3, len); m.position.set(0, mix(uy / 2 - p.mm / 10, uy / 2 - e.at.y / 10, join), R + 0.03 + len / 2 + z * join); z += len; });
      const g = this.barMeshes[e.parts.length], len = e.claimed * k * show; g.scale.set(0.5, 0.3, len); g.position.set(0, uy / 2 - e.at.y / 10 + 0.4, R + 0.03 + len / 2);
    }

    this.gl.setRenderTarget(this.back); this.gl.render(this.jarScene, this.flatCam); this.gl.setRenderTarget(null);
    this.gl.clear(); this.jarU.uWashed.value = ss(0.5, 0.95, P); this.gl.render(this.quad, this.flatCam); this.gl.render(this.front, c);
    this.onFrame?.(2 * TAN * Math.max(0.01, macro < 0.5 ? c.position.z - R : d) * 10);
  }
}
