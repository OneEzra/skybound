import * as T from "three";

// The mountain and canyon courses share the same sun direction.
const ranges = [
  { snowline: 2730, sun: 0xffe1ba, sky: 0xb7d7ff, ground: 0xb4bed3 },
  { snowline: 3600, sun: 0xffd198, sky: 0xc7d9fa, ground: 0xd8ac92 },
  { snowline: 2310, sun: 0xfff2db, sky: 0xbadaff, ground: 0xb9d8ee },
  { sun: 0xffd3a2, sky: 0xc0d6ff, ground: 0xf0aa76 },
];

// Follow the pilot with a local shadow map. Snap its centre to shadow texels
// so the silhouette of a stationary tree doesn't creep across the snow.
export function mountainLight(renderer, key, fill) {
  const sun = new T.Vector3(0.83, 0.49, -0.42).normalize();
  const right = new T.Vector3(sun.z, 0, -sun.x).normalize();
  const up = new T.Vector3().crossVectors(sun, right);
  const shadow = key.shadow;
  const size =
    renderer.capabilities.maxTextureSize >= 2048 && innerWidth > 750
      ? 2048
      : 1024;
  const radius = 335,
    texel = (radius * 2) / size;
  shadow.mapSize.set(size, size);
  Object.assign(shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 1,
    far: 1800,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.bias = -0.00014;
  shadow.normalBias = 0.18;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  return {
    setCourse(id) {
      const range = ranges[id],
        on = !!range;
      renderer.shadowMap.enabled = key.castShadow = on;
      key.intensity = on ? 3.45 : 2.65;
      fill.intensity = on ? 1.36 : 1.68;
      fill.color.set(range?.sky ?? 0xfffaff);
      fill.groundColor.set(range?.ground ?? 0xadc6e3);
      if (on) key.color.set(range.sun);
      else {
        key.position.set(7, 10, 4);
        key.target.position.setScalar(0);
        key.target.updateMatrixWorld();
      }
    },
    follow(pos) {
      const center = key.target.position.copy(pos);
      for (const axis of [right, up]) {
        const v = center.dot(axis);
        center.addScaledVector(axis, Math.round(v / texel) * texel - v);
      }
      key.target.updateMatrixWorld();
      key.position.copy(center).addScaledVector(sun, 900);
    },
  };
}

// Tileable fractured rock and fine wind crust. Bake the height gradients
// once and let mipmapping filter the relief on distant peaks.
let relief;
function stone(noise) {
  if (relief) return relief;
  const size = 512,
    tile = new Float32Array(size * size),
    bytes = new Uint8Array(size * size * 4);
  function sample(x, y, f) {
    const u = (x * f) / size,
      v = (y * f) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = u - i,
      b = v - j;
    const at = (p, q) => noise((p % f) * 13, (q % f) * 7);
    return T.MathUtils.lerp(
      T.MathUtils.lerp(at(i, j), at(i + 1, j), a),
      T.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), a),
      b,
    );
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let h = 0;
      for (let f = 8; f <= 256; f *= 2)
        h += Math.abs(sample(x, y, f) - 0.5) * Math.pow(8 / f, 0.72);
      tile[y * size + x] = h;
    }
  for (let i = 0; i < tile.length; i++) {
    const slope = (a, b) =>
      T.MathUtils.clamp(128 + 880 * (tile[a] - tile[b]), 0, 255);
    bytes[i * 4] = slope(
      i % size === 511 ? i - 511 : i + 1,
      i % size === 0 ? i + 511 : i - 1,
    );
    bytes[i * 4 + 1] = slope(
      (i + size) % tile.length,
      (i + tile.length - size) % tile.length,
    );
    bytes[i * 4 + 2] = Math.min(255, tile[i] * 225);
    bytes[i * 4 + 3] = 255;
  }
  relief = new T.DataTexture(bytes, size, size);
  relief.wrapS = relief.wrapT = T.RepeatWrapping;
  relief.magFilter = T.LinearFilter;
  relief.minFilter = T.LinearMipmapLinearFilter;
  relief.generateMipmaps = relief.needsUpdate = true;
  return relief;
}

