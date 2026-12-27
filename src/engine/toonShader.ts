import * as THREE from 'three';

export interface ToonMaterialOptions {
  color: THREE.ColorRepresentation;
  shadowColor?: THREE.ColorRepresentation;
  rimColor?: THREE.ColorRepresentation;
  rimPower?: number;
  rimStrength?: number;
  specularStrength?: number;
  specularShininess?: number;
  side?: THREE.Side;
}

const KEY_DIR = new THREE.Vector3(0.45, 0.78, 0.52).normalize();

/**
 * Custom GLSL Two-Tone Cel / Toon Shader inspired by procedural anime shaders:
 * - Crisp smoothstep shadow/lit bands
 * - Cool-tinted shadow color (never muddy gray!)
 * - Fresnel rim highlight so characters pop cleanly against any background
 * - Optional hair/coat anisotropic-like specular sheen
 */
export function createToonMaterial(opts: ToonMaterialOptions): THREE.ShaderMaterial {
  const baseCol = new THREE.Color(opts.color);
  const shadowCol = opts.shadowColor
    ? new THREE.Color(opts.shadowColor)
    : baseCol.clone().multiply(new THREE.Color(0.62, 0.65, 0.76));
  const rimCol = new THREE.Color(opts.rimColor ?? 0xd1fae5);

  return new THREE.ShaderMaterial({
    side: opts.side ?? THREE.FrontSide,
    uniforms: {
      uBaseColor: { value: baseCol },
      uShadowColor: { value: shadowCol },
      uKeyDir: { value: KEY_DIR },
      uRimColor: { value: rimCol },
      uRimPower: { value: opts.rimPower ?? 3.2 },
      uRimStrength: { value: opts.rimStrength ?? 0.35 },
      uSpecStrength: { value: opts.specularStrength ?? 0.0 },
      uSpecShine: { value: opts.specularShininess ?? 24.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBaseColor;
      uniform vec3 uShadowColor;
      uniform vec3 uKeyDir;
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimStrength;
      uniform float uSpecStrength;
      uniform float uSpecShine;

      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        vec3 L = normalize(uKeyDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Two-tone anime cel ramp with soft crisp boundary
        float ndl = dot(N, L);
        float lit = smoothstep(-0.08, 0.14, ndl);
        // Subtle warm bounce from floor
        float bounce = smoothstep(-0.6, 0.5, -N.y) * 0.08;
        vec3 col = mix(uShadowColor, uBaseColor, lit) + uBaseColor * bounce;

        // Crisp hair / satin specular highlight band
        if (uSpecStrength > 0.001) {
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), uSpecShine);
          float specBand = smoothstep(0.45, 0.55, spec) * uSpecStrength * lit;
          col += vec3(1.0, 0.98, 0.94) * specBand;
        }

        // Anime Fresnel Rim Light
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
        float rim = smoothstep(0.35, 0.72, fresnel) * uRimStrength * (0.45 + 0.55 * lit);
        col += uRimColor * rim;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

export function setToonBaseColor(mat: THREE.ShaderMaterial, color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color);
  mat.uniforms.uBaseColor.value.copy(c);
  mat.uniforms.uShadowColor.value.copy(c).multiply(new THREE.Color(0.62, 0.65, 0.76));
}

export function createOutlineMaterial(color: THREE.ColorRepresentation = 0x11151d): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide
  });
}
