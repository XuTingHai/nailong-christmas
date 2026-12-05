import * as THREE from 'three';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';

const {
  Box3, FrontSide, MeshBasicMaterial, Texture, Fog, Raycaster, BoxGeometry, ShapeGeometry,
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Clock, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, Line, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Points, Quaternion, SRGBColorSpace, Scene, ShaderMaterial, Shape, SphereGeometry, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer
} = THREE;

  var clamp2 = (v, a, b) => Math.min(b, Math.max(a, v));
  var lerp2 = (a, b, t2) => a + (b - a) * t2;
  var smoothstep = (e0, e1, x) => {
    const t2 = clamp2((x - e0) / (e1 - e0), 0, 1);
    return t2 * t2 * (3 - 2 * t2);
  };
  var rand = (a, b) => a + Math.random() * (b - a);
  var errBox = document.getElementById("err");
  function showErr(msg) {
    if (!errBox) return;
    errBox.style.display = "block";
    errBox.textContent = String(msg).slice(0, 1500);
  }
  window.addEventListener("error", (e) => showErr("ERR " + e.message + " @line " + e.lineno));
  var stage = document.getElementById("stage");
  var canvas = document.getElementById("scene");
  var renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.debug.onShaderError = (gl, prog, vs, fs) => {
    showErr("SHADER " + (gl.getShaderInfoLog(vs) || "") + " || " + (gl.getShaderInfoLog(fs) || ""));
  };
  var scene = new Scene();
  var camera = new PerspectiveCamera(36, 16 / 9, 0.1, 200);
  camera.position.set(0, 0.18, 8.6);
  camera.lookAt(0, 0.12, 0);
  var FOV_SCALE = 2 * Math.tan(36 * Math.PI / 180 / 2);
  scene.add(new HemisphereLight(9684735, 1775155, 0.3));
  var keyLight = new DirectionalLight(16773842, 1);
  keyLight.position.set(-3.4, 5, 6);
  scene.add(keyLight);
  var rimLight = new DirectionalLight(10147839, 3);
  rimLight.position.set(3.6, 2.2, -6);
  scene.add(rimLight);
  var fillLight = new DirectionalLight(16773840, 0.6);
  fillLight.position.set(-0.5, 1.6, 9);
  scene.add(fillLight);
  var warmLight = new PointLight(16761962, 12, 16, 2);
  warmLight.position.set(0, -1.1, 3);
  scene.add(warmLight);
  var baseLight = new PointLight(12575999, 1.6, 9, 2);
  baseLight.position.set(0, -2.15, 1.8);
  scene.add(baseLight);
  var skyMat = new ShaderMaterial({
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: (
      /* glsl */
      `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying vec2 vUv;
    uniform float uTime;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
                 mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.03; a *= 0.5; }
      return v;
    }
    void main(){
      vec2 uv = vUv;
      vec3 top = vec3(0.0012,0.0020,0.0060);
      vec3 mid = vec3(0.0035,0.0085,0.0240);
      vec3 bot = vec3(0.0070,0.0150,0.0380);
      vec3 col = mix(bot, mid, smoothstep(0.0,0.55,uv.y));
      col = mix(col, top, smoothstep(0.45,1.0,uv.y));
      // soft glow behind the character
      float g = exp(-length((uv - vec2(0.5,0.40)) * vec2(1.5,1.35)) * 3.4);
      col += vec3(0.012,0.024,0.048) * g;
      float g2 = exp(-length((uv - vec2(0.5,0.18)) * vec2(1.15,1.9)) * 4.0);
      col += vec3(0.014,0.020,0.030) * g2;
      // faint nebula
      float n = fbm(uv * vec2(3.2,2.0) + vec2(uTime*0.006, -uTime*0.004));
      col += vec3(0.05,0.08,0.16) * pow(n,3.0) * 0.030;
      // vignette
      float vig = smoothstep(1.25, 0.30, length((uv-0.5) * vec2(1.30,1.05)));
      col *= 0.35 + 0.80*vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `
    )
  });
  var sky = new Mesh(new PlaneGeometry(64, 44), skyMat);
  sky.position.set(0, 0, -26);
  sky.frustumCulled = false;
  scene.add(sky);
  var auroraVert = (
    /* glsl */
    `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`
  );
  var auroraFrag = (
    /* glsl */
    `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
               mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
  }
  float fbm(vec2 p){
    float v = 0.0, a = 0.5;
    mat2 m = mat2(1.7,1.2,-1.2,1.7);
    for(int i=0;i<5;i++){ v += a*noise(p); p = m*p; a *= 0.52; }
    return v;
  }
  void main(){
    vec2 uv = vUv;
    float t = uTime * 0.09 + uSeed;
    float x = uv.x;
    float cen = 0.52 + 0.13*sin(x*2.7 + t*1.2 + uSeed*3.0)
                     + 0.055*sin(x*6.4 - t*0.9 + uSeed)
                     + 0.028*sin(x*13.0 + t*1.7);
    float dy = (uv.y - cen) / 0.155;
    float band = exp(-dy*dy);
    float s1 = fbm(vec2(x*13.0 + t*0.40, uv.y*1.1 - t*0.28));
    float s2 = fbm(vec2(x*30.0 - t*0.22, uv.y*2.3 + t*0.16));
    float streak = pow(clamp(s1*0.92 + s2*0.58, 0.0, 1.0), 2.3);
    float a = band * (0.06 + 1.25*streak);
    a *= smoothstep(0.0,0.18,uv.y) * smoothstep(1.0,0.82,uv.y);
    a *= smoothstep(0.0,0.09,uv.x) * smoothstep(1.0,0.91,uv.x);
    vec3 cA = vec3(0.10,1.00,0.62);
    vec3 cB = vec3(0.18,0.72,1.00);
    vec3 cC = vec3(0.55,0.36,1.00);
    vec3 col = mix(cA, cB, smoothstep(0.38,0.80,uv.y));
    col = mix(col, cC, smoothstep(0.66,1.00,uv.y) * 0.8);
    col *= 0.75 + 0.8*streak;
    gl_FragColor = vec4(col * a * 0.62, a * 0.5 * uOpacity);
  }
`
  );
  function makeAurora(z, y, w, h, seed, opacity) {
    const mat = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uOpacity: { value: opacity } },
      vertexShader: auroraVert,
      fragmentShader: auroraFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending
    });
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(0, y, z);
    m.frustumCulled = false;
    scene.add(m);
    return mat;
  }
  var auroraA = makeAurora(-14, 5, 32, 9, 0, 1);
  var auroraB = makeAurora(-12, 3.6, 28, 7, 4.7, 0.45);
  function glowTexture(size = 128) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const R = size / 2;
    const grd = g.createRadialGradient(R, R, 0, R, R, R * 0.99);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.16, "rgba(255,255,255,0.72)");
    grd.addColorStop(0.42, "rgba(255,255,255,0.20)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = "destination-in";
    const mask = g.createRadialGradient(R, R, R * 0.45, R, R, R * 0.995);
    mask.addColorStop(0, "rgba(0,0,0,1)");
    mask.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = mask;
    g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = "source-over";
    const t2 = new CanvasTexture(c);
    t2.colorSpace = SRGBColorSpace;
    t2.generateMipmaps = false;
    t2.minFilter = LinearFilter;
    t2.magFilter = LinearFilter;
    t2.needsUpdate = true;
    return t2;
  }
  var GLOW_TEX = glowTexture(256);
  var starCount = 1100;
  var starGeo = new BufferGeometry();
  {
    const pos = new Float32Array(starCount * 3);
    const ph = new Float32Array(starCount);
    const sz = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const r = rand(9, 26);
      const a = rand(0, Math.PI * 2);
      pos[i * 3] = Math.cos(a) * r * 1.4;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.75 + 1.5;
      pos[i * 3 + 2] = -rand(10, 24);
      ph[i] = Math.random();
      sz[i] = rand(0.7, 2.4);
    }
    starGeo.setAttribute("position", new BufferAttribute(pos, 3));
    starGeo.setAttribute("aPhase", new BufferAttribute(ph, 1));
    starGeo.setAttribute("aSize", new BufferAttribute(sz, 1));
  }
  var starfield = new Points(starGeo, new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1e3 } },
    vertexShader: (
      /* glsl */
      `
    attribute float aPhase; attribute float aSize;
    uniform float uTime; uniform float uScale;
    varying float vA;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position,1.0);
      gl_Position = projectionMatrix * mv;
      float tw = 0.55 + 0.45 * sin(uTime*1.3 + aPhase*6.2831);
      gl_PointSize = aSize * (uScale / 900.0) * (0.75 + 0.5*tw);
      vA = (0.18 + 0.55*tw);
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float vA;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d);
      float a = smoothstep(0.5, 0.0, r);
      vec3 col = mix(vec3(0.75,0.86,1.0), vec3(1.0,0.96,0.88), 0.5);
      gl_FragColor = vec4(col * a, a * vA);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending
  }));
  starfield.frustumCulled = false;
  scene.add(starfield);
  var SNOW_N = 1500;
  var snowGeo = new BufferGeometry();
  var snowPos = new Float32Array(SNOW_N * 3);
  var snowVel = new Float32Array(SNOW_N);
  var snowPhase = new Float32Array(SNOW_N);
  var snowSize = new Float32Array(SNOW_N);
  for (let i = 0; i < SNOW_N; i++) {
    snowPos[i * 3] = rand(-8.5, 8.5);
    snowPos[i * 3 + 1] = rand(-4.2, 8);
    snowPos[i * 3 + 2] = rand(-6, 4.5);
    snowVel[i] = rand(0.18, 0.62);
    snowPhase[i] = rand(0, Math.PI * 2);
    snowSize[i] = rand(0.012, 0.045);
  }
  snowGeo.setAttribute("position", new BufferAttribute(snowPos, 3));
  snowGeo.setAttribute("aSize", new BufferAttribute(snowSize, 1));
  snowGeo.setAttribute("aPhase", new BufferAttribute(snowPhase, 1));
  var snowMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1e3 }, uOpacity: { value: 0 } },
    vertexShader: (
      /* glsl */
      `
    attribute float aSize; attribute float aPhase;
    uniform float uTime; uniform float uScale; uniform float uOpacity;
    varying float vA;
    void main(){
      vec3 p = position;
      vec4 mv = modelViewMatrix * vec4(p,1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aSize * uScale / max(0.5, -mv.z);
      vA = uOpacity * (0.45 + 0.55*sin(aPhase + uTime*1.4));
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float vA;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d);
      float a = smoothstep(0.5, 0.12, r);
      gl_FragColor = vec4(vec3(0.92,0.96,1.0) * a, a * vA);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending
  });
  var snow = new Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  scene.add(snow);
  var rimMats = [];
  function rimMaterial(params2, rimColor, rimStrength, rimPower) {
    const m = new MeshStandardMaterial(params2);
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: new Color(rimColor) };
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.uniforms.uRimPower = { value: rimPower };
      shader.fragmentShader = "uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n" + shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 Vv = normalize(vViewPosition);
          float fr = 1.0 - clamp(dot(normalize(vNormal), Vv), 0.0, 1.0);
          float upMask = clamp(vNormal.y * 1.55 + 0.62, 0.0, 1.0) * (gl_FrontFacing ? 1.0 : 0.0);
          totalEmissiveRadiance += uRimColor * pow(fr, uRimPower) * uRimStrength * upMask;
        }`
      );
      m.userData.shader = shader;
    };
    m.customProgramCacheKey = () => "rim-mat";
    rimMats.push(m);
    return m;
  }
  function taperedTube(pts, radiusFn, colorFn, tubularSeg = 70, radialSeg = 16) {
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[1], p[2])), false, "catmullrom", 0.5);
    const frames = curve.computeFrenetFrames(tubularSeg, false);
    const posArr = [], norArr = [], colArr = [], uvArr = [], idx = [];
    const P = new Vector3();
    const c = new Color();
    for (let i = 0; i <= tubularSeg; i++) {
      const t2 = i / tubularSeg;
      curve.getPointAt(t2, P);
      const r = radiusFn(t2);
      const Nf = frames.normals[i], Bf = frames.binormals[i];
      colorFn(t2, c);
      for (let j = 0; j <= radialSeg; j++) {
        const a = j / radialSeg * Math.PI * 2;
        const sn = Math.sin(a), cs = Math.cos(a);
        const nx = cs * Nf.x + sn * Bf.x;
        const ny = cs * Nf.y + sn * Bf.y;
        const nz = cs * Nf.z + sn * Bf.z;
        posArr.push(P.x + r * nx, P.y + r * ny, P.z + r * nz);
        norArr.push(nx, ny, nz);
        colArr.push(c.r, c.g, c.b);
        uvArr.push(t2, j / radialSeg);
      }
    }
    for (let i = 0; i < tubularSeg; i++) {
      for (let j = 0; j < radialSeg; j++) {
        const a = i * (radialSeg + 1) + j;
        const b = a + radialSeg + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(posArr, 3));
    g.setAttribute("normal", new Float32BufferAttribute(norArr, 3));
    g.setAttribute("color", new Float32BufferAttribute(colArr, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uvArr, 2));
    g.setIndex(idx);
    return g;
  }
  var C_YELLOW = new Color(16238656);
  var C_YELLOW_D = new Color(15971630);
  var C_BELLY = new Color(15983814);
  var C_LIMB = new Color(16106040);
  var C_HAND = new Color(4996907);
  var C_WARM = new Color(15245340);
  var C_HAND_D = new Color(5129009);
  var charPivot = new Group();
  scene.add(charPivot);
  var charModel = new Group();
  charModel.scale.setScalar(0.82);
  charModel.position.y = -1.05;
  charPivot.add(charModel);
  var charMeshes = [];
  var charMats = /* @__PURE__ */ new Set();
  var bodyGeo = null;
  function reg(mesh) {
    charModel.add(mesh);
    charMeshes.push(mesh);
    if (mesh.material) charMats.add(mesh.material);
    return mesh;
  }
  var HH = 3.6;
  var BODY_PROFILE = [
    [1, 8e-3, 8e-3],
    [0.99, 0.046, 0.048],
    [0.978, 0.071, 0.077],
    [0.965, 0.086, 0.094],
    [0.95, 0.101, 0.106],
    [0.935, 0.104, 0.115],
    [0.915, 0.108, 0.120],
    [0.895, 0.111, 0.123],
    [0.875, 0.115, 0.125],
    [0.855, 0.119, 0.126],
    [0.835, 0.126, 0.128],
    [0.815, 0.135, 0.129],
    [0.795, 0.146, 0.130],
    [0.775, 0.158, 0.131],
    [0.755, 0.163, 0.129],
    [0.735, 0.175, 0.132],
    [0.715, 0.187, 0.136],
    [0.695, 0.198, 0.142],
    [0.67, 0.21, 0.15],
    [0.645, 0.221, 0.158],
    [0.62, 0.231, 0.166],
    [0.595, 0.241, 0.175],
    [0.57, 0.249, 0.183],
    [0.545, 0.255, 0.189],
    [0.52, 0.258, 0.192],
    [0.495, 0.259, 0.193],
    [0.47, 0.258, 0.192],
    [0.445, 0.254, 0.189],
    [0.42, 0.249, 0.183],
    [0.4, 0.245, 0.176],
    [0.38, 0.24, 0.166],
    [0.362, 0.235, 0.155],
    [0.348, 0.228, 0.145],
    [0.338, 0.212, 0.134],
    [0.33, 0.19, 0.121],
    [0.324, 0.158, 0.102],
    [0.319, 0.118, 0.078],
    [0.315, 0.072, 0.050],
    [0.312, 0.028, 0.021],
    [0.31, 3e-3, 3e-3]
  ];
  var bodyMat = rimMaterial({
    color: 16777215,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02
  }, 16774092, 0.95, 1.9);
  {
    const curveW = new CatmullRomCurve3(
      BODY_PROFILE.map((p) => new Vector3(p[1], p[0], 0)),
      false,
      "catmullrom",
      0.5
    );
    const curveD = new CatmullRomCurve3(
      BODY_PROFILE.map((p) => new Vector3(p[2], p[0], 0)),
      false,
      "catmullrom",
      0.5
    );
    const ROWS = 164, SEG = 136;
    const pos = new Float32Array((ROWS + 1) * (SEG + 1) * 3);
    const nrm = new Float32Array((ROWS + 1) * (SEG + 1) * 3);
    const col = new Float32Array((ROWS + 1) * (SEG + 1) * 3);
    const idx = [];
    const Pw = new Vector3(), Tw = new Vector3();
    const Pd = new Vector3(), Td = new Vector3();
    const tmp2 = new Color();
    let k = 0;
    for (let i = 0; i <= ROWS; i++) {
      const t2 = i / ROWS;
      curveW.getPoint(t2, Pw);
      curveW.getTangent(t2, Tw);
      curveD.getPoint(t2, Pd);
      curveD.getTangent(t2, Td);
      const w = Math.max(8e-4, Pw.x), d = Math.max(8e-4, Pd.x), y = Pw.y;
      const dwdy = Tw.x / (Math.abs(Tw.y) < 1e-6 ? 1e-6 : Tw.y);
      const dddy = Td.x / (Math.abs(Td.y) < 1e-6 ? 1e-6 : Td.y);
      for (let j = 0; j <= SEG; j++) {
        const th = j / SEG * Math.PI * 2;
        const s = Math.sin(th), c = Math.cos(th);
        const x = w * s, z = d * c;
        pos[k] = x * HH;
        pos[k + 1] = y * HH;
        pos[k + 2] = z * HH;
        let nx = d * s;
        let ny = -(d * dwdy * s * s + w * dddy * c * c);
        let nz = w * c;
        const L = Math.hypot(nx, ny, nz) || 1;
        nrm[k] = nx / L;
        nrm[k + 1] = ny / L;
        nrm[k + 2] = nz / L;
        const ang = Math.atan2(x, z);
        const dist = Math.pow(ang / 1.3, 2) + Math.pow((y - 0.545) / 0.156, 2);
        const m = smoothstep(1.1, 0.9, dist);
        tmp2.copy(C_YELLOW).lerp(C_WARM, smoothstep(0.58, 0.3, y) * 0.55).lerp(C_BELLY, m);
        const shade = 1 - 0.1 * smoothstep(0.58, 0.3, y) - 0.04 * smoothstep(0.55, 0.9, y) - 0.2 * smoothstep(0.42, 0.31, y);
        col[k] = tmp2.r * shade;
        col[k + 1] = tmp2.g * shade;
        col[k + 2] = tmp2.b * shade;
        k += 3;
      }
    }
    for (let i = 0; i < ROWS; i++) {
      for (let j = 0; j < SEG; j++) {
        const a = i * (SEG + 1) + j;
        const b = a + SEG + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("normal", new BufferAttribute(nrm, 3));
    geo.setAttribute("color", new BufferAttribute(col, 3));
    geo.setIndex(idx);
    const body = new Mesh(geo, bodyMat);
    reg(body);
    bodyGeo = geo;
  }
  var limbMat = rimMaterial({
    color: 16777215,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.02,
    side: DoubleSide
  }, 16773572, 0.8, 2.1);
  var handMat = rimMaterial({
    color: 16777215,
    roughness: 0.72,
    metalness: 0.02,
    vertexColors: true
  }, 16768168, 0.4, 2.6);
  var handSolidMat = rimMaterial({
    color: 5588787,
    roughness: 0.74,
    metalness: 0.02
  }, 16768168, 0.38, 2.6);
  function limbColor(t2, c) {
    const k = smoothstep(0.86, 1, t2) * 0.9;
    c.copy(C_LIMB).lerp(C_HAND, k);
  }
  for (const s of [1, -1]) {
    const pts = [
      [0.1 * s, 0.745, 0.018],
      [0.19 * s, 0.7, 0.018],
      [0.242 * s, 0.616, 0.034],
      [0.257 * s, 0.518, 0.05],
      [0.251 * s, 0.44, 0.06],
      [0.246 * s, 0.398, 0.066]
    ].map((p) => [p[0] * HH, p[1] * HH, p[2] * HH]);
    const geo = taperedTube(pts, (t2) => lerp2(0.056, 0.033, Math.pow(t2, 0.85)) * HH, limbColor, 64, 20);
    reg(new Mesh(geo, limbMat));
    const hand = new Group();
    hand.position.set(0.246 * s * HH, 0.381 * HH, 0.07 * HH);
    hand.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-0.1 * s, -1, 0.12).normalize());
    charModel.add(hand);
    const palm = new Mesh(new SphereGeometry(0.03 * HH, 22, 18), handSolidMat);
    palm.scale.set(0.92, 1.2, 0.84);
    hand.add(palm);
    charMeshes.push(palm);
    charMats.add(handSolidMat);
    for (let f = -1; f <= 1; f++) {
      const fin = new Mesh(new SphereGeometry(0.0115 * HH, 14, 12), handSolidMat);
      fin.position.set(f * 0.0155 * HH, 0.03 * HH, 4e-3 * HH - Math.abs(f) * 2e-3 * HH);
      fin.scale.set(1, 1.9, 0.95);
      hand.add(fin);
      charMeshes.push(fin);
    }
  }
  for (const s of [1, -1]) {
    const pts = [
      [0.098 * s, 0.33, 0.012],
      [0.11 * s, 0.262, 0.014],
      [0.12 * s, 0.19, 0.016],
      [0.128 * s, 0.12, 0.018],
      [0.132 * s, 0.078, 0.02]
    ].map((p) => [p[0] * HH, p[1] * HH, p[2] * HH]);
    const geo = taperedTube(pts, (t2) => lerp2(0.088, 0.031, Math.pow(t2, 0.55)) * HH, (t2, c) => {
      const kk = smoothstep(0.86, 1, t2) * 0.85;
      c.copy(C_LIMB).lerp(C_HAND, kk);
    }, 56, 20);
    reg(new Mesh(geo, limbMat));
    const foot = new Group();
    foot.position.set(0.148 * s * HH, 0.052 * HH, 0.034 * HH);
    foot.rotation.y = -0.24 * s;
    charModel.add(foot);
    const fc = new Color();
    const fg = new SphereGeometry(1, 30, 22);
    {
      const p = fg.attributes.position;
      const cbuf = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const yy = p.getY(i);
        fc.copy(C_HAND).multiplyScalar(1.14 - 0.2 * (yy * 0.5 + 0.5));
        cbuf[i * 3] = fc.r;
        cbuf[i * 3 + 1] = fc.g;
        cbuf[i * 3 + 2] = fc.b;
      }
      fg.setAttribute("color", new BufferAttribute(cbuf, 3));
    }
    const f = new Mesh(fg, handMat);
    f.scale.set(0.064 * HH, 0.05 * HH, 0.092 * HH);
    f.position.set(0, -6e-3 * HH, 0.012 * HH);
    foot.add(f);
    charMeshes.push(f);
    charMats.add(handMat);
    for (let toeI = -1; toeI <= 1; toeI++) {
      const tg = new SphereGeometry(1, 16, 12);
      const tp = tg.attributes.position;
      const tc = new Float32Array(tp.count * 3);
      for (let i = 0; i < tp.count; i++) {
        fc.copy(C_HAND).multiplyScalar(1.18 - 0.18 * (tp.getY(i) * 0.5 + 0.5));
        tc[i * 3] = fc.r;
        tc[i * 3 + 1] = fc.g;
        tc[i * 3 + 2] = fc.b;
      }
      tg.setAttribute("color", new BufferAttribute(tc, 3));
      const toe = new Mesh(tg, handMat);
      toe.position.set(toeI * 0.029 * HH, -0.012 * HH, (0.08 - Math.abs(toeI) * 0.012) * HH);
      toe.scale.set(0.026 * HH, 0.024 * HH, 0.038 * HH);
      foot.add(toe);
      charMeshes.push(toe);
    }
  }
  var irisRimMat = new MeshStandardMaterial({ color: 7314002, roughness: 0.55, metalness: 0 });
  var irisMat = new MeshStandardMaterial({ color: 12770460, roughness: 0.5, metalness: 0, emissive: 2240527, emissiveIntensity: 0.45 });
  var pupilMat = new MeshStandardMaterial({ color: 1053192, roughness: 0.32, metalness: 0 });
  var mouthMat = new MeshStandardMaterial({ color: 4864540, roughness: 0.62, metalness: 0 });
  charMats.add(irisRimMat);
  charMats.add(irisMat);
  charMats.add(pupilMat);
  charMats.add(mouthMat);
  function eyeCap(R, rad, proud, seg = 30) {
    const ang = Math.asin(clamp2(rad / R, 1e-3, 0.999));
    const g = new SphereGeometry(R, seg, 14, 0, Math.PI * 2, 0, ang);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, -(R - proud));
    return g;
  }
  var EYE_Y = 0.9145;
  var EYE_X = 0.0606;
  for (const s of [1, -1]) {
    const wHead = 0.1078, dHead = 0.1198;
    const ez = dHead * Math.sqrt(Math.max(0.02, 1 - Math.pow(EYE_X / wHead, 2)));
    const eye = new Group();
    eye.position.set(EYE_X * s * HH, EYE_Y * HH, ez * HH);
    eye.rotation.y = 0.4 * s;
    eye.rotation.x = -0.05;
    charModel.add(eye);
    const rim = new Mesh(eyeCap(0.054 * HH, 0.0272 * HH, 16e-4 * HH), irisRimMat);
    eye.add(rim);
    charMeshes.push(rim);
    charMats.add(irisRimMat);
    const iris = new Mesh(eyeCap(0.054 * HH, 0.0236 * HH, 24e-4 * HH), irisMat);
    eye.add(iris);
    charMeshes.push(iris);
    const pupil = new Mesh(eyeCap(0.054 * HH, 0.0150 * HH, 34e-4 * HH), pupilMat);
    eye.add(pupil);
    charMeshes.push(pupil);
  }
  {
    const pts = [];
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = lerp2(-0.0435, 0.0435, u);
      const y = 0.8665 + 0.0135 * Math.pow(x / 0.0435, 2);
      const wM = 0.1145, dM = 0.1235;
      const z = dM * Math.sqrt(Math.max(0.02, 1 - Math.pow(x / wM, 2)));
      pts.push([x * HH, y * HH, z * HH]);
    }
    const geo = taperedTube(
      pts,
      (t2) => (34e-4 - 12e-4 * Math.abs(t2 * 2 - 1)) * HH,
      (t2, c) => c.copy(mouthMat.color),
      30,
      10
    );
    reg(new Mesh(geo, mouthMat));
  }
  var haloMat = new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(16758874) },
      uOpacity: { value: 0 },
      uPower: { value: 2.7 },
      uTime: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
    varying vec3 vN; varying vec3 vV;
    void main(){
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying vec3 vN; varying vec3 vV;
    uniform vec3 uColor; uniform float uOpacity, uPower, uTime;
    void main(){
      float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      float a = pow(clamp(f, 0.0, 1.0), uPower);
      a *= 0.75 + 0.25 * sin(uTime * 2.0);
      gl_FragColor = vec4(uColor * a * 0.72, a * uOpacity);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: BackSide
  });
  var haloMesh = new Mesh(bodyGeo, haloMat);
  haloMesh.scale.setScalar(1.008);
  charModel.add(haloMesh);
  function setCharOpacity(o) {
    for (const m of charMats) {
      m.transparent = o < 0.999;
      m.opacity = o;
      m.depthWrite = true;
      m.needsUpdate = false;
    }
    charModel.visible = o > 2e-3;
  }
  setCharOpacity(0);
  var samplePts = [];
  function computeSamplePts() {
    samplePts.length = 0;
    charPivot.updateMatrixWorld(true);
    charModel.updateMatrixWorld(true);
    const parts = charMeshes.map((mesh) => {
      mesh.geometry.computeBoundingSphere();
      const bs = mesh.geometry.boundingSphere;
      const r = (bs ? bs.radius : 0.3) * 0.76;
      return { mesh, w: Math.max(0.02, r * r) };
    });
    const totalW = parts.reduce((a, p) => a + p.w, 0) || 1;
    const TOTAL = 7e3;
    for (const part of parts) {
      const p = part.mesh.geometry.attributes.position;
      if (!p) continue;
      const quota = Math.max(4, Math.round(TOTAL * part.w / totalW));
      const step = Math.max(1, Math.floor(p.count / quota));
      for (let i = 0; i < p.count; i += step) {
        const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(part.mesh.matrixWorld);
        // bodyPoints lives under charPivot: convert to that local space, otherwise the
        // subject offset (worldGroup/subject) is baked in twice and the sparks drift off the body
        charPivot.worldToLocal(v);
        samplePts.push(v);
      }
    }
  }
  var TURNS = 2.55;
  var STAR_POS = new Vector3(0, -0.92, 1.35);
  function spiralPos(u, out) {
    const ang = u * TURNS * Math.PI * 2 + 0.55;
    const R = 1.62 * Math.sin(Math.PI * Math.pow(u, 0.92));
    const y = -1.86 + u * 3.62;
    const cx = 0.95 * Math.sin(Math.PI * u);
    const cz = 0.95 * (1 - u);
    out.set(cx + R * Math.cos(ang), y, cz + R * Math.sin(ang) * 0.72);
    return out;
  }
  var RIB_SEG = 900;
  var ribbonGeo = new BufferGeometry();
  {
    const pos = new Float32Array((RIB_SEG + 1) * 3);
    const uArr = new Float32Array(RIB_SEG + 1);
    const p = new Vector3();
    for (let i = 0; i <= RIB_SEG; i++) {
      const u = i / RIB_SEG;
      spiralPos(u, p);
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      uArr[i] = u;
    }
    ribbonGeo.setAttribute("position", new BufferAttribute(pos, 3));
    ribbonGeo.setAttribute("aU", new BufferAttribute(uArr, 1));
  }
  var ribbonLineMat = new ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uTime: { value: 0 }
    },
    vertexShader: (
      /* glsl */
      `
    attribute float aU;
    varying float aUv;
    void main(){ aUv = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float aUv;
    uniform float uProgress, uOpacity, uTime;
    void main(){
      if (aUv > uProgress) discard;
      float head = exp(-pow((uProgress - aUv) * 9.0, 2.0));
      float tail = smoothstep(0.28, 0.0, uProgress - aUv);
      float a = (0.10 + 0.85 * head + 0.22 * tail) * uOpacity;
      a *= 0.65 + 0.35 * sin(uTime * 2.4 + aUv * 32.0);
      vec3 col = mix(vec3(0.72,0.86,1.0), vec3(1.0,0.97,0.90), head);
      gl_FragColor = vec4(col * a * 1.7, a);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending
  });
  var ribbonLines = [];
  for (let k = 0; k < 3; k++) {
    const g = ribbonGeo.clone();
    const arr = g.attributes.position.array;
    const jitter = 0.012 + k * 8e-3;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += Math.sin(i * 1.7) * jitter;
      arr[i + 1] += Math.cos(i * 2.3) * jitter;
      arr[i + 2] += Math.sin(i * 0.9 + 1) * jitter;
    }
    const line = new Line(g, ribbonLineMat);
    line.frustumCulled = false;
    scene.add(line);
    ribbonLines.push(line);
  }
  var RIB_PARTICLES = 1800;
  var ribPGeo = new BufferGeometry();
  {
    const pos = new Float32Array(RIB_PARTICLES * 3);
    const uArr = new Float32Array(RIB_PARTICLES);
    const seed = new Float32Array(RIB_PARTICLES);
    const size = new Float32Array(RIB_PARTICLES);
    const p = new Vector3();
    for (let i = 0; i < RIB_PARTICLES; i++) {
      const u = Math.pow(i / RIB_PARTICLES, 1);
      spiralPos(u, p);
      const spread = 0.03 + 0.1 * Math.sin(Math.PI * u);
      pos[i * 3] = p.x + rand(-spread, spread);
      pos[i * 3 + 1] = p.y + rand(-spread, spread);
      pos[i * 3 + 2] = p.z + rand(-spread, spread);
      uArr[i] = u + rand(-4e-3, 4e-3);
      seed[i] = Math.random();
      size[i] = rand(0.014, 0.03);
    }
    ribPGeo.setAttribute("position", new BufferAttribute(pos, 3));
    ribPGeo.setAttribute("aU", new BufferAttribute(uArr, 1));
    ribPGeo.setAttribute("aSeed", new BufferAttribute(seed, 1));
    ribPGeo.setAttribute("aSize", new BufferAttribute(size, 1));
  }
  var ribPMat = new ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
      uScale: { value: 1e3 }
    },
    vertexShader: (
      /* glsl */
      `
    attribute float aU; attribute float aSeed; attribute float aSize;
    uniform float uProgress, uOpacity, uTime, uScale;
    varying float vA; varying float vSeed;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float app = smoothstep(aU, aU + 0.035, uProgress);
      float head = exp(-pow((uProgress - aU) * 7.5, 2.0));
      float tw = 0.65 + 0.35 * sin(uTime * 3.1 + aSeed * 40.0);
      gl_PointSize = aSize * (1.0 + 2.0 * head) * (uScale / max(0.4, -mv.z));
      vA = app * (0.22 + 1.05 * head) * tw * uOpacity;
      vSeed = aSeed;
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float vA; varying float vSeed;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d);
      float a = smoothstep(0.5, 0.02, r);
      vec3 col = mix(vec3(0.74,0.88,1.0), vec3(1.0,0.95,0.82), vSeed);
      gl_FragColor = vec4(col * a * 1.5, a * vA);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending
  });
  var ribPoints = new Points(ribPGeo, ribPMat);
  ribPoints.frustumCulled = false;
  scene.add(ribPoints);
  var ribbonHead = new Sprite(new SpriteMaterial({
    map: GLOW_TEX,
    color: 14676223,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    opacity: 0
  }));
  ribbonHead.scale.setScalar(0.9);
  scene.add(ribbonHead);
  var BODY_PARTICLES = 5600;
  var bodyPGeo = new BufferGeometry();
  var bodyPoints = null;
  function rebuildBodyParticles() {
    const start = new Float32Array(BODY_PARTICLES * 3);
    const target = new Float32Array(BODY_PARTICLES * 3);
    const delay = new Float32Array(BODY_PARTICLES);
    const seed = new Float32Array(BODY_PARTICLES);
    const size = new Float32Array(BODY_PARTICLES);
    const p = new Vector3();
    for (let i = 0; i < BODY_PARTICLES; i++) {
      const t2 = samplePts[Math.random() * samplePts.length | 0];
      const jx = rand(-0.02, 0.02), jy = rand(-0.02, 0.02), jz = rand(-0.02, 0.02);
      target[i * 3] = t2.x + jx;
      target[i * 3 + 1] = t2.y + jy;
      target[i * 3 + 2] = t2.z + jz;
      const u = clamp2((t2.y + 1.3) / 3.05, 0, 1) + rand(-0.16, 0.16);
      spiralPos(clamp2(u, 0, 1), p);
      const sp = 0.22;
      start[i * 3] = p.x + rand(-sp, sp);
      start[i * 3 + 1] = p.y + rand(-sp, sp);
      start[i * 3 + 2] = p.z + rand(-sp, sp);
      delay[i] = clamp2((t2.y + 1.3) / 2.95, 0, 1) * 0.62 + rand(-0.05, 0.05);
      seed[i] = Math.random();
      size[i] = rand(0.016, 0.034);
    }
    bodyPGeo.setAttribute("position", new BufferAttribute(target, 3));
    bodyPGeo.setAttribute("aStart", new BufferAttribute(start, 3));
    bodyPGeo.setAttribute("aDelay", new BufferAttribute(clampArr(delay, 0, 0.72), 1));
    bodyPGeo.setAttribute("aSeed", new BufferAttribute(seed, 1));
    bodyPGeo.setAttribute("aSize", new BufferAttribute(size, 1));
    if (bodyPoints) charPivot.remove(bodyPoints);
    bodyPoints = new Points(bodyPGeo, bodyPMat);
    bodyPoints.frustumCulled = false;
    charPivot.add(bodyPoints);
  }
  function clampArr(a, lo, hi) {
    for (let i = 0; i < a.length; i++) a[i] = clamp2(a[i], lo, hi);
    return a;
  }
  var bodyPMat = new ShaderMaterial({
    uniforms: {
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 1e3 },
      uOpacity: { value: 1 },
      uBurst: { value: 0 },
      uBright: { value: 1 }
    },
    vertexShader: (
      /* glsl */
      `
    attribute vec3 aStart;
    attribute float aDelay;
    attribute float aSeed;
    attribute float aSize;
    uniform float uMorph, uTime, uScale, uOpacity, uBright, uBurst;
    varying float vA; varying float vSeed;
    void main(){
      vec4 mvT = modelViewMatrix * vec4(position, 1.0);
      float local = clamp((uMorph - aDelay) / 0.42, 0.0, 1.0);
      float e = local * local * (3.0 - 2.0 * local);
      vec3 p = mix(aStart, position, e);
      float sw = sin(e * 3.14159) * 0.28;
      p.x += sw * sin(aSeed * 6.2831 + uTime * 1.6);
      p.y += sw * cos(aSeed * 6.2831 + uTime * 1.3) * 0.7;
      p.z += sw * cos(aSeed * 6.2831 + uTime * 1.9);
      if (uBurst > 0.001) {
        vec3 bd = normalize(position - vec3(0.0, 0.72, 0.0)
          + vec3(sin(aSeed * 31.7), cos(aSeed * 17.3), sin(aSeed * 7.1)) * 0.55);
        p += bd * uBurst * (0.30 + aSeed * 1.30);
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float settled = smoothstep(0.55, 1.0, e);
      float tw = 0.55 + 0.45 * sin(uTime * 2.3 + aSeed * 44.0);
      float vis = smoothstep(0.0, 0.22, uMorph - aDelay * 0.85);
      gl_PointSize = aSize * (0.75 + 0.7 * aSeed) * mix(1.9, 0.85, settled) * (uScale / max(0.4, -mv.z));
      vA = vis * uOpacity * uBright * mix(1.0, 0.14 * tw, settled);
      vA += settled * 0.05 * tw * uBright * uOpacity;
      vSeed = aSeed;
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float vA; varying float vSeed;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d);
      float a = smoothstep(0.5, 0.05, r);
      vec3 col = mix(vec3(0.70,0.86,1.0), vec3(1.0,0.92,0.70), vSeed);
      gl_FragColor = vec4(col * a * 1.55, a * vA);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending
  });
  var groundShadow = null;
  var giftShadows = [];
  /* ---------------- snow ground + hills + gifts ---------------- */
  const GROUND_Y = -1.05;

  const groundMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main(){
        vec2 p = (vUv - 0.5) * 90.0;
        float r = length(p);
        // large snow drifts
        float drift = noise(p * 0.16) * 0.6 + noise(p * 0.42) * 0.3 + noise(p * 1.1) * 0.1;
        vec3 snow = mix(vec3(0.038, 0.052, 0.082), vec3(0.115, 0.135, 0.185), drift);
        // warm light pool from the star / character
        float pool = exp(-r * r * 0.05);
        snow += vec3(0.46, 0.32, 0.15) * pool * 0.85;
        snow += vec3(0.16, 0.15, 0.11) * exp(-r * r * 0.008);
        // cool moon fill from above
        snow += vec3(0.04, 0.07, 0.11) * smoothstep(6.0, 26.0, r);
        // crisp snow grain + twinkling glitter
        float n = noise(p * 5.0 + vec2(uTime * 0.05, uTime * 0.03));
        snow += vec3(0.05, 0.06, 0.075) * pow(n, 2.0);
        float gl = pow(noise(p * 26.0 + vec2(uTime * 0.7, -uTime * 0.5)), 9.0);
        gl *= 0.55 + 0.45 * sin(uTime * 2.2 + p.x * 3.0 + p.y * 2.0);
        snow += vec3(0.95, 0.88, 0.70) * max(gl, 0.0) * 0.9 * (0.35 + pool);
        // distance fade into the night
        float fog = smoothstep(9.0, 30.0, r);
        snow = mix(snow, vec3(0.010, 0.018, 0.040), fog);
        vec3 col = snow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ground = new Mesh(new PlaneGeometry(90, 90, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y;
  scene.add(ground);

  // contact shadow under the character
  {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 6, 128, 128, 124);
    gr.addColorStop(0, 'rgba(0,0,0,0.62)');
    gr.addColorStop(0.45, 'rgba(0,0,0,0.30)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    const tx = new CanvasTexture(c);
    const m = new Mesh(new PlaneGeometry(3.0, 3.0), new MeshBasicMaterial({
      map: tx, transparent: true, depthWrite: false, opacity: 0.9,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, GROUND_Y + 0.005, 0.05);
    scene.add(m);
    groundShadow = m;
  }

  // far hills
  const hillMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float ridge(float x, float s, float o, float a){
        return a * (0.62 + 0.38 * noise(vec2(x * s + o, o * 3.0)))
             * (0.7 + 0.3 * sin(x * s * 2.3 + o * 7.0));
      }
      void main(){
        float x = vUv.x;
        float m1 = ridge(x, 7.0, 1.3, 0.30) + ridge(x, 15.0, 4.1, 0.13);
        float m2 = ridge(x, 4.0, 9.7, 0.22) + ridge(x, 10.0, 2.2, 0.09);
        float y1 = 0.30 + m1;
        float y2 = 0.20 + m2;
        vec3 col = vec3(0.0);
        float inside1 = step(vUv.y, y1);
        float inside2 = step(vUv.y, y2);
        col += inside1 * (vec3(0.020, 0.036, 0.070) + vec3(0.05, 0.08, 0.10) * smoothstep(y1 - 0.02, y1, vUv.y));
        col += inside2 * vec3(0.055, 0.085, 0.135);
        float a = max(inside1, inside2);
        a *= smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
        gl_FragColor = vec4(col, a * 0.95);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const hills = new Mesh(new PlaneGeometry(70, 16), hillMat);
  hills.position.set(0, 0.4, -20);
  scene.add(hills);

  // christmas gifts around the feet
  const gifts = new Group();
  scene.add(gifts);
  const giftPalettes = [
    [0xc3273a, 0xf2d9a0], [0x1f6b4a, 0xe8c874], [0xf0e4cd, 0xc3273a],
    [0x2e4f8f, 0xf0dfb4], [0xd8a33c, 0x8f1f2c], [0xb03a4a, 0x2b6a4d],
  ];
  {
    const rnd = (a, b) => a + Math.random() * (b - a);
    const N = 9;
    for (let i = 0; i < N; i++) {
      const pal = giftPalettes[i % giftPalettes.length];
      const ang = (i / N) * Math.PI * 2 + 0.6 + rnd(-0.18, 0.18);
      const rr = rnd(0.62, 1.55);
      const w = rnd(0.20, 0.33), hh = rnd(0.16, 0.28), dd = rnd(0.20, 0.31);
      const g = new Group();
      const bodyMatG = new MeshStandardMaterial({ color: pal[0], roughness: 0.55, metalness: 0.05 });
      const ribbonMat = new MeshStandardMaterial({ color: pal[1], roughness: 0.35, metalness: 0.25, emissive: new Color(pal[1]).multiplyScalar(0.18) });
      const box = new Mesh(new BoxGeometry(w, hh, dd), bodyMatG);
      box.position.y = hh / 2;
      g.add(box);
      const r1 = new Mesh(new BoxGeometry(w * 1.02, hh * 1.02, dd * 0.16), ribbonMat);
      r1.position.y = hh / 2;
      g.add(r1);
      const r2 = new Mesh(new BoxGeometry(w * 0.16, hh * 1.02, dd * 1.02), ribbonMat);
      r2.position.y = hh / 2;
      g.add(r2);
      const bow = new Mesh(new SphereGeometry(Math.min(w, dd) * 0.16, 12, 10), ribbonMat);
      bow.position.set(0, hh + Math.min(w, dd) * 0.1, 0);
      bow.scale.set(1, 0.7, 1);
      g.add(bow);
      g.position.set(Math.cos(ang) * rr, GROUND_Y, Math.sin(ang) * rr * 0.72 + 0.12);
      g.rotation.y = rnd(0, Math.PI);
      gifts.add(g);
    }
  }
  // burst data: each gift flies out from the pile centre and spins
  const giftBase = gifts.children.map((g) => {
    const dir = g.position.clone().sub(new Vector3(0, GROUND_Y + 0.2, 0));
    dir.y = Math.abs(dir.y) * 0.45 + 0.35;
    if (dir.lengthSq() < 1e-4) dir.set(rand(-1, 1), 0.6, rand(-1, 1));
    return {
      p: g.position.clone(),
      ry: g.rotation.y,
      dir: dir.normalize(),
      spin: rand(1.2, 2.8) * (Math.random() < 0.5 ? -1 : 1),
      r: rand(1.2, 2.7),
      vy: rand(-0.7, 1.7),
    };
  });

  /* ---------------- distant pine forest along the horizon ---------------- */
  const treeGroup = new Group();
  {
    const pine = new Shape();
    const pts = [
      [0.00, 1.00], [0.20, 0.56], [0.10, 0.56], [0.27, 0.26], [0.14, 0.26],
      [0.34, 0.00], [0.075, 0.00], [0.075, -0.12], [-0.075, -0.12], [-0.075, 0.00],
      [-0.34, 0.00], [-0.14, 0.26], [-0.27, 0.26], [-0.10, 0.56], [-0.20, 0.56],
    ];
    pine.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) pine.lineTo(pts[i][0], pts[i][1]);
    pine.closePath();
    const pineGeo = new ShapeGeometry(pine, 4);

    const mkTreeMat = (a, b, c) => new ShaderMaterial({
      uniforms: { uA: { value: new Color(a) }, uB: { value: new Color(b) }, uC: { value: new Color(c) } },
      vertexShader: `
        varying float vY;
        void main(){
          vY = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying float vY;
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
        void main(){
          float t = clamp(vY, 0.0, 1.0);
          vec3 col = mix(uA, uB, smoothstep(0.0, 0.75, t));
          col = mix(col, uC, smoothstep(0.72, 1.0, t));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      transparent: false,
      side: DoubleSide,
    });
    const mats = [
      mkTreeMat(0x03101a, 0x072430, 0x0d3a3c),
      mkTreeMat(0x03121c, 0x082a2a, 0x11453c),
      mkTreeMat(0x02101e, 0x06202e, 0x0a2f3a),
    ];

    const rnd = (a, b) => a + Math.random() * (b - a);
    const rows = [
      { z: -19, n: 34, h: [1.5, 2.9], spread: 26 },
      { z: -14.5, n: 28, h: [1.0, 1.9], spread: 20 },
    ];
    for (const row of rows) {
      for (let i = 0; i < row.n; i++) {
        const x = rnd(-row.spread, row.spread);
        const hh = rnd(row.h[0], row.h[1]);
        const t = new Mesh(pineGeo, mats[i % mats.length]);
        t.position.set(x, GROUND_Y - 0.1, row.z + rnd(-1.2, 1.2));
        t.scale.set(hh * rnd(0.42, 0.55), hh, 1);
        t.rotation.y = rnd(-0.12, 0.12);
        treeGroup.add(t);
      }
    }
    scene.add(treeGroup);
  }

  var starGroup = new Group();
  starGroup.position.copy(STAR_POS);
  scene.add(starGroup);
  var starMeshMat = new MeshStandardMaterial({
    color: 16777215,
    emissive: 14084351,
    emissiveIntensity: 2,
    metalness: 0.85,
    roughness: 0.18
  });
  {
    const shape = new Shape();
    const R = 0.32, r = 0.141;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? R : r;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 2,
      steps: 1
    });
    geo.center();
    const m = new Mesh(geo, starMeshMat);
    starGroup.add(m);
  }
  var starHalos = [];
  for (let i = 0; i < 2; i++) {
    const sp = new Sprite(new SpriteMaterial({
      map: GLOW_TEX,
      color: i === 0 ? 15398143 : 10471679,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      opacity: i === 0 ? 0.5 : 0.22
    }));
    sp.scale.setScalar(i === 0 ? 0.85 : 1.75);
    starGroup.add(sp);
    starHalos.push(sp);
  }
  var DUST = 260;
  var dustGeo = new BufferGeometry();
  {
    const pos = new Float32Array(DUST * 3);
    const sd = new Float32Array(DUST);
    const sz = new Float32Array(DUST);
    const rad = new Float32Array(DUST);
    const spd = new Float32Array(DUST);
    const yo = new Float32Array(DUST);
    for (let i = 0; i < DUST; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = rand(0.45, 1.7);
      pos[i * 3] = Math.cos(a) * rr;
      pos[i * 3 + 1] = rand(-0.7, 0.9);
      pos[i * 3 + 2] = Math.sin(a) * rr * 0.8;
      sd[i] = a;
      rad[i] = rr;
      spd[i] = rand(0.12, 0.4) * (Math.random() < 0.5 ? 1 : -1);
      yo[i] = rand(-0.5, 0.8);
      sz[i] = rand(0.01, 0.026);
    }
    dustGeo.setAttribute("position", new BufferAttribute(pos, 3));
    dustGeo.setAttribute("aSeed", new BufferAttribute(sd, 1));
    dustGeo.setAttribute("aRad", new BufferAttribute(rad, 1));
    dustGeo.setAttribute("aSpd", new BufferAttribute(spd, 1));
    dustGeo.setAttribute("aYo", new BufferAttribute(yo, 1));
    dustGeo.setAttribute("aSize", new BufferAttribute(sz, 1));
  }
  var dustMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1e3 }, uOpacity: { value: 1 } },
    vertexShader: (
      /* glsl */
      `
    attribute float aSeed; attribute float aRad; attribute float aSpd; attribute float aYo; attribute float aSize;
    uniform float uTime, uScale, uOpacity;
    varying float vA;
    void main(){
      float a = aSeed + uTime * aSpd * 0.55;
      vec3 p = vec3(cos(a) * aRad, aYo + sin(uTime * 0.8 + aSeed * 5.0) * 0.12 + mod(uTime * 0.18 + aSeed, 1.0) * 0.35, sin(a) * aRad * 0.8);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = aSize * (uScale / max(0.4, -mv.z));
      vA = uOpacity * (0.35 + 0.65 * abs(sin(aSeed * 9.0 + uTime * 1.7)));
    }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying float vA;
    void main(){
      vec2 d = gl_PointCoord - 0.5;
      float a = smoothstep(0.5, 0.05, length(d));
      gl_FragColor = vec4(vec3(0.85,0.93,1.0) * a * 1.4, a * vA);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending
  });
  var dust = new Points(dustGeo, dustMat);
  starGroup.add(dust);
  var ringMat = new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: (
      /* glsl */
      `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
  `
    ),
    fragmentShader: (
      /* glsl */
      `
    varying vec2 vUv;
    uniform float uTime, uOpacity;
    void main(){
      vec2 p = vUv - 0.5;
      float r = length(p) * 2.0;
      float a = 0.0;
      for(int i=0;i<4;i++){
        float t = fract(uTime * 0.26 + float(i) * 0.25);
        float rr = t * 0.96;
        float w = 0.008 + t * 0.035;
        float ring = smoothstep(w, 0.0, abs(r - rr));
        a += ring * pow(1.0 - t, 1.6);
      }
      a *= smoothstep(0.0, 0.22, uTime) * smoothstep(1.0, 0.55, r);
      vec3 col = mix(vec3(0.70,0.90,1.0), vec3(1.0,0.86,0.62), smoothstep(0.2,0.9,vUv.y));
      gl_FragColor = vec4(col * a * 1.5 * uOpacity, a * uOpacity);
    }
  `
    ),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending
  });
  var rings = new Mesh(new PlaneGeometry(9.5, 9.5), ringMat);
  rings.rotation.x = -Math.PI / 2;
  rings.position.set(0, -1.04, 0.1);
  scene.add(rings);
  var baseGlow = new Sprite(new SpriteMaterial({
    map: GLOW_TEX,
    color: 16766874,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    opacity: 0
  }));
  baseGlow.position.set(0, -1.0, -0.55);
  baseGlow.scale.setScalar(3);
  scene.add(baseGlow);
  var backHalo = new Sprite(new SpriteMaterial({
    map: GLOW_TEX,
    color: 16763274,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    opacity: 0
  }));
  backHalo.position.set(0, 0.3, -2.4);
  backHalo.scale.setScalar(4.6);
  scene.add(backHalo);
  var flash = new Sprite(new SpriteMaterial({
    map: GLOW_TEX,
    color: 16777215,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    opacity: 0
  }));
  flash.position.set(0, 0.1, 0.6);
  flash.scale.setScalar(0.6);
  scene.add(flash);

  /* ---------------- white glow pool under the feet + gifts ---------------- */
  const footGlow = (() => {
    const make = (stops, w, h, opacity, y, z, color) => {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const g2 = c.getContext("2d");
      const gr = g2.createRadialGradient(256, 256, 1, 256, 256, 255);
      for (const [p, a] of stops) gr.addColorStop(p, "rgba(255,255,255," + a + ")");
      g2.fillStyle = gr;
      g2.fillRect(0, 0, 512, 512);
      const tex = new CanvasTexture(c);
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({
        map: tex, color, transparent: true, depthWrite: false,
        blending: AdditiveBlending, opacity,
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, z);
      m.renderOrder = 2;
      return m;
    };
    const pool = make([[0, 0.92], [0.18, 0.62], [0.38, 0.30], [0.60, 0.10],
      [0.80, 0.025], [1, 0]], 7.2, 4.2, 0.46, -1.034, 0.2, 0xe8f2ff);
    const core = make([[0, 0.98], [0.22, 0.55], [0.48, 0.16], [0.72, 0.03], [1, 0]],
      2.9, 1.7, 0.62, -1.03, 0.18, 0xfff6e8);
    const g = new Group();
    g.add(pool);
    g.add(core);
    return g;
  })();

  /* ---------------- composition: whole set lower in frame, subject to the right ---------------- */
  const worldGroup = new Group();
  worldGroup.position.y = -0.66;
  scene.add(worldGroup);
  const photoGroup = new Group();
  const subject = new Group();
  subject.position.x = 1.15;
  worldGroup.add(subject);
  // every light effect that belongs to the body rides in subject, otherwise it
  // stays at world x=0 and drifts 1.15 units off the dragon
  for (const o of [charPivot, photoGroup, gifts, rings, groundShadow, baseGlow, backHalo, footGlow,
    starGroup, flash, ribPoints, ribbonHead, ...ribbonLines]) {
    if (o) subject.add(o);
  }
  for (const gs of giftShadows) {
    if (gs) subject.add(gs);
  }
  for (const o of [ground, hills, treeGroup]) {
    if (o) worldGroup.add(o);
  }

  /* ---------------- painted background + hide procedural sky/ground ---------------- */
  if (window.__BG) {
    const bgImg = new Image();
    bgImg.onload = () => {
      // canvas source: an <img> straight into Texture uploads black on some GL backends
      const cv = document.createElement("canvas");
      cv.width = bgImg.naturalWidth;
      cv.height = bgImg.naturalHeight;
      cv.getContext("2d").drawImage(bgImg, 0, 0);
      const tex = new CanvasTexture(cv);
      tex.colorSpace = SRGBColorSpace;
      tex.minFilter = LinearFilter;
      tex.magFilter = LinearFilter;
      tex.generateMipmaps = false;
      const m = new Mesh(new PlaneGeometry(46.933, 26.4), new MeshBasicMaterial({
        map: tex, toneMapped: false, depthWrite: false,
      }));
      m.position.set(0, 0.35, -30);
      m.renderOrder = -10;
      m.frustumCulled = false;
      scene.add(m);
    };
    bgImg.src = window.__BG;
  }
  // direct refs: sky / aurora / ground / hills now live inside worldGroup, so a
  // scene.children sweep no longer reaches them
  sky.visible = false;
  auroraA.visible = false;
  auroraB.visible = false;
  ground.visible = false;
  hills.visible = false;
  treeGroup.visible = false;
  starfield.visible = false;
  if (groundShadow) groundShadow.visible = false;
  for (const gs of giftShadows) if (gs) gs.visible = false;
  rings.visible = false;

  var composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  var bloom = new UnrealBloomPass(new Vector2(1280, 720), 0.46, 0.62, 0.84);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const W = Math.min(vw, vh * 16 / 9);
    const H = W * 9 / 16;
    stage.style.width = W + "px";
    stage.style.height = H + "px";
    stage.style.setProperty("--u", H / 100 + "px");
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    const dpr = renderer.getPixelRatio();
    const scale = H * dpr / FOV_SCALE;
    starfield.material.uniforms.uScale.value = scale * 0.9;
    snowMat.uniforms.uScale.value = scale;
    ribPMat.uniforms.uScale.value = scale;
    bodyPMat.uniforms.uScale.value = scale;
    dustMat.uniforms.uScale.value = scale;
  }
  window.addEventListener("resize", resize);
  resize();
  var drag = { down: false, lx: 0, ly: 0, moved: 0, yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, touched: false };
  function onDown(e) {
    drag.down = true;
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    drag.moved = 0;
    drag.touched = true;
    stage.classList.add("grabbing");
  }
  function onMove(e) {
    if (!drag.down) {
      const b = pickBubble(e.clientX, e.clientY);
      if (b !== hoveredBubble) {
        hoveredBubble = b;
        stage.style.cursor = b ? "pointer" : "grab";
      }
      return;
    }
    const dx = e.clientX - drag.lx;
    const dy = e.clientY - drag.ly;
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.tYaw += dx * 85e-4;
    drag.tPitch = clamp2(drag.tPitch + dy * 45e-4, -0.26, 0.26);
  }
  function onUp(e) {
    const wasDown = drag.down;
    drag.down = false;
    stage.classList.remove("grabbing");
    if (wasDown && drag.moved < 8 && e) {
      const b = pickBubble(e.clientX, e.clientY);
      if (b) openLightbox(b.userData.idx);
    }
  }
  stage.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  stage.addEventListener("pointerleave", () => {
  });
  document.getElementById("replay").addEventListener("click", () => {
    t = 0;
    startT = 0;
    resetVisual();
  });
  var T_LAUNCH = 1.55;
  var T_RIBBON = 3.3;
  var T_MORPH = 4.05;
  var T_MORPH_DUR = 2.7;
  var T_FORMED = T_MORPH + T_MORPH_DUR;
  var params = new URLSearchParams(location.search);
  var startT = parseFloat(params.get("t") || "0") || 0;
  var t = startT;
  var titleEl = document.getElementById("title");
  var subEl = document.getElementById("sub");
  var hintEl = document.getElementById("hint");
  var uiEl = document.getElementById("ui");
  function resetVisual() {
    titleEl.classList.remove("show");
    subEl.classList.remove("show");
    bodyPMat.uniforms.uMorph.value = 0;
    ribPMat.uniforms.uProgress.value = 0;
    ribbonLineMat.uniforms.uProgress.value = 0;
    setCharOpacity(0);
  }
  function updateTimeline(tt) {
    const launch = smoothstep(T_LAUNCH, T_LAUNCH + 0.45, tt);
    const flare = Math.exp(-Math.pow((tt - T_LAUNCH - 0.25) / 0.35, 2));
    const breathe = 0.5 + 0.5 * Math.sin(tt * 2.1);
    const formed = smoothstep(T_FORMED - 0.5, T_FORMED + 0.8, tt);
    starGroup.position.y = STAR_POS.y + Math.sin(tt * 1.1) * 0.045 + launch * 0.06;
    starGroup.rotation.y = tt * 0.6;
    const starScale = 1 + 0.1 * breathe + 0.55 * flare;
    starGroup.scale.setScalar(starScale * lerp2(1, 0.82, formed));
    starMeshMat.emissiveIntensity = 1.45 + 0.45 * breathe + 2 * flare;
    starHalos[0].material.opacity = (0.72 + 0.28 * breathe) * (1 - 0.45 * formed) + 0.5 * flare;
    starHalos[1].material.opacity = (0.4 + 0.24 * breathe) * (1 - 0.35 * formed) + 0.4 * flare;
    baseLight.intensity = 1.3 + 0.6 * breathe + 8 * flare;
    const rp = clamp2((tt - T_LAUNCH) / T_RIBBON, 0, 1);
    const ribFade = 1 - smoothstep(T_MORPH + 0.35, T_FORMED + 0.25, tt);
    ribPMat.uniforms.uProgress.value = rp;
    ribbonLineMat.uniforms.uProgress.value = rp;
    ribPMat.uniforms.uOpacity.value = ribFade;
    ribbonLineMat.uniforms.uOpacity.value = ribFade;
    if (rp > 1e-3 && rp < 0.999) {
      const hp = new Vector3();
      spiralPos(rp, hp);
      ribbonHead.position.copy(hp);
      ribbonHead.material.opacity = 1;
      ribbonHead.scale.setScalar(0.42 + 0.12 * Math.sin(tt * 9) + 0.25);
    } else if (rp >= 0.999) {
      const hp = new Vector3();
      spiralPos(1, hp);
      ribbonHead.position.copy(hp);
      ribbonHead.material.opacity = Math.max(0, 1 - (tt - T_LAUNCH - T_RIBBON) * 2);
      ribbonHead.scale.setScalar(1);
    } else {
      ribbonHead.material.opacity = 0;
    }
    const mp = clamp2((tt - T_MORPH) / T_MORPH_DUR, 0, 1);
    bodyPMat.uniforms.uMorph.value = mp;
    const op = smoothstep(T_FORMED - 0.95, T_FORMED + 0.15, tt);
    setCharOpacity(op * (1 - burstEx));
    const flick = 0.5 + 0.5 * Math.sin(tt * 1.7) * Math.sin(tt * 2.9 + 1.3);
    for (const m of rimMats) {
      const sh = m.userData.shader;
      if (sh && sh.uniforms.uRimStrength) {
        const base = m === bodyMat ? 0.95 : 0.8;
        sh.uniforms.uRimStrength.value = base * (0.75 + 0.5 * flick) * lerp2(0.2, 1, op);
      }
    }
    keyLight.intensity = 1.02 * lerp2(0.35, 1, op) * (0.9 + 0.1 * flick);
    rimLight.intensity = 3 * lerp2(0.5, 1, op) * (0.85 + 0.15 * flick);
    warmLight.intensity = 12 * lerp2(0.2, 1, op) * (0.88 + 0.12 * flick);
    const flashK = Math.exp(-Math.pow((tt - T_FORMED) / 0.55, 2));
    flash.material.opacity = flashK * 0.9;
    flash.scale.setScalar(0.6 + 7.5 * (1 - Math.exp(-Math.max(0, tt - (T_FORMED - 0.4)) * 2.2)));
    ringMat.uniforms.uTime.value = Math.max(0, tt - (T_FORMED - 0.65));
    ringMat.uniforms.uOpacity.value = smoothstep(T_FORMED - 0.65, T_FORMED + 0.3, tt) * 0.36;
    baseGlow.material.opacity = smoothstep(T_FORMED - 1.2, T_FORMED, tt) * (0.15 + 0.05 * flick);
    backHalo.material.opacity = op * (0.06 + 0.02 * flick);
    haloMat.uniforms.uOpacity.value = op * (0.3 + 0.1 * flick);
    haloMat.uniforms.uTime.value = tt;
    snowMat.uniforms.uOpacity.value = smoothstep(0.4, 4, tt) * 0.55 + 0.35;
    const show = tt > T_FORMED + 0.35;
    titleEl.classList.toggle("show", show);
    subEl.classList.toggle("show", tt > T_FORMED + 1.05);
    uiEl.classList.toggle("show", show);
    hintEl.classList.toggle("show", tt > 1);
  }
  var clock = new Clock();
  var elapsed = 0;
  window.__BUILD = "r10";
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    t += dt;
    if (burstEx !== burstTarget) {
      const bk = Math.min(1, (performance.now() - burstT0) / 900);
      burstEx = burstFrom + (burstTarget - burstFrom) * (bk * bk * (3 - 2 * bk));
      if (bk >= 1) burstEx = burstTarget;
    }
    const burstYaw = (drag.yaw - burstYaw0) * burstEx;
    updateTimeline(t);
    updateBurst();
    bodyPMat.uniforms.uBurst.value = burstEx * 1.15;
    if (burstEx > 3e-3) {
      for (let i = 0; i < gifts.children.length; i++) {
        const g = gifts.children[i];
        const b = giftBase[i];
        const hl = Math.hypot(b.dir.x, b.dir.z) || 1;
        const hx = b.dir.x / hl;
        const hz = b.dir.z / hl;
        const gx = lerp2(b.p.x - BURST_CENTER.x, hx * b.r, burstEx);
        const gz = lerp2(b.p.z - BURST_CENTER.z, hz * b.r, burstEx);
        const gy = lerp2(b.p.y - BURST_CENTER.y, b.vy, burstEx);
        const gca = Math.cos(burstYaw);
        const gsa = Math.sin(burstYaw);
        g.position.set(
          BURST_CENTER.x + gx * gca + gz * gsa,
          BURST_CENTER.y + gy,
          BURST_CENTER.z - gx * gsa + gz * gca
        );
        g.rotation.y = b.ry + burstEx * b.spin * 1.6;
      }
    } else {
      for (let i = 0; i < gifts.children.length; i++) {
        const g = gifts.children[i];
        const b = giftBase[i];
        if (g.position.x !== b.p.x || g.position.y !== b.p.y || g.position.z !== b.p.z) {
          g.position.copy(b.p);
          g.rotation.y = b.ry;
        }
      }
    }
    auroraA.uniforms.uTime.value = elapsed;
    auroraB.uniforms.uTime.value = elapsed;
    skyMat.uniforms.uTime.value = elapsed;
    starfield.material.uniforms.uTime.value = elapsed;
    ribPMat.uniforms.uTime.value = elapsed;
    bodyPMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uTime.value = elapsed;
    snowMat.uniforms.uTime.value = elapsed;
    groundMat.uniforms.uTime.value = elapsed;
    hillMat.uniforms.uTime.value = elapsed;
    ribbonLineMat.uniforms.uTime.value = elapsed;
    const sp = snowGeo.attributes.position;
    const arr = sp.array;
    for (let i = 0; i < SNOW_N; i++) {
      const i3 = i * 3;
      arr[i3 + 1] -= snowVel[i] * dt;
      arr[i3] += Math.sin(elapsed * 0.6 + snowPhase[i]) * 0.06 * dt * 10;
      arr[i3 + 2] += Math.cos(elapsed * 0.45 + snowPhase[i]) * 0.04 * dt * 10;
      if (arr[i3 + 1] < -4.6) {
        arr[i3 + 1] = 8 + Math.random() * 1.5;
        arr[i3] = rand(-8.5, 8.5);
        arr[i3 + 2] = rand(-6, 4.5);
      }
    }
    sp.needsUpdate = true;
    if (!drag.touched) {
      drag.tYaw = Math.sin(elapsed * 0.42) * 0.16;
      drag.tPitch = Math.sin(elapsed * 0.31) * 0.03;
    }
    drag.yaw += (drag.tYaw - drag.yaw) * Math.min(1, dt * 6.5);
    drag.pitch += (drag.tPitch - drag.pitch) * Math.min(1, dt * 6.5);
    charPivot.rotation.y = drag.yaw;
    charPivot.rotation.x = drag.pitch;
    // exploded cloud: the whole debris field (ornaments + photos) turns with the drag
    burstGroup.rotation.y = burstYaw;
    burstGroup.rotation.x = drag.pitch * 0.6 * burstEx;
    photoGroup.rotation.y = burstYaw;
    const breath = 1 + 7e-3 * Math.sin(elapsed * 1.25) + 4e-3 * Math.sin(elapsed * 2.1 + 1);
    charModel.scale.setScalar(0.82 * breath);
    updateBubbles();
    composer.render();
    requestAnimationFrame(tick);
  }
  /* ------------------------------------------------------------------ */
  /* external model (奶龙.glb inlined by build.ps1 as window.__NAIDONG_GLB) */
  /* ------------------------------------------------------------------ */
  function addRimToExternalMaterial(mm) {
    if (!mm || !(mm.isMeshStandardMaterial || mm.isMeshPhysicalMaterial)) return;
    mm.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: new Color(0xfff3cc) };
      shader.uniforms.uRimStrength = { value: 0.0 };
      shader.uniforms.uRimPower = { value: 2.2 };
      shader.fragmentShader = "uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n" + shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 Vv = normalize(vViewPosition);
          float fr = 1.0 - clamp(dot(normalize(vNormal), Vv), 0.0, 1.0);
          float upMask = clamp(vNormal.y * 1.55 + 0.62, 0.0, 1.0) * (gl_FrontFacing ? 1.0 : 0.0);
          totalEmissiveRadiance += uRimColor * pow(fr, uRimPower) * uRimStrength * upMask;
        }`
      );
      mm.userData.shader = shader;
    };
    mm.customProgramCacheKey = () => "rim-ext";
    rimMats.push(mm);
  }

  function adoptExternalModel(root, scaleHint) {
    for (const m of charMeshes.slice()) {
      if (m.parent) m.parent.remove(m);
    }
    charMeshes.length = 0;
    charMats.clear();
    haloMesh.visible = false;

    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const size = new Vector3();
    box.getSize(size);
    const s = (scaleHint || HH) / Math.max(1e-4, size.y);
    root.rotation.y = -Math.PI / 2;
    root.scale.multiplyScalar(s);
    root.updateMatrixWorld(true);
    const box2 = new Box3().setFromObject(root);
    const ctr = new Vector3();
    box2.getCenter(ctr);
    root.position.x -= ctr.x;
    root.position.z -= ctr.z;
    root.position.y -= box2.min.y;

    charModel.add(root);
    charModel.updateMatrixWorld(true);

    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      charMeshes.push(o);
      o.geometry.computeBoundingSphere();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mm of mats) {
        if (!mm) continue;
        
        if (mm.map) {
          mm.map.colorSpace = SRGBColorSpace;
          mm.map.generateMipmaps = false;
          mm.map.minFilter = LinearFilter;
          mm.map.magFilter = LinearFilter;
          mm.map.needsUpdate = true;
        }
        mm.side = FrontSide;
        mm.transparent = true;
        mm.depthWrite = true;
        if (mm.emissive && mm.emissiveIntensity !== undefined) {
          mm.emissiveIntensity = Math.max(mm.emissiveIntensity || 0, 0.12);
        }
        addRimToExternalMaterial(mm);
        charMats.add(mm);
      }
    });
    // inner shell: hides the pinholes left by decimation, adds a warm underglow
    const shellMat = new MeshBasicMaterial({ color: 0xb9812c, side: BackSide });
    const shellRoot = root.clone(true);
    shellRoot.traverse((o) => {
      if (o.isMesh) o.material = shellMat;
    });
    shellRoot.scale.multiplyScalar(1.004);
    charModel.add(shellRoot);
    charMats.add(shellMat);

    setCharOpacity(0);
  }

  async function inflateModel(b64) {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    if (typeof DecompressionStream === "undefined") return u8.buffer;
    const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(st).arrayBuffer();
  }

  function loadExternalCharacter(b64, done) {
    try {
      const loader = new GLTFLoader();
      inflateModel(b64).then((buf) => {
        loader.parse(buf, "", (gltf) => {
          adoptExternalModel(gltf.scene);
          done();
        }, (err) => {
          showErr("MODEL ERROR: " + (err && err.message ? err.message : err));
          done();
        });
      }).catch((e) => {
        showErr("INFLATE ERROR: " + e.message);
        done();
      });
    } catch (e) {
      showErr("MODEL EXCEPTION: " + e.message);
      done();
    }
  }

  /* ---------------- circular photo medallions orbiting the character ---------------- */
  photoGroup.position.set(0, -1.05 + HH / 2 - 0.155, 0.25);
  const bubbles = [];
  let hoveredBubble = null;

  /* ---------------- burst cloud: 奶龙散成满屏光点，照片混在里面 ---------------- */
  const BURST_CENTER = new Vector3(0, 0.85, 0);
  const burstGroup = new Group();
  subject.add(burstGroup);
  let burstTarget = 0;
  let burstEx = 0;
  let burstFrom = 0;
  let burstT0 = 0;
  let burstYaw0 = 0;
  const burstSpecs = [];
  {
    const palette = [0xffc247, 0xffd786, 0xffae2b, 0xfff0c0, 0xd8232f, 0x1f8f6a, 0x39c2b0, 0xeef6ff];
    const mkMesh = (geo, n) => {
      const mesh = new InstancedMesh(geo, new MeshBasicMaterial({ toneMapped: true }), n);
      mesh.frustumCulled = false;
      mesh.visible = false;
      burstGroup.add(mesh);
      return mesh;
    };
    const sph = mkMesh(new SphereGeometry(1, 8, 6), 1200);
    const box = mkMesh(new BoxGeometry(1, 1, 1), 900);
    const add = (mesh, count, sMin, sMax, dMin, dMax) => {
      for (let i = 0; i < count; i++) {
        const dir = new Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1));
        if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
        dir.normalize();
        dir.y = dir.y * 1.08 + 0.04;
        burstSpecs.push({
          mesh,
          i,
          dir,
          dist: dMin + (dMax - dMin) * Math.pow(Math.random(), 0.62),
          size: rand(sMin, sMax),
          axis: new Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
          spin: rand(0.6, 2.4) * (Math.random() < 0.5 ? -1 : 1),
          ph: rand(2, 9),
        });
        mesh.setColorAt(i, new Color(palette[(Math.random() * palette.length) | 0]));
      }
    };
    add(sph, 1200, 0.013, 0.055, 0.30, 3.4);
    add(box, 900, 0.013, 0.05, 0.30, 3.3);
    if (sph.instanceColor) sph.instanceColor.needsUpdate = true;
    if (box.instanceColor) box.instanceColor.needsUpdate = true;
  }
  const burstMeshes = burstGroup.children.slice();
  const _bm = new Matrix4();
  const _bq = new Quaternion();
  const _bv = new Vector3();
  const _bs = new Vector3();
  function updateBurst() {
    for (const mesh of burstMeshes) mesh.visible = burstEx > 0.003;
    if (burstEx <= 0.003) return;
    for (const s of burstSpecs) {
      const ang = burstEx * s.spin * 1.1 + elapsed * 0.12 * s.spin;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = s.dir.x * ca + s.dir.z * sa;
      const dz = -s.dir.x * sa + s.dir.z * ca;
      const rad = (0.09 + s.dist * burstEx) * (1 + 0.045 * Math.sin(elapsed * s.ph * 0.6 + s.i));
      _bv.set(
        BURST_CENTER.x + dx * rad * 1.12,
        BURST_CENTER.y + s.dir.y * rad * 1.02,
        BURST_CENTER.z + dz * rad * 1.12
      );
      _bq.setFromAxisAngle(s.axis, burstEx * 3.4 * s.spin + elapsed * 0.5 * s.spin);
      _bs.setScalar(s.size * (0.4 + 0.6 * burstEx));
      _bm.compose(_bv, _bq, _bs);
      s.mesh.setMatrixAt(s.i, _bm);
    }
    for (const mesh of burstMeshes) mesh.instanceMatrix.needsUpdate = true;
  }
  const burstBtn = document.getElementById("burst");
  if (burstBtn) {
    burstBtn.addEventListener("click", () => {
      burstFrom = burstEx;
      burstTarget = burstTarget > 0.5 ? 0 : 1;
      burstT0 = performance.now();
      if (burstTarget > 0.5) burstYaw0 = drag.yaw;
      burstBtn.classList.toggle("on", burstTarget > 0.5);
    });
  }

  function makeMedallionTexture(img, size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const R = size / 2;
    const rPhoto = R * 0.845;

    // soft outer halo
    const gl = g.createRadialGradient(R, R, rPhoto * 0.9, R, R, R);
    gl.addColorStop(0, "rgba(255,226,160,0.55)");
    gl.addColorStop(0.5, "rgba(255,200,110,0.18)");
    gl.addColorStop(1, "rgba(255,200,110,0)");
    g.fillStyle = gl;
    g.fillRect(0, 0, size, size);

    // photo, cover-cropped into the circle
    g.save();
    g.beginPath();
    g.arc(R, R, rPhoto, 0, Math.PI * 2);
    g.clip();
    const s = Math.max((rPhoto * 2) / img.width, (rPhoto * 2) / img.height);
    const w = img.width * s;
    const h = img.height * s;
    g.drawImage(img, R - w / 2, R - h / 2, w, h);
    // warm vignette
    const vg = g.createRadialGradient(R, R, rPhoto * 0.45, R, R, rPhoto);
    vg.addColorStop(0, "rgba(255,200,120,0)");
    vg.addColorStop(0.75, "rgba(96,58,16,0.16)");
    vg.addColorStop(1, "rgba(70,40,8,0.5)");
    g.fillStyle = vg;
    g.fillRect(0, 0, size, size);
    // glassy top-left highlight
    const hi = g.createRadialGradient(R - rPhoto * 0.34, R - rPhoto * 0.42, rPhoto * 0.03, R - rPhoto * 0.3, R - rPhoto * 0.36, rPhoto * 0.85);
    hi.addColorStop(0, "rgba(255,255,255,0.42)");
    hi.addColorStop(0.45, "rgba(255,255,255,0.10)");
    hi.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hi;
    g.beginPath();
    g.arc(R, R, rPhoto, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // white spacing ring
    g.lineWidth = size * 0.028;
    g.strokeStyle = "rgba(255,252,240,0.92)";
    g.beginPath();
    g.arc(R, R, rPhoto, 0, Math.PI * 2);
    g.stroke();

    // gold ring
    const gold = g.createLinearGradient(0, 0, size, size);
    gold.addColorStop(0, "#fff8dd");
    gold.addColorStop(0.28, "#ffd07a");
    gold.addColorStop(0.5, "#fff2c8");
    gold.addColorStop(0.72, "#e3a349");
    gold.addColorStop(1, "#c8862f");
    g.lineWidth = size * 0.034;
    g.strokeStyle = gold;
    g.beginPath();
    g.arc(R, R, rPhoto + size * 0.02, 0, Math.PI * 2);
    g.stroke();

    // thin inner hairline
    g.lineWidth = size * 0.006;
    g.strokeStyle = "rgba(255,255,255,0.6)";
    g.beginPath();
    g.arc(R, R, rPhoto - size * 0.02, 0, Math.PI * 2);
    g.stroke();

    const tx = new CanvasTexture(c);
    tx.colorSpace = SRGBColorSpace;
    tx.anisotropy = 4;
    return tx;
  }

  // one photo bubble; also used by the "添加图片" button so picked files join the orbit
  const photoSrc = [];
  function addPhotoBubble(src, appear, isFoot) {
    const img = new Image();
    img.onload = () => {
      const i = bubbles.length;
      const uid = i;
      const n = Math.max(12, i + 1);
      const mat = new SpriteMaterial({
        map: makeMedallionTexture(img, 512),
        transparent: true,
        depthWrite: false,
        depthTest: true, // 被奶龙正常遮挡
        opacity: 0,
      });
      const sp = new Sprite(mat);
      const a0 = (i / n) * Math.PI * 2 + 0.4;
      const rad = 1.72 + ((i * 7) % 3) * 0.3;
      const yy = 1.08 - ((i * 0.618034) % 1) * 1.85;
      const sc = 0.40 + ((i * 37) % 10) * 0.022;
      const gd = new Vector3(rand(-1, 1), rand(-1, 1) * 0.9, rand(-1, 1));
      if (gd.lengthSq() < 1e-4) gd.set(0.4, 0.3, 0.2);
      gd.normalize();
      gd.multiplyScalar(1.7 + ((i * 0.29) % 1) * 1.7);
      gd.y *= 0.92;
      sp.userData = {
        a0: a0,
        rad: rad,
        yy: yy,
        spd: 0.042 + ((i * 13) % 5) * 0.008,
        phase: i * 1.73,
        idx: i,
        uid: uid,
        appear: appear === undefined ? 7.0 + i * 0.14 : appear,
        foot: !!isFoot,
        sc: sc,
        sx: gd.x,
        sy: gd.y,
        sz: gd.z,
      };
      sp.position.set(Math.cos(a0) * rad, yy, Math.sin(a0) * rad * 0.55 - 0.25);
      sp.scale.setScalar(sc * 0.001);
      sp.renderOrder = 20;
      photoGroup.add(sp);
      bubbles.push(sp);
      photoSrc[i] = src;
      relayoutBubbles();
    };
    img.src = src;
  }

  // keep the ring evenly spaced no matter how many photos exist
  function relayoutBubbles() {
    const n = bubbles.length || 1;
    bubbles.forEach((sp, idx) => {
      sp.userData.a0 = (idx / n) * Math.PI * 2 + 0.4;
      sp.userData.idx = idx;
    });
  }

  function initPhotoBubbles() {
    const list = window.__PHOTOS || [];
    const nm = window.__PHOTO_NAMES || [];
    list.forEach((src, i) => addPhotoBubble(src, 7.0 + i * 0.14, /foot/i.test(nm[i] || "")));
    // files saved into resources/images by the helper server
    const extra = (window.__LOCAL_MEDIA && window.__LOCAL_MEDIA.images) || [];
    const known = window.__PHOTO_NAMES || [];
    extra.forEach((f, k) => {
      const base = String(f).replace(/\.[^.]+$/, "");
      if (known.indexOf(base) >= 0) return;
      const emb = (window.__LOCAL_MEDIA && window.__LOCAL_MEDIA.data && window.__LOCAL_MEDIA.data[f]) || null;
      addPhotoBubble(emb || ("resources/images/" + f), 7.0 + k * 0.14);
    });
  }

  function updateBubbles() {
    for (const sp of bubbles) {
      const u = sp.userData;
      const nAll = bubbles.length || 1;
      const uidSlot = u.uid === undefined ? u.idx : u.uid;
      const ang = (uidSlot / nAll) * Math.PI * 2 + 0.4 + t * u.spd;
      const rx = Math.cos(ang) * u.rad;
      const rz = Math.sin(ang) * u.rad * 0.55 - 0.25;
      const ry = u.yy + Math.sin(t * 0.85 + u.phase) * 0.1;
      const k = burstEx;
      if (k > 0.003) {
        // scattered inside the burst cloud, still orbiting slowly
        sp.position.set(
          lerp2(rx, u.sx, k),
          lerp2(ry, 0.16 + u.sy + Math.sin(t * 0.9 + u.phase) * 0.12, k),
          lerp2(rz, u.sz - 0.25, k)
        );
      } else {
        sp.position.set(rx, ry, rz);
      }
      const ap = smoothstep(u.appear, u.appear + 1.1, t);
      const hov = hoveredBubble === sp ? 1.14 : 1;
      // slight depth cue: nearer ones read a touch larger
      const depth = 1 - sp.position.z * 0.05;
      sp.scale.setScalar(Math.max(0.0001, u.sc * ap * hov * depth * (1 + 0.016 * Math.sin(t * 1.7 + u.phase)) * (1 - 0.22 * k)));
      sp.material.opacity = ap * 0.97;
      sp.visible = ap > 0.01;
    }
  }

  const ray = new Raycaster();
  const ndc = new Vector2();
  function pickBubble(clientX, clientY) {
    if (!bubbles.length) return null;
    const r = canvas.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(bubbles.filter((b) => b.visible), false);
    for (const h of hits) {
      if (h.object.material.opacity > 0.4) return h.object;
    }
    return null;
  }

  const lbEl = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");

  /* ---------------- bubble audio: photos play a random track, the foot plays 大东北 ---------------- */
  const TRACKS = [
    { name: "半句再见", src: "resources/mic/半句再见.mp3" },
    { name: "恋人", src: "resources/mic/恋人.mp3" },
    { name: "大东北", src: "resources/mic/大东北.mp3" },
  ];
  const FOOT_TRACK = TRACKS[TRACKS.length - 1];
  const PLAIN_TRACKS = TRACKS.slice(0, -1);
  for (const a of (window.__LOCAL_MEDIA && window.__LOCAL_MEDIA.audio) || []) {
    const nm = String((a && a.name) || "");
    if (nm === TRACKS[TRACKS.length - 1].name) continue;
    if (TRACKS.some((tr) => tr.name === nm)) continue;
    PLAIN_TRACKS.push({ name: nm, src: "resources/mic/" + a.file });
  }
  let bgm = null;
  function stopBgm() {
    if (!bgm) return;
    try {
      bgm.pause();
      bgm.currentTime = 0;
    } catch (e) {}
    bgm = null;
    window.__BGM = null;
  }
  function playBgm(track) {
    stopBgm();
    if (!track) return;
    // window.Audio is shadowed by three.js Audio inside this bundle
    const a = document.createElement("audio");
    a.src = encodeURI(track.src);
    a.preload = "auto";
    a.loop = true;
    a.volume = 0.9;
    const p = a.play();
    if (p && p.catch) p.catch(() => {});
    bgm = a;
    window.__BGM = a;
  }
  function isFootPhoto(i) {
    for (const sp of bubbles) {
      if (sp.userData && sp.userData.idx === i) return !!sp.userData.foot;
    }
    return false;
  }

  function openLightbox(i) {
    const src = photoSrc[i] || (window.__PHOTOS || [])[i];
    if (!src) return;
    lbImg.src = src;
    lbEl.classList.add("open");
    if (isFootPhoto(i)) {
      playBgm(FOOT_TRACK);
    } else {
      playBgm(PLAIN_TRACKS[Math.floor(Math.random() * PLAIN_TRACKS.length)]);
    }
  }
  function closeLightbox() {
    lbEl.classList.remove("open");
    stopBgm();
  }
  lbEl.addEventListener("click", closeLightbox);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLightbox();
  });

  // hooks for the top-left buttons (local files -> orbit ring / playlist)
  window.__xmasAPI = {
    addPhoto(url) {
      addPhotoBubble(url, t - 0.55);
    },
    addTrack(name, url) {
      PLAIN_TRACKS.push({ name: name, src: url });
      return PLAIN_TRACKS.length;
    },
    stats() {
      return { bubbles: bubbles.length, tracks: PLAIN_TRACKS.length };
    },
    bubbleStats() {
      const seen = new Set();
      let vis = 0;
      for (const sp of bubbles) {
        if (sp.visible && sp.material.opacity > 0.4) vis += 1;
        seen.add(Math.round(sp.position.x * 20) + ":" + Math.round(sp.position.y * 20) + ":" + Math.round(sp.position.z * 20));
      }
      return { total: bubbles.length, visible: vis, unique: seen.size };
    },
  };

  function initCharacterScene() {
    computeSamplePts();
    rebuildBodyParticles();
    initPhotoBubbles();
  }

  const __packed = window.__NAIDONG_GLB_GZ || window.__NAIDONG_GLB;
  if (__packed) {
    loadExternalCharacter(__packed, initCharacterScene);
  } else {
    initCharacterScene();
  }

  updateTimeline(t);
  requestAnimationFrame(tick);
