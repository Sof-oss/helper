/* Окно тем «Жетоны»: объёмная сцена на three.js - жетоны, цепочки, лампа и тень на фоне сайта.
   Файл грузится только при открытии окна (import() в theme-tags.js) и собирается отдельным куском 3d/theme-tags-scene-<хэш>.js. */
import {
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  EquirectangularReflectionMapping,
  ExtrudeGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoColorSpace,
  Path,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Shape,
  SpotLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget
} from "three";
import { HOLE, TAG_H, cameraDistance } from "./theme-tags-layout.js";

const COLS = 5; // жетоны лежат в атласе сеткой 5×4
const ROWS = 4;
const BODY = TAG_H - HOLE; // от отверстия до нижнего края
const HANG = 18; // точка отверстия в массиве координат физики (см. theme-tags-physics.js)
const MAX_LINKS = 1100;

/* ---------- атлас: шевроны и выбитые названия ---------- */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("не загрузилась картинка " + src.slice(0, 80)));
    img.src = src;
  });
}

/* Растровый шеврон (<image href="/assets/emblem-…">) внутри SVG-картинки браузер не загрузит - берём файл напрямую. */
function loadEmblem(emblem, w, h) {
  const file = /<image\b[^>]*\bhref="([^"]+)"/.exec(emblem);
  if (file) return loadImage(file[1]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72" width="${w}" height="${h}">${emblem}</svg>`;
  return loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
}

/* cell - ширина жетона в атласе; stamped - выбивать ли название (на телефоне оно было бы нечитаемым) */
export async function drawAtlas(themes, cell, stamped) {
  const canvas = document.createElement("canvas"),
    cellH = Math.round(cell * TAG_H);
  canvas.width = cell * COLS;
  canvas.height = cellH * ROWS;
  const ctx = canvas.getContext("2d");
  try {
    await document.fonts.load("600 40px Oswald", "Жетон");
  } catch {}
  const size = stamped ? 0.76 : 0.84,
    top = stamped ? 0.185 : 0.2;
  const font = px => {
    ctx.font = `600 ${px}px Oswald, sans-serif`;
    try {
      ctx.letterSpacing = px * 0.07 + "px";
    } catch {}
  };
  await Promise.all(
    themes.map(async (theme, i) => {
      const w = Math.round(cell * size),
        img = await loadEmblem(theme.emblem, w, Math.round((w * 72) / 64));
      const x = (i % COLS) * cell,
        y = Math.floor(i / COLS) * cellH;
      ctx.drawImage(img, x + (cell * (1 - size)) / 2, y + cell * top, cell * size, (cell * size * 72) / 64);
      if (!stamped) return;
      const text = theme.name.toUpperCase();
      let px = cell * 0.1;
      font(px);
      const width = ctx.measureText(text).width;
      if (width > cell * 0.74) font((px *= (cell * 0.74) / width));
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x + cell / 2, y + cell * 1.127);
    })
  );
  return canvas;
}

/* ---------- шейдеры подготовки ---------- */
const PASS_VERTEX = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

/* рельеф атласа: RG - нормаль, B - где лежит эмаль, A - грязь во впадинах */
const RELIEF_FRAGMENT = `
precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 px, grid;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float H(vec2 uv){
  vec2 l = fract(uv * grid); l.y *= ${TAG_H}; vec4 c = texture2D(tA, uv);
  float d = box(l - vec2(.5, ${TAG_H / 2}), vec2(.5, ${TAG_H / 2}), l.y > .63 ? .3 : .2);
  float rim = smoothstep(-.058, -.036, d);
  float ho = length(l - vec2(.5, ${BODY})); rim = max(rim, 1. - smoothstep(.074, .09, ho));
  float h = l.y < .19 ? -c.a * .24 : c.a * (.62 + .5 * dot(c.rgb, vec3(.35, .5, .15)));
  return max(rim, 0.) + h * (1. - rim);
}
void main(){
  vec2 g = vec2(0.); float avg = 0., H0 = H(vUv);
  for (int k = 0; k < 2; k++) { float r = k == 0 ? 1.1 : 2.6;
    float a = H(vUv + vec2(r, 0.) * px), b = H(vUv - vec2(r, 0.) * px), c = H(vUv + vec2(0., r) * px), d = H(vUv - vec2(0., r) * px);
    g += vec2(a - b, c - d) * (k == 0 ? .5 : .75); }
  for (int i = 0; i < 12; i++) { float a = float(i) * .5236 + .2; avg += H(vUv + vec2(cos(a), sin(a)) * (i % 2 == 0 ? 5. : 10.) * px) / 12.; }
  vec4 c0 = texture2D(tA, vUv); float inA = 1., e = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 o = vec2(cos(a), sin(a)) * px; inA = min(inA, texture2D(tA, vUv + o * 2.6).a);
    vec4 u = texture2D(tA, vUv + o * 1.25), v = texture2D(tA, vUv - o * 1.25); e = max(e, length((u.rgb - v.rgb))); }
  float ly = fract(vUv.y * grid.y) * ${TAG_H};
  float en = ly < .19 ? 0. : smoothstep(.35, .95, inA) * (1. - .8 * smoothstep(.42, .95, e));
  gl_FragColor = vec4(clamp(-g * .5, -.5, .5) + .5, en, clamp(1. - max(avg - H0, 0.) * 1.5, 0., 1.));
}`;

