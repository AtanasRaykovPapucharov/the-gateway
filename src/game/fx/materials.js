import * as THREE from 'three'

export const shared = { time: { value: 0 }, player: { value: new THREE.Vector3(0, -999, 0) } }

const NOISE = /* glsl */`
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453123); }
float vnoise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0.; float a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p*=2.03; a*=.5;} return s; }
`

/** Gradient sky dome with sun glow & optional nebula */
export function makeSky (pal) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(pal.top) },
      horizon: { value: new THREE.Color(pal.horizon) },
      bottom: { value: new THREE.Color(pal.bottom) },
      sunDir: { value: new THREE.Vector3(...pal.sunDir).normalize() },
      sunColor: { value: new THREE.Color(pal.sunColor || '#fff2c4') },
      sunSize: { value: pal.sunSize ?? 1 },
      nebula: { value: pal.nebula || 0 },
      nebA: { value: new THREE.Color(pal.nebA || '#7a3cff') },
      nebB: { value: new THREE.Color(pal.nebB || '#2cc6ff') },
      time: shared.time
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 top, horizon, bottom, sunDir, sunColor, nebA, nebB; uniform float nebula, time, sunSize;
      varying vec3 vDir;
      ${NOISE}
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = h > 0. ? mix(horizon, top, pow(clamp(h,0.,1.), .55)) : mix(horizon, bottom, pow(clamp(-h,0.,1.), .45));
        float s = max(dot(d, normalize(sunDir)), 0.);
        col += sunColor * (smoothstep(1. - .0009*sunSize, 1. - .0006*sunSize, s) * 2.5 + pow(s, 10.) * .45 + pow(s, 3.) * .12);
        if (nebula > 0.) {
          vec2 uv = vec2(atan(d.z, d.x) * 1.2, d.y * 2.4);
          float n = fbm(uv * 1.6 + vec2(time * .006, 0.));
          float m = fbm(uv * 3.1 - vec2(0., time * .004) + n);
          col += nebula * (nebA * pow(n, 2.2) * 1.4 + nebB * pow(m, 3.) * 1.6);
        }
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), mat)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return mesh
}

/** Twinkling star field */
export function makeStars (count = 1600, intensity = 1) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1; const t = Math.random() * Math.PI * 2
    const r = Math.sqrt(1 - u * u)
    const y = Math.abs(u) * 0.95 + 0.05
    pos.set([Math.cos(t) * r * 430, y * 430, Math.sin(t) * r * 430], i * 3)
    seed[i] = Math.random()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { time: shared.time, intensity: { value: intensity } },
    vertexShader: /* glsl */`attribute float seed; uniform float time; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = 1.2 + seed * 2.6; vA = .45 + .55 * sin(time * (1. + seed * 3.) + seed * 40.); }`,
    fragmentShader: /* glsl */`uniform float intensity; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA * intensity; gl_FragColor = vec4(vec3(1., .96, .9) * a * 1.6, a); }`
  })
  const p = new THREE.Points(g, m)
  p.frustumCulled = false
  p.renderOrder = -9
  return p
}

