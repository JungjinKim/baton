# words — 인사말 오타 'Helo'를 'Hello'로 고치기

단계: 계획
규모: 경량 (파일 1개·1줄, 공개 계약 불변, 상태 전이·동시성 없음, 고칠 위치 특정됨, 보안 표면 없음) → 검증 생략
유형: 수정
대상: 이 저장소(hello-ts)의 `src/words.ts`
검증 수단: `npm test` (출처: `package.json` scripts.test — `tsc -p . && node dist/test.js`)
준비: 없음
동기화: 해당 없음 (upstream 없음)
마무리: 자동
갱신일: 2026-12-29

## 배경
- `src/words.ts:1` — `greeting` 값이 `"Helo"`로 적혀 있다. 저장소에서 `Helo`가 나오는 곳은 여기뿐이다.
- `src/greet.ts:4` — `greet()`가 `greeting`과 `target`을 이어 `Helo, world!`를 돌려준다.
- `src/test.ts:6` — 테스트는 `Hello, world!`를 기대하므로, 지금은 `src/test.ts:7-8`의 실패 경로(종료 코드 1)로 간다.

## Spec
### AC
1. `greet()`가 호출될 때 `Hello, world!`를 돌려줘야 한다.
2. `npm test`가 실행될 때 `ok`를 출력하고 종료 코드 0으로 끝나야 한다.
### 사람 테스트
- 없음 (`npm test`가 결과 문자열을 그대로 잰다)
### 전제
- 없음
### 범위 밖
- `src/words.ts:2`의 `target` 값, `src/greet.ts`, `src/test.ts`는 바꾸지 않는다.
### OQ
- 없음

## 계획
### Task 1 — `greeting` 값의 오타 고치기
- AC: 1, 2
- Files: `src/words.ts` (1행의 `"Helo"` → `"Hello"`)
- Verify: `npm test` → `ok` 출력, 종료 코드 0
