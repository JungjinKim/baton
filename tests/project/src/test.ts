import { greet } from "./greet";

declare const process: { exit(code: number): never };

const got = greet();
if (got !== "Hello, world!") {
  console.error(`FAIL: got "${got}"`);
  process.exit(1);
}
console.log("ok");
