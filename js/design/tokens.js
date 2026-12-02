/* =====================================================================
   RM.color / RM.font — 캔버스에서 쓰는 디자인 토큰
   ---------------------------------------------------------------------
   css/tokens.css 와 같은 값. 한쪽을 바꾸면 다른 쪽도 바꿀 것.
   (design/gallery.html 을 열면 두 파일 값이 다를 때 경고가 뜸)

   모든 디자인 모듈은 window.RM 하나에만 붙음. ES 모듈을 쓰지 않는 이유:
   index.html 을 file:// 로 바로 열어도 동작해야 하기 때문.
   불러오는 순서: tokens → icons → motion → sprites → tiles → fx → ui
   ===================================================================== */
window.RM = window.RM || {};

RM.color = Object.freeze({
  // 바탕 · 면
  bg: '#15111F', panel: '#1E1830', panel2: '#241E3A', deep: '#0E0B16', chip: '#2A2343',
  line: '#2E2648', line2: '#3E3466', stroke: '#1B1530',
  // 글자
  ink: '#F4F1FF', soft: '#CFC8E8', muted: '#B3ABCF',
  // 역할 색
  in: '#B8F03C', inDark: '#7CC21E',      // 플레이어 · 입력 시간
  out: '#FF6B4A', outDark: '#E0482E',    // 적 · 실행 시간 · 공격
  exit: '#2EE6C5', exitBg: '#1A4E4A',    // 출구 · 방어
  beat: '#FFD23F', beatBg: '#3A3326',    // 박자 · 정박 · 퍼펙트
  warnBg: '#2E1F2E',                     // 경고 타일 바탕
  // 맵
  wall: '#5B4E8C', wallTop: '#7A6CB0', wallSide: '#3E3466', floor: '#241E3A', floorAlt: '#2A2343',
  // 캐릭터 세부
  white: '#FFFFFF', cheek: '#FF9AA8', metal: '#C9C3E6', metalLine: '#8E86B8', bulbOff: '#7A6420',
  hitIn: '#DCF5A8', hitOut: '#FFD6CC', miss: '#FFB39E'
});

// css/tokens.css 변수 이름 ↔ RM.color 키 (갤러리의 불일치 검사용)
RM.CSS_VARS = Object.freeze({
  '--bg': 'bg', '--panel': 'panel', '--panel2': 'panel2', '--deep': 'deep', '--chip': 'chip',
  '--line': 'line', '--line2': 'line2', '--stroke': 'stroke',
  '--ink': 'ink', '--soft': 'soft', '--muted': 'muted',
  '--in': 'in', '--in-dark': 'inDark', '--out': 'out', '--out-dark': 'outDark', '--exit': 'exit', '--beat': 'beat', '--beat-bg': 'beatBg',
  '--wall': 'wall', '--wall-top': 'wallTop', '--wall-side': 'wallSide', '--floor': 'floor', '--floor-alt': 'floorAlt'
});

RM.font = Object.freeze({
  display: '"Jua","Noto Sans KR",sans-serif',   // 제목 · 효과 글자 · 카운트다운
  body: '"Noto Sans KR",sans-serif'
});

// 움직임 줄이기 설정이면 스쿼시·흔들림 같은 반복 애니메이션을 끔
RM.reducedMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// 박자 진행 방향
RM.DIRS = Object.freeze({ up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] });
