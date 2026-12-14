import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 1.28 },
    uSaturation: { value: 1.22 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#ffffff') },
    uAberration: { value: 0.0032 },
    uGrain: { value: 0.028 },
    uLift: { value: new THREE.Vector3(0.012, 0.008, 0.028) },
    uGain: { value: new THREE.Vector3(1.06, 1.0, 0.94) },
    uContrast: { value: 0.24 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uSaturation;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uAberration;
    uniform float uGrain;
    uniform vec3 uLift;
    uniform vec3 uGain;
    uniform float uContrast;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      // cinematic lens fringe, stronger at the frame edge
      float ab = uAberration * smoothstep(0.04, 0.5, r2);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab).b;

      // anamorphic-style horizontal bleed on bright areas
      float bleed = texture2D(tDiffuse, uv + vec2(2.2 / 1280.0, 0.0)).g
                  + texture2D(tDiffuse, uv - vec2(2.2 / 1280.0, 0.0)).g;
      col += vec3(0.45, 0.6, 1.0) * max(bleed - 1.25, 0.0) * 0.35;

      // filmic saturation + s-curve contrast
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);

      // teal shadows / warm highlights grade
      col = col * uGain + uLift * (1.0 - luma);

      // deepened vignette keeps the eye on the character
      float vig = smoothstep(1.35, 0.2, r2 * uVignette * 2.2);
      col *= mix(0.55, 1.0, vig);

      // film grain, animated
      col += (hash(uv * vec2(1920.0, 1080.0) + fract(uTime) * 91.0) - 0.5) * uGrain;

      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export interface PostFx {
  composer: EffectComposer;
  setSize: (w: number, h: number) => void;
  render: (dt: number) => void;
  flash: (color: THREE.ColorRepresentation, strength?: number) => void;
  dispose: () => void;
}

export function createPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  lowPower: boolean,
): PostFx {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), lowPower ? 0.72 : 0.95, 0.78, 0.6);
  composer.addPass(bloom);

  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  composer.addPass(new OutputPass());

  let flashLeft = 0;
  let flashTotal = 0.001;

  return {
    composer,
    setSize(w, h) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(w, h);
      bloom.setSize(w, h);
    },
    render(dt) {
      grade.uniforms.uTime.value += dt;
      if (flashLeft > 0) {
        flashLeft = Math.max(0, flashLeft - dt);
        grade.uniforms.uFlash.value = (flashLeft / flashTotal) ** 2;
      } else {
        grade.uniforms.uFlash.value = 0;
      }
      bloom.strength = (lowPower ? 0.72 : 0.95) + Math.sin(grade.uniforms.uTime.value * 0.7) * 0.04;
      composer.render(dt);
    },
    flash(color, strength = 1) {
      (grade.uniforms.uFlashColor.value as THREE.Color).set(color);
      flashTotal = 0.32;
      flashLeft = 0.32;
      grade.uniforms.uFlash.value = Math.min(1, strength);
    },
    dispose() {
      composer.dispose();
    },
  };
}
