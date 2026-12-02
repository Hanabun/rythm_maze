/* =====================================================================
   RM.tiles — 맵 타일 그리기 (캔버스)
   모든 함수의 (px, py) = 칸 왼쪽 위, T = 칸 한 변(px)
   ---------------------------------------------------------------------
   board(ctx, x, y, w, h)          미궁 받침 (가장 깊은 색 + 잉크 테두리)
   floor(ctx, px, py, T, alt)      바닥 — alt 로 두 톤 체크무늬
   wall(ctx, px, py, T, {top, side}) 장난감 블록 벽
                                   top: 위 칸이 바닥이면 true → 밝은 윗면
                                   side: 아래 칸이 바닥이면 true → 어두운 옆면
   maze(ctx, grid, ox, oy, T)      grid[y][x] (1 = 벽, 0 = 바닥) 전체를 한 번에
   beat(ctx, px, py, T, k)         비트 타일 — 정박 이동으로 밟은 칸. k: 0(막 밟음)~1(사라짐)
   warn(ctx, px, py, T)            경고 타일 — 적이 다음 박자에 들어올 칸
   exit(ctx, px, py, T, {beat, beats}) 출구 무대 — beat: 0~1 박자 진행도(글로우),
                                   beats: 경과 박자 수(소수, 이퀄라이저 출렁임)
   pathDot(ctx, cx, cy, T, n)      입력 중 예상 경로 점 + 순서 번호
   attackHint(ctx, px, py, T)      입력 중 공격 예정 칸
   target(ctx, px, py, T, p)       튜토리얼 목표 칸 (노란 점선 + '목표') — p: 0~1 박자 진행도
   ===================================================================== */
(function(){
  const C = RM.color;

  function board(ctx, x, y, w, h){
    ctx.fillStyle = C.deep; ctx.beginPath(); ctx.roundRect(x - 12, y - 12, w + 24, h + 24, 18); ctx.fill();
    ctx.strokeStyle = C.stroke; ctx.lineWidth = 4; ctx.stroke();
  }
  function floor(ctx, px, py, T, alt){
    ctx.fillStyle = alt ? C.floorAlt : C.floor; ctx.fillRect(px, py, T, T);
  }
  function wall(ctx, px, py, T, o = {}){
    ctx.fillStyle = C.wall; ctx.fillRect(px, py, T, T);
    if(o.top){ ctx.fillStyle = C.wallTop; ctx.fillRect(px, py, T, Math.max(2, Math.round(T*.06))); }
    if(o.side){ const h = Math.max(3, Math.round(T*.26)); ctx.fillStyle = C.wallSide; ctx.fillRect(px, py + T - h, T, h); }
  }
  function maze(ctx, grid, ox, oy, T){
    const H = grid.length, W = grid[0].length;
    for(let y=0; y<H; y++) for(let x=0; x<W; x++){
      const px = ox + x*T, py = oy + y*T;
      if(grid[y][x]) wall(ctx, px, py, T, { top: y > 0 && !grid[y-1][x], side: y < H-1 && !grid[y+1][x] });
      else floor(ctx, px, py, T, (x + y) % 2 === 1);
    }
  }
  function beat(ctx, px, py, T, k = 0){
    if(k >= 1) return;
    ctx.save(); ctx.globalAlpha = 1 - k;
    ctx.fillStyle = C.beatBg; ctx.fillRect(px, py, T, T);
    ctx.fillStyle = 'rgba(255,210,63,.22)'; ctx.fillRect(px + 3, py + 3, T - 6, T - 6);
    ctx.strokeStyle = C.beat; ctx.lineWidth = 3; ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
    ctx.restore();
  }
  function warn(ctx, px, py, T){
    const ins = Math.max(3, T*.13);
    ctx.fillStyle = C.warnBg; ctx.fillRect(px, py, T, T);
    ctx.save(); ctx.setLineDash([Math.max(3, T*.12), Math.max(2, T*.08)]);
    ctx.strokeStyle = C.out; ctx.lineWidth = 3; ctx.strokeRect(px + ins, py + ins, T - ins*2, T - ins*2);
    ctx.restore();
  }
  function exit(ctx, px, py, T, o = {}){
    const p = o.beat ?? 1, beats = o.beats ?? 0;
    ctx.save(); ctx.shadowColor = 'rgba(46,230,197,.6)'; ctx.shadowBlur = 10 + (1 - p)*14;
    ctx.fillStyle = C.exitBg; ctx.fillRect(px, py, T, T); ctx.restore();
    ctx.strokeStyle = C.exit; ctx.lineWidth = 3; ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
    const bw = Math.max(3, T*.13), gap = T*.08, total = bw*3 + gap*2, base = py + T - T*.18;
    [.41, .59, .32].forEach((hh, i) => {
      const bh = hh*T*RM.motion.eq(beats, i*.24), bx = px + (T - total)/2 + i*(bw + gap);
      ctx.fillStyle = C.exit; ctx.beginPath(); ctx.roundRect(bx, base - bh, bw, bh, bw/2); ctx.fill();
    });
  }
  function pathDot(ctx, cx, cy, T, n){
    ctx.fillStyle = 'rgba(184,240,60,.35)'; ctx.beginPath(); ctx.arc(cx, cy, T*.2, 0, Math.PI*2); ctx.fill();
    if(n != null){
      ctx.fillStyle = C.ink; ctx.font = `700 ${T*.26}px ${RM.font.body}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(n, cx, cy + 1);
    }
  }
  function attackHint(ctx, px, py, T){
    ctx.fillStyle = 'rgba(255,210,63,.22)'; ctx.fillRect(px, py, T, T);
  }
  // 튜토리얼 목표 칸 — 노란 점선 + '목표'. p: 0~1 박자 진행도(박자 순간 가장 밝음)
  function target(ctx, px, py, T, p = 1){
    ctx.save();
    ctx.fillStyle = C.beatBg; ctx.fillRect(px, py, T, T);
    ctx.fillStyle = `rgba(255,210,63,${.12 + (1 - p)*.25})`; ctx.fillRect(px, py, T, T);
    const ins = Math.max(3, T*.08);
    ctx.setLineDash([Math.max(3, T*.12), Math.max(2, T*.08)]);
    ctx.strokeStyle = C.beat; ctx.lineWidth = 3; ctx.strokeRect(px + ins, py + ins, T - ins*2, T - ins*2);
    ctx.setLineDash([]);
    ctx.fillStyle = C.beat; ctx.font = `400 ${T*.3}px ${RM.font.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('목표', px + T/2, py + T/2 + 1);
    ctx.restore();
  }

  RM.tiles = { board, floor, wall, maze, beat, warn, exit, pathDot, attackHint, target };
})();
