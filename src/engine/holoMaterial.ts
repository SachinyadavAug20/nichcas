/**
 * Iridescent holo-rainbow specular shader for the NIHCAS Holo Card.
 *
 * Shimmers dynamically as the camera orbits: the rainbow specular sweep is
 * driven by the view direction and a time uniform, so the card catches light
 * like real trading-card foil.
 */

import * as THREE from 'three';

const VERT = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec3 worldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vViewDir = normalize(cameraPosition - worldPos);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = `
  uniform vec3 uBaseColor;
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    // Dot between normal and view: 1 = facing camera, 0 = edge-on.
    float facing = dot(normalize(vNormal), normalize(vViewDir));
    // The rainbow sweep is strongest at grazing angles (edge of the card).
    float sweep = pow(1.0 - facing, 4.0);
    // Rainbows: shift hue with the sweep and time.
    vec3 rainbow = 0.55 + 0.45 * cos(6.28318 * (sweep * 3.0 + uTime * 0.5) + vec3(0.0, 2.1, 4.2));
    vec3 specular = rainbow * sweep * uIntensity;
    vec3 color = uBaseColor + specular;
    // Soft edge glow.
    color += rainbow * 0.15 * sweep;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createHoloMaterial(options: {
  baseColor?: string;
  intensity?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(options.baseColor ?? '#bfe6ff') },
      uTime: { value: 0 },
      uIntensity: { value: options.intensity ?? 1.0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    lights: false,
    side: THREE.DoubleSide,
  });
}
