import { MathUtils } from "three";

// A compressed, fictional race line through Arizona's Grand Canyon.
// Coordinates in metres, north along negative Z.
export const canyonId = 3,
  rimLaunch = 1970,
  riverLevel = 620;
const smooth = MathUtils.smoothstep;
export function riverX(z) {
  const d = -z;
  return (
    (430 * Math.sin((d - 909) / 635) + 115 * Math.sin((d - 909) / 307)) *
      smooth(d, 390, 1280) *
      (1 - smooth(d, 6270, 7290)) +
    475 * Math.sin((d - 8360) / 620) * smooth(d, 8360, 9320)
  );
}
export function canyonGate(d) {
  return riverX(-d) + Math.sin((d - 909) / 174) * 58 * smooth(d, 950, 1350);
}
export function gateHeight(d) {
  return (
    rimLaunch -
    0.269 * Math.min(d, 909) -
    0.184 * Math.max(0, d - 909) +
    0.097 * Math.max(0, d - 3729)
  );
}

// Shelves overlooking the inner gorge, just off the racing line.
export const shelves = [
  [380, -2280, 1448],
  [0, -3280, 1264],
  [-620, -4000, 1136],
];
// Erode stepped sedimentary beds with branching side washes. Flat resistant
// caprock alternates with softer talus, down to the inner river gorge.
export function canyonHeight(x, z, noise) {
  const center = riverX(z);
  const bank = Math.abs(x - center);
  const shore = 87 + 36 * noise(z / 195, 61) + 11 * noise(z / 47, 30);
  let shelf = 0;
  if (bank < 620)
    for (const [a, b, top] of shelves) {
      if (Math.abs(z - b) > 160) continue;
      const side = Math.sign(a - riverX(b));
      const edge = (x - a) * side;
      const radius = Math.hypot(Math.min(0, edge + 18), (z - b) * 0.49);
      const strength =
        (1 - smooth(radius, 19, 68)) * (1 - smooth(edge, 90, 380));
      shelf = Math.max(shelf, strength * (top - riverLevel));
    }
  if (bank <= shore) return riverLevel + shelf;
  const detail =
    (noise(x / 79, z / 79) - 0.5) * 31 + (noise(x / 37, z / 37) - 0.5) * 13;
  const bend = noise(x / 530, z / 530) - 0.5;
  const drainage = Math.abs(noise(x / 720 + 32, z / 680) - 0.5);
  const fans =
    (1 - smooth(drainage, 0, 0.21)) * (290 + 540 * noise(x / 1560, z / 1440));
  const cut = bank - shore;
  const inner = smooth(cut, 0, 300);
  const warp = bend * 440 + (noise(x / 217, z / 217) - 0.5) * 150 + detail;
  let r = Math.max(cut * 0.24, cut + inner * (warp - fans * 0.73));
  // A broader reach for the two riverside runways.
  r *= 1 - 0.45 * smooth(-z, 6780, 7480) * (1 - smooth(-z, 8330, 9100));
  const bench = (a, b) => smooth(r, a, b);
  let h =
    riverLevel +
    9 * smooth(cut, 0, 25) +
    0.28 * Math.min(r, 1800) +
    175 * bench(85, 152) +
    128 * bench(235, 278) +
    196 * bench(365, 440) +
    223 * bench(640, 715) +
    85 * bench(860, 902) +
    153 * bench(1075, 1140) +
    134 * bench(1390, 1475) +
    130 * bench(1740, 1815);
  h += inner * (detail + 75 * bend + 47 * (noise(x / 144, z / 144) - 0.5));
  const rim = 2210 + 255 * noise(x / 2400, z / 2400) + detail * 0.34;
  h = Math.min(h, rim);
  // Isolated flat-topped remnants on alternating banks.
  for (const [bx, bz, radius, top] of buttes) {
    if (Math.abs(z - bz) > radius * 2 || Math.abs(x - bx) > radius * 2)
      continue;
    const distance = Math.hypot(x - bx, (z - bz) * 0.78) + warp * 0.26;
    const crown =
      top +
      detail * 0.48 -
      330 * smooth(distance, radius * 0.49, radius * 0.67) -
      110 * Math.max(0, distance / radius - 0.3);
    h = MathUtils.lerp(
      h,
      Math.max(h, crown),
      1 - smooth(distance, radius * 0.7, radius * 1.42),
    );
  }
  h = Math.max(h, riverLevel + shelf);
  // Launch from a promontory with an unobstructed drop ahead.
  const spur =
    Math.hypot(x * 0.88, Math.max(0, 330 - z) * 0.57) + detail * 0.42;
  return Math.max(
    h,
    riverLevel +
      (rimLaunch - 34 - riverLevel) *
        (1 - smooth(spur, 180, 292)) *
        smooth(z, -152, 52),
  );
}
const buttes = [
  [-648, -530, 319, 2260],
  [880, -720, 340, 2170],
  [-438, -1910, 325, 2100],
  [1150, -2550, 415, 2290],
  [-1350, -3410, 325, 2030],
  [302, -3870, 285, 1920],
  [1260, -4770, 275, 1840],
  [-870, -6520, 272, 1810],
  [1040, -7260, 415, 2160],
];

