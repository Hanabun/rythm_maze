# 디자인 인수인계 가이드 — 리듬 미로 탈출

이 문서는 **게임 디자인 리소스(색·글꼴·캐릭터·타일·효과·UI)를 다른 화면에서 다시 쓰려는 개발자**를 위한 안내서입니다.
대표적인 예가 **튜토리얼 항목**입니다. AI 코딩 도구(Claude Code, Cursor, Copilot, ChatGPT 등)와 함께 작업하는 방법도 함께 적었습니다.

> 먼저 브라우저로 `design/gallery.html`을 열어 보세요. 이 문서에 나오는 모든 조각이 실제로 움직이는 모습으로 들어 있습니다.

---

## 1. 한눈에 보기

```
index.html                게임 화면 (마크업 + 스크립트 불러오기 순서만)
css/
  tokens.css              디자인 토큰: 색 · 글꼴 · 모서리 · 박자 길이 (CSS 변수)
  components.css          재사용 UI 조각: 버튼 · 카드 · 체력 하트 · 커맨드 슬롯 · 말풍선 …
  game.css                게임 화면 전용 배치 (다른 화면에선 안 써도 됨)
assets/svg/               캐릭터 정지 그림 (DOM <img> 용)
  bippy.svg  noise-cube.svg  noise-speaker.svg  noise-metronome.svg
js/design/                디자인 모듈 — 게임 규칙과 무관, 전부 window.RM 아래에 붙음
  tokens.js               RM.color · RM.font · RM.DIRS · RM.reducedMotion
  icons.js                RM.icons   커맨드 아이콘 (DOM SVG / 캔버스)
  motion.js               RM.motion  박자 움직임 곡선 (스쿼시 · 이퀄라이저 · 진자 · 이동 보간)
  sprites.js              RM.sprites 캐릭터 그리기 (비피 + 적 3종, 포즈 4종)
  tiles.js                RM.tiles   바닥 · 벽 · 비트/경고 타일 · 출구 무대 · 예상 경로
  fx.js                   RM.fx      순간 효과 (글자 · 음파 · 방어 링 · 패링 · 쓰러짐)
  ui.js                   RM.ui      DOM 도우미 (하트 · 박자 점 · 슬롯 · 키 카드 · 번쩍임 · 알림 · 말풍선)
js/game.js                게임 로직 (규칙 · 판정 · 적 AI · 입력 · 화면 흐름). 그리기는 RM.* 호출만
design/gallery.html       디자인 갤러리 + 튜토리얼 장면 예제(TUTORIAL_SCENE)
docs/DESIGN_HANDOFF.md    이 문서
CLAUDE.md                 AI 코딩 도구가 먼저 읽는 규칙 요약
```

**층 구조** — 아래 층은 위 층을 모릅니다.

```
js/game.js · 튜토리얼 · 새 화면        ← "무엇을 어디에" 정함 (규칙 · 상태)
        │  RM.sprites / RM.tiles / RM.fx / RM.ui / RM.icons 호출
js/design/*.js + css/components.css    ← "어떻게 생겼나" (모양 · 움직임)
        │  RM.color / CSS 변수
css/tokens.css + js/design/tokens.js   ← 색 · 글꼴 값
```

---

## 2. 실행과 확인

| 무엇 | 방법 |
|---|---|
| 게임 | `index.html`을 Chrome으로 열기 (설치·빌드 없음) |
| 디자인 갤러리 | `design/gallery.html`을 Chrome으로 열기 |
| GitHub Pages | 저장소 루트를 그대로 배포 → `/` 게임, `/design/gallery.html` 갤러리 |

- **ES 모듈(`import`)을 쓰지 않습니다.** `file://`로 바로 열어도 돌아가게 하려고 일반 `<script src>` + `window.RM` 네임스페이스를 씁니다.
- 일부 미리보기 도구(에디터 내장 미리보기 등)는 HTML을 `data:` 주소로 열어 `css/`, `js/` 상대 경로를 못 읽습니다. 그럴 땐 아무 정적 서버로 루트를 띄우세요.
  예) VS Code *Live Server* 확장, 또는 Python이 있으면 `python -m http.server`.

---

## 3. 아트 컨셉 '토이 스피커 미궁' 요약