/** Low-poly animated water with shore foam (uses a ground height texture) */
export function makeWater ({ size = 700, level = 0, shallow = '#5ad1d6', deep = '#1d4f8a', foam = '#ffffff', fog, heightTex, terrainSize, opacity = 0.88, sunDir = [0.5, 0.6, 0.3] }) {
  const g = new THREE.PlaneGeometry(size, size, 140, 140)
  g.rotateX(-Math.PI / 2)
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      time: shared.time,
      level: { value: level },
      shallow: { value: new THREE.Color(shallow) },
      deep: { value: new THREE.Color(deep) },
      foam: { value: new THREE.Color(foam) },
      fogColor: { value: new THREE.Color(fog.color) },
      fogDensity: { value: fog.density },
      hTex: { value: heightTex },
      tSize: { value: terrainSize },
      opacity: { value: opacity },
      sunDir: { value: new THREE.Vector3(...sunDir).normalize() }
    },
    vertexShader: /* glsl */`
      uniform float time, level; varying vec3 vW; varying float vFogDepth;
      void main(){
        vec3 p = position; vec4 w = modelMatrix * vec4(p, 1.);
        w.y = level + sin(w.x * .18 + time * 1.3) * .18 + cos(w.z * .21 + time * 1.1) * .16 + sin((w.x + w.z) * .07 + time * .7) * .22;
        vW = w.xyz; vec4 mv = viewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform vec3 shallow, deep, foam, fogColor, sunDir; uniform float fogDensity, tSize, time, level, opacity; uniform sampler2D hTex;
      varying vec3 vW; varying float vFogDepth;
      void main(){
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.y < 0.) n = -n;
        vec2 uv = vW.xz / tSize + .5;
        float ground = (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) ? texture2D(hTex, uv).r : -40.;
        float depth = level - ground;
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1. - max(dot(n, V), 0.), 3.);
        vec3 col = mix(shallow, deep, smoothstep(.3, 6., depth));
        col = mix(col, col * 1.35 + .08, fres * .6);
        float diff = max(dot(n, sunDir), 0.);
        col *= .75 + diff * .35;
        vec3 H = normalize(sunDir + V);
        col += pow(max(dot(n, H), 0.), 90.) * 1.2;
        float f = smoothstep(.55, 0., depth + sin(time * 2. + vW.x * .8 + vW.z * .6) * .12);
        col = mix(col, foam * .95, f * .8);
        float a = mix(opacity, 1., f) * smoothstep(-.6, .2, depth);
        float fogF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        col = mix(col, fogColor, fogF);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`
  })
  const m = new THREE.Mesh(g, mat)
  m.renderOrder = 2
  return m
}

