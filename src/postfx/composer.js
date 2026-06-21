import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { makeSobelPass } from './sobel.js';

// ComposerSystem — wraps EffectComposer with bloom + sobel ink.
// Bloom is added once at build time only if game.quality.bloom.
// Sobel is created lazily on first enable (desktop Settings toggle) and gated
// by pass.enabled. When no effect pass is active, render() bypasses the
// composer entirely and calls renderer.render(scene, camera).
export function createComposer(game) {
  const { renderer, scene, camera, quality } = game;

  const composer = new EffectComposer(renderer);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let bloomPass = null;
  if (quality.bloom) {
    const size = renderer.getSize(new THREE.Vector2());
    // (resolution, strength, radius, threshold) — strength starts low; TimeSystem drives it.
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.2, // strength
      0.4, // radius
      0.85, // threshold (only bright neon/emissive blooms)
    );
    composer.addPass(bloomPass);
  }

  let sobelPass = null; // created lazily on first setSobel(true)

  function deviceSize() {
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    return { w: size.width * pr, h: size.height * pr };
  }

  function ensureSobel() {
    if (sobelPass) return sobelPass;
    const { w, h } = deviceSize();
    sobelPass = makeSobelPass(w, h);
    // Sobel ink should be the last pass so it inks the final composited image.
    composer.addPass(sobelPass);
    return sobelPass;
  }

  // True when at least one effect pass actually contributes output.
  function hasActivePass() {
    if (bloomPass && bloomPass.enabled) return true;
    if (sobelPass && sobelPass.enabled) return true;
    return false;
  }

  function render() {
    if (hasActivePass()) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

  function setSize(w, h) {
    composer.setSize(w, h);
    if (sobelPass) {
      const { w: dw, h: dh } = deviceSize();
      sobelPass.resize(dw, dh);
    }
  }

  function setBloom(strength) {
    if (!bloomPass) return;
    bloomPass.strength = Math.max(0, Math.min(3, strength));
  }

  function setSobel(enabled) {
    quality.sobel = !!enabled;
    if (!enabled) {
      if (sobelPass) sobelPass.enabled = false;
      return;
    }
    const pass = ensureSobel();
    pass.enabled = true;
    const { w, h } = deviceSize();
    pass.resize(w, h);
  }

  // Honour an initial quality.sobel flag (e.g. restored from settings).
  if (quality.sobel) setSobel(true);

  return {
    render,
    setSize,
    setBloom,
    setSobel,
    get bloomPass() { return bloomPass; },
  };
}
