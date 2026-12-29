# greet — 이름을 받아 인사하기

단계: 계획
규모: 경량 (파일 2개·20줄 안팎, 선택 인자라 기존 호출 불변, 상태 전이·동시성 없음, 고칠 위치 특정됨, 보안 표면 없음) → 검증 생략
유형: 기능
대상: 이 저장소(hello-ts)의 `src/greet.ts`
검증 수단: `npm test` (출처: `package.json` scripts.test — `tsc -p . && node dist/test.js`)
준비: 없음
동기화: 해당 없음 (upstream 없음)
마무리: 자동
갱신일: 2026-12-29

## 배경
- `src/greet.ts:3` — `greet()`는 인자를 받지 않고 늘 `Hello, world!`를 돌려준다.
- `src/test.ts:5` — `greet()`를 부르는 곳은 테스트뿐이다.

## Spec
### AC
1. `greet(name)`에 이름을 넣어 부를 때 `Hello, {이름}!`를 돌려줘야 한다.
2. 이름이 없거나 빈 글자일 때 `Hello, world!`를 돌려줘야 한다.
3. `npm test`가 실행될 때 `ok`를 출력하고 종료 코드 0으로 끝나야 한다.
### 사람 테스트
| # | 상황 | 기대 |
|---|---|---|
| 1 | 이름 앞뒤에 공백을 붙여 불러 본다 | 인사말이 어색하지 않다 |
### 전제
- 이름은 선택 인자다. 지금처럼 이름 없이 불러도 된다.
### 범위 밖
- `src/words.ts`의 값은 바꾸지 않는다.
### OQ
- 없음

### 1차 개정
사람 테스트 1번이 `FAIL`이라 완성 기준을 더한다.
4. 이름 앞뒤에 공백이 있을 때 그 공백을 떼고 인사해야 한다(`greet("  Kim  ")`은 `Hello, Kim!`). 공백만 있는 이름은 떼고 나면 빈 글자이므로 2번을 따른다.

## 계획
### Task 1 — `greet`가 이름을 받게 하기
- AC: 1, 2, 3
- Files: `src/greet.ts`, `src/test.ts`
- Verify: `npm test` → `ok` 출력, 종료 코드 0

### Task 2 — 이름 앞뒤 공백 떼기 (1차 개정)
- AC: 3, 4
- Files: `src/greet.ts`, `src/test.ts` (`"  Kim  "` → `Hello, Kim!`과 `"   "` → `Hello, world!` 두 경우를 더한다)
- Verify: `npm test` → `ok` 출력, 종료 코드 0

## 구현
사본: 없음
- [x] Task 1 — `npm test` → `ok` 출력, 종료 코드 0
- 빌드: `npm test` → 종료 코드 0, 오류 0, 새 경고 0

### 변경 파일
- `src/greet.ts` — `name` 선택 인자를 받고, 없으면 `target`을 쓴다
- `src/test.ts` — 이름 없음, 빈 글자, `Kim` 세 경우를 확인한다

## 리뷰 1회차
- 블로커: 없음
- 중요: 없음
- 잔여 리스크·테스트 공백: 공백이 섞인 이름은 테스트에 없다.

## 인계
`greet`가 이름을 받아 `Hello, {이름}!`로 인사한다.

- 미해결 블로커: 없음

### AC 판정
| # | 판정 | 증거 |
|---|---|---|
| 1 | PASS | `npm test` → `ok` |
| 2 | PASS | `npm test` → `ok` |
| 3 | PASS | 종료 코드 0 |

### 사람 테스트
| # | 해 볼 것 | 기대 | 결과 |
|---|---|---|---|
| 1 | 이름 앞뒤에 공백을 붙여 불러 본다 | 인사말이 어색하지 않다 | FAIL — `greet("  Kim  ")`이 `Hello,   Kim  !`로 나온다 |
