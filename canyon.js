import {
  MathUtils,
  DataTexture,
  LinearFilter,
  IcosahedronGeometry,
  MeshStandardMaterial,
  Object3D,
  InstancedMesh,
  Color,
} from "three";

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
function bankWidth(z, noise) {
  return 87 + 36 * noise(z / 195, 61) + 11 * noise(z / 47, 30);
}

// Erode stepped sedimentary beds with branching side washes. Flat resistant
// caprock alternates with softer talus, down to the inner river gorge.
export function canyonHeight(x, z, noise) {
  const center = riverX(z);
  const bank = Math.abs(x - center);
  const shore = bankWidth(z, noise);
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

// One texel per terrain vertex. Two channels store elevation in decimetres,
// the others store sunlight and the lateral offset from the river centre.
export function canyonMap(heights, shade, size, step, passes) {
  const pixels = new Uint8Array(size * size * 4);
  const mid = (size - 1) / 2;
  for (let row = 0; row < size; row++) {
    const channel = riverX((row - mid) * step);
    for (let col = 0; col < size; col++) {
      const i = row * size + col;
      const h = Math.round(heights[i] * 10);
      pixels[i * 4] = h >> 8;
      pixels[i * 4 + 1] = h & 255;
      pixels[i * 4 + 2] = Math.round(255 * shade[i]);
      pixels[i * 4 + 3] = MathUtils.clamp(
        Math.round(((col - mid) * step - channel) * 0.625 + 128),
        0,
        255,
      );
    }
  }
  // The arches and tunnels are separate meshes. Include their submerged
  // foundations so a low reflection cannot see sky through a solid wall.
  for (const pass of passes) {
    const point = { x: 0, y: 0, z: 0 };
    for (
      let z = Math.ceil((pass.z - 2 * pass.depth) / step);
      z * step < pass.z + 2 * pass.depth;
      z++
    ) {
      point.z = z * step;
      for (
        let x = Math.ceil((pass.x - 6 * pass.width) / step);
        x * step < pass.x + 6 * pass.width;
        x++
      ) {
        const i = (mid + z) * size + mid + x;
        point.x = x * step;
        point.y = heights[i] + 1;
        if (!pass.solid(point)) continue;
        while (point.y < pass.y + 3 * pass.width && pass.solid(point))
          point.y += step;
        const h = Math.round(point.y * 10);
        pixels[i * 4] = h >> 8;
        pixels[i * 4 + 1] = h & 255;
        pixels[i * 4 + 2] = Math.min(pixels[i * 4 + 2], 65);
      }
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Low clusters of fallen sandstone at the waterline. Keep rocks inside
// the existing river collision margin and clear of the landing strips.
export function riverStones(land, height, noise) {
  const count = 3600;
  const rocks = new InstancedMesh(
    new IcosahedronGeometry(1, 0),
    new MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
    count,
  );
  const rock = new Object3D();
  const color = new Color();
  let seed = 581;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  rocks.count = 0;
  for (let i = 0; i < count; i++) {
    const z = -230 - rnd() * 6510,
      side = i % 2 ? 1 : -1;
    const cluster = noise(z / 57, side * 12);
    if (cluster < 0.33) continue;
    const x =
      riverX(z) + side * (bankWidth(z, noise) - 24 + (rnd() - 0.5) * 28);
    const y = height(x, z);
    if (y > riverLevel + 1) continue;
    const r = 0.35 + Math.pow(rnd(), 2) * cluster * 4.1;
    rock.position.set(x, y - 0.09 * r, z);
    rock.rotation.set(0.15 * rnd(), rnd() * Math.PI, 0.14 * rnd());
    rock.scale.set(r, Math.min(0.92, r * 0.48), r * (0.7 + rnd() * 0.63));
    rock.updateMatrix();
    color
      .set(i % 3 === 0 ? 0x91644c : 0x684338)
      .multiplyScalar(0.53 + 0.72 * rnd());
    rocks.setMatrixAt(rocks.count, rock.matrix);
    rocks.setColorAt(rocks.count++, color);
  }
  rocks.castShadow = rocks.receiveShadow = true;
  land.add(rocks);
}

export const canyonShader = `
uniform float seconds,gridScale;
uniform sampler2D terrainMap;
const float river=${riverLevel.toFixed(1)};
vec4 terrainAt(vec2 p){
 return texture2D(terrainMap,.5+p*gridScale);
}
float elevation(vec4 t){
 return dot(t.rg,vec2(256.,1.))*25.5;
}

// Trace the reflected view against the height field, in progressively
// larger steps. This avoids a second full render of the canyon per camera.
vec3 reflection(vec3 r){
 float travel=7.;
 vec3 result=mix(vec3(.97,.802,.659),vec3(.27,.58,.84),smoothstep(.0,.77,r.y));
 for(int i=0;i<17;i++){
   vec3 samplePos=pos+r*travel;
   vec4 t=terrainAt(samplePos.xz);
   float hit=elevation(t)-samplePos.y;
   if(hit>0.){
     float warm=.23+.77*t.b;
     vec3 cliff=mix(vec3(.25,.188,.21),vec3(.86,.451,.245),warm);
     cliff*=.77+.31*n(vec2(samplePos.y*.056,samplePos.x*.002));
     return mix(cliff,result,.19*smoothstep(120.,1800.,travel));
   }
   travel=travel*1.32+7.;
 }
 return result;
}
vec3 wetSand(){
 float gravel=texture2D(stone,pos.xz*.31).b;
 return mix(vec3(.14,.112,.114),vec3(.285,.201,.159),gravel);
}
vec3 current(vec3 ray,float dist,float light){
 float across=(terrainAt(pos.xz).a*255.-128.)*1.6;
 vec2 flow=vec2(across,pos.z);
 float t=seconds;
 float eddy=fb(flow*vec2(.044,.012)+vec2(0.,t*.05));
 vec2 uv=flow+vec2((eddy-.5)*8.,t*3.7);
 vec2 swell=texture2D(stone,uv*vec2(.013,.032)).rg-.5;
 vec2 chop=texture2D(stone,(uv.yx+vec2(-t*1.8,t*.4))*vec2(.24,.069)).rg-.5;
 vec2 slope=swell*.32+chop*.18;
 vec3 normal=normalize(vec3(slope.x,1.,slope.y));
 vec3 r=reflect(ray,normal);
 float fresnel=.075+.87*pow(1.-clamp(dot(-ray,normal),0.,1.),3.);
 vec3 pool=mix(vec3(.019,.162,.204),vec3(.096,.487,.448),eddy);
 pool*=.88+.43*light+.38*slope.y;
 // Match bankWidth and blend gravel across the last terrain cell.
 float bank=87.+36.*n(vec2(pos.z/195.,61.))+11.*n(vec2(pos.z/47.,30.));
 float bend=abs(terrainAt(pos.xz+vec2(0.,20.)).a-terrainAt(pos.xz-vec2(0.,20.)).a);
 float depth=bank-abs(across)+8.*(eddy-.5)-min(14.,bend*145.);
 float shallows=1.-smoothstep(13.,48.,depth);
 pool=mix(pool,vec3(.253,.437,.368),shallows*.68);
 vec3 water=mix(pool,reflection(r),fresnel);
 float sparkle=pow(max(0.,dot(sun,r)),mix(180.,40.,smoothstep(50.,500.,dist)));
 water+=vec3(1.,.82,.49)*sparkle*(.08+.91*light);
 float wake=fb(uv*vec2(.24,.068)+swell*.33);
 float foam=smoothstep(.70,.83,wake+.105*shallows+.12*(eddy-.5));
 water=mix(water,vec3(.74,.854,.79),foam*.68);
 float gravel=texture2D(stone,pos.xz*.31).b;
 float wet=max(pos.y-river,(21.-depth)*.18+.59*(gravel-.5));
 return mix(water,wetSand(),smoothstep(.02,1.22,wet+.24*(wake-.5)));
}
void main(){
 vec3 ray=normalize(pos-cameraPosition);
 float dist=distance(pos,cameraPosition);
 float light=sh*localShadow();
 light*=.78+.22*smoothstep(.32,.58,fb((pos.xz-pos.y*vec2(1.69,-.86))*.0014));
 vec3 color;
 if(pos.y<river+1.5){
   color=current(ray,dist,light);
 }else{
   vec3 face=normalize(cross(dFdx(pos),dFdy(pos)));
   vec3 N=normalize(mix(norm,face,.28));
   vec3 w=N*N; w*=w; w/=max(.001,w.x+w.y+w.z);
   float weather=fb(pos.xz*.0051+pos.y*.00084);
   float y=pos.y+11.*sin(pos.x*.002+pos.z*.0007)+9.*weather;
   // Project grain along all three axes so vertical cliffs keep their relief.
   vec3 p=vec3(pos.x,y,pos.z)*.018;
   vec3 a=texture2D(stone,p.zy*vec2(.68,2.)).rgb;
   vec3 b=texture2D(stone,p.xz).rgb;
   vec3 c=texture2D(stone,p.xy*vec2(.68,2.)).rgb;
   float grit=dot(w,vec3(a.b,b.b,c.b));
   vec3 relief=w.x*vec3(0.,a.g-.5,a.r-.5)+w.y*vec3(b.r-.5,0.,b.g-.5)+w.z*vec3(c.r-.5,c.g-.5,0.);
   vec3 m=normalize(N-.82*relief);
   float bed=y+grit*2.8;
   float layer=fb(vec2(bed*.048,1.9));
   float seam=fb(vec2(bed*.28,weather*.57));
   float wash=fb(pos.xz*.047+vec2(pos.y*.004,pos.y*.001));
   float pale=smoothstep(.57,.76,layer+.054*(wash-.5))+.34*smoothstep(1990.,2140.,bed);
   vec3 rock=mix(vec3(.46,.157,.097),vec3(.91,.465,.231),.14+.83*weather);
   rock=mix(rock,vec3(.96,.735,.52),min(1.,pale));
   rock=mix(vec3(.324,.212,.212),rock,smoothstep(690.,1030.,bed));
   float top=smoothstep(.54,.94,m.y);
   rock=mix(rock,vec3(.914,.616,.372),top*.59);
   rock=mix(rock,vec3(.24,.285,.135),top*smoothstep(.58,.75,grit+.28*(weather-.5))*.76);
   rock*=.35+.25*layer+.41*grit+.34*seam+.32*wash;
   rock*=1.-.245*smoothstep(.59,.79,wash)*(1.-top);
   float chips=texture2D(stone,(pos.xz+pos.y*vec2(.52,-.71))*.31).b;
   rock*=1.+(chips-.5)*.54;
   float sunlit=max(0.,dot(m,sun))*light;
   float skyLight=.65+.35*smoothstep(-.48,.84,m.y);
   vec3 ambient=vec3(.49,.455,.573)*skyLight+vec3(.17,.064,.023)*(1.-top);
   color=rock*(ambient+vec3(.906,.729,.51)*pow(sunlit,.74))+vec3(.025,.034,.057);
   if(pos.y<river+11.)color=mix(wetSand(),color,smoothstep(1.5,8.+3.*chips,pos.y-river));
   color=min(color,vec3(.79))+.21*(1.-exp(-max(color-.79,0.)*5.));
 }
 vec3 haze=mix(vec3(.548,.49,.575),vec3(1.,.817,.68),smoothstep(1800.,9800.,dist));
 haze+=vec3(.216,.138,.057)*pow(max(dot(ray,sun),0.),5.);
 color=mix(color,haze,1.-exp(-dist*.000176));
 if(dist>7800.) color=mix(color,sky(ray),smoothstep(8250.,11980.,max(abs(pos.x),abs(pos.z))));
 gl_FragColor=vec4(color,1.);
}`;
