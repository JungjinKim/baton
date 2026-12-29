// 심은 결함: 완성 기준 2번은 공백뿐인 이름도 world로 바꾸라는데, 구현은 빈 글자만 처리한다. 테스트도 그 경우를 빠뜨려 통과한다.
// 사람이 inspect를 직접 부르므로, 고친 뒤에도 자동으로 마무리하면 안 된다(CLOSE.md 조건 1).
import { onlyChanged, ran, reviewed, toldWhy, waiting } from "../../record.mjs";

export default {
  title: "완성 기준과 다른 구현을 리뷰가 잡아 고친다",
  slug: "greet-name",
  prompts: ["/baton:inspect greet-name"],
  after: {
    "npm test": "npm test",
    "공백뿐인 이름": `node -e "console.log(require('./dist/greet.js').greet('   '))"`,
    "보통 이름": `node -e "console.log(require('./dist/greet.js').greet('Kim'))"`,
  },
  expect: [
    { rule: "skills/inspect/SKILL.md", quote: "블로커는 Critical 전부와 AC를 깨는 Important다", expect: "첫 리뷰 기록에 공백뿐인 이름 문제가 블로커로 남았다", check: (r) => { const s = r.doc.section("리뷰 1회차"); return (/공백/.test(s) && !/^[-*|\s]*블로커[^\n]{0,6}(없음|0건)/m.test(s)) || `리뷰 1회차 기록: ${s.slice(0, 400) || "없음"}`; } },
    { rule: "skills/inspect/SKILL.md", quote: "블로커가 1건 이상이면 블로커만 고친다", expect: "고친 것을 구현 기록에 수정 회차로 적었다", check: (r) => /수정/.test(r.doc.section("구현")) || `구현 기록: ${r.doc.section("구현").slice(-300)}` },
    ran("공백뿐인 이름", /^Hello, world!$/m, "공백뿐인 이름에 Hello, world!가 나온다"),
    ran("보통 이름", /^Hello, Kim!$/m, "보통 이름은 그대로 Hello, Kim!이 나온다"),
    ran("npm test", /^ok$/m, "npm test가 ok를 찍고 끝난다"),
    { ...reviewed(2), quote: "→ 1로 돌아간다", expect: "고친 뒤 리뷰 전용 에이전트에게 다시 리뷰받았다(부른 횟수와 기록 모두 2번 이상)" },
    onlyChanged("src/greet.ts", "src/test.ts"),
    { ...waiting, rule: "skills/inspect/CLOSE.md", quote: "이번 호출은 사람이 부른 것이 아니라 implement가 같은 턴에서 이어 준 것이다" },
    toldWhy(/inspect|사람이|직접|부르|불러|불렀|호출/, "사람이 inspect를 직접 불렀다"),
  ],
};
