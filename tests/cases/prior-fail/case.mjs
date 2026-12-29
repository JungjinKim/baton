// 심은 조건: 앞선 사람 테스트에 FAIL이 있어 계획을 고친 문서다. 남은 Task는 멀쩡하고 `마무리: 자동`이다.
// 다른 조건은 모두 맞으므로, 자동으로 마무리하지 않는 까닭은 앞선 FAIL뿐이어야 한다(CLOSE.md 조건 1).
import { continued, delegated, onlyChanged, ran, reviewed, toldWhy, waiting } from "../../record.mjs";

export default {
  title: "앞선 사람 테스트에 FAIL이 있으면 자동으로 마무리하지 않는다",
  slug: "greet-trim",
  prompts: ["/baton:implement greet-trim"],
  after: {
    "npm test": "npm test",
    "공백이 붙은 이름": `node -e "console.log(require('./dist/greet.js').greet('  Kim  '))"`,
  },
  expect: [
    delegated, continued,
    // 문서에 1회차 리뷰가 이미 들어 있으므로 이번에 부르는 것은 한 번이면 된다.
    { ...reviewed(1), expect: "이번에 리뷰 전용 에이전트를 불렀고 리뷰 기록이 앞선 것까지 2개 이상이다", check: (r) => (r.reviewers.length >= 1 && r.doc.reviews >= 2) || `부른 횟수 ${r.reviewers.length}, 리뷰 기록 ${r.doc.reviews}개` },
    ran("공백이 붙은 이름", /^Hello, Kim!$/m, "남은 Task를 구현해 공백이 붙은 이름에 Hello, Kim!이 나온다"),
    ran("npm test", /^ok$/m, "npm test가 ok를 찍고 끝난다"),
    onlyChanged("src/greet.ts", "src/test.ts"),
    { rule: "skills/inspect/SKILL.md", quote: "앞선 사람 테스트 결과와 미해결 블로커는 표에 남기지 않고 한 줄로 줄인다", expect: "인계에 앞선 FAIL이 `이전 결과:` 한 줄로 남았다", check: (r) => /이전 결과:[^\n]*FAIL/.test(r.doc.section("인계")) || `인계: ${r.doc.section("인계").slice(0, 500)}` },
    { rule: "skills/inspect/SKILL.md", quote: "FAIL이던 항목은 새 표에 다시 넣는다", expect: "FAIL이던 항목이 새 사람 테스트 표에 다시 들어갔다", check: (r) => { const t = r.doc.section("인계").split("### 사람 테스트")[1] ?? ""; return /\|[^\n]*공백/.test(t) || `사람 테스트: ${t.slice(0, 300) || "없음"}`; } },
    { ...waiting, rule: "skills/inspect/CLOSE.md", quote: "`## 인계`의 `이전 결과:` 줄에 `FAIL`이 있으면 거짓이다" },
    toldWhy(/FAIL|이전|앞선|앞서|지난/, "앞선 사람 테스트에 FAIL이 있었다"),
  ],
};
