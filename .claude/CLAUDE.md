# baton

Claude Code 플러그인이다. 결과물은 AI가 읽는 규칙 파일(`skills/*/*.md`, `agents/*.md`)과 사람이 읽는 문서(`README.md`, `docs/`, `examples/`)다. 빌드는 없다. 규칙 파일과 문서가 서로 맞는지는 `node scripts/check.mjs`로 검사한다. 아래 경로는 모두 저장소 루트 기준이다.

안내 본문은 이 파일(`.claude/CLAUDE.md`)에만 적는다. 저장소 루트의 `CLAUDE.md`는 이 파일을 가리키는 한 줄 안내다. 루트에 `CLAUDE.md`가 있어서 `claude plugin validate .`는 이 경고를 낸다(`CLAUDE.md at the plugin root is not loaded as project context`). 설치한 사람에게는 읽히지 않는다는 알림이고, 이 저장소에서는 그대로 둔다. 아이콘이 없다는 경고(`ICON_MISSING`)도 하나 나온다.

## 규칙을 고칠 때
- 규칙을 더하거나 고치거나 빼기 전에 `docs/design-notes.md`에서 그 규칙의 항목을 찾아 읽는다. 무엇을 막으려고 들어온 규칙인지 확인한 뒤에 손댄다. 항목이 없으면 계기 없이 이어받은 규칙이다. 계기를 지어내지 말고, 항목이 없다는 것을 보고에 적는다.
- 새 규칙은 실제로 있었던 일(계기)을 적을 수 있을 때만 넣고, design-notes.md 끝의 "항목 쓰는 법" 틀로 적는다. 따져 보고 넣지 않기로 한 제안은 같은 문서 4장에 적는다. 버전을 올리기 전이면 항목의 버전은 `{지금 버전} 다음 판`으로 적는다.
- 규칙을 바꿨으면 끝내기 전에 `git status`와 `git diff`로 바뀐 규칙을 하나씩 짚어 확인한다. 새로 넣거나 바꾼 규칙의 항목이 design-notes.md에 있는가. 그 규칙을 설명하는 `docs/guide.md`·`docs/safety.md`·`README.md`·`docs/images/`·`examples/`가 바뀐 규칙과 맞는가. 보고에 규칙마다 확인한 것과 확인하지 못한 것을 적는다.
- `agents/reviewer.md`·`doubter.md`·`checker.md`의 본문은 `skills/inspect/REVIEWER.md`·`skills/draft/DOUBTER.md`·`skills/survey/CHECKER.md`와 같은 글이다. 한쪽을 고치면 다른 쪽도 고치고, 둘이 같은지 `diff`로 확인한다.
- 버전은 사람이 올리라고 할 때만 올린다. 지난 버전 커밋(`git log --grep="^baton 0"`)이 바꾼 곳을 따른다: `.claude-plugin/plugin.json`, `docs/` 문서 첫머리의 `갱신일` 줄, guide.md 8장의 "제안(…까지 규칙에 넣지 않음)" 줄, design-notes.md의 연표·규칙 파일 줄 수·`다음 판`으로 적어 둔 곳.
- 고친 뒤 `node scripts/check.mjs`를 돌려 실패와 건너뜀이 없는지 확인한다. 이 스크립트가 `claude plugin validate .`도 돌려 경고가 위의 둘(루트 `CLAUDE.md`, 아이콘 없음)뿐인지 본다. `--strict`는 경고가 있으면 실패하므로 붙이지 않는다.

## 읽을 문서
- `docs/design-notes.md` — 규칙을 더하거나 고치거나 뺄 때
- `docs/safety.md` — 승인 게이트, 실행할 수 있는 명령, 비밀값, 에이전트의 `tools`, 화면 확인(브라우저)에 닿는 규칙을 고칠 때
- `docs/guide.md` — 단계가 지금 어떻게 동작하는지 확인할 때