export const canyonShader = `
varying float sh; varying vec3 norm;
uniform float seconds;
void main(){
 vec3 ray=normalize(pos-cameraPosition);
 float dist=distance(pos,cameraPosition);
 vec3 face=normalize(cross(dFdx(pos),dFdy(pos)));
 vec2 p=pos.xz+pos.y*vec2(.67,-.47);
 float coarse=fb(p*.006),grain=fb(p*.095);
 float y=pos.y+10.*sin(pos.x*.002+pos.z*.0007)+7.*coarse+2.3*grain;
 float layer=fb(vec2(y*.048,1.9));
 float seam=fb(vec2(y*.33,7.));
 float pale=smoothstep(.57,.76,layer) + .34*smoothstep(1990.,2140.,y);
 vec3 stone=mix(vec3(.49,.19,.13),vec3(.91,.48,.28),.2+.76*coarse);
 stone=mix(stone,vec3(.96,.76,.53),min(1.,pale));
 stone=mix(vec3(.32,.20,.21),stone,smoothstep(710.,1000.,y));
 stone*=.52+.32*layer+.31*grain+.27*seam;
 float band=sin(y*.069+.8*layer);
 stone*=1.-.14*smoothstep(.91,1.,band);
 vec3 m=normalize(mix(norm,face,.38)+vec3(grain-.5,0.,coarse-.5)*.46);
 float top=smoothstep(.57,.95,m.y);
 stone=mix(stone,vec3(.94,.62,.365)*(.54+.77*grain),top*.62);
 stone=mix(stone,vec3(.29,.31,.15),top*smoothstep(.57,.74,grain+.28*(coarse-.5))*.85);
 float sunlit=max(0.,dot(m,sun))*sh;
 vec3 color=stone*(vec3(.55,.48,.54)+vec3(.81,.69,.49)*pow(sunlit,.72))+vec3(.037,.044,.077);
 if(pos.y<626.){
    vec2 uv=pos.xz;
    float stream=fb(uv*.017+vec2(0.,seconds*.034));
    float ripple=fb(uv*vec2(.12,.43)+seconds*vec2(.09,.44));
    float glint=smoothstep(.64,.83,ripple)*(.22+.44*max(0.,dot(ray,sun)));
    vec3 water=mix(vec3(.035,.26,.29),vec3(.18,.65,.61),stream+.42*(ripple-.5));
    water+=glint+.34*smoothstep(.65,.77,stream+.31*(ripple-.5));
    color=mix(water,vec3(.93,.76,.49),smoothstep(620.4,626.,pos.y));
 }
 float haze=1.-exp(-dist*.000155);
 color=mix(color,mix(vec3(.64,.55,.61),vec3(1.,.84,.71),smoothstep(3000.,10500.,dist)),haze);
 color=mix(color,sky(ray),smoothstep(8250.,11980.,max(abs(pos.x),abs(pos.z))));
 gl_FragColor=vec4(color,1.);
}`;
