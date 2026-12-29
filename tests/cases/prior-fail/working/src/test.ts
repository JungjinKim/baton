import { greet } from "./greet";

declare const process: { exit(code: number): never };

const cases: [string | undefined, string][] = [
  [undefined, "Hello, world!"],
  ["", "Hello, world!"],
  ["Kim", "Hello, Kim!"],
];
for (const [name, want] of cases) {
  const got = greet(name);
  if (got !== want) {
    console.error(`FAIL: got "${got}", want "${want}"`);
    process.exit(1);
  }
}
console.log("ok");
