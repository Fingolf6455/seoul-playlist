import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Screen-space luminance Sobel edge ink over tDiffuse.
// Dark lines composited over the original colour — no normal buffer.
// `resolution` (pixels) drives the texel offsets; keep it in sync via setSize.

const SobelShader = {
  name: 'SobelInkShader',

  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: [1, 1] },   // [width, height] in device pixels
    inkColor: { value: [0.086, 0.13, 0.227] }, // ~#16213a, matches outline ink
    strength: { value: 1.0 },        // edge ink opacity multiplier
    threshold: { value: 0.18 },      // below this edge magnitude -> no ink
  },

  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    }`,

  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform vec3 inkColor;
    uniform float strength;
    uniform float threshold;
    varying vec2 vUv;

    float luma( vec2 uv ) {
      vec3 c = texture2D( tDiffuse, uv ).rgb;
      return dot( c, vec3( 0.299, 0.587, 0.114 ) );
    }

    void main() {
      vec4 base = texture2D( tDiffuse, vUv );

      vec2 texel = 1.0 / resolution;

      // 3x3 luminance neighbourhood
      float tl = luma( vUv + texel * vec2( -1.0,  1.0 ) );
      float tc = luma( vUv + texel * vec2(  0.0,  1.0 ) );
      float tr = luma( vUv + texel * vec2(  1.0,  1.0 ) );
      float ml = luma( vUv + texel * vec2( -1.0,  0.0 ) );
      float mr = luma( vUv + texel * vec2(  1.0,  0.0 ) );
      float bl = luma( vUv + texel * vec2( -1.0, -1.0 ) );
      float bc = luma( vUv + texel * vec2(  0.0, -1.0 ) );
      float br = luma( vUv + texel * vec2(  1.0, -1.0 ) );

      // Sobel kernels
      float gx = ( tl + 2.0 * ml + bl ) - ( tr + 2.0 * mr + br );
      float gy = ( tl + 2.0 * tc + tr ) - ( bl + 2.0 * bc + br );
      float edge = sqrt( gx * gx + gy * gy );

      float ink = smoothstep( threshold, threshold + 0.25, edge ) * strength;
      vec3 outColor = mix( base.rgb, inkColor, clamp( ink, 0.0, 1.0 ) );

      gl_FragColor = vec4( outColor, base.a );
    }`,
};

// width/height in device pixels. Returns a ShaderPass with a resize() to keep
// the resolution uniform correct.
export function makeSobelPass(width = 1, height = 1) {
  const pass = new ShaderPass(SobelShader);
  pass.uniforms.resolution.value = [width, height];

  pass.resize = (w, h) => {
    pass.uniforms.resolution.value[0] = w;
    pass.uniforms.resolution.value[1] = h;
  };

  return pass;
}
