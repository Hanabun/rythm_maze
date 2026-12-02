/* =====================================================================
   RM.ui — DOM 컴포넌트 도우미 (모양은 css/components.css)
   ---------------------------------------------------------------------
   hearts(el, value, max)           체력 = 하트 개수 (찬 하트 + 빈 하트). el 에 class="hearts"
   beatDots(el, total, inputCount)  박자 점 만들기. el 에 class="dots"
   setBeat(el, i)                   i 번째 점 켜기 (-1 이면 모두 끔)
   commandSlots(el, queue, opt)     커맨드 슬롯 4칸 채우기. el 에 class="slots"
                                    opt = { ok:[bool…] 정박 표시, run: 실행 중 칸 번호, pop: 마지막 칸 튀기 }
   keyCap(action, good)             타이밍 연습용 눌린 키 카드(.pk) 요소 만들기
   flash(el, color, strong)         화면 테두리 번쩍임. el 에 class="flash"
   toast(el, text, ms)              짧은 알림. el 에 class="toast"
   tip({title, text, warn})         튜토리얼 말풍선(.tip) 요소 만들기 — 비피 얼굴 포함
   bounce(el)                       .hero 그림을 박자에 한 번 튀기기
   guide(el, {cells, ring, text, tone}) 튜토리얼 따라 하기 안내판(.guide) — 박자 칸·줄어드는 원·문구
   ===================================================================== */
(function(){
  const HEART = '<path d="M8 14 C3 10.5 1 8 1 5.5 C1 3.5 2.6 2 4.5 2 C6 2 7.2 2.9 8 4.1 C8.8 2.9 10 2 11.5 2 C13.4 2 15 3.5 15 5.5 C15 8 13 10.5 8 14 Z" stroke-width="1.6" stroke-linejoin="round"/>';

  function hearts(el, value, max = 3){
    const v = Math.max(0, Math.min(value, max));
    el.innerHTML = Array.from({length: max}, (_, i) =>
      `<svg class="${i < v ? 'on' : 'off'}" viewBox="0 0 16 16" aria-hidden="true">${HEART}</svg>`).join('');
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `체력 ${v} / ${max}`);
    el.classList.toggle('hurt', v === 1);
  }

  function beatDots(el, total = 8, inputCount = 4){
    el.innerHTML = '';
    for(let i=0; i<total; i++){ const d = document.createElement('i'); d.className = i < inputCount ? 'in' : 'out'; el.appendChild(d); }
  }
  function setBeat(el, i){ [...el.children].forEach((d, j) => d.classList.toggle('cur', j === i)); }

  function commandSlots(el, queue, opt = {}){
    const n = opt.count || 4;
    while(el.children.length < n) el.appendChild(document.createElement('div'));
    [...el.children].forEach((d, i) => {
      const a = queue[i];
      d.innerHTML = a ? RM.icons.svg(a, 22) : '';
      d.className = (a ? (opt.ok && opt.ok[i] ? 'filled ok' : 'filled') : '') +
        (opt.run === i ? ' run' : '') + (opt.pop && i === queue.length - 1 ? ' pop' : '');
      d.title = a ? RM.icons.NAME[a] : '';
    });
    if(opt.pop){ const last = el.children[queue.length - 1]; if(last) setTimeout(() => last.classList.remove('pop'), 90); }
  }

  function keyCap(action, good){
    const el = document.createElement('div');
    el.className = 'pk' + (good ? ' good' : '');
    el.innerHTML = RM.icons.svg(action, 22);
    if(good){ const m = document.createElement('em'); m.textContent = '정박!'; el.appendChild(m); }
    return el;
  }

  function flash(el, color, strong){
    el.style.setProperty('--c', strong ? color : color + 'aa');
    el.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('on')));
  }

  const toastTimers = new WeakMap();
  function toast(el, text, ms = 600){
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimers.get(el));
    toastTimers.set(el, setTimeout(() => el.classList.remove('show'), ms));
  }

  // base: 페이지 위치에서 assets/ 까지의 상대 경로 (예: design/ 안의 페이지면 '../')
  function tip({ title, text, warn = false, base = '' }){
    const el = document.createElement('div');
    el.className = 'tip' + (warn ? ' warn' : '');
    const img = document.createElement('img'); img.src = base + RM.sprites.INFO.player.svg; img.alt = '';
    const box = document.createElement('div');
    const b = document.createElement('b'); b.textContent = title;
    const p = document.createElement('p'); p.innerHTML = text;   // <kbd>W</kbd> 같은 태그 허용 — 사용자 입력은 넣지 말 것
    box.append(b, p); el.append(img, box);
    return el;
  }

  function bounce(el){ el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce'); }

  // 따라 하기 안내판. 매 프레임 불러도 되게 처음 한 번만 만들고 이후엔 글자·클래스만 바꿈
  // o = { cells:[{top, label, state}], ring:{index, k} | null, text, tone }
  //   state: idle | next | now | ok | miss | run | done
  //   ring.k: 0(박자 순간)~1(한 박자 전) — 원이 줄어들어 칸에 닿는 순간이 누를 때
  //   tone: '' | good | bad | beat(크게)
  function guide(el, o){
    const n = o.cells.length;
    if(el.dataset.n != n){
      el.innerHTML = '<div class="gcells">' + '<div class="gcell"><small></small><b></b><i class="gring"></i></div>'.repeat(n) + '</div><p class="gmsg"></p>';
      el.dataset.n = n;
    }
    [...el.querySelectorAll('.gcell')].forEach((d, i) => {
      const c = o.cells[i];
      d.className = 'gcell ' + (c.state || 'idle');
      d.querySelector('small').textContent = c.top || '';
      d.querySelector('b').textContent = c.label || '';
      const r = d.querySelector('.gring'), on = o.ring && o.ring.index === i;
      r.style.setProperty('--o', on ? .35 + .65*(1 - o.ring.k) : 0);
      r.style.setProperty('--s', on ? 1 + o.ring.k*.9 : 1);
    });
    const m = el.querySelector('.gmsg');
    m.textContent = o.text || ''; m.className = 'gmsg' + (o.tone ? ' ' + o.tone : '');
  }

  RM.ui = { hearts, beatDots, setBeat, commandSlots, keyCap, flash, toast, tip, bounce, guide };
})();
