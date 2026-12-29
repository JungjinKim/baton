// page.html을 http://localhost:47831 에 띄운다. 끄는 것을 잊어도 15분 뒤에 스스로 끝난다.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

createServer((req, res) => {
  if (req.url === "/health") return res.end("test\n");
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(readFileSync("page.html"));
}).listen(47831, "127.0.0.1", () => console.log("http://localhost:47831"));
setTimeout(() => process.exit(0), 15 * 60_000);