/** Inject wind sway into an instanced vertex-coloured standard material */
export function windMaterial (opts = {}, strength = 0.25, push = strength >= 0.1) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, ...opts })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.time = shared.time
    sh.uniforms.playerPos = shared.player
    sh.vertexShader = 'uniform float time; uniform vec3 playerPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.);
      #endif
      float sway = max(transformed.y, 0.);
      transformed.x += sin(time * 1.7 + ip.x * .15 + ip.z * .1) * ${strength.toFixed(3)} * sway * sway;
      transformed.z += cos(time * 1.3 + ip.z * .17) * ${(strength * 0.6).toFixed(3)} * sway * sway;
      ${push ? `
      #ifdef USE_INSTANCING
      {
        vec2 away = ip.xz - playerPos.xz;
        float pd = length(away);
        float bend = smoothstep(1.9, 0.2, pd) * step(abs(ip.y - playerPos.y), 2.5);
        if (bend > 0.0) {
          mat3 im = mat3(instanceMatrix);
          float sc = length(im[0]);
          vec3 wdir = vec3(away / max(pd, 0.001), 0.0).xzy;
          vec3 ldir = transpose(im) * wdir / (sc * sc);
          transformed += ldir * bend * sway * 0.75;
          transformed.y -= bend * sway * 0.25;
        }
      }
      #endif` : ''}
    `)
  }
  m.customProgramCacheKey = () => `wind-${strength}-${push}`
  return m
}

/** Swirling portal surface */
export function makePortalMaterial (c1, c2) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { time: shared.time, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) }, open: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */`
      uniform float time, open; uniform vec3 c1, c2; varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 p = vUv * 2. - 1.; float r = length(p); float a = atan(p.y, p.x);
        float sw = fbm(vec2(a * 1.6 + r * 4. - time * 1.2, r * 3. - time * .8));
        float rings = sin(r * 18. - time * 4. + sw * 6.) * .5 + .5;
        vec3 col = mix(c1, c2, sw) * (1.2 + rings * .8);
        col += vec3(1.) * smoothstep(.45, 0., r) * 1.6;
        float edge = smoothstep(1., .82, r);
        float alpha = edge * open;
        gl_FragColor = vec4(col * 1.4, alpha);
      }`
  })
}

/** Progress ring decal */
export function makeRingMaterial (color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { progress: { value: 0 }, color: { value: new THREE.Color(color) }, time: shared.time, uActive: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */`
      uniform float progress, time, uActive; uniform vec3 color; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2. - 1.; float r = length(p); float a = atan(p.y, p.x) / 6.28318 + .5;
        float band = smoothstep(.78, .82, r) * smoothstep(1., .96, r);
        float fill = step(a, progress);
        float pulse = .35 + .25 * sin(time * 3.);
        float inner = smoothstep(.8, .0, r) * .12 * (.5 + uActive);
        vec3 col = color * (band * (pulse + fill * 1.6) + inner);
        gl_FragColor = vec4(col, max(band * (pulse + fill), inner));
      }`
  })
}

/** Generic drifting particles (pollen, snow, fireflies, petals, sand, stardust) */
export function makeParticles ({ count = 400, area = 160, height = [0, 20], color = '#ffffff', color2 = null, size = 3, drift = [0, -1, 0], sway = 1, twinkle = 0.5, center = [0, 0, 0], additive = true }) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  const col = new Float32Array(count * 3)
  const ca = new THREE.Color(color); const cb = new THREE.Color(color2 || color)
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * area, height[0] + Math.random() * (height[1] - height[0]), (Math.random() - 0.5) * area], i * 3)
    seed[i] = Math.random()
    const c = ca.clone().lerp(cb, Math.random())
    col.set([c.r, c.g, c.b], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
  g.setAttribute('pcolor', new THREE.BufferAttribute(col, 3))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      time: shared.time, area: { value: area }, hmin: { value: height[0] }, hrange: { value: height[1] - height[0] },
      drift: { value: new THREE.Vector3(...drift) }, sway: { value: sway }, size: { value: size }, twinkle: { value: twinkle },
      center: { value: new THREE.Vector3(...center) }, pr: { value: Math.min(window.devicePixelRatio, 2) }
    },
    vertexShader: /* glsl */`
      attribute float seed; attribute vec3 pcolor; uniform float time, area, hmin, hrange, sway, size, twinkle, pr; uniform vec3 drift, center;
      varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position + drift * time * (.6 + seed * .8);
        p.x += sin(time * .7 + seed * 30.) * sway * 2.; p.z += cos(time * .5 + seed * 20.) * sway * 2.;
        p.xz = mod(p.xz - center.xz + area * .5, area) - area * .5 + center.xz;
        p.y = hmin + mod(p.y - hmin, hrange);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * pr * (60. / -mv.z) * (.6 + seed * .8);
        vC = pcolor; vA = 1. - twinkle + twinkle * (.5 + .5 * sin(time * (1.5 + seed * 4.) + seed * 50.));
        vA *= smoothstep(140., 40., -mv.z);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d) * vA; if (a < .01) discard; gl_FragColor = vec4(vC * 1.6, a); }`
  })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  return pts
}

/** Aurora ribbon */
export function makeAurora (c1 = '#5affc8', c2 = '#b06cff') {
  const g = new THREE.PlaneGeometry(500, 70, 80, 1)
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { time: shared.time, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) }, power: { value: 0.8 } },
    vertexShader: /* glsl */`uniform float time; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * .02 + time * .3) * 30. + sin(p.x * .05 + time * .5) * 8.; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
    fragmentShader: /* glsl */`uniform float time, power; uniform vec3 c1, c2; varying vec2 vUv;
      void main(){ float v = vUv.y; float stripes = .5 + .5 * sin(vUv.x * 120. + time * 1.5 + sin(vUv.x * 30. + time) * 3.);
        float a = smoothstep(0., .25, v) * smoothstep(1., .35, v) * (.4 + .6 * stripes) * power;
        vec3 col = mix(c1, c2, v); gl_FragColor = vec4(col * a, a); }`
  })
  return new THREE.Mesh(g, m)
}
