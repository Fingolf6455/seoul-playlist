import * as THREE from 'three';

// Inverted-hull outline: a back-face shell extruded along vertex normals.
// Added as a child of `mesh` so it inherits the mesh transform.
export function addOutline(mesh, { thickness = 0.04, color = 0x16213a } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      outlineThickness: { value: thickness },
      outlineColor: { value: new THREE.Color(color) },
    },
    vertexShader: `
      uniform float outlineThickness;
      void main() {
        vec3 p = position + normal * outlineThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 outlineColor;
      void main() { gl_FragColor = vec4(outlineColor, 1.0); }`,
    side: THREE.BackSide,
  });
  const shell = new THREE.Mesh(mesh.geometry, mat);
  shell.castShadow = false;
  shell.receiveShadow = false;
  mesh.add(shell);
  return shell;
}