소리를 잃은 장난감 스피커 도시. 헤드폰을 쓴 음표 젤리 **비피**가 박자를 지키며 소음 몬스터를 피해 출구 무대까지 탈출합니다.

1. **모양이 곧 역할** — 둥근 라임 = 나, 각진 코랄 = 적, 빛나는 민트 문 = 출구. 흑백으로 봐도 구분돼야 합니다.
2. **0.5초마다 숨 쉬는 화면** — 모든 캐릭터가 박자마다 꾹 눌렸다 튀어 오릅니다(`RM.motion.squash`). 정박 이동은 밟은 칸이 노랗게 반짝입니다.
3. **채도로 정하는 시선 순서** — 캐릭터가 가장 진하고, 출구·UI는 중간, 벽·바닥은 어둡고 차분하게.
4. **선과 면** — 모든 캐릭터·아이콘은 잉크색(`--stroke` `#1B1530`) 두꺼운 외곽선 + 아래쪽 그림자 한 톤.

| 역할 | 색 | 토큰 |
|---|---|---|
| 플레이어 · 입력 시간 | 라임 `#B8F03C` / 그림자 `#7CC21E` | `--in` / `RM.color.in` |
| 적 · 실행 시간 · 공격 | 코랄 `#FF6B4A` / 그림자 `#E0482E` | `--out` / `RM.color.out` |
| 출구 · 방어 | 민트 `#2EE6C5` | `--exit` / `RM.color.exit` |
| 박자 · 정박 · 퍼펙트 | 옐로 `#FFD23F` | `--beat` / `RM.color.beat` |
| 벽 / 바닥 | 퍼플 `#5B4E8C` / 네이비 `#241E3A` | `--wall` / `--floor` |
| 외곽선 | 잉크 `#1B1530` | `--stroke` / `RM.color.stroke` |

글꼴: 제목·숫자·효과 글자 **Jua**(`--font-display`), 본문 **Noto Sans KR**(`--font-body`).

원본 컨셉 보드(claude.ai 디자인 캔버스, 3장: 컨셉 개요 · 캐릭터 · 맵&타일):
https://claude.ai/artifact/X3JfVKLNhuHozjHy4CAMPS
— 비공개입니다. 다른 사람이 보려면 소유자가 공유해 줘야 합니다. 코드에 들어간 내용은 갤러리에 모두 있으므로 보드 없이도 작업할 수 있습니다.

---

## 4. 모듈 사용법 (API)

### 불러오기

```html
<link rel="stylesheet" href="css/tokens.css">
<link rel="stylesheet" href="css/components.css">
...
<!-- 순서 중요 -->
<script src="js/design/tokens.js"></script>
<script src="js/design/icons.js"></script>
<script src="js/design/motion.js"></script>
<script src="js/design/sprites.js"></script>
<script src="js/design/tiles.js"></script>
<script src="js/design/fx.js"></script>
<script src="js/design/ui.js"></script>
<script src="내 화면.js"></script>
```

필요한 것만 써도 되지만 **의존 순서**는 지켜야 합니다: `tokens` → `icons` → `motion` → `sprites` → `tiles` → `fx` → `ui`.
(`ui.tip`은 `sprites`의 비피 그림 경로를, `ui.commandSlots`는 `icons`를 씁니다.)

### 박자 진행도 `p`

캔버스 모듈은 시간을 직접 재지 않습니다. 호출하는 쪽이 **현재 박자 진행도**를 넘깁니다.

```js
const BEAT = 500;                                  // ms, css --beat-ms 와 같게
const p = Math.min((now - beatStartTime) / BEAT, 1); // 0 = 박자 시작, 1 = 다음 박자 직전
```

### RM.sprites — 캐릭터

```js
RM.sprites.draw(ctx, {
  kind: 'player',          // 'player' | 'cube'(쿵쿵이) | 'speaker'(붕붕이) | 'metronome'(째깍이)
  x: cx, y: cy,            // 칸 중심(px)
  size: T,                 // 칸 한 변(px)
  face: 'right',           // 바라보는 방향
  pose: 'idle',            // 'idle' | 'attack' | 'defend' | 'hit'
  beat: p,                 // 박자 진행도 → 스쿼시 · 안테나 깜빡임
  beatIndex: n             // 몇 번째 박자 → 째깍이 진자 방향
});
RM.sprites.ENEMY_KINDS     // ['cube', 'speaker', 'metronome']
RM.sprites.INFO[kind]      // { name, role, desc, svg }  (svg = assets 경로)
```

