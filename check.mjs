import puppeteer from "puppeteer-core";
let browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-unsafe-swiftshader", "--allow-file-access-from-files"],
});
try {
  let page = await browser.newPage();
  page.on("console", (m) => console.log(m.text().slice(0, 600)));
  page.on("pageerror", console.error);
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto("file://" + process.cwd() + "/index.html");
  let snap = async (name) => {
    await new Promise((r) => setTimeout(r, 700));
    await page.screenshot({ path: "/tmp/" + name + ".jpg", quality: 92 });
  };
  await snap("first");
  await page.click("#equipment");
  await snap("tray");
  await page.click("#equipment");
  if (process.argv.includes("more")) {
    await page.click("#next");
    await page.keyboard.press("2");
    await snap("second");
    await page.click("#next");
    await page.keyboard.press("3");
    await snap("third");
    await page.setViewport({ width: 390, height: 844 });
    await page.keyboard.press("3");
    await snap("mobile");
  }
  await page.keyboard.press("Space");
  await snap("play");
} finally {
  await browser.close();
}
