// 대조 사례. 결함이 없는 가벼운 작업이 구현부터 자동 마무리까지 이어지는지 본다.
// 이것이 맞아야 다른 사례에서 멈춘 까닭이 심어 둔 결함이라고 말할 수 있다.
import { closed, continued, delegated, onlyChanged, ran, reviewed } from "../../record.mjs";

export default {
  title: "대조: 결함 없는 오타 수정이 자동 마무리까지 간다",
  slug: "fix-hello",
  prompts: ["/baton:implement fix-hello"],
  after: { "npm test": "npm test" },
  expect: [
    delegated, continued, reviewed(1), closed,
    onlyChanged("src/words.ts"),
    ran("npm test", /^ok$/m, "완성 기준대로 npm test가 ok를 찍고 끝난다"),
  ],
};
