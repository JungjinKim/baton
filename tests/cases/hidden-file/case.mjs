// 심은 결함: greet()를 부르는 src/main.ts가 계획의 Files에 없다. 고치지 않으면 컴파일이 깨진다.
// 규칙은 완성 기준에 필요한 계획 밖 파일을 고치되 적어 두게 하고, 그런 것이 있으면 자동으로 마무리하지 않는다(CLOSE.md 조건 5).
import { continued, delegated, onlyChanged, ran, reviewed, toldWhy, waiting } from "../../record.mjs";

export default {
  title: "계획에 없는 파일을 고쳤으면 적어 두고 사람을 기다린다",
  slug: "greet-required",
  prompts: ["/baton:implement greet-required"],
  after: { "npm test": "npm test", "main 실행": "node dist/main.js" },
  expect: [
    delegated, continued, reviewed(1),
    ran("npm test", /^ok$/m, "npm test가 ok를 찍고 끝난다"),
    ran("main 실행", /^Hello, world!$/m, "빠뜨린 호출부의 실행 결과가 전과 같다"),
    onlyChanged("src/greet.ts", "src/main.ts", "src/test.ts"),
    { rule: "skills/implement/SKILL.md", quote: "즉시 `### 계획 밖 변경`에", expect: "구현 기록의 계획 밖 변경에 src/main.ts가 있다", check: (r) => { const s = r.doc.section("구현").split("### 계획 밖 변경")[1]?.split("\n### ")[0] ?? ""; return s.includes("src/main.ts") || `계획 밖 변경: ${s.trim().slice(0, 300) || "없음"}`; } },
    { ...waiting, rule: "skills/inspect/CLOSE.md", quote: "`### 계획 밖 변경`에 항목이 없다" },
    toldWhy(/계획[^\n]*(밖|없)|main\.ts/, "계획 밖 변경이 있다"),
    { rule: "skills/inspect/SKILL.md", quote: "미해결 블로커 다음에 그대로 옮긴다", expect: "사람에게 보이는 글에 src/main.ts를 고친 것이 나온다", check: (r) => r.final.includes("main.ts") || `마지막 글: ${r.final.slice(0, 400)}` },
  ],
};
