import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";
const code =
  readFileSync("game.js", "utf8").replaceAll(
    "requestAnimationFrame(frame);",
    "",
  ) +
  `
import {recoveryPath} from "./recovery.js"
window.checkPaths=()=>{
  home()
  for(let m=0;m<3;m++){
   choose(m)
   for(const wall of terrain.passes){
     const pos=new V(wall.x+wall.width*1.55,wall.y,wall.z)
     const {start,heading}=recoveryPath({pos,mode:m,course,i:0},terrain)
     const f={mode:m,pos:start,heading,bank:0,pitch:0,speed:cruise[m],vy:-sink[m]}
     for(let n=0;n<300;n++){
       advance(f,.01,0,0,terrain.height)
       if(start.y-terrain.height(start.x,start.z)<10||terrain.passes.some(w=>w.solid(start)))throw Error("Blocked restart near "+(wall.gate?.name||wall.kind)+" in region "+region+" for gear "+m)
     }
   }
  }
}
function approach(gear=0,miss=false){
 home();choose(gear);launch()
 for(let i=0;i<14;i++)onRail(pos,gear,remaining=Math.max(0,remaining-.1),terrain.launchY);step(.05)
 if(remaining>0||pos.z>=0)throw Error("Launch failed")
 if(landing.remaining.length!==2||course.length!==(region===5?48:30))throw Error("missing runway or rings at launch")
 const order=course.slice()
 if(miss)order.splice(0,order.length-1)
 for(const [i,g] of order.entries()){
   pos.copy(g.position)
   step(.01)
   if(state!=='fly'||hits!==i+1)throw Error('Blocked ring '+course.indexOf(g)+' for gear '+gear+' in range '+region+' '+state)
   if(landing.remaining.length!==2)throw Error('incorrect unlock')
 }
 heading=0;frame(last)
 for(const s of landing.remaining){
   if(landing.step({x:s.x+51,y:s.y+5,z:s.z},-1))throw Error("Outside sideline")
   if(landing.step({x:s.x,y:s.y+5,z:s.z+191},-1))throw Error("Beyond runway")
   for(const sign of [-1,1]){
    const checkAt=d=>landing.step({x:s.x+48,y:s.y+5,z:s.z-sign*d},-1,sign===1?0:Math.PI)
    if(checkAt(-185)!=="land"||checkAt(95)!=="land"||checkAt(95.01)!=="late")throw Error("75% cutoff")
   }
 }

}
window.testResult=(site,gear)=>{
 approach(gear,true)
 const sites=landing.remaining
 pos.set(570,4050,-8500)
 for(let i=0;i<100;i++)step(.01)
 if(state!=='fly'||landing.remaining.length!==2)throw Error('flyby ended run')
 const s=sites[site]
 pos.set(s.x,s.y+7,s.z-16)
 heading=Math.PI;vy=-3
 step(.01)
 if(!landing.rolling||state!=="fly")throw Error("Missing rollout")
 const at=time,earned=points
 for(let i=0;i<400&&state==="fly";i++){
  const old=speed;step(.01)
  if(speed>old||Math.abs(pos.z-s.z)>190||time!==at||points!==earned)throw Error("Rollout failed")
 }
 if(speed!==0||!Number.isFinite(pos.y))throw Error("Did not stop")
 const result=[$('title').textContent,points,landing.number]
 primaryAction()
 if(state!=='fly'||hits!==0||landing.remaining.length!==2||!$('approach').hidden)throw Error('restart failed')
 return result
}
window.approach=()=>{
 approach()
 const s=terrain.sites[0]
 pos.set(s.x,s.y+146,s.z+460);vy=-20;speed=52;frame(last)
}
window.checkLate=()=>{
 approach(0,true)
 const s=terrain.sites[1]
 pos.set(s.x,s.y+5,s.z-110);heading=0;vy=-5;
 step(.01)
 if(state!=="end"||!$("title").textContent.includes("Crashed"))throw Error("Solo overrun")
}
window.brakePreview=()=>{
 const s=terrain.sites[0];pos.set(s.x,s.y+5,s.z+155);vy=-5;speed=52;
 for(let i=0;i<115;i++)step(.01)
 frame(last)
}
window.rollTest=()=>{
 home();players(true);choose(2);setSecond(2);launch()
 const inputs=[{turn:0,pull:0},{turn:0,pull:0}]
 const run=dt=>match.frame(dt,{},inputs)
 const [a,b]=match.players
 run(4.42)
 for(const p of [a,b])if(!p.model.visible||p.rival.hidden||p.rival.classList.contains("edge"))throw Error("Pilot out of view")
 if(match.roll(0,.1)||!match.roll(0,-1)||!match.roll(1,1))throw Error("Roll trigger")
 run(.55)
 if(a.barrel.angle>-3||b.barrel.angle<3||a.pos.y<3454)throw Error("Wrong roll direction")
 run(.6)
 if(a.barrel.angle||b.barrel.angle||Math.abs(a.pos.y-3450)>.01)throw Error("Roll did not settle")
 b.pos.z+=100;run(.01)
 if(!a.rival.classList.contains("edge"))throw Error("Behind camera indicator")
 b.pos.copy(a.pos);b.pos.x+=3;run(.01)
 if(!a.model.visible||!b.model.visible||a.shove.x>=0||b.shove.x<=0)throw Error("Visible contact")
 home();players(false)
}
window.raceTest=()=>{
 home();players(true);choose(0)
 const inputs=[{turn:0,pull:0},{turn:0,pull:0}]
 const run=dt=>match.frame(dt,{},inputs)
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 for(const contact of [0,1,2]){
 home();rules[contact].click();launch()
 const [a,b]=match.players
 run(4.38)
 a.pos.set(-.8,3400,-90);b.pos.set(.8,3400,-90)
 run(.05)
 if(contact===2){check(state==='end'&&a.result&&b.result,'knockout');continue}
 check(state==='fly'&&!a.result&&!b.result&&a.shove.x<0&&b.shove.x>0,'impulse')
 check(contact===1?a.speed<25&&b.spin>0:a.speed>50,'spin')
 if(contact===0){
 // Landmark gates have open sides, so crash into a pass that has a wall there.
 const wall=terrain.passes.find(w=>w.solid(new V(w.x+w.width*1.6,w.y,w.z)))
 a.pos.set(wall.x+wall.width*1.6,wall.y,wall.z)
 run(.02)
 check(a.recoverUntil&&!a.result&&!b.result&&state==='fly','only one pilot resets')
 const start=a.pos.clone(),other=b.pos.clone(),score=a.points
 check(start.z>wall.z&&!a.shove.length()&&!a.spin,'reset position and attitude')
 run(2.8)
 check(a.pos.equals(start)&&b.pos.distanceTo(other)>100&&a.points===score,'independent countdown')
 run(.25)
 check(!a.recoverUntil&&a.pos.z<start.z&&a.time>3,'release and penalty')
 run(2.85)
 check(!a.recoverUntil&&!a.result,'safe path')
 }
 }
 home();rules[0].click();launch();run(4.39)
 const [a,b]=match.players
 for(const p of [a,b]){p.pos.copy(course[4].position);p.pos.x+=p.i?5:-5}
 run(.01)
 check(a.points===500&&b.points===500,'same gold ring')
 a.pos.copy(course[1].position);run(.01)
 check(a.hits===2&&b.hits===1,'independent rings')
 a.pos.set(400,terrain.height(400,-1450),-1450)
 run(.02)
 check(a.recoverUntil&&!a.result&&a.hits===2&&a.points===750,"ground recovery")
 run(3.02)
 a.pos.copy(course[4].position);run(.01)
 check(a.points===750&&a.hits===2,"no duplicate ring")
 const strip=terrain.sites[1]
 b.pos.set(strip.x,strip.y+5,strip.z-140);b.heading=0;b.vy=-2
 run(.02)
 check(b.recoverUntil&&!b.result&&b.landing.remaining.length===2,"late touchdown retries")
 run(3.02)
 const land=(p,n)=>{const site=terrain.sites[n];p.pos.set(site.x,site.y+4,site.z);p.vy=-1;run(.01)}
 land(b,1)
 check(b.result==='Landed'&&!a.result&&state==='fly','first arrival')
 const timeB=b.time
 land(a,0)
 check(a.landing.rolling&&b.landing.rolling&&state==="fly","wait for both stops")
 run(3.8)
 check(b.time===timeB&&b.speed===0&&a.speed===0,"touchdown locks placement")
 check(state==='end'&&$('title').textContent==='Player 2 wins','time and placement')
 home();players(false);choose(2);launch()
 pos.set(450,3500,-4900);step(.01)
 check(hits===0&&landing.remaining.length===2,'zero rings must unlock both choices')
}
window.rangeTest=(id)=>{
 change(id-region)
 for(const s of terrain.sites) for(const dx of [-50,0,50])for(const dz of [-190,0,190]){
 const x=s.x+dx,z=s.z+dz
 if(Math.abs(terrain.height(x,z)-s.y)>.01||terrain.passes.some(p=>p.solid({x,y:s.y+2,z})))throw Error('blocked landing')
 }
}
`;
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
  await p.setViewport({ width: 1100, height: 700 });
  await p.setContent(
    readFileSync("shell.html", "utf8").replace(
      "/*style*/",
      readFileSync("style.css", "utf8"),
    ),
  );
  await p.evaluate(() =>
    Object.defineProperty(navigator, "getGamepads", { value: () => [] }),
  );
  await p.addScriptTag({ content: src.outputFiles[0].text });
  await p.evaluate(() => window.approach());
  await p.screenshot({ path: "/tmp/landing.jpg", quality: 93 });
  await p.evaluate(() => window.brakePreview());
  await p.screenshot({ path: "/tmp/brake.jpg", quality: 92 });
  for (let n = 0; n < 5; n++) {
    await p.evaluate((id) => window.rangeTest(id), n);
    await p.evaluate(() => window.checkPaths());
    for (let gear = 0; gear < 3; gear++)
      for (let site = 0; site < 2; site++) {
        const [title, points, number] = await p.evaluate(
          ([i, g]) => window.testResult(i, g),
          [site, gear],
        );
        assert.equal(title, "Landing complete");
        assert.equal(number, site + 1);
        assert.ok(points >= 750);
      }
  }
  await p.evaluate(() => window.rangeTest(0));
  await p.evaluate(() => window.checkLate());
  await p.evaluate(() => window.rollTest());
  await p.evaluate(() => window.raceTest());
  console.log(
    "Independent scoring, placement, all contact choices, one-pilot crash and zero rings passed",
  );
  console.log(
    "All 30 rings, skipped ring recovery, flying past both sites and returning to either, restart passed across all modes and ranges",
  );
} finally {
  await browser.close();
}
