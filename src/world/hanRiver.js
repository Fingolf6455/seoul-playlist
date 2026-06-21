import * as THREE from 'three';

// createHanRiver(game, opts) -> { mesh, update(dt) }
//   A flat toon-styled water plane lying in the XZ plane.
//   Day:   soft blue ripple.
//   Night: liquid-neon ripple (cyan/magenta) whose glow is driven by
//          game.time.value (1 at midnight, 0 at noon).
//   Planar reflection is added ONLY when game.quality.reflections is true,
//   rendered to a small render target and blended into the surface.
//
// opts: { width=120, depth=40, center:[x,z]=[0,0], y=0.02 }
export function createHanRiver(game, opts = {}) {
  const {
    width = 120,
    depth = 40,
    center = [0, 0],
    y = 0.02,
  } = opts;

  const reflections = !!(game.quality && game.quality.reflections);

  const geo = new THREE.PlaneGeometry(width, depth, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },                 // 0 day -> 1 night, from game.time.value
    uDayColor: { value: new THREE.Color('#5ea7e0') },
    uDayDeep: { value: new THREE.Color('#2f6aa8') },
    uNeonA: { value: new THREE.Color('#19d6e6') },   // cyan
    uNeonB: { value: new THREE.Color('#ff37c7') },   // magenta
    uReflect: { value: reflections ? 1.0 : 0.0 },
    uReflectMap: { value: null },
    uReflectStrength: { value: 0.35 },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec4 vScreen;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec4 clip = projectionMatrix * viewMatrix * world;
        vScreen = clip;
        gl_Position = clip;
      }
    `,
    fragmentShader: /* glsl */`
      precision highp float;
      varying vec2 vUv;
      varying vec4 vScreen;
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uDayColor;
      uniform vec3 uDayDeep;
      uniform vec3 uNeonA;
      uniform vec3 uNeonB;
      uniform float uReflect;
      uniform sampler2D uReflectMap;
      uniform float uReflectStrength;

      // Cheap layered ripple — sum of moving sine bands, quantised toward toon look.
      float ripple(vec2 uv, float t) {
        float a = sin((uv.x * 26.0) + t * 1.3);
        float b = sin((uv.y * 18.0) - t * 0.9 + uv.x * 6.0);
        float c = sin((uv.x * 9.0 + uv.y * 11.0) + t * 0.6);
        return (a + b + c) / 3.0;
      }

      void main() {
        float t = uTime;
        float r = ripple(vUv, t);
        // Soft 3-band cel quantisation to match the toon world.
        float band = floor((r * 0.5 + 0.5) * 3.0) / 3.0;
        float crest = smoothstep(0.55, 1.0, r * 0.5 + 0.5);

        // Day surface: blue gradient + bright crests.
        vec3 day = mix(uDayDeep, uDayColor, band);
        day += crest * 0.25;

        // Night surface: liquid neon — interleaved cyan/magenta moving bands + glow.
        float neonMix = sin(vUv.x * 14.0 + vUv.y * 8.0 + t * 1.6) * 0.5 + 0.5;
        vec3 neon = mix(uNeonA, uNeonB, neonMix);
        // Glowing crests; multiply so deep night reads as emissive ribbons.
        neon *= 0.35 + band * 0.6;
        neon += crest * neon * 1.4;

        vec3 col = mix(day, neon, uNight);

        // Optional planar reflection (high quality only).
        if (uReflect > 0.5) {
          vec2 ndc = vScreen.xy / vScreen.w;
          vec2 ruv = ndc * 0.5 + 0.5;
          ruv.x = 1.0 - ruv.x;                  // mirror across the water plane
          ruv += r * 0.012;                     // ripple distortion
          ruv = clamp(ruv, 0.001, 0.999);
          vec3 refl = texture2D(uReflectMap, ruv).rgb;
          col = mix(col, refl, uReflectStrength * (1.0 - uNight * 0.4));
        }

        float alpha = mix(0.82, 0.94, uNight);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(center[0], y, center[1]);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;

  // ---- Optional planar reflection setup (high quality only) ----
  let target = null;
  let reflCamera = null;
  let reflMatrix = null;
  if (reflections) {
    target = new THREE.WebGLRenderTarget(512, 256, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    uniforms.uReflectMap.value = target.texture;
    reflCamera = new THREE.PerspectiveCamera();
    reflMatrix = new THREE.Matrix4();
  }

  let elapsed = 0;
  let reflTick = 0;

  function renderReflection() {
    const { renderer, scene, camera } = game;
    if (!renderer || !scene || !camera || !target) return;

    // Mirror the main camera across the water plane (y = mesh.position.y).
    const planeY = mesh.position.y;
    reflCamera.copy(camera);
    const p = camera.position;
    reflCamera.position.set(p.x, 2 * planeY - p.y, p.z);
    // Reflect the orientation by flipping the up + look direction in Y.
    reflMatrix.makeScale(1, -1, 1);
    reflCamera.matrixWorld.copy(camera.matrixWorld).premultiply(reflMatrix);
    reflCamera.matrixWorldInverse.copy(reflCamera.matrixWorld).invert();
    reflCamera.matrixWorldAutoUpdate = false;

    const prevTarget = renderer.getRenderTarget();
    const prevVisible = mesh.visible;
    mesh.visible = false; // never reflect ourselves
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, reflCamera);
    renderer.setRenderTarget(prevTarget);
    mesh.visible = prevVisible;
  }

  function update(dt) {
    if (game.settings && game.settings.reduceMotion) {
      // Hold a static surface; still respond to day/night.
    } else {
      elapsed += dt;
      uniforms.uTime.value = elapsed;
    }

    // Day/night blend straight from the time scalar.
    // game.time.value: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset.
    const t = (game.time && typeof game.time.value === 'number') ? game.time.value : 0.5;
    const elevation = Math.sin((t - 0.25) * Math.PI * 2);     // -1..1
    const night = Math.min(Math.max(0.5 - elevation * 0.7, 0), 1);
    uniforms.uNight.value = night;

    if (reflections && target) {
      // Reflection is expensive — refresh every other frame.
      reflTick = (reflTick + 1) % 2;
      if (reflTick === 0) renderReflection();
    }
  }

  function dispose() {
    geo.dispose();
    material.dispose();
    if (target) target.dispose();
  }

  return { mesh, update, dispose };
}
