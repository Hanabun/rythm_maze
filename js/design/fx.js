/* =====================================================================
   RM.fx — 순간 효과 (캔버스)
   ---------------------------------------------------------------------
   효과 하나 = 객체 { t: 종류, x, y: 칸 좌표, at: 시작 시각(ms), life?: 지속(ms), ... }
     t: 'text'  { text, c: 색, big? }     떠오르는 글자 (퍼펙트!, 방어!, 회피! …)
        'wave'  { face, c }               공격 음파 — 공격한 쪽에서 앞 칸으로 퍼짐
        'block' {}                        방어 성공 링
        'spark' {}                        Parry 불꽃
        'die'   {}                        적 쓰러짐
     ('tile' = 비트 타일은 캐릭터 밑에 그려야 해서 RM.tiles.beat 로 따로 그림)

   쓰는 법:
     fxList.push({t:'text', text:'퍼펙트!', c:RM.color.beat, x, y, at:now, big:true});
     fxList = fxList.filter(f => now - f.at < RM.fx.life(f));
     fxList.forEach(f => RM.fx.draw(ctx, f, (now - f.at)/RM.fx.life(f), ox + f.x*T, oy + f.y*T, T));
   ===================================================================== */
(function(){
  const C = RM.color;
  const DEFAULT_LIFE = { text: 650, wave: 420, block: 380, spark: 380, die: 380, tile: 1200 };
  const life = f => f.life || DEFAULT_LIFE[f.t] || 380;

  /** k = 0(시작)~1(끝), (px, py) = 칸 왼쪽 위 */
  function draw(ctx, f, k, px, py, T){
    if(k < 0 || k >= 1) return;
    ctx.save();
    ctx.globalAlpha = f.t === 'text' ? Math.min(1, (1 - k)*2) : 1 - k;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const cx = px + T/2, cy = py + T/2;
    if(f.t === 'text'){
      const sz = Math.max(14, T*(f.big ? .62 : .42)) * (f.big ? 1 + .25*Math.max(0, 1 - k*4) : 1);
      ctx.font = `400 ${sz}px ${RM.font.display}`;
      const ty = py + T*.1 - k*T*.6;
      ctx.lineWidth = Math.max(3, sz*.18); ctx.strokeStyle = C.stroke; ctx.strokeText(f.text, cx, ty);
      ctx.fillStyle = f.c || C.ink; ctx.fillText(f.text, cx, ty);
    } else if(f.t === 'wave'){
      const [dx, dy] = RM.DIRS[f.face] || RM.DIRS.right, an = Math.atan2(dy, dx);
      const sx = cx - dx*T*.6, sy = cy - dy*T*.6, a0 = ctx.globalAlpha;
      ctx.strokeStyle = f.c || C.beat; ctx.lineWidth = Math.max(3, T*.09);
      for(let i=0; i<3; i++){
        ctx.globalAlpha = a0*(1 - i*.3);
        ctx.beginPath(); ctx.arc(sx, sy, T*(.32 + i*.2 + k*.22), an - .7, an + .7); ctx.stroke();
      }
    } else if(f.t === 'block'){
      ctx.strokeStyle = C.exit; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, T*(.4 + k*.4), 0, Math.PI*2); ctx.stroke();
    } else if(f.t === 'spark'){
      ctx.strokeStyle = C.beat; ctx.lineWidth = Math.max(2, T*.07);
      for(let i=0; i<8; i++){
        const an = i*Math.PI/4, r1 = T*(.15 + k*.3), r2 = T*(.3 + k*.5);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(an)*r1, cy + Math.sin(an)*r1); ctx.lineTo(cx + Math.cos(an)*r2, cy + Math.sin(an)*r2); ctx.stroke();
      }
    } else if(f.t === 'die'){
      ctx.fillStyle = C.out;
      for(let i=0; i<6; i++){
        const an = i*Math.PI/3 + .3, d = T*(.1 + k*.55), sz = T*.16*(1 - k*.5);
        ctx.fillRect(cx + Math.cos(an)*d - sz/2, cy + Math.sin(an)*d - sz/2, sz, sz);
      }
      ctx.strokeStyle = C.beat; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, T*(.2 + k*.5), 0, Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }

  RM.fx = { life, draw, DEFAULT_LIFE };
})();