- 피격 깜빡임은 호출하는 쪽에서 정합니다. 게임은 맞은 뒤 300ms 동안 60ms 간격으로 `pose:'hit'`을 켰다 끕니다(`js/game.js`의 `poseOf`).
- DOM에 정지 그림이 필요하면 `<img src="assets/svg/bippy.svg">`를 쓰세요.

### RM.tiles — 맵

```js
RM.tiles.board(ctx, ox, oy, T*W, T*H);           // 미궁 받침
RM.tiles.maze(ctx, grid, ox, oy, T);             // grid[y][x]: 1 벽, 0 바닥 — 체크무늬·벽 윗면/옆면 자동
RM.tiles.beat(ctx, px, py, T, k);                // 비트 타일, k: 0(막 밟음) → 1(사라짐)
RM.tiles.warn(ctx, px, py, T);                   // 경고 타일 (적의 다음 이동 칸)
RM.tiles.exit(ctx, px, py, T, { beat: p, beats }); // 출구 무대, beats = 경과 박자 수(소수)
RM.tiles.pathDot(ctx, cx, cy, T, 번호);          // 입력 중 예상 경로
RM.tiles.attackHint(ctx, px, py, T);             // 입력 중 공격 예정 칸
RM.tiles.floor(...) / RM.tiles.wall(...)         // 한 칸씩 그릴 때
```

**그리는 순서**: 받침 → 미로 → 비트 타일 → 경고 타일 → 출구 → 예상 경로 → 적(+머리 위 창) → 플레이어 → 효과.

### RM.fx — 순간 효과

```js
fx.push({ t:'text',  text:'퍼펙트!', c:RM.color.beat, big:true, x, y, at:now, life:1000 });
fx.push({ t:'wave',  face:'right', c:RM.color.beat, x, y, at:now });   // 공격 음파 (x,y = 맞는 칸)
fx.push({ t:'block', x, y, at:now });  // 방어 성공
fx.push({ t:'spark', x, y, at:now });  // Parry
fx.push({ t:'die',   x, y, at:now });  // 적 쓰러짐

fx = fx.filter(f => now - f.at < RM.fx.life(f));
fx.forEach(f => RM.fx.draw(ctx, f, (now - f.at) / RM.fx.life(f), ox + f.x*T, oy + f.y*T, T));
```

### RM.icons — 커맨드 아이콘

```js
el.innerHTML = RM.icons.svg('attack', 22);   // DOM
RM.icons.draw(ctx, 'attack', x, y, size);    // 캔버스
RM.icons.NAME.attack                         // '공격'
```
커맨드 이름: `up` `down` `left` `right` `attack` `defend` `wait`.

### RM.ui + components.css — DOM 조각

| 조각 | 마크업 | 도우미 |
|---|---|---|
| 버튼 | `<button>` · `.main` · `.danger` | — |
| 카드 · 오버레이 | `.ov > .card` | — |
| 체력 하트 | `<span class="hearts">` | `RM.ui.hearts(el, 값, 최대=3)` — 1칸 남으면 두근거림 |
| 입력/실행 배지 | `<span class="phase">` | (글자·색은 직접) |
| 박자 점 8개 | `<div class="dots">` | `RM.ui.beatDots(el)` · `RM.ui.setBeat(el, i)` |
| 커맨드 슬롯 | `<div class="slots">` | `RM.ui.commandSlots(el, queue, {ok, run, pop})` |
| 눌린 키 카드 | — | `RM.ui.keyCap(action, 정박인지)` → 요소 |
| 키캡 | `<kbd>W</kbd>` | — |
| **튜토리얼 말풍선** | `.tip` / `.tip.warn` | `RM.ui.tip({title, text, warn, base})` → 요소 |
| 박자 번쩍임 | `<div class="flash">` | `RM.ui.flash(el, 색, 강하게)` |
| 알림 | `.toast` (부모에 `position`) | `RM.ui.toast(el, 글, ms)` |
| 비피 튀기기 | `<img class="hero">` | `RM.ui.bounce(el)` 박자마다 호출 |

---

## 5. 튜토리얼 항목 만들기 (권장 절차)

