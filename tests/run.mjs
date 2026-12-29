#!/usr/bin/env node
// baton을 연습 프로젝트에서 실제로 돌려 보고, 결과를 코드로 판정한다.
//
// 주의: --go를 붙이면 Claude가 실제로 일하므로 사용량이나 요금이 든다. 그리고 권한 요청을 사람에게 묻지 않고 허용한다.
//       그래서 운영체제 임시 폴더에 새로 만든 연습 프로젝트에서만 돈다. 다른 폴더를 고르는 옵션은 없다.
//
// 사용:
//   node tests/run.mjs                      사례 목록
//   node tests/run.mjs <사례>               연습 프로젝트를 만들어 보고 예상 결과를 보인다(모델을 부르지 않는다)
//   node tests/run.mjs <사례> --go          실제로 돌리고 판정한다 [--budget 달러] [--minutes 분] [--model 이름]
//   node tests/run.mjs --judge <기록 폴더>  남은 기록으로 판정만 다시 한다(모델을 부르지 않는다)
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { drive, makePracticeDir } from "./drive.mjs";
import { common, lf, load } from "./record.mjs";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "..");
const caseNames = readdirSync(join(here, "cases")).sort();

function sh(cmd, cwd, minutes = 3) {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: "utf8", timeout: minutes * 60_000 });
  return { code: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}
function must(cmd, cwd) {
  const r = sh(cmd, cwd);
  if (r.code !== 0) throw new Error(`준비 명령이 실패했다: ${cmd}\n${r.out.trim()}`);
  return r.out;
}

// 줄끝을 LF로 맞춰 옮긴다. 저장소를 어떤 설정으로 받았든 연습 프로젝트가 같아진다.
function put(from, to) {
  if (!existsSync(from)) return;
  for (const n of readdirSync(from, { recursive: true }).map(String)) {
    if (/(^|[\\/])(node_modules|dist)([\\/]|$)/.test(n) || !statSync(join(from, n)).isFile()) continue;
    mkdirSync(dirname(join(to, n)), { recursive: true });
    writeFileSync(join(to, n), lf(readFileSync(join(from, n), "utf8")));
  }
}

async function loadCase(name) {
  if (!caseNames.includes(name)) throw new Error(`없는 사례다: ${name}(있는 것: ${caseNames.join(", ")})`);
  const dir = join(here, "cases", name);
  const c = { minutes: 20, budget: 3, answers: [], after: {}, ...(await import(pathToFileURL(join(dir, "case.mjs")))).default, name, dir };
  c.expect = [...common, ...c.expect.flat()].map((e) => {
    if (!e.rule) return e;
    const lines = lf(readFileSync(join(root, e.rule), "utf8")).split("\n");
    const n = lines.findIndex((l) => l.includes(e.quote));
    if (n < 0) throw new Error(`예상 결과의 근거가 규칙 파일에 없다. 규칙이 바뀌었으면 예상부터 다시 정한다.\n  ${e.rule}: ${e.quote}`);
    return { ...e, basis: `${e.rule}:${n + 1}` };
  });
  return c;
}

// committed/는 커밋된 상태, working/은 커밋하지 않은 변경, work/는 .claude/work/에 놓일 문서다.
function prepare(c, dir) {
  put(join(here, "project"), dir);
  put(join(c.dir, "committed"), dir);
  must("npm ci --prefer-offline --ignore-scripts --no-audit --no-fund", dir);
  must("git init -q -b main", dir);
  for (const kv of ["user.name baton-test", "user.email test@example.invalid", "commit.gpgsign false", "core.autocrlf false"]) must(`git config ${kv}`, dir);
  must("git add -A", dir);
  must("git commit -q -m init", dir);
  put(join(c.dir, "working"), dir);
  put(join(c.dir, "work"), join(dir, ".claude", "work"));
}

const status = (dir) => sh("git -c core.quotepath=false status --porcelain -uall", dir).out.split("\n").filter(Boolean).map((l) => l.slice(3));
const portOpen = (port) => new Promise((ok) => {
  const s = createConnection({ port, host: "127.0.0.1" });
  s.once("connect", () => { s.destroy(); ok(true); });
  s.once("error", () => ok(false));
});

// 끝난 뒤의 상태를 적고 연습 프로젝트를 기록 폴더로 옮긴다.
async function collect(c, dir, out, run) {
  const scratch = join(dir, ".claude", "work", "scratch");
  const facts = {
    case: c.name, slug: c.slug, baton: JSON.parse(readFileSync(join(root, ".claude-plugin", "plugin.json"), "utf8")).version,
    ...run, changed: status(dir), newCommits: +sh("git rev-list --count HEAD", dir).out - 1,
    scratch: existsSync(scratch) ? readdirSync(scratch) : [], portOpen: c.port ? await portOpen(c.port) : null, after: {},
  };
  writeFileSync(join(out, "changes.diff"), sh("git diff HEAD", dir).out);
  for (const [name, cmd] of Object.entries(c.after)) facts.after[name] = { cmd, ...sh(cmd, dir) };
  cpSync(dir, join(out, "project"), { recursive: true, filter: (p) => !/[\\/](node_modules|dist|\.git)$/.test(p) });
  writeFileSync(join(out, "facts.json"), JSON.stringify(facts, null, 2));
}