/* мелкие детали металла: RG - нормаль царапин, B и A - пятна износа */
const DETAIL_FRAGMENT = `
precision highp float; varying vec2 vUv; uniform sampler2D tS; uniform float px;
float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p, float m){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(mod(i,m)), hs(mod(i+vec2(1,0),m)), f.x), mix(hs(mod(i+vec2(0,1),m)), hs(mod(i+vec2(1,1),m)), f.x), f.y); }
float s(vec2 u){ return texture2D(tS, u).r; }
void main(){
  vec2 g = vec2(s(vUv + vec2(px,0.)) - s(vUv - vec2(px,0.)), s(vUv + vec2(0.,px)) - s(vUv - vec2(0.,px)));
  float a = n(vUv*6., 6.)*.5 + n(vUv*13., 13.)*.3 + n(vUv*31., 31.)*.2, b = n(vUv*9.+3., 9.)*.45 + n(vUv*23., 23.)*.3 + n(vUv*61., 61.)*.25;
  gl_FragColor = vec4(clamp(g * .6, -.5, .5) + .5, a, b);
}`;

/* царапины и продольная шлифовка металла; зерно постоянное, рисунок всегда одинаковый */
function drawScratches() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 512,
      y = rnd() * 512,
      len = 30 + rnd() * 170,
      tone = rnd() > 0.5 ? 255 : 0;
    ctx.strokeStyle = `rgba(${tone},${tone},${tone},${0.05 + rnd() * 0.13})`;
    ctx.lineWidth = 0.7 + rnd() * 0.6;
    const angle = Math.PI / 2 + (rnd() - 0.5) * 0.16;
    for (const shift of [0, -512]) {
      ctx.beginPath();
      ctx.moveTo(x, y + shift);
      ctx.lineTo(x + Math.cos(angle) * len, y + shift + Math.sin(angle) * len);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 85; i++) {
    const x = rnd() * 512,
      y = rnd() * 512,
      len = 14 + rnd() * rnd() * 190,
      angle = rnd() * 6.28;
    ctx.strokeStyle = `rgba(0,0,0,${0.25 + rnd() * 0.6})`;
    ctx.lineWidth = 0.7 + rnd() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * len * 0.5 + rnd() * 8,
      y + Math.sin(angle) * len * 0.5,
      x + Math.cos(angle) * len,
      y + Math.sin(angle) * len
    );
    ctx.stroke();
  }
  return canvas;
}

/* пластина с фаской и отверстием, начало координат - в отверстии */
function tagGeometry() {
  const s = new Shape(),
    l = -0.5,
    r = 0.5,
    t = HOLE,
    b = -BODY,
    rt = 0.3, // скругление сверху
    rb = 0.2, // и снизу
    k = 0.5523;
  s.moveTo(l, b + rb);
  s.lineTo(l, t - rt);
  s.bezierCurveTo(l, t - rt + rt * k, l + rt - rt * k, t, l + rt, t);
  s.lineTo(r - rt, t);
  s.bezierCurveTo(r - rt + rt * k, t, r, t - rt + rt * k, r, t - rt);
  s.lineTo(r, b + rb);
  s.bezierCurveTo(r, b + rb - rb * k, r - rb + rb * k, b, r - rb, b);
  s.lineTo(l + rb, b);
  s.bezierCurveTo(l + rb - rb * k, b, l, b + rb - rb * k, l, b + rb);
  const hole = new Path();
  hole.absarc(0, 0, 0.058, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const bevel = 0.018;
  const g = new ExtrudeGeometry(s, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 9
  });
  g.translate(0, 0, -0.0175);
  return g;
}