1. **갤러리의 예제부터 보기** — `design/gallery.html` 맨 아래 "튜토리얼 장면 예제"와 스크립트의 `TUTORIAL_SCENE`.
   지도(`map`), 등장 캐릭터(`actors`), 8박자 대본(`script`)과 말풍선(`tip`)만으로 장면이 재생됩니다.
2. **어디에 둘지 정하기**
   - *별도 페이지* `tutorial.html` + `js/tutorial.js` — 가장 간단. 게임 코드와 안 엉킵니다. **권장.**
   - *게임 안 오버레이* — 타이틀에 "튜토리얼" 버튼 → `.ov` 안에 캔버스. 이때도 로직은 `js/tutorial.js`로 분리하세요.
3. **불러오기** — 4장의 순서 그대로 + `css/tokens.css`, `css/components.css` (게임 배치가 필요 없으면 `game.css`는 빼도 됨).
4. **대본 → 실제 입력** — 예제의 `script[b].input`을 키 입력으로 바꾸면 됩니다. 키 배치는 게임과 같게(`W A S D`, `Space`, `Ctrl`) 하고,
   사용자가 바꾼 키를 따르려면 게임과 같은 `localStorage` 키 `rm_keys`를 읽으세요.
5. **규칙이 필요하면** — 이동 충돌·공격 판정까지 똑같이 하고 싶다면 `js/game.js`의 `execute()`를 함수로 떼어 `js/rules.js`로 옮기고 게임과 튜토리얼이 함께 쓰게 하세요. (지금은 게임 안에만 있음)
6. **말풍선 문구** — 키 이름은 `<kbd>`, 역할 색은 `.in-c` `.out-c` `.exit-c` `.beat-c` 클래스로. 짧고 힘 있게, 존댓말 "~해요" 체.
7. **확인** — 아래 7장 체크리스트.

---

## 6. 지켜야 할 규칙

**해야 할 것**
- 색은 언제나 `var(--토큰)`(CSS) 또는 `RM.color.키`(JS)로.
- 새 색이 꼭 필요하면 **세 곳**을 함께: `css/tokens.css` 변수, `js/design/tokens.js`의 `RM.color`, 같은 파일의 `RM.CSS_VARS` 대응표. 갤러리 "색" 섹션이 **일치**인지 확인.
- 캐릭터는 100×100 박스에 그리고 `(50, 56)`이 칸 중심. 외곽선 4(몸)·3(작은 부품), 색은 `RM.color.stroke`.
- 박자에 반응하는 움직임은 `RM.motion`을 쓰고, `RM.reducedMotion`일 때 멈추게.
- 아이콘만 있는 버튼엔 `aria-label`, 장식 SVG엔 `aria-hidden="true"`.

