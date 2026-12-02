# 리듬 미로 탈출 — AI 작업 규칙

브라우저 2D 리듬 게임. 빌드·설치 없음. 자세한 안내는 `docs/DESIGN_HANDOFF.md`.

## 구조
- `index.html` 게임 마크업 + 스크립트 순서 · `js/game.js` 게임 규칙/상태/입력 (그리기는 RM.* 호출만)
- `css/tokens.css` 디자인 토큰 · `css/components.css` 재사용 UI · `css/game.css` 게임 화면 전용
- `js/design/*.js` 디자인 모듈, 전부 `window.RM` 아래: `tokens`(RM.color/font/DIRS) → `icons` → `motion` → `sprites` → `tiles` → `fx` → `ui` (이 순서로 로드)
- `assets/svg/` 캐릭터 정지 그림 · `design/gallery.html` 디자인 갤러리 + 튜토리얼 장면 예제(`TUTORIAL_SCENE`)

## 반드시
- `index.html`을 `file://`로 열어도 동작해야 함 → **ES 모듈(import/export)·번들러·npm 금지**, 일반 `<script src>`만.
- 색은 `var(--토큰)` / `RM.color.키`만. hex 직접 쓰기 금지. 새 색은 `css/tokens.css` + `RM.color` + `RM.CSS_VARS` 세 곳 동시에.
- `js/design/*`는 게임 상태(`S`, `opts`)를 읽지 않음. 필요한 값(박자 진행도 `beat` 0~1, `beatIndex`, 좌표, 크기)은 인자로.
- 캐릭터: 100×100 박스, `(50,56)` = 칸 중심, 잉크 외곽선 `RM.color.stroke` 4(몸)/3(부품). 포즈 `idle|attack|defend|hit`.
- 박자 움직임은 `RM.motion`, `RM.reducedMotion`이면 멈춤. 아이콘은 `RM.icons`(이모지 금지).
- 게임 규칙(한 박자 0.5초, 입력 4박/실행 4박, 판정 ±130ms)은 디자인 작업에서 바꾸지 않음.
- 사용자에게 보이는 문구는 한국어, "~해요" 체.

## 확인
- `design/gallery.html`: 콘솔 오류 없음, "색" 섹션 토큰 검사 **일치**.
- `index.html`: 게임 시작 → 입력/실행 순환, HUD(볼륨·슬롯·박자 점) 정상, 하드 모드에서 적 커맨드 창·경고/비트 타일 숨김.
- 미리보기 도구가 HTML을 `data:`로 열면 상대 경로가 안 읽힘 → 정적 서버로 루트를 띄워 확인.
