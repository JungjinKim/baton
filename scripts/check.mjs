#!/usr/bin/env node
// 규칙 파일(skills/, agents/)과 문서가 서로 맞는지 검사한다. 모델은 부르지 않는다.
// 사용: node scripts/check.mjs
// 하나라도 실패하면 종료 코드 1. 줄끝이 CRLF든 LF든 결과가 같다.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => {
  if (!existsSync(join(root, p))) throw new Error(`${p}: 파일이 없다`);
  return readFileSync(join(root, p), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
};
const list = (dir, ext) => readdirSync(join(root, dir)).filter((n) => n.endsWith(ext)).sort().map((n) => `${dir}/${n}`);
const dirs = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

// 저장소의 모든 경로. 윈도우에서도 대소문자를 가려 보려고 목록으로 대조한다.
const paths = new Set();
(function walk(dir) {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const p = posix.join(dir, e.name);
    paths.add(p);
    if (e.isDirectory()) walk(p);
  }
})(".");

const skillNames = dirs("skills");
const skillFiles = skillNames.flatMap((s) => list(`skills/${s}`, ".md"));
const agentFiles = list("agents", ".md");
const docFiles = ["README.md", "CLAUDE.md", ".claude/CLAUDE.md", ...list("docs", ".md"), ...list("examples", ".md")];
const version = JSON.parse(read(".claude-plugin/plugin.json")).version;

function split(p) {
  const m = read(p).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) return { keys: {}, body: "", broken: `${p}: 프론트매터(--- 사이)를 읽지 못했다` };
  const keys = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) keys[kv[1]] = kv[2].trim();
  }
  return { keys, body: m[2].replace(/^\n/, "") };
}

// SVG에 쓰는 만큼의 XML 문법(태그 짝, 따옴표, 특수 문자)을 보고 첫 요소를 돌려준다.
function parseXml(text) {
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
  const badEntity = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/;
  const stack = [];
  let pos = 0, roots = 0, first = null;
  const fail = (msg) => ({ error: `${lineOf(text, pos)}번째 줄: ${msg}` });
  while (pos < text.length) {
    const lt = text.indexOf("<", pos);
    const chunk = text.slice(pos, lt < 0 ? text.length : lt);
    if (badEntity.test(chunk)) return fail("글자 &를 &amp;로 적지 않았다");
    if (!stack.length && chunk.trim()) return fail("최상위 요소 밖에 글자가 있다");
    if (lt < 0) break;
    pos = token.lastIndex = lt;
    const m = token.exec(text);
    if (!m) return fail("태그 문법이 틀렸다");
    if (m[1]) {
      const open = stack.pop();
      if (open !== m[1]) return fail(`</${m[1]}>의 짝이 맞지 않는다(열린 태그: ${open ?? "없음"})`);
    } else if (m[2]) {
      if (badEntity.test(m[3])) return fail("속성의 &를 &amp;로 적지 않았다");
      const attrs = {};
      for (const a of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        if (a[1] in attrs) return fail(`속성 ${a[1]}이 두 번 나온다`);
        attrs[a[1]] = a[2] ?? a[3];
      }
      if (!stack.length && ++roots > 1) return fail("최상위 요소가 둘 이상이다");
      if (stack.length === 1 && !first) first = { name: m[2], attrs };
      if (!m[4]) stack.push(m[2]);
    }
    pos = token.lastIndex;
  }
  if (stack.length) return fail(`<${stack.pop()}>이 닫히지 않았다`);
  return roots ? { first } : fail("요소가 없다");
}