**하지 말 것**
- `import`/`export`, 번들러, npm 의존성 추가 (file:// 실행이 깨짐).
- `js/design/*`에서 게임 상태(`S`, `opts` 등)를 읽기 — 필요한 값은 인자로 받기.
- `js/game.js`나 튜토리얼 코드에 그림 좌표·색 hex를 직접 쓰기 — 모양은 `js/design/`에 추가.
- 이모지를 아이콘 대신 쓰기 (`RM.icons` 사용).

**새 적 종류 추가하기** (예: `'drum'`)
1. `js/design/sprites.js` — `INFO`에 항목, `ENEMY_KINDS`에 이름, `noise()`에 `else if(o.kind === 'drum')` 분기.
2. `assets/svg/noise-drum.svg` — 같은 100×100 좌표로 정지 그림.
3. 갤러리를 열어 4가지 포즈·4방향 확인. 게임에는 `ENEMY_KINDS`에 넣는 순간 무작위로 등장합니다.
   (적마다 **행동**을 다르게 하려면 `js/game.js`의 `planEnemy()`에서 `e.kind`로 나누세요.)

---

## 7. AI 코딩 도구로 작업하기

### 컨텍스트 주기
- **Claude Code**: 저장소 루트의 `CLAUDE.md`를 자동으로 읽습니다. 따로 할 일 없음.
- **Cursor / Copilot Chat / ChatGPT 등**: 대화를 시작할 때 `CLAUDE.md`와 이 문서(`docs/DESIGN_HANDOFF.md`)를 첨부하거나 붙여 넣으세요.
  작업 대상 파일과 `js/design/` 중 관련 모듈도 함께 열어 두면 정확도가 올라갑니다.

### 프롬프트 예시 (그대로 복사해서 고쳐 쓰기)

**튜토리얼 페이지 만들기**
```
docs/DESIGN_HANDOFF.md 와 CLAUDE.md 규칙을 따라서 tutorial.html + js/tutorial.js 를 만들어 줘.
design/gallery.html 의 TUTORIAL_SCENE 구조를 출발점으로 쓰고, 단계는 아래 3개야.
1) 이동: W A S D 로 출구 앞까지 이동 (정박이면 비트 타일)
2) 공격: 쿵쿵이를 Space 로 두 번 때려 쓰러뜨리기
3) 방어: 적 커맨드 창을 보고 Ctrl 로 막기
각 단계 시작 때 RM.ui.tip 말풍선을 띄우고, 조건을 채우면 다음 단계로 넘어가.
색 hex 를 직접 쓰지 말고 RM.color / CSS 변수만 써. ES 모듈 쓰지 마.
```

**새 적 추가**
```
CLAUDE.md 규칙대로 새 적 'drum'(북 모양, 코랄 몸 + 옐로 북채)을 추가해 줘.
sprites.js 의 INFO/ENEMY_KINDS/noise() 분기와 assets/svg/noise-drum.svg 를 같이 만들고,
100×100 박스 · (50,56) 중심 · 외곽선 RM.color.stroke 4px 규칙을 지켜.
행동은 아직 다른 적과 같게 두고, design/gallery.html 에서 확인할 수 있게 해 줘.
```

**UI 조각 추가**
```
튜토리얼 진행 표시줄(단계 1/3 같은)을 css/components.css 에 .steps 컴포넌트로 추가하고
RM.ui.steps(el, 현재, 전체) 도우미를 js/design/ui.js 에 넣어 줘. 토큰 색만 쓰고,
design/gallery.html 의 "UI 조각" 섹션에 예시 패널도 추가해.
```

**색 조정**
```
경고 타일이 너무 눈에 띄어. 경고 타일 바탕색만 조금 어둡게 바꿔 줘.
RM.color 와 (해당되면) css/tokens.css, RM.CSS_VARS 를 같이 고치고, 갤러리 토큰 검사가 '일치'인지 확인해.
```

### AI가 자주 하는 실수 — 리뷰 때 확인
- `import ... from` 으로 바꾸거나 `type="module"`을 붙임 → `file://`에서 안 열림.
- 색을 `#ff6b4a`처럼 직접 써 넣음 → 토큰으로 바꾸게 하기.
- `js/design/` 함수 안에서 전역 게임 상태를 읽음 → 인자로 받게 하기.
- `<script>` 불러오는 순서를 바꿈 → `RM.icons is undefined` 같은 오류.
- 게임 규칙(`js/game.js`)까지 건드림 → 디자인 작업이면 규칙 파일 변경은 따로 검토.

### 결과 확인 체크리스트
- [ ] `design/gallery.html` — 콘솔 오류 없음, 색 검사 **일치**, 새 조각이 4방향·4포즈로 정상.
- [ ] `index.html` — 게임 시작 → 입력 4박/실행 4박이 돌아감, HUD 하트·슬롯·박자 점 정상, 콘솔 오류 없음.
- [ ] 하드 모드에서 적 커맨드 창·경고 타일·비트 타일이 숨겨짐.
- [ ] OS "동작 줄이기"를 켜면 스쿼시·흔들림이 멈춤.
- [ ] 휴대폰 폭(약 375px)에서 가로 스크롤 없음.

---

## 8. 알려진 한계 · 다음 할 일

- 적 3종(쿵쿵이·붕붕이·째깍이)은 **겉모습만 다르고 행동은 같습니다.** 컨셉 보드의 붕붕이(방패 패턴)·째깍이(왕복 순찰)는 아직 미구현.
- 경고 타일은 적의 **이동**만 보여 주고 공격 칸은 보여 주지 않습니다.
- 게임 규칙(`execute`)은 `js/game.js` 안에 있어 튜토리얼에서 그대로 쓰려면 분리 작업이 필요합니다(5장 5번).
- 컨셉 보드는 claude.ai 비공개 캔버스입니다. 팀이 함께 보려면 소유자가 공유 설정을 바꿔야 합니다.
