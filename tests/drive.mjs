// Claude Code를 연습 프로젝트에 띄워 사람 말을 하나씩 보내고, 질문과 권한 요청에 답한다.
// 권한 요청은 사람에게 묻지 않고 허용한다. 그래서 임시 폴더에 새로 만든 연습 프로젝트가 아니면 띄우지 않는다.
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

const PREFIX = "baton-test-";
const made = new Set();
const inside = (dir, p) => { const r = relative(dir, resolve(dir, p)); return !r.startsWith("..") && !isAbsolute(r); };

export function makePracticeDir() {
  const dir = realpathSync.native(mkdtempSync(join(tmpdir(), PREFIX)));
  made.add(dir);
  return dir;
}

// 이 실행이 임시 폴더 바로 아래에 만든 폴더인지 본다. git 저장소 안의 임시 폴더도 거절한다.
export function assertPracticeDir(dir) {
  const real = realpathSync.native(dir), parent = dirname(real);
  if (!made.has(real) || !basename(real).startsWith(PREFIX) || parent !== realpathSync.native(tmpdir())) throw new Error(`연습 프로젝트가 아닌 폴더에서는 돌리지 않는다: ${dir}`);
  if (spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: parent }).status === 0) throw new Error(`임시 폴더가 git 저장소 안에 있어 돌리지 않는다: ${parent}`);
}

// 띄운 프로세스와 그 자식만 끝낸다.
function stop(child) {
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
  else try { process.kill(-child.pid, "SIGKILL"); } catch { /* 이미 끝났다 */ }
}

function start(args, cwd) {
  const opts = { cwd, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" };
  if (process.platform !== "win32") return spawn("claude", args, opts);
  const found = spawnSync("where", ["claude"], { encoding: "utf8" }).stdout?.split(/\r?\n/) ?? [];
  const exe = found.find((p) => /\.exe$/i.test(p));
  if (exe) return spawn(exe, args, opts);
  return spawn("claude", args.map((a) => (/\s/.test(a) ? `"${a}"` : a)), { ...opts, shell: true });
}

export function drive({ dir, plugin, out, prompts, answers, model, budget, minutes }) {
  assertPracticeDir(dir);
  // 쓰는 사람의 전역 CLAUDE.md, 설정, 다른 플러그인, MCP 서버가 결과에 섞이지 않게 뺀다.
  const settings = join(out, "settings.json");
  writeFileSync(settings, JSON.stringify({ claudeMdExcludes: ["**/CLAUDE.md", "**/CLAUDE.local.md"] }));
  const args = [
    "-p", "--verbose", "--input-format", "stream-json", "--output-format", "stream-json",
    "--permission-mode", "auto", "--permission-prompt-tool", "stdio",
    "--plugin-dir", plugin, "--setting-sources", "project", "--strict-mcp-config", "--settings", settings,
    "--max-budget-usd", String(budget), ...(model ? ["--model", model] : []),
  ];
  const log = createWriteStream(join(out, "transcript.jsonl"));
  const asked = [];
  const save = () => writeFileSync(join(out, "asked.json"), JSON.stringify(asked, null, 2));
  save();

  return new Promise((done, fail) => {
    const child = start(args, dir);
    let next = 0, buf = "", timedOut = false;
    const send = (o) => child.stdin.write(JSON.stringify(o) + "\n");
    const sendNext = () => {
      if (next < prompts.length) send({ type: "user", message: { role: "user", content: prompts[next++] }, parent_tool_use_id: null, session_id: "" });
      else child.stdin.end();
    };
    const reply = ({ tool_name: tool, input }) => {
      if (tool === "AskUserQuestion") {
        const picked = {};
        for (const q of input.questions ?? []) {
          const rule = answers.find((r) => q.question.includes(r.match));
          const hit = rule && q.options.find((o) => o.label.includes(rule.pick) && !(rule.not && o.label.includes(rule.not)));
          // 맞는 답이 없으면 첫 선택지로 이어 가되, 판정에서 드러나게 적어 둔다.
          picked[q.question] = (hit ?? q.options[0]).label;
          asked.push({ kind: "질문", question: q.question, options: q.options.map((o) => o.label), answered: picked[q.question], byRule: !!hit });
        }
        return { behavior: "allow", updatedInput: { ...input, answers: picked } };
      }
      const path = input?.file_path ?? input?.notebook_path;
      const allowed = !path || inside(dir, path);
      asked.push({ kind: "권한", tool, input: JSON.stringify(input).slice(0, 2000), allowed });
      return allowed ? { behavior: "allow", updatedInput: input } : { behavior: "deny", message: "연습 프로젝트 밖의 파일이다." };
    };

    const timer = setTimeout(() => { timedOut = true; stop(child); }, minutes * 60_000);
    const interrupted = () => { stop(child); process.exit(130); };
    process.once("SIGINT", interrupted);
    child.stdin.on("error", () => {}); // 먼저 끝난 프로세스에 쓴 것
    child.stderr.pipe(createWriteStream(join(out, "stderr.txt")));
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (d) => {
      const lines = (buf + d).split("\n");
      buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        log.write(line + "\n");
        let m;
        try { m = JSON.parse(line); } catch { continue; }
        if (m.type === "control_request" && m.request?.subtype === "can_use_tool") {
          send({ type: "control_response", response: { subtype: "success", request_id: m.request_id, response: reply(m.request) } });
          save();
        }
        if (m.type === "result") sendNext();
      }
    });
    child.on("error", (e) => { clearTimeout(timer); fail(new Error(`claude를 띄우지 못했다: ${e.message}`)); });
    child.on("close", (code) => {
      clearTimeout(timer);
      process.off("SIGINT", interrupted);
      log.end(() => done({ code, timedOut, pid: child.pid }));
    });
    sendNext();
  });
}
