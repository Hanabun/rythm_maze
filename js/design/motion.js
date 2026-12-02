/* =====================================================================
   RM.motion — 박자에 맞춘 움직임 곡선
   모든 함수는 p = 현재 박자 진행도(0 = 박자 시작, 1 = 다음 박자 직전)를 받음.
   p 구하는 법: Math.min((now - 박자시작시각) / BEAT, 1)
   ===================================================================== */
(function(){
  const ease = t => 1 - (1 - t)*(1 - t);

  /** 박자마다 꾹 눌렸다 튀어 오르는 스쿼시·스트레치 → [가로 배율, 세로 배율, 위아래 이동(100단위 박스 기준)] */
  function squash(p){
    if(RM.reducedMotion) return [1, 1, 0];
    if(p < .35){ const k = ease(p/.35); return [1.1 - .14*k, .88 + .17*k, 4 - 7*k]; }
    const k = ease((p - .35)/.65); return [.96 + .04*k, 1.05 - .05*k, -3 + 3*k];
  }

  /** 출구 이퀄라이저 막대 높이 배율. beats = 경과한 박자 수(소수 포함), delay = 막대별 지연(박자 단위) */
  function eq(beats, delay = 0){
    if(RM.reducedMotion) return .8;
    let q = beats - delay; q = ((q % 1) + 1) % 1;
    return q < .4 ? 1 - .6*(q/.4) : .4 + .6*((q - .4)/.6);
  }

  /** 째깍이 진자 각도(라디안). beatIndex 가 홀짝으로 바뀌며 좌우로 이어서 흔들림 */
  function pendulum(p, beatIndex){
    if(RM.reducedMotion) return 0;
    const dir = (beatIndex & 1) ? 1 : -1;
    return dir * .28 * (1 - 2*ease(p));
  }

  /** 박자 직후 잠깐 켜지는 표시등 (쿵쿵이 안테나 등) */
  const blink = p => p < .25;

  /** 칸 이동 보간: 박자 시작 후 ms 동안 미끄러지듯 이동 */
  function slide(from, to, msSinceBeat, ms = 150){
    const t = Math.min(msSinceBeat/ms, 1);
    return from + (to - from)*ease(t);
  }

  RM.motion = { ease, squash, eq, pendulum, blink, slide };
})();
