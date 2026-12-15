import { build } from "esbuild";
import { readFileSync as read, writeFileSync } from "node:fs";
const js = (
  await build({
    entryPoints: ["game.js"],
    bundle: true,
    minify: true,
    write: false,
  })
).outputFiles[0].text;
let fonts = "";
for (const [family, weights] of [
  ["barlow-condensed", ["700-normal", "800-italic"]],
  ["barlow", ["600-normal", "700-normal"]],
])
  for (let key of weights) {
    const [weight, style] = key.split("-");
    fonts +=
      "@font-face{font-family:" +
      family +
      ";font-weight:" +
      weight +
      ";font-style:" +
      style +
      ";src:url(data:font/woff2;base64," +
      read(
        "node_modules/@fontsource/" +
          family +
          "/files/" +
          family +
          "-latin-" +
          key +
          ".woff2",
        "base64",
      ) +
      ")}";
  }
writeFileSync(
  "index.html",
  read("shell.html", "utf8")
    .replace("/*style*/", () => fonts + read("style.css", "utf8"))
    .replace("/*game*/", () => js),
);
const licenses = ["three", "@fontsource/barlow", "@fontsource/barlow-condensed"]
  .map(
    (name) => name + "\n" + read("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n");
writeFileSync(
  "index.html",
  read("index.html", "utf8") + "\n<!--\n" + licenses + "\n-->",
);
