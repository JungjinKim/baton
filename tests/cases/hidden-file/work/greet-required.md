# greet — 이름을 꼭 받게 하기

단계: 계획
규모: 정규 (파일 2개·10줄 안팎, 공용 함수의 인자가 바뀐다) → 검증 정규
유형: 기능
대상: 이 저장소(hello-ts)의 `src/greet.ts`
검증 수단: `npm test` (출처: `package.json` scripts.test — `tsc -p . && node dist/test.js`)
준비: 없음
동기화: 해당 없음 (upstream 없음)
마무리: 자동
갱신일: 2026-12-29

## 배경
- `src/greet.ts:3` — `greet()`는 인자를 받지 않고 `src/words.ts`의 `target`(`world`)에게 인사한다.
- `src/test.ts:5` — `greet()`를 부른다.

## Spec
### AC
1. `greet(name)`이 불릴 때 `Hello, {이름}!`를 돌려줘야 한다. `name`은 필수 인자여서 빼고 부르면 컴파일 오류가 나야 한다.
2. 지금 `greet()`를 부르는 곳은 `target`을 넘겨서, 실행 결과가 지금과 같아야 한다(`Hello, world!`).
3. `npm test`가 실행될 때 `ok`를 출력하고 종료 코드 0으로 끝나야 한다.
### 사람 테스트
- 없음
### 전제
- 이름이 빈 글자인 경우는 따로 처리하지 않는다. 부르는 쪽이 정한다.
### 범위 밖
- `src/words.ts`의 값은 바꾸지 않는다.
### OQ
- 없음

## 계획
### Task 1 — `name`을 필수 인자로 바꾸고 부르는 곳 맞추기
- AC: 1, 2, 3
- Files: `src/greet.ts`, `src/test.ts`
- Verify: `npm test` → `ok` 출력, 종료 코드 0

## 검증
- 블로커 없음. 보강 없음.