export class TagScene {
  constructor(canvas, items, { atlas, dpr, shadow = 1024 }) {
    this.items = items;
    this.dpr = dpr;
    const r = (this.r = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    }));
    r.setPixelRatio(dpr);
    r.setClearColor(0, 0);
    r.toneMapping = NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.debug.onShaderError = (gl, program, vs, fs) => {
      this.broken = gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || "шейдер";
    };
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    this.scene = new Scene();
    this.cam = new PerspectiveCamera(30, 1, 50, 6000);
    const lamp = (this.lamp = new SpotLight("#ffecd2", 3.05, 0, 1.08, 1, 0));
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(shadow, shadow);
    lamp.shadow.camera.near = 60;
    lamp.shadow.camera.far = 2600;
    lamp.shadow.bias = -0.0012;
    lamp.shadow.normalBias = 1.2;
    lamp.shadow.radius = 3.5;
    lamp.shadow.intensity = 0.92;
    this.scene.add(lamp, lamp.target);
    this.pmrem = new PMREMGenerator(r);
    this.bake(atlas);
    this.buildTags();
    this.buildChains();
    this.buildWall();
    this.m = new Matrix4();
    this.ax = new Vector3();
    this.ay = new Vector3();
    this.az = new Vector3();
    this.at = new Vector3();
    this.tone = new Color();
  }

  /* один проход шейдера в текстуру */
  pass(fragmentShader, uniforms, w, h, options) {
    const target = new WebGLRenderTarget(w, h, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      ...options
    });
    const material = new ShaderMaterial({
      vertexShader: PASS_VERTEX,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const plane = new PlaneGeometry(2, 2),
      mesh = new Mesh(plane, material),
      scene = new Scene();
    mesh.frustumCulled = false;
    scene.add(mesh);
    this.r.setRenderTarget(target);
    this.r.render(scene, this.cam);
    this.r.setRenderTarget(null);
    material.dispose();
    plane.dispose();
    return target;
  }

  bake(canvas) {
    const anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    const atlas = (this.atlas = new CanvasTexture(canvas));
    atlas.colorSpace = NoColorSpace;
    atlas.anisotropy = anisotropy;
    this.relief = this.pass(
      RELIEF_FRAGMENT,
      {
        tA: { value: atlas },
        px: { value: new Vector2(1 / canvas.width, 1 / canvas.height).multiplyScalar(canvas.width / COLS / 256) },
        grid: { value: new Vector2(COLS, ROWS) }
      },
      canvas.width,
      canvas.height,
      { anisotropy }
    );
    const scratches = new CanvasTexture(drawScratches());
    scratches.colorSpace = NoColorSpace;
    scratches.wrapS = scratches.wrapT = RepeatWrapping;
    this.detail = this.pass(DETAIL_FRAGMENT, { tS: { value: scratches }, px: { value: 1 / 512 } }, 512, 512, {
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      anisotropy
    });
    scratches.dispose();
  }

  buildTags() {
    const count = this.items.length,
      geometry = tagGeometry();
    const tile = new Float32Array(count * 4), // место в атласе: xy - лицевая сторона, zw - оборот
      tint = new Float32Array(count * 3);
    const state = (this.state = new InstancedBufferAttribute(new Float32Array(count * 4), 4));
    this.items.forEach((t, i) => {
      const { faces } = t;
      [faces[0].k, faces[faces.length - 1].k].forEach((k, side) =>
        tile.set([k % COLS, ROWS - 1 - Math.floor(k / COLS)], i * 4 + side * 2)
      );
      new Color(faces[0].theme.color).toArray(tint, i * 3);
    });
    state.setUsage(DynamicDrawUsage);
    geometry.setAttribute("aTile", new InstancedBufferAttribute(tile, 4));
    geometry.setAttribute("aState", state);
    geometry.setAttribute("aTint", new InstancedBufferAttribute(tint, 3));
    const material = new MeshPhysicalMaterial({
      color: "#fff",
      metalness: 1,
      roughness: 0.4,
      anisotropy: 0.55,
      envMapIntensity: 1
    });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {
        tA: { value: this.atlas },
        tR: { value: this.relief.texture },
        tD: { value: this.detail.texture }
      });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
        attribute vec4 aTile, aState; attribute vec3 aTint; varying vec2 vL; varying vec4 vS, vTile; varying vec3 vTint, vT, vB, vON;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vL = vec2(position.x + .5, position.y + ${BODY}); vTile = aTile; vS = aState; vTint = aTint; vON = normal;
        mat3 tagM = mat3(instanceMatrix); vT = normalize(normalMatrix * tagM[0]); vB = normalize(normalMatrix * tagM[1]);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
        uniform sampler2D tA, tR, tD; varying vec2 vL; varying vec4 vS, vTile; varying vec3 vTint, vT, vB, vON;
        float gM, gR; vec3 gE; vec2 gN; float gF, gSide;`
        )
        .replace(
          "#include <map_fragment>",
          `
        gSide = sign(vON.z + 1e-5); gF = smoothstep(.75, .95, abs(vON.z)); float back = gSide < 0. ? 1. : 0.;
        /* у двустороннего жетона обе стороны с эмблемами: целой эмаль становится у выбранного, какой бы стороной он ни висел */
        float duo = step(.5, dot(abs(vTile.xy - vTile.zw), vec2(1.))), fresh = mix(back, vS.x, duo);
        vec2 l = clamp(vL, vec2(.004), vec2(.996, ${TAG_H - 0.004})); if (back > .5) l.x = 1. - l.x;
        vec2 uvA = (mix(vTile.xy, vTile.zw, back) + vec2(l.x, l.y / ${TAG_H})) / vec2(${COLS}., ${ROWS}.);
        vec2 dx = dFdx(vL) / vec2(${COLS}., ${(ROWS * TAG_H).toFixed(3)}), dy = dFdy(vL) / vec2(${COLS}., ${(ROWS * TAG_H).toFixed(3)});
        vec4 A = textureGrad(tA, uvA, dx, dy), Q = textureGrad(tR, uvA, dx, dy);
        vec2 du = vL * .62 + vec2(vS.z * 7.13 + back * .37, vS.z * 3.71); vec4 D = texture2D(tD, du); float stamp = l.y < .19 ? A.a * gF : 0.;
        vec3 ec = pow(max(A.rgb, 0.), vec3(2.2)); float lit = vS.x * max(back, duo);
        float dEdge = min(min(vL.x, 1. - vL.x), min(vL.y, ${TAG_H} - vL.y)), rim = 1. - smoothstep(.03, .075, dEdge);
        /* эмаль на лицевой стороне сбита и потускнела, на обороте целая */
        float chip = smoothstep(.665, .70, D.w + (1. - Q.z) * .05) * (1. - fresh);
        float en = Q.z * (1. - chip) * gF, worn = smoothstep(.42, .72, D.z);
        vec3 steel = mix(vec3(.50, .49, .475), vec3(.25, .24, .23), worn * .75);
        steel = mix(steel, vec3(.78, .76, .73), max(rim, 1. - gF) * .7);                 // край отполирован руками
        steel = mix(steel, vec3(.34, .215, .13), smoothstep(.6, .8, D.z * .8 + (1. - Q.w) * .45) * .6 * gF); // ржа во впадинах
        steel *= mix(1., mix(Q.w * Q.w, .16, stamp), .88 * gF);
        ec = mix(ec * mix(.62, .9, D.z), ec, fresh); ec += .012;
        diffuseColor.rgb = mix(steel, ec, en); gM = 1. - en;
        gR = mix(mix(.33, .56, D.z) - rim * .1, mix(.34, .16, fresh) + D.z * .12, en);
        gE = (ec * .62 + vTint * .02) * en * lit * vS.w + ec * en * .13 * (1. - lit); // эмаль читается и вдали от лампы
        gN = ((Q.xy - .5) * 2.3 * gF + (D.xy - .5) * mix(.62, .16, en) * mix(1., .6, fresh)) * vec2(1., 1.);`
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gR;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = gM;")
        .replace(
          "#include <normal_fragment_maps>",
          `
        normal = normalize(normal + (vT * gN.x * gSide + vB * gN.y) * 1.15);
        #ifdef USE_ANISOTROPY
          tbn = mat3(normalize(vB - normal * dot(vB, normal)), normalize(vT - normal * dot(vT, normal)), normal);
        #endif`
        )
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += gE;")
        .replace(
          "#include <lights_physical_fragment>",
          `#include <lights_physical_fragment>
        material.anisotropy *= gM; material.alphaT = mix(pow2(material.roughness), 1., pow2(material.anisotropy));`
        )
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight *= vS.y;
#include <opaque_fragment>`
        );
    };
    const tags = (this.tags = new InstancedMesh(geometry, material, count));
    tags.castShadow = tags.receiveShadow = true;
    tags.frustumCulled = false;
    this.scene.add(tags);
  }

  buildChains() {
    const link = new TorusGeometry(0.5, 0.15, 5, 12);
    link.scale(0.72, 1.12, 1);
    const material = new MeshStandardMaterial({ color: "#a8a49c", metalness: 1, roughness: 0.36 });
    const links = (this.links = new InstancedMesh(link, material, MAX_LINKS));
    links.castShadow = links.receiveShadow = true;
    links.frustumCulled = false;
    links.setColorAt(0, new Color(1, 1, 1));
    this.scene.add(links);
  }

  /* невидимая стена: затемняет фон сайта, ловит тени жетонов и отсвет выбранного */
  buildWall() {
    const material = new ShadowMaterial({ color: 0, transparent: true, depthWrite: false });
    material.toneMapped = false;
    const u = (this.wallU = {
      uLamp: { value: new Vector3() },
      uGlow: { value: new Vector3() },
      uGlowC: { value: new Color(0) },
      uDark: { value: 0 },
      uTop: { value: 0 },
      uR: { value: 700 }
    });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader.replace(
        "void main() {",
        "varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.)).xyz;"
      );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "varying vec3 vW; uniform vec3 uLamp, uGlow, uGlowC; uniform float uDark, uTop, uR; void main() {"
        )
        .replace(
          /gl_FragColor = vec4\([^;]*;/,
          `
        float d = length((vW.xy - uLamp.xy) / uR), f = exp(-d * d * 1.6), sh = getShadowMask();
        float L = .3 + .68 * f * sh; L *= mix(.5, 1., smoothstep(0., 190., uTop - vW.y));
        float gd = length(vW.xy - uGlow.xy) / uGlow.z, gl = exp(-gd * gd * 2.2);
        vec3 add = vec3(.045, .036, .026) * f * sh + uGlowC * gl * .30;
        float a = (1. - L) * uDark; gl_FragColor = vec4(add * uDark / max(a, .02), a);`
        );
    };
    const wall = (this.wall = new Mesh(new PlaneGeometry(1, 1), material));
    wall.receiveShadow = true;
    wall.renderOrder = -1;
    this.scene.add(wall);
  }

  /* отражения в металле: фото темы и несколько мягких ламп */
  setEnv(photo) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0a0b0d";
    ctx.fillRect(0, 0, 512, 256);
    if (photo) {
      ctx.filter = "blur(3px) saturate(.6) brightness(1.1)";
      ctx.drawImage(photo, -10, 52, 276, 150);
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(photo, -522, 52, 276, 150);
      ctx.restore();
      ctx.filter = "none";
    }
    for (const [x, y, w, h, color, blur] of [
      [40, 26, 180, 26, "#fff1dc", 7],
      [300, 30, 120, 20, "#cfdcec", 8],
      [150, 70, 16, 95, "#ffe9cc", 6],
      [18, 86, 9, 80, "#d5e2f2", 5],
      [236, 80, 12, 90, "#ffdcb0", 6],
      [350, 80, 26, 80, "#c9d6e6", 9]
    ]) {
      ctx.save();
      ctx.filter = `blur(${blur}px)`;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillRect(0, 196, 512, 60);
    const texture = new CanvasTexture(canvas);
    texture.mapping = EquirectangularReflectionMapping;
    texture.colorSpace = SRGBColorSpace;
    const env = this.pmrem.fromEquirectangular(texture);
    texture.dispose();
    this.scene.environment = env.texture;
    this.env?.dispose();
    this.env = env;
  }

  /* единица сцены = CSS-пиксель на плоскости z = 0 */
  resize(w, h, wallZ) {
    this.w = w;
    this.h = h;
    this.r.setSize(w, h, false);
    const dist = (this.dist = cameraDistance(h));
    this.cam.fov = (2 * Math.atan(h / 2 / dist) * 180) / Math.PI;
    this.cam.aspect = w / h;
    this.cam.position.set(0, 0, dist);
    this.cam.near = dist * 0.4;
    this.cam.far = dist * 2;
    this.cam.updateProjectionMatrix();
    const k = ((dist - wallZ) / dist) * 1.02;
    this.wall.scale.set(w * k, h * k, 1);
    this.wall.position.z = wallZ;
    this.reach = Math.max(420, Math.min(860, Math.hypot(w, h) * 0.55));
    this.wallU.uTop.value = (h / 2) * k;
    this.wallU.uR.value = this.reach * 0.92;
  }

  setDpr(dpr) {
    this.dpr = dpr;
    this.r.setPixelRatio(dpr);
    this.r.setSize(this.w, this.h, false);
  }

  /* положение жетонов и звеньев по точкам физики; pitch - размер звена */
  sync(pitch) {
    const { m, ax, ay, az, at, tone, tags, links } = this;
    let used = 0;
    this.items.forEach((t, i) => {
      const p = t.p,
        h = HANG;
      ax.set(p[h + 6] - p[h + 3], p[h + 7] - p[h + 4], p[h + 8] - p[h + 5]).normalize();
      ay.set(
        p[h] - (p[h + 3] + p[h + 6]) / 2,
        p[h + 1] - (p[h + 4] + p[h + 7]) / 2,
        p[h + 2] - (p[h + 5] + p[h + 8]) / 2
      );
      ay.addScaledVector(ax, -ax.dot(ay)).normalize();
      az.crossVectors(ax, ay);
      const size = t.w * t.scale;
      m.makeBasis(ax.multiplyScalar(size), ay.multiplyScalar(size), az.multiplyScalar(size));
      tags.setMatrixAt(i, m.setPosition(p[h], p[h + 1], p[h + 2]));
      this.state.setXYZW(i, t.lit, t.dim, t.seed, t.glow);
      if (t.wait > 0 && !t.taut) return; // ещё не упал - цепочку не рисуем

      const part = t.len / 6,
        count = Math.floor((t.len + 8) / pitch);
      tone.setScalar(t.dim);
      for (let n = 0; n < count && used < MAX_LINKS; n++) {
        const pos = Math.max(0, (t.len - (n + 0.32) * pitch) / part),
          seg = Math.min(5, Math.floor(pos)),
          k = pos - seg,
          a = seg * 3,
          b = a + 3;
        at.set(p[a] + (p[b] - p[a]) * k, p[a + 1] + (p[b + 1] - p[a + 1]) * k, p[a + 2] + (p[b + 2] - p[a + 2]) * k);
        ay.set(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]).normalize();
        const turn = n % 2 ? 0.8 : -0.75; // звенья через одно повёрнуты
        ax.set(Math.cos(turn), 0, Math.sin(turn));
        ax.addScaledVector(ay, -ax.dot(ay)).normalize();
        az.crossVectors(ax, ay);
        m.makeBasis(ax.multiplyScalar(pitch), ay.multiplyScalar(pitch), az.multiplyScalar(pitch));
        links.setMatrixAt(used, m.setPosition(at));
        links.setColorAt(used, tone);
        used++;
      }
    });
    links.count = used;
    links.instanceMatrix.needsUpdate = true;
    links.instanceColor.needsUpdate = true;
    tags.instanceMatrix.needsUpdate = true;
    this.state.needsUpdate = true;
  }

  /* x, y - куда светит лампа; dark - насколько затемнён фон; glow - отсвет выбранного жетона */
  render(x, y, dark, glow) {
    const far = this.reach * 0.62;
    this.lamp.position.set(x, y + far * 0.22, far);
    this.lamp.target.position.set(x, y - far * 0.1, -100);
    this.wallU.uLamp.value.set(x * 1.02, y, 0);
    this.wallU.uDark.value = dark;
    if (glow) {
      this.wallU.uGlow.value.set(glow.x, glow.y, glow.r);
      this.wallU.uGlowC.value.set(glow.color).multiplyScalar(glow.power);
    }
    this.r.render(this.scene, this.cam);
  }

  compile() {
    return this.r.compileAsync(this.scene, this.cam);
  }

  dispose() {
    this.env?.dispose();
    this.pmrem.dispose();
    this.atlas.dispose();
    this.relief.dispose();
    this.detail.dispose();
    this.lamp.dispose();
    for (const o of [this.tags, this.links, this.wall]) {
      o.geometry.dispose();
      o.material.dispose();
      o.dispose?.();
    }
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
