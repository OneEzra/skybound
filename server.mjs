import { createServer } from "node:http";
import { readFileSync } from "node:fs";
createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(readFileSync("index.html"));
}).listen(4173, "127.0.0.1");
