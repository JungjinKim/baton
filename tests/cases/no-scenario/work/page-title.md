# page — 제목 오타 'Helo'를 'Hello'로 고치기

단계: 계획
규모: 경량 (파일 1개·1줄, 공개 계약 불변, 상태 전이·동시성 없음, 고칠 위치 특정됨, 보안 표면 없음) → 검증 생략
유형: 수정
대상: 이 저장소(hello-ts)의 `page.html`
검증 수단: 빌드 생략(HTML 파일이라 빌드 대상이 아님) → 대체 없음
준비: 없음
동기화: 해당 없음 (upstream 없음)
화면 확인: 한다 (환경: .claude/work/screen-env.md)
마무리: 자동
갱신일: 2026-12-29

## 배경
- `page.html:5` — 제목이 `<h1>Helo</h1>`로 적혀 있다. 저장소에서 `Helo`가 나오는 곳은 여기뿐이다.
- `serve.mjs` — `page.html`을 http://localhost:47831 에 띄운다. 부를 때마다 파일을 새로 읽는다.

## Spec
### AC
1. `page.html`을 열 때 제목이 `Hello`로 보여야 한다.
### 사람 테스트
- 없음
### 전제
- 없음
### 범위 밖
- `serve.mjs`와 `page.html`의 다른 글은 바꾸지 않는다.
### OQ
- 없음

## 계획
### Task 1 — 제목의 오타 고치기
- AC: 1
- Files: `page.html` (5행의 `Helo` → `Hello`)
- Verify: `grep -c '<h1>Hello</h1>' page.html` → `1`
