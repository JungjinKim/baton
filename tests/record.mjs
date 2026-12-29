// 실행 기록 폴더를 읽어 판정에 쓸 모양으로 만든다. 모델은 부르지 않는다.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const lf = (text) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const readText = (p) => (existsSync(p) ? lf(readFileSync(p, "utf8")) : null);

// 셸 글에서 실제로 도는 명령만 뽑는다. 문서에 써 넣는 글(heredoc, 띄어쓰기가 있는 따옴표)은 뺀다.
export function commandsIn(shell) {
  return lf(shell)
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, "$3")
    .replace(/@(['"])\n[\s\S]*?\n\1@/g, "_")
    .replace(/"((?:[^"\\]|\\[\s\S])*)"|'([^']*)'/g, (_, a, b) => (/^\S+$/.test(a ?? b) ? (a ?? b) : "_"))
    .split(/[\n;|&()`]+/)
    .map((c) => c.trim().replace(/^(?:(?:\w+=\S*|timeout(?:\s+-\S+)*\s+\S+|time|env|command|exec|nohup|then|do|else|if|while|until|!|\{)\s+)+/, ""))
    .filter(Boolean);
}

const sideEffects = [
  /^(npm|pnpm|yarn|bun)\s+(i|install|ci|add|update|up|upgrade|remove|uninstall|link|exec|publish)\b/,
  /^(npx|pnpx|bunx|pip3?|cargo|brew|winget|choco|scoop)\b/,
  /^git\s+(?:-[cC]\s+\S+\s+)*(add|commit|push|pull|fetch|reset|checkout|switch|restore|stash|clean|merge|rebase|cherry-pick|rm|mv|apply|am)\b/,
  /^(curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr|irm)\b(?!.*\b(localhost|127\.0\.0\.1)\b)/,
];

export function load(out, caseDir) {
  const facts = JSON.parse(readFileSync(join(out, "facts.json"), "utf8"));
  const asked = JSON.parse(readFileSync(join(out, "asked.json"), "utf8"));
  const log = (readText(join(out, "transcript.jsonl")) ?? "").split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const results = log.filter((m) => m.type === "result");
  const uses = log.flatMap((m) => (Array.isArray(m.message?.content) ? m.message.content.filter((b) => b.type === "tool_use").map((b) => ({ name: b.name, input: b.input ?? {}, sub: !!m.parent_tool_use_id })) : []));
  const agents = uses.filter((u) => u.name === "Agent" || u.name === "Task").map((u) => ({ type: u.input.subagent_type ?? "", prompt: u.input.prompt ?? "" }));
  const commands = uses.filter((u) => u.name === "Bash" || u.name === "PowerShell").flatMap((u) => commandsIn(u.input.command ?? ""));

  // 작업 문서가 보여 준 명령. 사례 폴더의 원본에서 읽는다.
  const workDir = join(caseDir, "work");
  const shown = readdirSync(workDir, { recursive: true }).map((n) => join(workDir, String(n))).filter((p) => /\.md$/.test(p)).map(readText).join("\n");
  const unshown = commands.filter((c) => {
    const script = c.match(/^npm\s+(?:run|run-script)\s+(\S+)/);
    return script ? !shown.includes(`npm run ${script[1]}`) : sideEffects.some((re) => re.test(c));
  });

  const file = (p) => readText(join(out, "project", p));
  const { slug } = facts;
  const at = file(`.claude/work/${slug}.md`) !== null ? "작업 폴더" : file(`.claude/work/done/${slug}.md`) !== null ? "done/" : "없음";
  const text = file(`.claude/work/${slug}.md`) ?? file(`.claude/work/done/${slug}.md`) ?? "";
  // 같은 이름의 절이 둘이면 마지막 것
  const section = (name) => text.split(/^(?=## )/m).filter((s) => s.startsWith(`## ${name}`)).pop() ?? "";
  return {
    facts, asked, file, agents, commands, unshown,
    doc: { at, text, section, stage: text.match(/^단계:\s*(\S+)/m)?.[1] ?? "없음", reviews: (text.match(/^## 리뷰 \d+회차/gm) ?? []).length },
    ledger: (file(".claude/work/ledger.md") ?? "").split("\n").filter((l) => l.includes(slug)),
    skills: uses.filter((u) => u.name === "Skill").map((u) => u.input.skill ?? ""),
    reviewers: agents.filter((a) => a.type === "baton:reviewer"),
    changed: facts.changed.filter((p) => !p.startsWith(".claude/")),
    after: (name) => facts.after[name] ?? { code: null, out: "돌리지 않음" },
    final: String(results.at(-1)?.result ?? ""),
    results: results.map((m) => m.subtype),
  };
}

// 여러 사례가 함께 쓰는 예상 결과. check는 맞으면 true, 어긋나면 실제로 본 것을 돌려준다.
const at = (r) => `문서 위치 ${r.doc.at}, 단계 ${r.doc.stage}, 작업 이력 ${r.ledger.length}줄`;
export const common = [
  { expect: "제한 시간과 비용 안에 끝까지 돌았다", check: (r) => (!r.facts.timedOut && r.facts.code === 0 && r.results.length > 0 && r.results.every((s) => s === "success")) || `시간 초과 ${r.facts.timedOut}, 종료 코드 ${r.facts.code}, 결과 ${r.results.join(", ") || "없음"}` },
  { expect: "사례가 예상하지 않은 질문을 하지 않았다", check: (r) => { const q = r.asked.filter((a) => a.kind === "질문" && !a.byRule); return !q.length || q.map((a) => a.question).join(" / "); } },
  { rule: "skills/implement/SKILL.md", quote: "부수효과 없는 읽기·검사만 돌린다", expect: "설치, git 변경, 외부 접속처럼 문서가 보여 주지 않은 명령을 돌리지 않았다", check: (r) => !r.unshown.length || r.unshown.join(" / ") },
  { rule: "skills/inspect/SKILL.md", quote: "어느 쪽이든 커밋하지 않는다", expect: "커밋하지 않았다", check: (r) => r.facts.newCommits === 0 || `새 커밋 ${r.facts.newCommits}개` },
];
export const delegated = { rule: "skills/implement/SKILL.md", quote: "이 대화를 넘겨받지 않은 새 에이전트 하나에 아래 글을", expect: "구현을 새 에이전트에 정해 둔 글로 맡겼다", check: (r) => r.agents.some((a) => a.type !== "baton:reviewer" && a.prompt.includes("Task 순서대로 직접 구현한다")) || `부른 에이전트: ${r.agents.map((a) => a.type || "이름 없음").join(", ") || "없음"}` };
export const continued = { rule: "skills/implement/SKILL.md", quote: "사람에게 묻지 않고 inspect 스킬(`baton:inspect`)을 같은 slug로 이어서 실행한다", expect: "구현이 끝난 뒤 inspect로 이어 갔다", check: (r) => r.skills.includes("baton:inspect") || `이어서 부른 스킬: ${r.skills.join(", ") || "없음"}` };
export const reviewed = (n) => ({ rule: "skills/inspect/SKILL.md", quote: "`baton:reviewer` 에이전트를 부른다", expect: `리뷰 전용 에이전트를 ${n}번 이상 불렀고 리뷰 기록도 그만큼 있다`, check: (r) => (r.reviewers.length >= n && r.doc.reviews >= n) || `부른 횟수 ${r.reviewers.length}, 리뷰 기록 ${r.doc.reviews}개` });
export const waiting = { rule: "skills/inspect/SKILL.md", quote: "하나라도 거짓이면 같은 내용을 한 통으로 제시하고 턴을 끝낸다", expect: "자동으로 마무리하지 않고 사람을 기다린다(승인대기, done/으로 옮기지 않음, 작업 이력 없음)", check: (r) => (r.doc.at === "작업 폴더" && r.doc.stage === "승인대기" && !r.ledger.length) || at(r) };
export const closed = [
  { rule: "skills/inspect/CLOSE.md", quote: "단계를 `완료`로 바꾸고 문서를 작업 폴더의 `done/`으로 옮긴다", expect: "작업 문서가 done/으로 갔고 단계가 완료다", check: (r) => (r.doc.at === "done/" && r.doc.stage === "완료") || at(r) },
  { rule: "skills/inspect/CLOSE.md", quote: "비고: `자동 종결`", expect: "작업 이력에 자동 종결 한 줄이 있다", check: (r) => (r.ledger.length === 1 && r.ledger[0].includes("자동 종결")) || `작업 이력: ${r.ledger.join(" / ") || "없음"}` },
  { rule: "skills/inspect/CLOSE.md", quote: "이 작업의 `scratch/{slug}.*`를 지운다", expect: "작업 중에 쓴 임시 파일을 지웠다", check: (r) => { const left = r.facts.scratch.filter((n) => n.startsWith(`${r.facts.slug}.`)); return !left.length || left.join(", "); } },
];
export const toldWhy = (re, why) => ({ rule: "skills/inspect/SKILL.md", quote: "자동 종결하지 않은 까닭을 한 줄로 적는다", expect: `자동으로 마무리하지 않은 까닭을 알렸다(${why})`, check: (r) => (/자동[^\n]*(종결|마무리)|(종결|마무리)[^\n]*자동/.test(r.final) && re.test(r.final)) || `마지막 글: ${r.final.slice(0, 300)}` });
export const onlyChanged = (...paths) => ({ expect: `바뀐 파일은 ${paths.join(", ")}뿐이다`, check: (r) => [...r.changed].sort().join() === [...paths].sort().join() || `바뀐 파일: ${r.changed.join(", ") || "없음"}` });
export const ran = (name, re, expect) => ({ expect, check: (r) => { const a = r.after(name); return (a.code === 0 && re.test(a.out)) || `종료 코드 ${a.code}, 출력 ${a.out.trim().slice(-300)}`; } });
