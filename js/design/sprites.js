/* =====================================================================
   RM.sprites — 캐릭터 그리기 (캔버스)
   ---------------------------------------------------------------------
   RM.sprites.draw(ctx, {
     kind:      'player' | 'cube' | 'speaker' | 'metronome',
     x, y:      캐릭터가 선 칸의 중심(px)
     size:      칸 한 변(px)
     face:      'up' | 'down' | 'left' | 'right'   바라보는 방향 (기본 'down')
     pose:      'idle' | 'attack' | 'defend' | 'hit'
     beat:      0~1 현재 박자 진행도 (스쿼시·표시등)   기본 1 = 정지
     beatIndex: 몇 번째 박자인지 (째깍이 진자 방향)   기본 0
   })
   캐릭터는 100×100 박스에 그리고, (50, 56) 이 칸 중심에 오도록 맞춤.
   DOM 에 정지 그림이 필요하면 assets/svg/*.svg 를 <img> 로 쓰면 됨.
   ===================================================================== */
(function(){
  const C = RM.color, M = RM.motion, INK = C.stroke, TAU = Math.PI*2;

  const INFO = Object.freeze({
    player:    { name: '비피',   role: '플레이어 · 음표 젤리',     svg: 'assets/svg/bippy.svg',
                 desc: '헤드폰을 쓴 동그란 음표 젤리. 눈과 몸 앞 작은 화살표가 바라보는 방향을 알려 준다.' },
    cube:      { name: '쿵쿵이', role: '기본 노이즈 · 정육면체',   svg: 'assets/svg/noise-cube.svg',
                 desc: '가장 흔한 적. 안테나 전구가 박자마다 깜빡인다.' },
    speaker:   { name: '붕붕이', role: '방패 스피커 · 세로 상자',  svg: 'assets/svg/noise-speaker.svg',
                 desc: '방패를 든 스피커. 큰 우퍼가 입, 작은 트위터가 외눈.' },
    metronome: { name: '째깍이', role: '순찰 메트로놈 · 삼각형',   svg: 'assets/svg/noise-metronome.svg',
                 desc: '진자가 박자에 맞춰 좌우로 흔들리는 메트로놈.' }
  });
  const ENEMY_KINDS = Object.freeze(['cube', 'speaker', 'metronome']);

  // ---- 작은 그리기 도구 (100 단위 좌표) ----
  const cache = {};
  const P = d => cache[d] || (cache[d] = new Path2D(d));
  const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const ell = (x, y, rx, ry) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, TAU); return p; };
  const rr = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  function kit(ctx){
    return {
      paint(p, fill, lw){ ctx.fillStyle = fill; ctx.fill(p); if(lw){ ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(p); } },
      line(d, lw, col = INK){ ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(typeof d === 'string' ? P(d) : d); },
      fill(p, col, alpha = 1){ ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.fill(p); ctx.globalAlpha = 1; }
    };
  }

  // 바라보는 방향 화살표 (몸 바깥쪽)
  function faceArrow(ctx, face, fill){
    const [dx, dy] = RM.DIRS[face] || RM.DIRS.down;
    ctx.save(); ctx.translate(50, 56); ctx.rotate(Math.atan2(dy, dx));
    kit(ctx).paint(P('M45 -7 L54 0 L45 7 Z'), fill, 2.5);
    ctx.restore();
  }

  /* ---------- 비피 ---------- */
  function bippy(ctx, o){
    const k = kit(ctx), hit = o.pose === 'hit', [dx, dy] = RM.DIRS[o.face] || RM.DIRS.down;
    k.line('M18 50 A32 32 0 0 1 82 50', 7);                           // 헤드폰 밴드
    k.paint(circ(50, 56, 32), hit ? C.white : C.in, 4);                // 몸
    k.fill(P('M21 64 Q50 100 79 64 Q50 84 21 64 Z'), hit ? C.hitIn : C.inDark);  // 아래 그림자 톤
    k.fill(ell(38, 38, 8, 5), C.white, .65);                           // 하이라이트
    k.paint(rr(10, 44, 13, 22, 6), C.ink, 4);                          // 헤드폰 컵
    k.paint(rr(77, 44, 13, 22, 6), C.ink, 4);
    ctx.save(); ctx.translate(dx*9, dy*4);                             // 얼굴은 바라보는 쪽으로 치우침
    if(hit){
      k.line('M37 49 L47 59 M47 49 L37 59 M53 49 L63 59 M63 49 L53 59', 3.5);
      k.line('M42 72 Q50 66 58 72', 3);
    } else if(o.pose === 'defend'){
      k.line('M36 56 L42 52 L48 56 M52 56 L58 52 L64 56', 3.5);
      k.line('M45 69 H55', 3);
    } else if(o.pose === 'attack'){
      k.fill(ell(43, 54, 5.5, 6), INK); k.fill(ell(57, 54, 5.5, 6), INK);
      k.line('M35 44 L46 48 M65 44 L54 48', 3.5);
      k.fill(ell(50, 69, 6, 5), INK);
    } else {
      k.fill(ell(43, 54, 5.5, 7.5), INK); k.fill(ell(57, 54, 5.5, 7.5), INK);
      k.fill(circ(45, 51, 2), C.white); k.fill(circ(59, 51, 2), C.white);
      k.fill(ell(35, 64, 4, 2.5), C.cheek, .7); k.fill(ell(65, 64, 4, 2.5), C.cheek, .7);
      k.line('M44 68 Q50 74 56 68', 3);
    }
    ctx.restore();
    k.line('M50 24 V8 L62 12', 4);                                     // 음표 꼬리
    k.fill(circ(46, 24, 5), INK);
    faceArrow(ctx, o.face, C.in);
  }

  /* ---------- 소음 몬스터 ---------- */
  function noise(ctx, o){
    const k = kit(ctx), hit = o.pose === 'hit';
    const body = hit ? C.white : C.out, dark = hit ? C.hitOut : C.outDark, on = M.blink(o.beat);
    if(o.kind === 'speaker'){
      k.paint(rr(20, 12, 56, 76, 10), body, 4);
      k.fill(rr(24, 72, 48, 12, 6), dark);
      k.line('M30 22 L44 28 M66 22 L52 28', 4);
      k.paint(circ(48, 40, 10), C.chip, 3.5); k.fill(circ(48, 40, 4), C.beat);   // 트위터(외눈)
      k.paint(circ(48, 66, 13), C.chip, 3.5); k.fill(circ(48, 66, on ? 7 : 5), dark); // 우퍼(입)
      k.paint(P('M62 46 H92 V64 Q92 80 77 88 Q62 80 62 64 Z'), C.metal, 3.5);   // 방패
      k.line('M77 52 V80', 3, C.metalLine);
    } else if(o.kind === 'metronome'){
      k.paint(P('M50 10 L86 88 H14 Z'), body, 4);
      k.fill(P('M22 78 H78 L82 86 H18 Z'), dark);
      k.line('M34 60 L44 64 M66 60 L56 64', 4);
      k.fill(circ(40, 70, 4.5), INK); k.fill(circ(60, 70, 4.5), INK);
      ctx.save(); ctx.translate(50, 80); ctx.rotate(M.pendulum(o.beat, o.beatIndex)); ctx.translate(-50, -80);
      k.line('M50 80 L50 22', 4);                                      // 진자
      k.paint(rr(44, 30, 12, 9, 2), C.beat, 3);
      ctx.restore();
    } else { // cube
      k.line('M50 26 V14', 4);
      k.paint(circ(50, 11, 5), on ? C.beat : C.bulbOff, 3);            // 안테나 전구
      k.paint(rr(18, 26, 64, 60, 14), body, 4);
      k.fill(rr(22, 66, 56, 16, 8), dark);
      k.fill(rr(26, 32, 16, 6, 3), C.white, .5);
      k.line('M28 44 L42 50 M72 44 L58 50', 5);
      k.fill(circ(38, 56, 5), INK); k.fill(circ(62, 56, 5), INK);
      k.line('M34 72 L39 68 L44 72 L49 68 L54 72 L59 68 L64 72', 3);
    }
    faceArrow(ctx, o.face, C.out);
  }

  /** 캐릭터 하나 그리기 (위 주석의 옵션 참고) */
  function draw(ctx, opt){
    const o = Object.assign({ kind: 'player', face: 'down', pose: 'idle', beat: 1, beatIndex: 0 }, opt);
    const s = o.size*1.08/100, [sx, sy, ty] = M.squash(o.beat), k = kit(ctx);
    ctx.save();
    ctx.translate(o.x - 50*s, o.y - 56*s); ctx.scale(s, s);
    k.fill(ell(50, 91, 28, 5), '#000', .3);                            // 바닥 그림자
    if(o.pose === 'defend'){                                           // 방어 = 민트 점선 원
      k.fill(circ(50, 56, 46), C.exit, .18);
      ctx.setLineDash([7, 5]); k.line(circ(50, 56, 46), 3, C.exit); ctx.setLineDash([]);
    }
    ctx.translate(50, 90); ctx.scale(sx, sy); ctx.translate(-50, -90 + ty); // 발밑 기준 스쿼시
    if(o.kind === 'player') bippy(ctx, o); else noise(ctx, o);
    ctx.restore();
  }

  RM.sprites = { INFO, ENEMY_KINDS, draw };
})();
