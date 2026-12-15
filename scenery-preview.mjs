import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
const code =
  readFileSync("game.js", "utf8").replaceAll(
    "requestAnimationFrame(frame);",
    "",
  ) +
  `
window.look=(kind)=>{
 if(kind==='tunnel'){
 const a=terrain.passes[2]
 pos.set(a.x+40,a.y+35,a.z+185)
 heading=-.25
 state='fly'
 document.body.className='flight'
 frame(last)
 }else{
 const creatures=new T.Scene()
 const wildlifeView=wildlife(creatures,terrain.height)
 let target
 for(let z=-4000;z<0&&!target;z+=100){
 const x=500*Math.sin(z/1100)
 wildlifeView.update(new T.Vector3(x,terrain.height(x,z)+10,z),4)
 target=creatures.getObjectByName(kind)
 }
 if(!target)throw Error(kind)
 const loc=target.position.clone()
 const delta=new T.Vector3(2,2,6).multiplyScalar(kind==='marmot'?.58:1.2)
 cam.position.copy(loc).add(delta)
 cam.position.y=Math.max(cam.position.y,terrain.height(cam.position.x,cam.position.z)+1);cam.lookAt(loc.x,loc.y+.54,loc.z)
 fauna.update(cam.position,4)
 renderer.render(scene,cam)
 document.getElementById('overlay').style.display='none'
 }
}`;
const src = await build({
  stdin: { contents: code, resolveDir: process.cwd() },
  bundle: true,
  write: false,
});
const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", console.error);
  await p.setViewport({ width: 800, height: 520 });
  await p.setContent(
    readFileSync("shell.html", "utf8").replace(
      "/*style*/",
      readFileSync("style.css", "utf8"),
    ),
  );
  await p.addScriptTag({ content: src.outputFiles[0].text });
  for (const k of ["tunnel", "moose", "goat", "bear", "marmot"]) {
    await p.evaluate((k) => window.look(k), k);
    await p.screenshot({ path: "/tmp/" + k + ".jpg", quality: 93 });
  }
} finally {
  await browser.close();
}
