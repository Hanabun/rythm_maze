/* =====================================================================
   RM.icons — 커맨드 아이콘 (16×16 선 아이콘)
   HUD(DOM)는 RM.icons.svg(), 캔버스는 RM.icons.draw() — 같은 모양
   커맨드 이름: up · down · left · right · attack · defend · wait
   ===================================================================== */
(function(){
  const C = RM.color;
  const ARROW = 'M2 8 H13 M9 4 L13 8 L9 12';
  const PATH = Object.freeze({
    up: [ARROW, -90], down: [ARROW, 90], left: [ARROW, 180], right: [ARROW, 0],
    attack: ['M13.5 2.5 L6 10 M3.5 7.5 L8.5 12.5 M2.5 13.5 L5 11', 0],
    defend: ['M8 1.5 L14 3.5 V8 C14 11.5 11.2 13.8 8 15 C4.8 13.8 2 11.5 2 8 V3.5 Z', 0]
  });
  const NAME = Object.freeze({ up: '위로 이동', left: '왼쪽 이동', down: '아래로 이동', right: '오른쪽 이동', attack: '공격', defend: '방어', wait: '대기' });

  function color(a){ return a === 'attack' ? C.out : C.ink; }

  /** DOM 용 SVG 문자열. 예) el.innerHTML = RM.icons.svg('attack', 22) */
  function svg(a, size = 22){
    if(!PATH[a]) return `<svg class="ico" viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true"><circle cx="8" cy="8" r="1.8" fill="${C.muted}"/></svg>`;
    const [d, rot] = PATH[a];
    return `<svg class="ico" viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true"><path d="${d}" transform="rotate(${rot} 8 8)" fill="none" stroke="${color(a)}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  const cache = {};
  /** 캔버스에 그리기. (x, y) = 왼쪽 위, s = 한 변 길이(px) */
  function draw(ctx, a, x, y, s){
    ctx.save(); ctx.translate(x + s/2, y + s/2);
    const k = s/16*.78;
    if(!PATH[a]){ ctx.fillStyle = C.muted; ctx.beginPath(); ctx.arc(0, 0, 1.8*k, 0, Math.PI*2); ctx.fill(); ctx.restore(); return; }
    const [d, rot] = PATH[a];
    ctx.rotate(rot*Math.PI/180); ctx.scale(k, k); ctx.translate(-8, -8);
    ctx.strokeStyle = color(a); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.stroke(cache[d] || (cache[d] = new Path2D(d)));
    ctx.restore();
  }

  RM.icons = { PATH, NAME, color, svg, draw };
})();