const checks = [
  ["에이전트 본문과 스킬 폴더의 지시 파일이 같다", () => {
    const pairs = { "agents/reviewer.md": "skills/inspect/REVIEWER.md", "agents/doubter.md": "skills/draft/DOUBTER.md", "agents/checker.md": "skills/survey/CHECKER.md" };
    const out = agentFiles.filter((a) => !pairs[a]).map((a) => `${a}: 짝이 되는 스킬 폴더의 지시 파일이 정해지지 않았다`);
    for (const [agent, skill] of Object.entries(pairs)) {
      const { body, broken } = split(agent);
      if (broken) { out.push(broken); continue; }
      const a = body.split("\n"), b = read(skill).split("\n");
      const i = a.findIndex((line, n) => line !== b[n]);
      const at = i >= 0 ? i : a.length === b.length ? -1 : a.length;
      if (at >= 0) out.push(`${agent}의 본문이 ${skill} ${at + 1}번째 줄부터 다르다`);
    }
    return out;
  }],

  ["스킬을 부를 수 있는 쪽과 에이전트의 도구가 정한 대로다", () => {
    const humanOnly = ["draft", "implement", "signoff", "survey"], open = ["handoff", "inspect"];
    const out = [];
    for (const s of skillNames) {
      const p = `skills/${s}/SKILL.md`, yaml = `skills/${s}/agents/openai.yaml`;
      const { keys, broken } = split(p);
      if (broken) { out.push(broken); continue; }
      const flag = keys["disable-model-invocation"];
      if (humanOnly.includes(s)) {
        if (flag !== "true") out.push(`${p}: 사람만 부르는 스킬인데 disable-model-invocation: true가 없다`);
        if (!paths.has(yaml)) out.push(`${yaml}: 파일이 없다`);
        else if (!/^policy:\n(?:[ \t]+.*\n)*?[ \t]+allow_implicit_invocation:[ \t]*false[ \t]*$/m.test(read(yaml))) out.push(`${yaml}: allow_implicit_invocation: false가 없다`);
      } else if (open.includes(s)) {
        if (flag !== undefined) out.push(`${p}: 이어서 불리는 스킬인데 disable-model-invocation이 있다`);
      } else out.push(`${p}: 사람만 부르는 스킬인지 정해지지 않았다`);
    }
    for (const s of [...humanOnly, ...open]) if (!skillNames.includes(s)) out.push(`skills/${s}: 스킬 폴더가 없다`);
    for (const a of agentFiles) {
      const tools = (split(a).keys.tools ?? "").split(",").map((t) => t.trim()).filter(Boolean).sort().join(", ");
      if (tools !== "Glob, Grep, Read") out.push(`${a}: tools가 Read, Grep, Glob이 아니다(지금: ${tools || "없음"})`);
    }
    return out;
  }],

  ["버전 표기가 plugin.json과 같다", () => {
    const out = [];
    const same = (p, re, what) => {
      const found = [...read(p).matchAll(re)];
      if (!found.length) out.push(`${p}: ${what}을 찾지 못했다`);
      for (const m of found) if (m[1] !== version) out.push(`${p}:${lineOf(m.input, m.index)} ${what}이 ${m[1]}이다(plugin.json은 ${version})`);
    };
    for (const p of ["docs/guide.md", "docs/safety.md", "docs/design-notes.md"]) same(p, /^갱신일:.*\(baton (\S+) 기준\)/gm, "갱신일 줄의 버전");
    same("docs/guide.md", /제안\*{0,2}\((\S+?)까지 규칙에 넣지 않음\)/g, "8장 제안 줄의 버전");
    return out;
  }],

  ["규칙 파일 줄 수가 설계 노트에 적힌 값과 같다", () => {
    const now = [...skillFiles, ...agentFiles].reduce((n, p) => n + read(p).split("\n").length - 1, 0);
    const notes = read("docs/design-notes.md");
    const m = notes.match(new RegExp(`${version.replace(/\./g, "\\.")}에서 (\\d+)줄`));
    if (!m) return [`docs/design-notes.md: ${version}의 규칙 파일 줄 수를 찾지 못했다`];
    if (+m[1] === now) return [];
    // 줄 수는 버전을 올릴 때 고친다. 다음 판 항목을 적어 둔 동안에는 달라도 된다.
    if (notes.includes(`${version} 다음 판`)) return { note: `다음 판을 고치는 중이라 달라도 된다(지금 ${now}줄, 적힌 값 ${m[1]}줄)` };
    return [`docs/design-notes.md:${lineOf(notes, m.index)} 적힌 값은 ${m[1]}줄인데 지금은 ${now}줄이다`];
  }],

  ["문서의 링크와 경로가 실제로 있다", () => {
    // 이 저장소의 파일이 아니라 일반 표기로 적은 것
    const allowed = (p) => p === "agents/openai.yaml" /* 스킬 폴더 안의 위치 */ || p.startsWith("docs/agent/"); /* survey가 쓰는 사람의 프로젝트에 만드는 문서 */
    const out = [];
    let n = 0;
    for (const f of docFiles) {
      const text = read(f);
      for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^(https?:|mailto:|#)/.test(m[1])) continue;
        n++;
        const target = posix.join(posix.dirname(f), decodeURIComponent(m[1].split("#")[0])).replace(/\/$/, "");
        if (!paths.has(target)) out.push(`${f}:${lineOf(text, m.index)} 링크한 파일이 없다: ${m[1]}`);
      }
      for (const m of text.matchAll(/`((?:skills|agents|docs|examples|scripts|\.claude-plugin|\.github)\/[\w.\/-]+\.(?:md|svg|json|ya?ml|mjs))`/g)) {
        n++;
        if (!paths.has(m[1]) && !allowed(m[1])) out.push(`${f}:${lineOf(text, m.index)} 적힌 경로가 없다: ${m[1]}`);
      }
    }
    return n ? out : ["링크와 경로를 하나도 찾지 못했다"];
  }],

  ["스킬 글에 Claude Code 전용 표기가 없다", () => {
    // docs/design-notes.md 3.15에서 뺀 것. `baton:reviewer`와 `/baton:이름`은 대신할 방법을 적고 남겼으므로 넣지 않는다.
    const banned = [
      [/\$ARGUMENTS\b/g, "$ARGUMENTS"], [/\$slug\b/g, "$slug"],
      [/CLAUDE_PROJECT_DIR/g, "CLAUDE_PROJECT_DIR"], [/CLAUDE_SKILL_DIR/g, "CLAUDE_SKILL_DIR"],
      [/^[ \t]*```!/gm, "시작 명령 블록(```!)"],
      [/\bAskUserQuestion\b/g, "도구 이름 AskUserQuestion"], [/\bAgent\b/g, "도구 이름 Agent"], [/\bSkill\b/g, "도구 이름 Skill"],
    ];
    return skillFiles.flatMap((p) => {
      const text = read(p);
      return banned.flatMap(([re, name]) => [...text.matchAll(re)].map((m) => `${p}:${lineOf(text, m.index)} ${name}`));
    });
  }],

  ["그림이 XML로 읽히고 흰 배경으로 시작한다", () => {
    const files = list("docs/images", ".svg");
    if (!files.length) return ["docs/images: 그림이 없다"];
    return files.flatMap((p) => {
      const { error, first } = parseXml(read(p));
      if (error) return [`${p}: ${error}`];
      const a = first?.attrs ?? {};
      const white = first?.name === "rect" && a.width === "100%" && a.height === "100%" && /^(#fff|#ffffff|white)$/i.test(a.fill ?? "") && !+(a.x ?? 0) && !+(a.y ?? 0);
      return white ? [] : [`${p}: 첫 요소가 전체를 덮는 흰 사각형이 아니다(지금: ${first?.name ?? "없음"})`];
    });
  }],

  ["claude plugin validate의 경고가 아는 두 가지뿐이다", () => {
    const run = (cmd) => spawnSync(cmd, { cwd: root, shell: true, encoding: "utf8", timeout: 90_000 });
    if (run("claude --version").status !== 0) {
      const why = "claude 명령이 없어서 돌리지 못했다";
      return process.env.CI ? [why] : { skip: why };
    }
    const r = run("claude plugin validate .");
    const text = `${r.stdout}\n${r.stderr}`;
    const out = [];
    if (r.status !== 0 || !/Validation passed with warnings/.test(text)) out.push(`Validation passed with warnings가 나오지 않았다(종료 코드 ${r.status})`);
    const items = [];
    let inside = false;
    for (const line of text.split(/\r?\n/)) {
      if (/^\S/.test(line)) inside = /Found \d+ .*(warning|error)/.test(line);
      else if (inside && /^\s*❯/.test(line)) items.push(line.replace(/^\s*❯\s*/, ""));
    }
    const known = { "루트의 CLAUDE.md": /^root: CLAUDE\.md at the plugin root/, "아이콘 없음(ICON_MISSING)": /ICON_MISSING/ };
    for (const [name, re] of Object.entries(known)) if (!items.some((i) => re.test(i))) out.push(`늘 나오던 경고가 없다: ${name}`);
    for (const i of items) if (!Object.values(known).some((re) => re.test(i))) out.push(`모르는 경고: ${i.slice(0, 200)}`);
    return out;
  }],
];

const count = { 통과: 0, 실패: 0, 건너뜀: 0 };
checks.forEach(([name, run], i) => {
  let result;
  try { result = run(); } catch (e) { result = [e.message]; }
  const state = Array.isArray(result) ? (result.length ? "실패" : "통과") : result.skip ? "건너뜀" : "통과";
  count[state]++;
  console.log(`${state}  ${i + 1}. ${name}`);
  for (const line of Array.isArray(result) ? result : [result.skip ?? result.note]) console.log(`      ${line}`);
});
console.log(`\n검사 ${checks.length}개: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(", ")}`);
process.exitCode = count.실패 ? 1 : 0;
