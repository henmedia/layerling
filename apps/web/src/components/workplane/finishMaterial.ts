import * as THREE from "three";
import type { ShapeFinishPattern } from "@/lib/shapeFinish";

/**
 * The drawing side of a body's material look (Discussion #1529): soft studio surroundings for metal and gloss to
 * reflect, and the patterns of wood, stone and brushed metal, worked out per pixel in the shader so a body needs no
 * texture coordinates and the pattern has no seams.
 */

let environment: THREE.DataTexture | undefined;

/** How bright the studio is in a direction: a dim floor, a lighter horizon, a bright sky and two soft boxes above. */
export function finishEnvironmentRadiance(direction: THREE.Vector3) {
  const up = THREE.MathUtils.clamp(direction.y, -1, 1);
  const base = up < 0 ? 0.3 + 0.3 * (1 + up) : 0.62 + 0.6 * Math.sqrt(up);
  const longitude = Math.atan2(direction.z, direction.x);
  const latitude = Math.asin(up);
  // Two wide soft boxes, front left and back right, and a thin strip of light along the horizon behind.
  const box = (centre: number) => {
    const across = Math.abs(Math.atan2(Math.sin(longitude - centre), Math.cos(longitude - centre)));
    return across < 0.45 && latitude > 0.35 && latitude < 1.05 ? 3.2 : 0;
  };
  const strip = Math.abs(latitude - 0.12) < 0.05 ? 1.4 : 0;
  return base + box(2.2) + box(-0.7) + strip;
}

/**
 * The surroundings metal and gloss reflect, as an equirectangular map in linear light: made once, from numbers only, so
 * it needs no picture to load and works the same everywhere. The renderer turns it into its blurred mip levels itself.
 */
export function finishEnvironmentTexture() {
  if (environment) return environment;
  const width = 128;
  const height = 64;
  const data = new Uint16Array(width * height * 4);
  const direction = new THREE.Vector3();
  for (let row = 0; row < height; row += 1) {
    // Row 0 is the bottom of the map: straight down.
    const latitude = ((row + 0.5) / height - 0.5) * Math.PI;
    for (let column = 0; column < width; column += 1) {
      const longitude = ((column + 0.5) / width) * Math.PI * 2 - Math.PI;
      direction.set(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude));
      const radiance = finishEnvironmentRadiance(direction);
      const offset = (row * width + column) * 4;
      // A slightly cool sky over a slightly warm floor, so polished metal shows where up is.
      data[offset] = THREE.DataUtils.toHalfFloat(radiance * (direction.y > 0 ? 0.96 : 1.04));
      data[offset + 1] = THREE.DataUtils.toHalfFloat(radiance);
      data[offset + 2] = THREE.DataUtils.toHalfFloat(radiance * (direction.y > 0 ? 1.05 : 0.94));
      data[offset + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  environment = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  environment.mapping = THREE.EquirectangularReflectionMapping;
  environment.colorSpace = THREE.LinearSRGBColorSpace;
  environment.magFilter = THREE.LinearFilter;
  environment.minFilter = THREE.LinearFilter;
  environment.needsUpdate = true;
  environment.userData.cached = true;
  return environment;
}

/** Declares the position the patterns are worked out from, in millimetres: it turns and moves with the body, not with the camera. */
export const FINISH_PATTERN_VERTEX_DECLARATION = "varying vec3 vFinishPosition;";
export const FINISH_PATTERN_VERTEX = "vFinishPosition = mat3( modelMatrix ) * transformed;";

const NOISE = `
varying vec3 vFinishPosition;
float finishHash( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float finishNoise( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( finishHash( i ), finishHash( i + vec3( 1.0, 0.0, 0.0 ) ), f.x ), mix( finishHash( i + vec3( 0.0, 1.0, 0.0 ) ), finishHash( i + vec3( 1.0, 1.0, 0.0 ) ), f.x ), f.y ),
    mix( mix( finishHash( i + vec3( 0.0, 0.0, 1.0 ) ), finishHash( i + vec3( 1.0, 0.0, 1.0 ) ), f.x ), mix( finishHash( i + vec3( 0.0, 1.0, 1.0 ) ), finishHash( i + vec3( 1.0, 1.0, 1.0 ) ), f.x ), f.y ),
    f.z
  );
}
float finishFbm( vec3 p ) {
  float value = 0.0;
  float amount = 0.5;
  for ( int octave = 0; octave < 4; octave ++ ) {
    value += amount * finishNoise( p );
    p *= 2.03;
    amount *= 0.5;
  }
  return value;
}
`;

/** The functions a pattern needs in the fragment shader. */
export const FINISH_PATTERN_FRAGMENT_DECLARATION = NOISE;

/**
 * The pattern itself, which darkens and lightens the body's colour after it is read. The grain of wood runs along X,
 * the long side of most boards; its year rings are about 2 mm apart and wander as in a sawn plank.
 */
export function finishPatternFragment(pattern: ShapeFinishPattern) {
  if (pattern === "wood") {
    return `{
  vec3 p = vFinishPosition;
  float wander = finishFbm( p * vec3( 0.018, 0.11, 0.11 ) ) * 5.0;
  float ring = fract( length( p.yz + vec2( 41.0, 67.0 ) ) * 0.46 + wander );
  float late = smoothstep( 0.62, 0.9, ring ) * ( 1.0 - smoothstep( 0.9, 1.0, ring ) );
  float fibre = finishNoise( p * vec3( 0.04, 2.6, 2.6 ) );
  diffuseColor.rgb *= ( 1.06 - 0.36 * late ) * ( 0.9 + 0.16 * fibre );
}`;
  }
  if (pattern === "stone") {
    return `{
  vec3 p = vFinishPosition;
  float cloud = finishFbm( p * 0.13 );
  float speck = finishNoise( p * 1.9 );
  float vein = 1.0 - smoothstep( 0.0, 0.2, abs( sin( dot( p, vec3( 0.07, 0.05, 0.03 ) ) + cloud * 7.0 ) ) );
  diffuseColor.rgb *= ( 0.8 + 0.34 * cloud ) * ( 0.88 + 0.18 * speck );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.5, vein * 0.3 );
}`;
  }
  return `{
  vec3 p = vFinishPosition;
  diffuseColor.rgb *= 0.9 + 0.16 * finishNoise( p * vec3( 0.03, 8.0, 8.0 ) );
}`;
}
