import * as THREE from 'three';
import type { LightingMode } from './SkyDome';

/**
 * Height fog: a shader patch for three's built-in fog chunks.
 *
 * Instead of one fog value per pixel distance, the air gets denser near the
 * ground. Density at height y is `density * exp(-FALLOFF * y)` and the shader
 * adds it up along the camera ray (analytic integral), so mist pools on the
 * track, between the hills, and fades the lower slopes of the mountains more
 * than their peaks. A small uniform haze is kept so tall and far objects still
 * recede into the sky.
 *
 * The patch reads the scene's `THREE.FogExp2`: `fogColor` is the mist colour
 * and `fogDensity` is the density at ground level (1/m). Scenes switch it on
 * with `<fogExp2 attach="fog" args={[color, heightFogDensity(...)]} />`.
 */

/** 1/m — ground mist halves every ~4.3 m of height. */
const FALLOFF = 0.16;
/** Fraction of the ground density kept as uniform distance haze. */
const HAZE = 0.22;

export type HeightFogScene = 'track' | 'xc' | 'arena';

/** Ground-level density (1/m) per scene kind and lighting preset. */
const DENSITY: Record<HeightFogScene, Record<LightingMode, number>> = {
  track: { DAY: 0.003, DUSK: 0.005, TWILIGHT: 0.0068, NIGHT: 0.008 },
  xc: { DAY: 0.009, DUSK: 0.014, TWILIGHT: 0.019, NIGHT: 0.023 },
  arena: { DAY: 0.0032, DUSK: 0.0032, TWILIGHT: 0.0032, NIGHT: 0.0032 },
};

/** Indoor arena haze is dark so the far stands sink into the shadows. */
const ARENA_FOG_COLOR = '#251B13';

export function heightFogDensity(lighting: LightingMode, scene: HeightFogScene): number {
  return DENSITY[scene][lighting] ?? DENSITY[scene].DAY;
}

export function heightFogColor(lighting: LightingMode, presetFogColor: string, scene: HeightFogScene): string {
  return scene === 'arena' ? ARENA_FOG_COLOR : presetFogColor;
}

const f = (n: number) => n.toFixed(3);

const FOG_PARS_VERTEX = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogViewRay;
#endif
`;

const FOG_VERTEX = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogViewRay = mvPosition.xyz;
#endif
`;

const FOG_PARS_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	varying vec3 vFogViewRay;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif
`;

const FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
	#ifdef FOG_EXP2
		float hfDensity = fogDensity;
	#else
		float hfDensity = 1.0 / max( 1.0, fogFar );
	#endif
	vec3 hfUp = vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y );
	float hfLength = max( length( vFogViewRay ), 0.0001 );
	float hfDy = dot( vFogViewRay, hfUp );
	float hfCamY = max( cameraPosition.y, 0.0 );
	float hfEndY = max( cameraPosition.y + hfDy, 0.0 );
	float hfAmount;
	if ( abs( hfDy ) < 0.01 ) {
		hfAmount = hfDensity * exp( - ${f(FALLOFF)} * hfCamY ) * hfLength;
	} else {
		hfAmount = hfDensity * hfLength * ( exp( - ${f(FALLOFF)} * hfCamY ) - exp( - ${f(FALLOFF)} * hfEndY ) ) / ( ${f(FALLOFF)} * hfDy );
	}
	hfAmount = max( hfAmount, 0.0 );
	float fogFactor = 1.0 - exp( - hfAmount );
	fogFactor = 1.0 - ( 1.0 - fogFactor ) * exp( - hfDensity * ${f(HAZE)} * hfLength );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

/** Replace three's fog chunks once. Safe to call again (HMR, second import). */
export function patchHeightFog(): void {
  THREE.ShaderChunk.fog_pars_vertex = FOG_PARS_VERTEX;
  THREE.ShaderChunk.fog_vertex = FOG_VERTEX;
  THREE.ShaderChunk.fog_pars_fragment = FOG_PARS_FRAGMENT;
  THREE.ShaderChunk.fog_fragment = FOG_FRAGMENT;
}

patchHeightFog();
