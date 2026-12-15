import * as T from "three";
export const designs = [
  ["Alpine", "#ff5306", "#fff6df"],
  ["Orbit Chrome", "#8bb9f6", "#4fffff"],
  ["Patchwork", "#d8593e", "#ffd170"],
  ["Aurora", "#4439be", "#39ffc9"],
  ["Checkered", "#e41937", "#ffffff"],
  ["Custom", "#33a5ff", "#fbd553"],
];
const storage = "skybound-paint-v1";
export function paintShop() {
  const settings = [0, 1].map((i) =>
    [0, 1, 2].map(() => ({
      style: 0,
      base: i ? "#00b5ed" : designs[0][1],
      stripe: designs[0][2],
    })),
  );
  try {
    const saved = JSON.parse(localStorage.getItem(storage));
    for (const i of [0, 1])
      for (let j = 0; j < 3; j++) {
        const s = saved?.[i]?.[j];
        if (
          s &&
          designs[s.style] &&
          [s.base, s.stripe].every((v) => /^#[a-f0-9]{6}$/i.test(v))
        )
          settings[i][j] = s;
      }
  } catch {}
  function bind(model) {
    const u = {
      scheme: { value: 0 },
      baseTint: { value: new T.Color() },
      trimTint: { value: new T.Color() },
    };
    model.children.forEach((item, mode) => {
      item.updateMatrixWorld(true);
      const inverse = item.matrixWorld.clone().invert();
      item.traverse((o) => {
        if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
        const mat = (o.material = o.material.clone());
        if (!o.geometry.getAttribute("fabric")) {
          const attr = o.geometry.attributes.position.clone();
          attr.applyMatrix4(
            new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld),
          );
          const scale = [1, 0.29, 0.5][mode];
          attr.applyMatrix4(new T.Matrix4().makeScale(scale, scale, scale));
          o.geometry.setAttribute("fabric", attr);
        }
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, u);
          shader.vertexShader =
            "attribute vec3 fabric; varying vec3 suit;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nsuit=fabric;",
            );
          shader.fragmentShader =
            `
 varying vec3 suit;
 uniform vec3 baseTint,trimTint;
 uniform float scheme;
 float quiltHash(vec2 p){return fract(sin(dot(p,vec2(14.97,78.233)))*4375.545);}
 ` +
            shader.fragmentShader
              .replace(
                "#include <color_fragment>",
                `
 #include <color_fragment>
 vec3 original=diffuseColor.rgb;
 bool mainPanel=original.r>.8&&original.g<.23;
 bool stripe=original.r>.8&&original.g>.65;
 vec2 uv=vec2(suit.x,suit.z+suit.y*.64);
 if(mainPanel||stripe){
 vec3 finish=stripe?trimTint:baseTint;
 if(scheme==2.){
 vec2 cell=uv*5.3;
 vec2 id=floor(cell),q=fract(cell);
 float r=quiltHash(id);
 vec3 quilt=r<.17?vec3(.03,.32,.41):r<.35?baseTint:r<.51?trimTint:r<.68?vec3(.21,.46,.26):r<.84?vec3(.77,.2,.33):vec3(.7,.57,.35);
 if(r<.33)quilt*=.78+.22*step(.45,fract((q.x+q.y)*6.));
 else if(r<.64)quilt=mix(quilt,vec3(.96,.78,.52),.53*step(length(fract(q*4.)-.5),.19));
 else quilt*=.58+.42*step(q.x,q.y);
 vec2 edge=min(q,1.-q);
 quilt*=.65+.35*smoothstep(.0,.065,min(edge.x,edge.y));
 if(min(edge.x,edge.y)<.029&&fract(max(edge.x,edge.y)*10.)<.62)quilt=vec3(.97,.88,.68);
 finish=quilt;
 }
 if(scheme==3.){
 float pulse=sin(uv.y*9.+2.*sin(uv.x*8.)+abs(uv.x)*6.);
 finish=mix(baseTint,trimTint,.5+.5*pulse);
 finish+=vec3(.41,.02,.21)*sin(uv.x*17.);
 finish=max(vec3(0.),finish);
 }
 if(scheme==4.&& (stripe||fract(uv.y+abs(uv.x)*.5)<.32)){
 finish=mix(vec3(.013),trimTint,mod(floor(uv.x*11.)+floor(uv.y*11.),2.));
 }
 diffuseColor.rgb=finish;
 }
 `,
              )
              .replace(
                "#include <opaque_fragment>",
                `
 if(scheme==1.&&(mainPanel||stripe||length(original)>.024&&length(original)<.3)){
 vec3 reflected=reflect(-normalize(vViewPosition),normal);
 float horizon=reflected.y+.09*sin(19.*reflected.x)+.04*sin(49.*reflected.x)+.22*cos(uv.y*9.+abs(uv.x)*3.);
 vec3 sky=mix(vec3(1.35),baseTint*.27,smoothstep(0.,.86,horizon));
 vec3 mountain=mix(vec3(.014,.027,.064),baseTint*.9,smoothstep(.01,.78,-horizon));
 vec3 mirror=mix(mountain,sky,smoothstep(-.035,.025,horizon));
 float glow=smoothstep(.953,.997,cos(uv.y*20.-abs(uv.x)*8.));
 outgoingLight=stripe?trimTint*1.5:mirror+trimTint*glow*.59;
 }
 #include <opaque_fragment>
 `,
              );
        };
      });
    });
    return (player, mode) => {
      const s = settings[player][mode];
      u.scheme.value = s.style;
      u.baseTint.value.set(s.base);
      u.trimTint.value.set(s.stripe);
    };
  }
  return {
    settings,
    bind,
    save() {
      try {
        localStorage.setItem(storage, JSON.stringify(settings));
      } catch {}
    },
  };
}