export function terrainSurface(
  common,
  noise,
  map,
  desert,
  id,
  fragment = alpineShader,
) {
  return {
    lights: true,
    defines: id < 3 ? { ALPINE: id } : {},
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      map: { value: map },
      desert,
      stone: { value: stone(noise) },
      snowline: { value: ranges[id].snowline ?? 0 },
    },
    vertexShader: `
      #include <shadowmap_pars_vertex>
      attribute float shade;
      varying float sh;
      varying vec3 pos, norm;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        sh=shade; pos=world.xyz; norm=normal;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*world;
        #endif
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:
      common +
      `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      varying float sh;
      varying vec3 norm;
      uniform sampler2D stone;
      float localShadow(){
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc=vDirectionalShadowCoord[0];
          vec2 edge=abs(sc.xy-.5);
          if(max(edge.x,edge.y)<.5){
            DirectionalLightShadow s=directionalLightShadows[0];
            float occlusion=getShadow(directionalShadowMap[0],s.shadowMapSize,1.,s.shadowBias,s.shadowRadius,sc);
            return mix(occlusion,1.,smoothstep(.39,.5,max(edge.x,edge.y)));
          }
        #endif
        return 1.;
      }
      ` +
      fragment,
  };
}

const alpineShader = `
      uniform float snowline;
      void main(){
        vec3 ray=pos-cameraPosition;
        float dist=length(ray);
        vec3 N=normalize(mix(norm, normalize(cross(dFdx(pos),dFdy(pos))),.22));
        vec3 w=N*N; w*=w; w/=max(.001,w.x+w.y+w.z);
        vec3 p=pos*.019;
        p.y+=.26*p.x-.18*p.z;
        float drift=fb(pos.xz*.003+pos.y*.001);
        float gully=fb(p.xz*.59+p.y*vec2(.16,-.09));
        p.y+=.38*gully;
        vec3 a=texture2D(stone,p.zy*vec2(.6,1.9)).rgb;
        vec3 b=texture2D(stone,p.xz).rgb;
        vec3 c=texture2D(stone,p.xy*vec2(.6,1.9)).rgb;
        vec3 grain=texture2D(stone,(pos.xz+pos.y*vec2(.52,-.77))*.24).rgb;
        float grit=dot(vec3(a.b,b.b,c.b),w);
        vec3 relief=w.x*vec3(0.,a.g-.5,a.r-.5)+w.y*vec3(b.r-.5,0.,b.g-.5)+w.z*vec3(c.r-.5,c.g-.5,0.);
        float line=pos.y-snowline+(drift-.5)*720.+(gully-.5)*370.;
        float cover=N.y+clamp(line*.00033,-.38,.19)+.34*(grit-.5)+.36*(gully-.5)+.15*(grain.b-.5);
        float snow=smoothstep(.51,.65,cover)*smoothstep(-310.,65.,line);
        vec3 rock=mix(vec3(.16,.19,.235),vec3(.53,.465,.405),smoothstep(.13,.85,grit*.59+drift*.41));
        #if ALPINE == 1
          // Tilted iron-rich beds separated by cooler seams of exposed slate.
          float beds=p.y*1.09+1.65*drift+.38*grit;
          float band=fb(vec2(beds*3.6,(p.x-p.z)*.46));
          float oxide=smoothstep(.23,.76,band*.36+drift*.39+grit*.25);
          rock=mix(vec3(.30,.274,.269),vec3(.756,.46,.278),oxide);
          rock*=.78+.42*band;
        #elif ALPINE == 2
          rock=mix(vec3(.115,.173,.239),vec3(.398,.495,.545),smoothstep(.18,.79,drift*.45+grit*.55));
        #endif
        rock*=.43+.62*grit+.5*gully+.21*(grain.b-.5);
        vec3 meadow=mix(vec3(.067,.155,.125),vec3(.39,.44,.22),smoothstep(.29,.78,drift*.66+grit*.34));
        rock=mix(rock,meadow,smoothstep(.55,.89,N.y)*(1.-smoothstep(snowline-570.,snowline-80.,pos.y)));
        vec3 ice=mix(vec3(.72,.84,.94),vec3(.986,.99,1.),smoothstep(.14,.75,grit*.4+gully*.6));
        #if ALPINE == 2
          // Blue compressed ice along shaded gullies and beneath snow lips.
          float frost=smoothstep(-250.,370.,line)*smoothstep(.14,.57,cover);
          float vein=texture2D(stone,vec2(p.x+p.z,p.y*3.1+gully)).b;
          float blue=frost*(1.-smoothstep(.38,.71,gully+.16*(vein-.5)));
          rock=mix(rock,mix(vec3(.18,.40,.56),vec3(.69,.91,.98),vein),blue*.84);
          ice=mix(ice,vec3(.65,.85,.96),blue*.48);
        #endif
        vec3 surface=mix(rock,ice,snow);
        vec3 m=normalize(N-(relief+.21*vec3(grain.r-.5,0.,grain.g-.5))*mix(.92,.21,snow));
        // Broad cloud shadows break up long, uniformly lit slopes.
        float shade=sh*(.72+.28*smoothstep(.32,.55,fb((pos.xz-pos.y*vec2(1.69,-.86))*.0013)));
        float crust=texture2D(stone,p.xz*1.7+vec2(0.,drift)).b;
        surface*=1.+snow*(.115*(crust-.5)+.07*(grain.b-.5));
        shade*=localShadow();
        float diffuse=max(0.,dot(m,sun))*shade;
        vec3 bounce=vec3(.38,.515,.71), direct=vec3(.78,.597,.386);
        #if ALPINE == 1
          bounce=vec3(.51,.485,.52);
          direct=vec3(.91,.65,.41);
        #elif ALPINE == 2
          bounce=vec3(.385,.55,.733);
          direct=vec3(.73,.648,.536);
        #endif
        vec3 ambient=bounce*(.57+.37*m.y+.16*gully);
        vec3 color=surface*(ambient+direct*pow(diffuse,.78));
        color+=vec3(.017,.028,.046);
        color+=snow*shade*.125*pow(max(dot(m,normalize(sun-ray/dist)),0.),22.);
        color= min(color,vec3(.78))+.22*(1.-exp(-max(color-.78,0.)*5.));
        if(pos.y<431.) color=vec3(.09,.4,.48)+.14*grit;
        vec3 haze=mix(vec3(.47,.65,.84),vec3(.93,.95,.98),smoothstep(2400.,10800.,dist));
        #if ALPINE == 1
          haze=mix(haze,vec3(.94,.674,.458),.29);
        #elif ALPINE == 2
          haze=mix(haze,vec3(.59,.831,.942),.24);
        #endif
        color=mix(color,haze,1.-exp(-dist*.000154));
        if(dist>7700.)color=mix(color,sky(ray/dist),smoothstep(7700.,11980.,max(abs(pos.x),abs(pos.z))));
        gl_FragColor=vec4(color,1.);
      }`;

// Each instanced tier has overlapping, drooping sprays rather than a
// continuous conical skirt. The upper faces catch snow between the tips.
export function firTier() {
  const coords = [],
    colors = [];
  function face(a, b, c, v) {
    coords.push(...a, ...b, ...c);
    colors.push(
      v * 0.6,
      v * 0.6,
      v * 0.6,
      v,
      v,
      v,
      v * 0.83,
      v * 0.83,
      v * 0.83,
    );
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.39996;
    const r = 0.73 + 0.22 * Math.sin(i * 17) + 0.09 * Math.cos(i * 5);
    const y = -0.36 + (i % 2) * 0.21 + 0.075 * Math.sin(i * 28);
    const point = (a, length, h) => [
      length * Math.cos(a + angle),
      h,
      length * Math.sin(a + angle),
    ];
    const root = [0, 0.48 - (i % 3) * 0.095, 0];
    const tip = point(0, r, y);
    const back = point(0, r * 0.62, y + 0.25);
    const l = point(-0.44, r * 0.65, y - 0.086),
      right = point(0.41, r * 0.68, y - 0.06);
    const light = 0.83 + 0.16 * Math.sin(i * 47);
    face(root, back, l, light);
    face(root, right, back, light);
    face(back, tip, l, light * 1.18);
    face(back, right, tip, light * 1.18);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

// World-space stone joints stay the same size on tall piers and short abutments.
export function masonry(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 stonePos; varying float stoneMask;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      stonePos=(instanceMatrix*vec4(position,1.)).xyz;
      stoneMask=step(2.8,length(instanceMatrix[0].xyz))*step(2.8,length(instanceMatrix[1].xyz))*step(2.8,length(instanceMatrix[2].xyz));
    `,
      );
    shader.fragmentShader =
      "varying vec3 stonePos; varying float stoneMask;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 wall=vec2((stonePos.x+stonePos.z)*.62,stonePos.y*1.27);
      wall.x+=.5*mod(floor(wall.y),2.);
      vec2 mortar=abs(fract(wall)-.5);
      float block=fract(52.982*fract(dot(floor(wall),vec2(.06711,.005837))));
      float seam=smoothstep(.435,.495,max(mortar.x,mortar.y));
      float detail=stoneMask*(1.-smoothstep(110.,365.,distance(cameraPosition,stonePos)));
      diffuseColor.rgb*=1.+detail*(.36*(block-.5)-.43*seam+.062*sin(stonePos.y*11.));
    `,
      );
  };
}

// Keep near and distant silhouettes on the same transforms. A valley segment
// switches as a group so draw calls don't grow with individual tree counts.
export function forest(parent, tier, items) {
  const clusters = new Map();
  for (const item of items) {
    const p = item[0].elements;
    const key = Math.floor(p[14] / 360) + "," + Math.floor((p[12] + 270) / 540);
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key).push(item);
  }
  const farTier = new T.ConeGeometry(0.82, 0.82, 9, 1, true);
  const nearMat = new T.MeshStandardMaterial({
    roughness: 1,
    side: T.DoubleSide,
    vertexColors: true,
  });
  const farMat = new T.MeshStandardMaterial({
    roughness: 1,
    side: T.DoubleSide,
    color: 0xe3e8ec,
  });
  for (const group of clusters.values()) {
    const near = new T.InstancedMesh(tier, nearMat, group.length);
    const far = new T.InstancedMesh(farTier, farMat, group.length);
    const lod = new T.LOD();
    group.forEach(([matrix, color], i) => {
      near.setMatrixAt(i, matrix);
      near.setColorAt(i, new T.Color(color));
    });
    far.instanceMatrix = near.instanceMatrix;
    far.instanceColor = near.instanceColor;
    near.computeBoundingSphere();
    lod.position.copy(near.boundingSphere.center);
    near.position.copy(lod.position).negate();
    far.position.copy(near.position);
    near.castShadow = near.receiveShadow = true;
    far.castShadow = true;
    lod.addLevel(near, 0);
    lod.addLevel(far, 660, 0.1);
    parent.add(lod);
  }
}