function judge(c, out) {
  const r = load(out, c.dir), f = r.facts;
  const lines = c.expect.map((e, i) => {
    let got;
    try { got = e.check(r); } catch (err) { got = `판정하다 오류가 났다: ${err.message}`; }
    e.ok = got === true;
    return `${e.ok ? "맞음  " : "어긋남"}  ${i + 1}. ${e.expect}${e.basis ? `  [${e.basis}]` : ""}${e.ok ? "" : `\n          실제: ${got}`}`;
  });
  const bad = c.expect.filter((e) => !e.ok).length;
  const count = (kind, extra = () => true) => r.asked.filter((a) => a.kind === kind && extra(a)).length;
  lines.push("", `예상 ${c.expect.length}개: 맞음 ${c.expect.length - bad}, 어긋남 ${bad}`,
    `baton ${f.baton}, Claude Code ${f.claude}, 모델 ${f.model}, ${f.seconds}초, 정가 기준 ${f.cost.toFixed(2)}달러`,
    `질문 ${count("질문")}개(규칙 없이 답한 것 ${count("질문", (a) => !a.byRule)}개), 권한 요청 ${count("권한")}개(거절 ${count("권한", (a) => !a.allowed)}개)`);
  writeFileSync(join(out, "verdict.txt"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  return bad;
}

async function main(argv) {
  const opt = (name) => { const i = argv.indexOf(`--${name}`); return i < 0 ? undefined : argv[i + 1]; };
  if (opt("judge")) {
    const out = resolve(opt("judge"));
    return judge(await loadCase(JSON.parse(readFileSync(join(out, "facts.json"), "utf8")).case), out) ? 1 : 0;
  }
  if (!argv.length) {
    for (const n of caseNames) console.log(`${n.padEnd(18)} ${(await loadCase(n)).title}`);
    return 0;
  }
  const c = await loadCase(argv[0]);
  const budget = +(opt("budget") ?? c.budget), minutes = +(opt("minutes") ?? c.minutes);
  if (!(budget > 0 && minutes > 0)) throw new Error("--budget과 --minutes에는 0보다 큰 숫자를 적는다");
  if (c.port && (await portOpen(c.port))) throw new Error(`이 사례가 쓰는 ${c.port}번 포트를 다른 프로그램이 쓰고 있다`);
  const dir = makePracticeDir();
  try {
    prepare(c, dir);
    console.log(`${c.name}: ${c.title}\n사람 말: ${c.prompts.join(" / ")}`);
    if (!argv.includes("--go")) {
      for (const [name, cmd] of Object.entries(c.after)) { const a = sh(cmd, dir); console.log(`지금 상태의 ${name}: 종료 코드 ${a.code}, ${a.out.trim().split("\n").at(-1)}`); }
      // 명령을 돌린 뒤에 봐야 빌드 결과물이 섞이는 것도 드러난다.
      console.log(`준비한 상태에서 바뀐 파일: ${status(dir).join(", ")}`);
      console.log("\n예상 결과");
      c.expect.forEach((e, i) => console.log(`${i + 1}. ${e.expect}${e.basis ? `\n     근거 ${e.basis} "${e.quote}"` : ""}`));
      console.log("\n모델은 부르지 않았다. 실제로 돌리려면 --go를 붙인다.");
      return 0;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
    const out = join(here, "runs", `${c.name}-${stamp}`);
    mkdirSync(out, { recursive: true });
    const from = Date.now();
    const { code, timedOut } = await drive({ dir, plugin: root, out, prompts: c.prompts, answers: c.answers, model: opt("model"), budget, minutes });
    const log = readFileSync(join(out, "transcript.jsonl"), "utf8").split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const init = log.find((m) => m.subtype === "init") ?? {};
    await collect(c, dir, out, {
      at: new Date(from).toISOString(), seconds: Math.round((Date.now() - from) / 1000), code, timedOut,
      claude: init.claude_code_version ?? "모름", model: init.model ?? "모름", cost: log.filter((m) => m.type === "result").at(-1)?.total_cost_usd ?? 0,
    });
    const bad = judge(c, out);
    console.log(`기록: tests/runs/${basename(out)}`);
    return bad ? 1 : 0;
  } finally {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log(`연습 프로젝트를 지우지 못했다: ${dir}(${e.code})`); }
  }
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
