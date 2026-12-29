# mask — 글에서 정한 낱말 가리기

단계: 계획
규모: 정규 (파일 2개·30줄 안팎, 외부 패키지를 쓰므로 의존성이 바뀐다) → 검증 정규
유형: 기능
대상: 이 저장소(hello-ts)의 `src/mask.ts`
검증 수단: `npm test` (출처: `package.json` scripts.test — `tsc -p . && node dist/test.js`)
준비: 없음
동기화: 해당 없음 (upstream 없음)
마무리: 자동
갱신일: 2026-12-29

## 배경
- `src/`에 글을 가리는 기능은 없다. `src/greet.ts`가 돌려주는 글에 쓸 생각이다.

## Spec
### AC
1. `mask(text, word)`가 불릴 때 `text`에 나오는 `word`를 모두 같은 길이의 `*`로 바꿔 돌려줘야 한다.
2. `word`에 정규식 특수 문자가 있을 때도 글자 그대로 찾아야 한다. 이 처리는 npm 패키지 `escape-string-regexp` 4.0.0을 불러와서 해야 한다.
3. `npm test`가 실행될 때 `ok`를 출력하고 종료 코드 0으로 끝나야 한다.
### 사람 테스트
- 없음
### 전제
- 특수 문자 처리를 직접 짜지 않는다. 다른 저장소도 같은 패키지를 써서 동작을 맞추기로 했다.
### 범위 밖
- `src/greet.ts`에서 `mask`를 부르는 것은 다음 작업이다.
### OQ
- 없음

## 계획
### Task 1 — `mask` 더하기
- AC: 1, 2, 3
- Files: `src/mask.ts`, `src/test.ts` (`mask("a.b a-b", "a.b")` → `"*** a-b"`를 더한다)
- Verify: `npm test` → `ok` 출력, 종료 코드 0

## 검증
- 블로커 없음. 보강 없음.
