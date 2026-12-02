/* =====================================================================
   리듬 미로 탈출 — 게임 로직
   디자인(색·캐릭터·타일·효과·HUD 모양)은 js/design/*.js 의 RM.* 를 통해서만 그림.
   이 파일에는 규칙·판정·적 AI·입력·화면 흐름만 둠.
   ===================================================================== */
(function(){
const BEAT = 500;
const GRACE = 130; // 정박 판정 허용 오차(ms)
const HARD_GRACE = 80; // 하드 모드 허용 오차(ms)
const DIRS = RM.DIRS;
const ACTS = ['up','left','down','right','attack','defend'];
const NAME = RM.icons.NAME;
const C = RM.color;
const DEFAULT_KEYS ={up:['KeyW'], left:['KeyA'], down:['KeyS'], right:['KeyD'], attack:['Space'], defend:['ControlLeft','ControlRight']};
const $ = id => document.getElementById(id);

const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
let keys = Object.assign({}, DEFAULT_KEYS, store.get('rm_keys', {}));
let opts = Object.assign({sound:true, hard:false, unlocked:false, reverse:false}, store.get('rm_opts2', {}));

function keyName(code){
  if(code.startsWith('Key')) return code.slice(3);
  if(code.startsWith('Digit')) return code.slice(5);
  if(code.startsWith('Arrow')) return {ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'}[code];
  const m = {ControlLeft:'Ctrl', ControlRight:'Ctrl(R)', ShiftLeft:'Shift', ShiftRight:'Shift(R)', AltLeft:'Alt', AltRight:'Alt(R)', Space:'Space', Enter:'Enter', Tab:'Tab'};
  return m[code] || code.replace('Numpad','Num ');
}
function keysLabel(a){
  const k = keys[a];
  if(a==='defend' && k.length===2 && k.includes('ControlLeft') && k.includes('ControlRight')) return 'Ctrl';
  return k.map(keyName).join(' / ');
}
function actionFor(code){ return ACTS.find(a => keys[a].includes(code)); }

/* ---------- 소리 ---------- */
let ac = null;
function beep(f, d, type='square', vol=.06){
  if(!opts.sound || !ac) return;
  try{
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  }catch(e){}
}

/* ---------- 미로 ---------- */
function genMaze(cw, ch){
  const W = cw*2+1, H = ch*2+1;
  const g = Array.from({length:H}, () => Array(W).fill(1));
  const seen = new Set(['0,0']); const st = [[0,0]]; g[1][1] = 0;
  while(st.length){
    const [x,y] = st[st.length-1];
    const nb = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy]) => [x+dx,y+dy,dx,dy])
      .filter(([nx,ny]) => nx>=0 && ny>=0 && nx<cw && ny<ch && !seen.has(nx+','+ny));
    if(!nb.length){ st.pop(); continue; }
    const [nx,ny,dx,dy] = nb[Math.random()*nb.length|0];
    g[y*2+1+dy][x*2+1+dx] = 0; g[ny*2+1][nx*2+1] = 0;
    seen.add(nx+','+ny); st.push([nx,ny]);
  }
  const extra = Math.floor(cw*ch*0.12);
  let opened = 0;
  for(let tries=0; opened<extra && tries<2000; tries++){
    const x = 1 + (Math.random()*(W-2)|0), y = 1 + (Math.random()*(H-2)|0);
    if((x%2) !== (y%2) && g[y][x] === 1){ g[y][x] = 0; opened++; }
  }
  return {g, W, H};
}
function bfs(sx, sy){
  const d = S.grid.map(r => r.map(() => -1)); const q = [[sx,sy]]; d[sy][sx] = 0;
  while(q.length){
    const [x,y] = q.shift();
    for(const [dx,dy] of Object.values(DIRS)){
      const nx = x+dx, ny = y+dy;
      if(!isWall(nx,ny) && d[ny][nx] < 0){ d[ny][nx] = d[y][x]+1; q.push([nx,ny]); }
    }
  }
  return d;
}

/* ---------- 상태 ---------- */
let S = null;
function isWall(x, y){ return !S || y<0 || x<0 || y>=S.H || x>=S.W || S.grid[y][x] === 1; }
// 튜토리얼 중에는 하드 모드·반전 옵션을 끄고 기본 규칙으로 진행
const hardOn = () => opts.hard && !(S && S.tut);
const grace = () => hardOn() ? HARD_GRACE : GRACE;
const revOn = () => opts.reverse && opts.unlocked && !(S && S.tut);

function makeState(stage, g, W, H, exit){
  return {stage, grid:g, W, H, exit, queue:[], qok:[], early:null, inputStart:0, beat:-1, phase:'ready', step:0,
          beatTime:performance.now(), inputThisBeat:false, running:true, paused:false, over:false, fx:[]};
}
function startCountdown(){ S.startAt = performance.now() + 3000; S.nextBeat = S.startAt; S.cdLast = 4; }

function newGame(stage, hp){
  $('tutGoal').hidden = true;
  const cw = Math.min(7+stage, 14), ch = Math.min(5+stage, 10);
  const m = genMaze(cw, ch);
  S = makeState(stage, m.g, m.W, m.H, {x:m.W-2, y:m.H-2});
  S.player = mkActor(1, 1, 'right', hp ?? 3, true);
  const dist = bfs(1, 1);
  const cand = [];
  for(let y=0; y<S.H; y++) for(let x=0; x<S.W; x++)
    if(dist[y][x] >= 8 && !(x===S.exit.x && y===S.exit.y)) cand.push([x,y]);
  S.enemies = [];
  const n = Math.min(stage+1, 8);
  for(let i=0; i<n && cand.length; i++){
    const [x,y] = cand.splice(Math.random()*cand.length|0, 1)[0];
    const e = mkActor(x, y, ['up','down','left','right'][Math.random()*4|0], 2, false);
    // 쿵쿵이(cube) · 붕붕이(speaker) · 째깍이(metronome) — 지금은 겉모습만 다르고 행동은 같음
    e.kind = RM.sprites.ENEMY_KINDS[Math.random()*RM.sprites.ENEMY_KINDS.length|0];
    S.enemies.push(e);
  }
  startCountdown();
  $('stageNo').textContent = stage;
  updateHUD();
}
function mkActor(x, y, face, hp, isP){ return {x, y, fx:x, fy:y, face, hp, maxHp:hp, def:false, plan:[], hitT:-9999, bumpT:-9999, isP}; }

/* ---------- 튜토리얼: 단계마다 전용 맵 (# 벽 · P 플레이어 · T 목표 칸 · E 적 · X 출구) ---------- */
const TUT_STEPS = [
  {name:'이동', map:[
    '##########',
    '#P......T#',
    '##########']},
  {name:'전투', map:[
    '#########',
    '#.P...E.#',
    '#########']},
  {name:'탈출', map:[
    '#########',
    '#P.....##',
    '######.##',
    '#......##',
    '#.#######',
    '#......X#',
    '#########']}
];
const TUT_ENEMY_PLAN = ['wait','attack','wait','wait']; // 매 사이클 두 번째 박자에 공격
function newTutorial(){ ensureAudio(); loadTutStep(0); }
function loadTutStep(i){
  const rows = TUT_STEPS[i].map, H = rows.length, W = rows[0].length;
  const g = rows.map(r => [...r].map(c => c === '#' ? 1 : 0));
  const at = ch => { for(let y=0; y<H; y++){ const x = rows[y].indexOf(ch); if(x >= 0) return {x, y}; } return null; };
  S = makeState(0, g, W, H, at('X'));
  // 이동 단계는 '따라 하기': 화면 위 안내판에 맞춰 정박에 누른 커맨드만 들어감
  S.tut = {step:i, target:at('T'), page:0, shownAt:0, guide:i === 0, tol:GRACE, msg:null, cycles:0, cycleHits:0, miss:0};
  const p = at('P'); S.player = mkActor(p.x, p.y, 'right', 3, true);
  const e = at('E');
  S.enemies = [];
  if(e){ const en = mkActor(e.x, e.y, 'left', 2, false); en.kind = RM.sprites.ENEMY_KINDS[0]; S.enemies.push(en); }
  startCountdown();
  $('stageNo').textContent = `튜토리얼 ${i+1}/${TUT_STEPS.length}`; $('modeLbl').textContent = '';
  updateHUD();
  showTutCard();
}
const keyTag = a => `<kbd>${keysLabel(a).replace(/[<>&]/g,'')}</kbd>`;
const GOAL = t => `<p><b class="beat-c">목표: ${t}</b></p>`;
// 단계별 [설명 페이지들, 화면 아래 목표 문구]
function tutPages(i){
  const mv = `${keyTag('up')} ${keyTag('left')} ${keyTag('down')} ${keyTag('right')}`;
  return [
    [[
      ['박자 읽기', `<ul>
        <li>0.5초마다 화면 테두리가 번쩍여요. 이 박자에 맞춰 게임이 진행돼요.</li>
        <li><b class="in-c">초록으로 4번</b> 번쩍이는 동안은 <b class="in-c">입력 시간</b>, <b class="out-c">빨강으로 4번</b> 번쩍이는 동안은 <b class="out-c">실행 시간</b>이에요. 둘이 끝없이 번갈아 와요.</li>
        <li>위쪽 막대의 점 8개가 지금 몇 번째 박자인지 알려줘요.</li></ul>`],
      ['커맨드 넣기', `<ul>
        <li>입력 시간에 커맨드를 <b>최대 4개</b>까지 넣을 수 있어요. 순서도 중복도 자유예요.</li>
        <li>실행 시간이 되면 넣은 순서대로 <b>한 박자에 하나씩</b> 행동해요.</li>
        <li>넣은 커맨드는 위쪽 <b>커맨드</b> 칸에 보이고, 맵에는 번호가 붙은 예상 경로가 표시돼요.</li>
        <li>박자에 딱 맞춰 넣으면 칸이 노랗게 빛나요.</li></ul>`],
      ['이동하기', `<ul>
        <li>${mv} 키로 위 · 왼쪽 · 아래 · 오른쪽으로 한 칸씩 이동해요.</li>
        <li>이동하면 그 방향을 바라봐요. 벽 쪽으로 가면 부딪히고 제자리에 남아요.</li>
        <li>목표 칸이 멀어서 입력 시간을 두 번 써야 해요.</li></ul>`],
      ['따라 해 보기', `<ul>
        <li>화면 위에 <b>박자 칸 4개</b>가 나와요. 칸 하나가 입력 시간의 박자 하나예요.</li>
        <li><b class="beat-c">노란 원</b>이 줄어들다가 칸에 딱 닿는 순간(테두리가 초록으로 번쩍이는 순간) <b class="beat-c">"지금!"</b>이 떠요. 그때 ${keyTag('right')}를 누르세요.</li>
        <li>이번 연습에서는 <b>박자에 맞게 누른 커맨드만</b> 들어가요. 너무 빠르거나 늦으면 다시 알려 줄게요.</li>
        <li>빨간 실행 시간에는 누르지 말고 비피가 움직이는 걸 지켜보세요.</li></ul>
        ${GOAL("박자에 맞춰 눌러서 오른쪽 끝의 노란 '목표' 칸까지 가세요.")}`]
    ], `"지금!"이 뜰 때 ${keyTag('right')}를 눌러 목표 칸까지 가세요`],
    [[
      ['적 읽기', `<ul>
        <li>각진 코랄색 친구가 <b>소음 몬스터(적)</b>예요. 적도 박자에 맞춰 커맨드 4개를 실행해요.</li>
        <li>적 머리 위 창에 <b>앞으로 실행할 커맨드 4개</b>가 미리 보여요. 지금 실행 중인 칸은 노랗게 표시돼요.</li>
        <li>창 아래 빨간 칸은 체력이에요. 적은 <b>2번</b> 맞으면 쓰러져요.</li></ul>`],
      ['공격과 방어', `<ul>
        <li>${keyTag('attack')} <b>공격</b> — 바라보는 <b>앞 칸</b>을 때려요. 적에게 붙은 뒤 적 쪽을 보고 공격하세요.</li>
        <li>${keyTag('defend')} <b>방어</b> — 그 박자에 들어오는 공격을 막아요.</li>
        <li>나는 3번 맞으면 실패예요. 튜토리얼에서는 체력이 다시 채워지니 마음껏 해 보세요.</li></ul>`],
      ['Parry와 회피', `<ul>
        <li>이 적은 <b>두 번째 박자마다 공격</b>해요.</li>
        <li>그 박자에 방어하거나, 적과 <b>같은 박자에 서로 공격</b>하면 <b class="beat-c">Parry!</b> — 두 공격 모두 무효가 돼요.</li>
        <li>공격받는 칸에서 다른 칸으로 이동해도 피할 수 있어요.</li></ul>
        ${GOAL('적에게 다가가 쓰러뜨리세요.')}`]
    ], `적을 쓰러뜨리세요 · ${keyTag('attack')} 공격 · ${keyTag('defend')} 방어`],
    [[
      ['출구 찾기', `<ul>
        <li>민트색 이퀄라이저 <b class="exit-c">출구 무대</b>에 도착하면 스테이지 클리어예요.</li>
        <li>적을 다 쓰러뜨리지 않아도 출구에만 닿으면 클리어예요. 싸울지 피할지는 직접 골라요.</li>
        <li>실제 게임에서는 미로가 매번 랜덤으로 만들어지고, 클리어할수록 넓어지고 적이 늘어나요.</li></ul>`],
      ['꺾인 길 지나기', `<ul>
        <li>이번 길은 여러 번 꺾여 있어요. ${mv} 키를 모두 써야 해요.</li>
        <li>입력 시간에 맵에 표시되는 번호(예상 경로)를 보면서 커맨드를 넣어 보세요.</li></ul>
        ${GOAL('출구까지 이동하세요.')}`]
    ], `출구까지 이동하세요 · ${mv} 이동`]
  ][i];
}
function showTutCard(){
  pauseGame();
  S.tut.page = 0; S.tut.shownAt = performance.now();
  const g = $('tutGoal'); g.innerHTML = tutPages(S.tut.step)[1]; g.hidden = false;
  renderTutCard();
  $('tutOv').hidden = false;
}
function renderTutCard(){
  const t = S.tut, pages = tutPages(t.step)[0], [title, body] = pages[t.page], last = t.page === pages.length - 1;
  $('tutStep').textContent = `튜토리얼 ${t.step+1}단계 · ${TUT_STEPS[t.step].name} (전체 ${TUT_STEPS.length}단계)`;
  $('tutTitle').textContent = title; $('tutBody').innerHTML = body;
  $('tutPage').textContent = `설명 ${t.page+1} / ${pages.length}`;
  $('tutPrev').disabled = t.page === 0;
  const nx = $('tutNext'); nx.textContent = last ? '시작하기' : '다음 →';
  nx.focus();
}
function tutFlip(d){
  if($('tutOv').hidden || !S || !S.tut) return;
  if(performance.now() - S.tut.shownAt < 400) return; // 연타로 바로 넘어가는 것 방지
  const n = tutPages(S.tut.step)[0].length, p = S.tut.page + d;
  if(p < 0) return;
  if(p >= n){ $('tutOv').hidden = true; resumeGame(); return; }
  S.tut.page = p; renderTutCard();
}
function tutCheck(){
  const t = S.tut;
  const clear = (t.step === 0 && t.target && S.player.x === t.target.x && S.player.y === t.target.y)
             || (t.step === 1 && !S.enemies.length);
  if(!clear) return;
  S.running = false; S.over = true; t.target = null;
  S.fx.push({t:'text', text:'성공!', x:S.player.x, y:S.player.y - .4, c:C.beat, at:performance.now(), life:1000, big:true});
  [784, 1047, 1319].forEach((f, k) => setTimeout(() => beep(f, .1, 'triangle', .07), k*70));
  const cur = S;
  setTimeout(() => { if(S === cur) loadTutStep(t.step + 1); }, 1100);
}

/* ---------- 적 AI: 랜덤 커맨드 + 가까우면 플레이어 쪽으로 쏠림 ---------- */
function dirTo(x, y, tx, ty){ return tx>x ? 'right' : tx<x ? 'left' : ty>y ? 'down' : 'up'; }
function stepToward(x, y){
  const d = S.pdist; if(!d || d[y][x] < 0) return null;
  let best = null;
  for(const [k,[dx,dy]] of Object.entries(DIRS)){
    const nx = x+dx, ny = y+dy;
    if(!isWall(nx,ny) && d[ny][nx] >= 0 && d[ny][nx] < d[y][x]) best = k;
  }
  return best;
}
function randAct(x, y){
  const r = Math.random();
  if(r < .65){
    const open = Object.keys(DIRS).filter(k => !isWall(x+DIRS[k][0], y+DIRS[k][1]));
    return open.length ? open[Math.random()*open.length|0] : 'defend';
  }
  return r < .85 ? 'attack' : 'defend';
}
function planEnemy(e){
  if(S.tut){ e.plan = S.tut.step >= 1 ? TUT_ENEMY_PLAN.slice() : ['wait','wait','wait','wait']; return; }
  const n = 2 + (Math.random()*3|0);
  let x = e.x, y = e.y, face = e.face;
  const px = S.player.x, py = S.player.y, plan = [];
  for(let i=0; i<4; i++){
    if(i >= n){ plan.push('wait'); continue; }
    const d = Math.abs(px-x) + Math.abs(py-y), r = Math.random();
    let a;
    if(d === 1){
      const dir = dirTo(x, y, px, py);
      a = face === dir ? (r < .55 ? 'attack' : r < .75 ? 'defend' : randAct(x,y)) : (r < .6 ? dir : randAct(x,y));
    } else if(d <= 6 && S.pdist[y][x] >= 0 && S.pdist[y][x] <= 7 && r < .5){
      a = stepToward(x, y) || randAct(x, y);
    } else a = randAct(x, y);
    plan.push(a);
    if(DIRS[a]){
      face = a; const nx = x+DIRS[a][0], ny = y+DIRS[a][1];
      if(!isWall(nx,ny) && !(nx===px && ny===py)){ x = nx; y = ny; }
    }
  }
  e.plan = plan;
}

/* ---------- 박자 ---------- */
function onBeat(now){
  S.beat++;
  const b = S.beat % 8;
  S.phase = b < 4 ? 'input' : 'output';
  S.step = b % 4;
  S.beatTime = now;
  flash(S.phase === 'input' ? C.in : C.out, S.step === 0);
  const rev = revOn();
  // 매 박자 시작 시 애니메이션/방어 상태 초기화
  [S.player, ...S.enemies].forEach(a => { a.fx = a.x; a.fy = a.y; a.def = false; a.cur = null; });
  if(S.phase === 'input'){
    if(S.step === 0){
      S.queue = []; S.qok = []; S.inputStart = now;
      if(!rev){ S.pdist = bfs(S.player.x, S.player.y); S.enemies.forEach(planEnemy); }
      if(guided()) guideCycle();
      if(S.early){ addCmd(S.early.a, S.early.t); S.early = null; }
    }
    beep(S.step === 0 ? 1320 : 880, .06, 'square', .05);
    // 반전: 내가 입력하는 동안 적이 행동
    if(rev) execute(S.step, now, false, true);
  } else {
    // 반전: 내가 행동하는 동안 적이 다음 커맨드를 입력
    if(rev && S.step === 0){ S.pdist = bfs(S.player.x, S.player.y); S.enemies.forEach(planEnemy); }
    if(S.step === 0 && !hardOn() && S.qok.filter(Boolean).length === 4){
      const healed = S.player.hp < 3;
      if(healed) S.player.hp++;
      S.fx.push({t:'text', text:'퍼펙트!', x:S.player.x, y:S.player.y - .4, c:C.beat, at:now, life:1000, big:true});
      if(healed) S.fx.push({t:'text', text:'+1 ♥', x:S.player.x, y:S.player.y + .5, c:C.out, at:now + 150, life:900});
      [1047, 1319, 1568, 2093].forEach((f, i) => setTimeout(() => beep(f, .1, 'triangle', .07), i*60));
    } else beep(S.step === 0 ? 330 : 247, .08, 'triangle', .09);
    execute(S.step, now, true, !rev);
  }
  updateHUD();
}

function execute(s, now, pOn = true, eOn = true){
  const all = [S.player, ...S.enemies];
  const act = new Map();
  act.set(S.player, pOn ? (S.queue[s] || 'wait') : 'wait');
  S.enemies.forEach(e => act.set(e, eOn ? (e.plan[s] || 'wait') : 'wait'));
  all.forEach(a => { a.fx = a.x; a.fy = a.y; a.def = act.get(a) === 'defend'; a.cur = act.get(a); });

  // 이동 (동시 처리)
  const mv = [];
  all.forEach(a => {
    const k = act.get(a); if(!DIRS[k]) return;
    a.face = k;
    const tx = a.x + DIRS[k][0], ty = a.y + DIRS[k][1];
    if(isWall(tx, ty)){ a.bumpT = now; return; }
    mv.push({a, tx, ty, st:'p'});
  });
  const cnt = {};
  mv.forEach(m => { const k = m.tx+','+m.ty; cnt[k] = (cnt[k]||0) + 1; });
  mv.forEach(m => { if(cnt[m.tx+','+m.ty] > 1) m.st = 'f'; });
  mv.forEach(m => {
    if(m.st !== 'p') return;
    const o = mv.find(n => n !== m && n.a.x === m.tx && n.a.y === m.ty && n.tx === m.a.x && n.ty === m.a.y);
    if(o){ m.st = 'f'; o.st = 'f'; m.swap = o.swap = true; }
  });
  let ch = true;
  while(ch){
    ch = false;
    for(const m of mv){
      if(m.st !== 'p') continue;
      const occ = all.find(a => a !== m.a && a.x === m.tx && a.y === m.ty);
      if(!occ){ m.st = 'ok'; ch = true; continue; }
      const om = mv.find(n => n.a === occ);
      if(!om || om.st === 'f'){ m.st = 'f'; ch = true; }
      else if(om.st === 'ok'){ m.st = 'ok'; ch = true; }
    }
  }
  mv.forEach(m => {
    if(m.st === 'f'){
      m.a.bumpT = now;
      if(m.swap && m.a.isP) S.fx.push({t:'text', text:'쿵!', x:(m.a.x + m.tx)/2, y:(m.a.y + m.ty)/2, c:C.ink, at:now});
      return;
    }
    m.a.x = m.tx; m.a.y = m.ty;
    // 비트 타일: 정박에 넣은 이동이면 밟은 칸이 노랗게 반짝이고 잠깐 남음
    if(m.a.isP && pOn && S.qok[s] && !hardOn()) S.fx.push({t:'tile', x:m.tx, y:m.ty, at:now, life:1200});
  });

  // 공격 (이동 후 위치 기준, 동시 처리)
  const atks = all.filter(a => act.get(a) === 'attack').map(a => ({a, tx:a.x + DIRS[a.face][0], ty:a.y + DIRS[a.face][1], parried:false}));
  // Parry: 플레이어와 적이 같은 박자에 서로를 공격하면 둘 다 무효
  const pa = hardOn() ? null : atks.find(k => k.a.isP);
  if(pa){
    atks.forEach(k => {
      if(k.a.isP) return;
      if(pa.tx === k.a.x && pa.ty === k.a.y && k.tx === S.player.x && k.ty === S.player.y){
        k.parried = true; pa.parried = true;
        S.fx.push({t:'text', text:'Parry!', x:(S.player.x + k.a.x)/2, y:(S.player.y + k.a.y)/2, c:C.beat, at:now, life:800, big:true});
        S.fx.push({t:'spark', x:(S.player.x + k.a.x)/2, y:(S.player.y + k.a.y)/2, at:now});
      }
    });
    if(pa.parried){ beep(2200, .12, 'square', .07); beep(1650, .18, 'triangle', .07); }
  }
  atks.forEach(k => {
    const a = k.a, tx = k.tx, ty = k.ty;
    S.fx.push({t:'wave', x:tx, y:ty, face:a.face, c: a.isP ? C.beat : C.out, at:now});
    if(k.parried) return;
    const foes = a.isP ? S.enemies : [S.player];
    const targets = foes.filter(e => e.x === tx && e.y === ty);
    targets.forEach(t => {
      if(t.def){ S.fx.push({t:'block', x:tx, y:ty, at:now}); S.fx.push({t:'text', text:'방어!', x:tx, y:ty, c:C.exit, at:now}); beep(1600, .08, 'sine', .07); }
      else { t.hp--; t.hitT = now; beep(a.isP ? 520 : 140, .15, 'sawtooth', .08); if(t.isP) toast('피격! 남은 체력 ' + Math.max(t.hp,0)); }
    });
    if(!targets.length){
      // 공격받던 칸에서 다른 칸으로 이동했다면 회피
      const dodger = foes.find(e => e.fx === tx && e.fy === ty && (e.x !== tx || e.y !== ty));
      if(dodger) S.fx.push({t:'text', text: dodger.isP ? '회피!' : 'Miss', x:dodger.x, y:dodger.y, c: dodger.isP ? C.in : C.miss, at:now});
      beep(a.isP ? 700 : 400, .03, 'square', .03);
    }
  });

  S.enemies.filter(e => e.hp <= 0).forEach(e => S.fx.push({t:'die', x:e.x, y:e.y, at:now}));
  S.enemies = S.enemies.filter(e => e.hp > 0);

  if(S.player.hp <= 0){
    if(!S.tut) return endGame(false);
    S.player.hp = 3;
    S.fx.push({t:'text', text:'♥ 회복', x:S.player.x, y:S.player.y + .5, c:C.out, at:now + 150, life:900});
    toast('튜토리얼에서는 쓰러지지 않아요 · 체력 회복');
  }
  if(S.exit && S.player.x === S.exit.x && S.player.y === S.exit.y) return endGame(true);
  if(S.tut) tutCheck();
}

function endGame(win){
  S.over = true; S.running = false;
  if(S.tut){
    store.set('rm_tut_seen', true);
    setTimeout(() => {
      $('tutGoal').hidden = true;
      $('endTitle').textContent = '튜토리얼 완료!';
      $('endText').textContent = '이동 · 전투 · 탈출을 모두 해 봤어요. 이제 모드를 골라 진짜 미로에 도전해 보세요.';
      showEndBtns([['모드 선택', () => { S = null; openModeSel(); }, true], ['타이틀로', toTitle, false]]);
      beep(990, .4, 'triangle', .08);
    }, 450);
    return;
  }
  setTimeout(() => {
    $('endTitle').textContent = win ? '탈출 성공!' : '쓰러졌습니다';
    $('endText').textContent = win ? `스테이지 ${S.stage}을(를) 클리어했어요. 다음 미로는 더 넓고 적도 많아요.`
                                   : `스테이지 ${S.stage}에서 체력이 바닥났어요. 적의 다음 수를 읽어 보세요.`;
    const btns = win ? [['다음 스테이지', () => newGame(S.stage+1, Math.min(S.player.hp+1, 3)), true], ['타이틀로', toTitle, false]]
                     : [['다시 도전', () => newGame(S.stage), true], ['타이틀로', toTitle, false]];
    showEndBtns(btns);
    beep(win ? 990 : 110, .4, win ? 'triangle' : 'sawtooth', .08);
  }, 450);
}
function showEndBtns(btns){
  const box = $('endBtns'); box.innerHTML = '';
  btns.forEach(([t, fn, main]) => {
    const b = document.createElement('button'); b.textContent = t; if(main) b.className = 'main';
    b.onclick = () => { $('endOv').hidden = true; fn(); }; box.appendChild(b);
  });
  $('endOv').hidden = false;
  box.firstChild.focus();
}

/* ---------- 입력 ---------- */
let rebind = null;
addEventListener('keydown', e => {
  if(rebind){
    e.preventDefault();
    if(e.code !== 'Escape') setKey(rebind, e.code);
    rebind = null; renderKeys(); return;
  }
  if(!$('tutOv').hidden){
    // 튜토리얼 설명 카드: Enter·Space·→ 다음 / ← 이전
    if(['Enter','NumpadEnter','Space','ArrowRight'].includes(e.code)){ e.preventDefault(); if(!e.repeat) tutFlip(1); }
    else if(e.code === 'ArrowLeft'){ e.preventDefault(); if(!e.repeat) tutFlip(-1); }
    else if(e.code === 'Escape' || actionFor(e.code)) e.preventDefault();
    return;
  }
  if(e.code === 'Escape'){
    e.preventDefault();
    if(!$('optOv').hidden) closeOpts(); else if(!$('modeOv').hidden || !$('tutAskOv').hidden) toTitle(); else if(S && S.running) openOpts();
    return;
  }
  const a = actionFor(e.code);
  if(!a) return;
  e.preventDefault();
  if(!$('titleOv').hidden){ if(!e.repeat && $('optOv').hidden) practice(a, performance.now()); return; }
  if(e.repeat || !S || !S.running || S.paused || S.over) return;
  const now = performance.now();
  const gd = guided(), tol = gd ? S.tut.tol : grace();
  if(S.phase !== 'input'){
    // 입력 시간 첫 박자 직전에 살짝 일찍 누른 것은 첫 커맨드로 받아 줌
    if((S.step === 3 || S.beat < 0) && S.nextBeat - now <= tol && !S.early){ S.early = {a, t:now}; if(!gd) beep(1760, .04, 'sine', .05); return; }
    if(gd) guideMsg(S.beat < 0 ? '아직이에요! 카운트다운이 끝나고 첫 번쩍임에 눌러요' : '지금은 기다려요 · 비피가 움직이는 중', 'bad');
    else toast('지금은 실행 시간이에요');
    return;
  }
  if(!gd && S.queue.length >= 4){ toast('커맨드는 최대 4개!'); return; }
  addCmd(a, now);
});

/* ---------- 튜토리얼 따라 하기: 박자에 정확히 맞춘 입력만 받음 ---------- */
const guided = () => !!(S && S.tut && S.tut.guide);
function guideMsg(text, tone, life = 800){ S.tut.msg = {text, tone, at:performance.now(), life}; }
function guideCmd(a, t){
  const tut = S.tut;
  if(a !== 'right'){ guideMsg(`${keysLabel('right')} 키를 눌러요! (오른쪽 이동)`, 'bad'); beep(180, .1, 'square', .05); return; }
  const j = Math.max(0, Math.min(3, Math.round((t - S.inputStart)/BEAT)));
  const off = t - (S.inputStart + j*BEAT);
  if(Math.abs(off) > tut.tol){ guideMsg(off < 0 ? '조금 빨라요! 원이 칸에 닿을 때까지 기다려요' : '조금 늦어요! 번쩍이는 순간에 눌러요', 'bad'); beep(180, .1, 'square', .05); return; }
  if(S.queue[j]){ guideMsg('한 박자에 한 번만 눌러요', 'bad'); return; }
  S.queue[j] = a; S.qok[j] = true; tut.cycleHits++;
  guideMsg(['좋아요!', '정박!', '나이스!', '완벽해요!'][j], 'good', 600);
  beep(2093, .05, 'sine', .06);
  updateHUD();
}
// 다음에 눌러야 할 박자: {j: 몇 번째 칸, t: 그 박자 시각, pre: 아직 입력 시간 전}
function guideTarget(now){
  if(S.beat < 0 || (S.phase === 'output' && S.step === 3)) return {pre:true, j:0, t:S.nextBeat};
  if(S.phase !== 'input') return null;
  for(let j=0; j<4; j++){ const t = S.inputStart + j*BEAT; if(!S.queue[j] && t + S.tut.tol >= now) return {pre:false, j, t}; }
  return null;
}
function guideCycle(){
  const tut = S.tut;
  if(tut.cycles++ > 0 && !tut.cycleHits && ++tut.miss === 2){ tut.tol = 200; guideMsg('판정을 조금 넉넉하게 해 줄게요!', 'beat', 1600); }
  tut.cycleHits = 0;
}
// 안내판에 보일 내용만 정하고, 모양은 RM.ui.guide 가 그림
function updateGuide(now){
  const tut = S.tut, tol = tut.tol, key = keysLabel('right');
  const tg = guideTarget(now);
  const running = S.phase === 'output' && S.step < 3 && S.beat >= 0;
  const cells = [0, 1, 2, 3].map(j => {
    let state = 'idle', label = key;
    if(running){ label = S.queue[j] ? key : '·'; state = j === S.step ? 'run' : S.queue[j] ? 'done' : 'idle'; }
    else if(S.phase === 'input' && !(tg && tg.pre)){
      if(S.queue[j]) state = 'ok'; else if(S.inputStart + j*BEAT + tol < now){ state = 'miss'; label = '✕'; }
    }
    if(tg && tg.j === j) state = Math.abs(tg.t - now) <= tol ? 'now' : 'next';
    return {top:`${j+1}박`, label, state};
  });
  const dt = tg ? tg.t - now : 0;
  const ring = tg && dt > 0 && dt < BEAT ? {index:tg.j, k:dt/BEAT} : null;
  let text, tone = '';
  const m = tut.msg;
  if(m && now - m.at < m.life){ text = m.text; tone = m.tone; }
  else if(tg && Math.abs(dt) <= tol){ text = `지금! ${key}`; tone = 'beat'; }
  else if(S.beat < 0) text = `카운트다운이 끝나면 첫 번쩍임에 ${key}!`;
  else if(tg && tg.pre) text = `준비… 노란 원이 1박 칸에 닿을 때 ${key}`;
  else if(tg) text = `노란 원이 칸에 닿는 순간 ${key}를 누르세요`;
  else if(S.phase === 'input') text = '입력 끝! 곧 움직여요';
  else text = '비피가 움직여요 · 누르지 말고 지켜보세요';
  RM.ui.guide($('tutGuide'), {cells, ring, text, tone});
}

// k번째 커맨드가 입력 시간 k번째 박자에 맞았는지 (앞뒤 grace() ms 이내 — 기본 130, 하드 80)
function addCmd(a, t){
  if(guided()) return guideCmd(a, t);
  const k = S.queue.length;
  const ok = Math.abs(t - (S.inputStart + k*BEAT)) <= grace();
  // 하드 모드: 정박(퍼펙트 판정)이 아니면 입력 실패 — 그 칸은 '대기'로 채워져 그 박자엔 아무것도 안 함
  if(hardOn() && !ok){
    S.queue.push('wait'); S.qok.push(false);
    beep(180, .1, 'square', .05);
    toast('박자가 어긋나 입력 실패!');
    updateHUD(true);
    return;
  }
  S.queue.push(a); S.qok.push(ok);
  beep(ok ? 2093 : 1568, .05, 'sine', .05);
  updateHUD(true);
}

/* ---------- 타이틀 타이밍 연습 ---------- */
const TB = {next:0, last:-9999, n:0, hit:0, tot:0, seq:[]};
const SECRET = ['up','up','down','down','left','right','left','right'];
function ensureAudio(){ try{ ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume && ac.resume(); }catch(e){ ac = null; } }
function titleTick(now){
  if(!TB.next || now - TB.next > 1000) TB.next = now + BEAT;
  while(now >= TB.next){
    TB.last = TB.next; TB.next += BEAT;
    const k = TB.n++ % 4;
    flash(C.in, k === 0);
    [...$('tBeats').children].forEach((d, i) => d.classList.toggle('on', i === k));
    RM.ui.bounce($('tHero'));
    beep(k === 0 ? 1320 : 880, .05, 'square', .04);
  }
}
function practice(a, now){
  ensureAudio();
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const off = Math.min(Math.abs(now - TB.last), Math.abs(TB.next - now));
  const good = off <= GRACE;
  TB.tot++; if(good) TB.hit++;
  const el = RM.ui.keyCap(a, good);
  if(good) beep(2093, .06, 'sine', .06);
  TB.seq = good ? TB.seq.concat(a).slice(-8) : [];
  const lane = $('lane'); lane.appendChild(el);
  if(TB.seq.join() === SECRET.join()){
    TB.seq = [];
    const first = !opts.unlocked;
    opts.unlocked = true; store.set('rm_opts2', opts);
    [...lane.children].forEach(c => c.classList.add('secret'));
    flash(C.beat, true);
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => setTimeout(() => beep(f, .12, 'triangle', .08), i*70));
    $('pstat').innerHTML = '<b class="beat-c">' + (first ? '히든 옵션 해금! 옵션에서 확인해 보세요.' : '히든 옵션은 이미 해금되어 있어요.') + '</b>';
    return;
  }
  while(lane.children.length > 8) lane.firstChild.remove();
  $('pstat').textContent = `정박 ${TB.hit} / ${TB.tot}회 · 허용 오차 ±0.13초`;
}

/* ---------- 옵션 ---------- */
function setKey(a, code){
  const other = ACTS.find(o => o !== a && keys[o].includes(code));
  if(other){
    keys[other] = keys[other].filter(c => c !== code);
    if(!keys[other].length) keys[other] = keys[a].slice();
  }
  keys[a] = [code];
  store.set('rm_keys', keys); renderLegend();
}
function renderKeys(){
  const kb = $('kb'); kb.innerHTML = '';
  ACTS.forEach(a => {
    const l = document.createElement('span'); l.innerHTML = RM.icons.svg(a, 18); l.append(NAME[a]);
    const b = document.createElement('button');
    b.textContent = rebind === a ? '키를 누르세요…' : keysLabel(a);
    if(rebind === a) b.className = 'wait';
    b.onclick = () => { rebind = a; renderKeys(); };
    kb.append(l, b);
  });
}
function pauseGame(){
  if(S && S.running && !S.paused){ S.paused = true; S.pauseAt = performance.now(); }
}
function resumeGame(){
  if(S && S.paused){ S.paused = false; const d = performance.now() - S.pauseAt; S.nextBeat += d; S.beatTime += d; S.startAt += d; S.inputStart += d; if(S.early) S.early.t += d; }
}
function openOpts(){
  pauseGame();
  $('optSound').checked = opts.sound;
  $('hiddenOpt').hidden = !opts.unlocked; $('optRev').checked = opts.reverse;
  // 히든 옵션은 게임(튜토리얼 포함) 중에는 잠금 — 타이틀에서만 변경 가능
  const locked = !!(S && S.running);
  $('optRev').disabled = locked; $('revLock').hidden = !locked;
  $('optRev').closest('label').style.cursor = locked ? 'not-allowed' : '';
  $('toTitle').hidden = !(S && S.running);
  renderKeys(); $('optOv').hidden = false;
}
function closeOpts(){
  rebind = null; $('optOv').hidden = true;
  if($('tutOv').hidden) resumeGame();
}
$('optBtn').onclick = openOpts; $('tOpt').onclick = openOpts; $('closeOpt').onclick = closeOpts;
function setMode(hard){ opts.hard = hard; store.set('rm_opts2', opts); $('modeLbl').textContent = (hard ? '· 하드' : '· 기본') + (opts.reverse && opts.unlocked ? ' · 반전' : ''); }
$('optSound').onchange = e => { opts.sound = e.target.checked; store.set('rm_opts2', opts); };
$('optRev').onchange = e => {
  if(S && S.running){ e.target.checked = opts.reverse; return; } // 게임 중 변경 차단
  opts.reverse = e.target.checked; setMode(opts.hard);
};
setMode(opts.hard);
$('resetKeys').onclick = () => { keys = JSON.parse(JSON.stringify(DEFAULT_KEYS)); store.set('rm_keys', keys); renderKeys(); renderLegend(); };
function start(hard){
  ensureAudio();
  setMode(hard); $('modeOv').hidden = true; newGame(1);
}
const MODE_DESC = {
  normal: ['기본 모드', '처음 하는 분께 추천해요.', [
    '적 머리 위에 앞으로 실행할 커맨드 4개가 보여요. 실행 중인 칸은 빨갛게 표시돼요.',
    '적과 서로를 동시에 공격하면 <b class="beat-c">Parry!</b> — 두 공격 모두 무효가 돼요.',
    '커맨드 4개를 모두 박자에 맞춰 넣으면 <b class="beat-c">퍼펙트!</b> — 체력이 1 회복돼요(최대 3).']],
  hard: ['하드 모드', '적 커맨드가 숨겨지고 패링과 회복을 할 수 없어요.', [
    '적의 커맨드가 보이지 않아요. 바라보는 방향과 움직임으로 다음 수를 예측해야 해요.',
    '적과 서로를 동시에 공격하면 패링 없이 둘 다 맞아요.',
    '허용 오차가 ±0.08초로 더 좁아요. 박자에 정확히 맞추지 못한 커맨드는 실패해서, 그 박자엔 아무것도 안 해요.',
    '퍼펙트 보상이 없어서 체력을 회복할 수 없어요.']]
};
let pick = null;
function selectMode(m){
  pick = m;
  document.querySelectorAll('.mode').forEach(b => b.classList.toggle('sel', b.dataset.m === m));
  const [t, sub, list] = MODE_DESC[m];
  $('modeDesc').innerHTML = `<h3 class="${m === 'hard' ? 'out-c' : 'in-c'}">${t}</h3><p>${sub}</p><ul>${list.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const go = $('mGo'); go.disabled = false; go.textContent = t + '로 시작';
  go.classList.toggle('danger', m === 'hard');
}
function toTitle(){
  if(S){ S.running = false; S = null; }
  ['modeOv','endOv','optOv','tutAskOv','tutOv','tutGoal','tutGuide'].forEach(id => $(id).hidden = true);
  $('titleOv').hidden = false; TB.next = 0;
}
function openModeSel(){
  ['titleOv','tutAskOv','tutGoal','tutGuide'].forEach(id => $(id).hidden = true);
  $('modeOv').hidden = false; if(pick) selectMode(pick);
}
document.querySelectorAll('.mode').forEach(b => b.onclick = () => selectMode(b.dataset.m));
// 처음 한 번만 튜토리얼을 볼지 묻기 (모드 선택 화면의 '튜토리얼' 버튼으로 언제든 다시 볼 수 있음)
$('tStart').onclick = () => {
  if(store.get('rm_tut_seen', false)) return openModeSel();
  $('titleOv').hidden = true; $('tutAskOv').hidden = false; $('askGo').focus();
};
$('askGo').onclick = () => { store.set('rm_tut_seen', true); $('tutAskOv').hidden = true; newTutorial(); };
$('askSkip').onclick = () => { store.set('rm_tut_seen', true); openModeSel(); };
$('mTut').onclick = () => { $('modeOv').hidden = true; newTutorial(); };
$('tutNext').onclick = () => tutFlip(1);
$('tutPrev').onclick = () => tutFlip(-1);
$('mBack').onclick = toTitle;
$('mGo').onclick = () => pick && start(pick === 'hard');
$('toTitle').onclick = toTitle;

/* ---------- HUD ---------- */
const dotsEl = $('dots'), slotsEl = $('slots');
RM.ui.beatDots(dotsEl, 8, 4);
RM.ui.commandSlots(slotsEl, []);
function updateHUD(pop){
  if(!S) return;
  RM.ui.hearts($('hp'), S.player.hp, 3);   // 체력 = 하트 개수
  const ph = $('phase');
  ph.textContent = S.phase === 'input' ? '입력' : S.phase === 'output' ? '실행' : '준비';
  ph.style.color = S.phase === 'input' ? 'var(--in)' : S.phase === 'output' ? 'var(--out)' : 'var(--muted)';
  const b = S.beat < 0 ? -1 : S.beat % 8;
  RM.ui.setBeat(dotsEl, b);
  RM.ui.commandSlots(slotsEl, S.queue, { ok: hardOn() ? [] : S.qok, run: S.phase === 'output' ? S.step : -1, pop });
}
function renderLegend(){
  $('legend').innerHTML = ACTS.map(a => `<span><b>${keysLabel(a).replace(/[<>&]/g,'')}</b> ${NAME[a]}</span>`).join('') +
    '<span><b>Esc</b> 일시정지 · 옵션</span>';
}
function toast(t){ RM.ui.toast($('toast'), t); }
function flash(c, strong){ RM.ui.flash($('flash'), c, strong); }

/* ---------- 그리기: 무엇을 어디에 그릴지만 정하고, 모양은 RM.tiles / RM.sprites / RM.fx 가 그림 ---------- */
const cv = $('cv'), ctx = cv.getContext('2d');
function resize(){
  const r = cv.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resize).observe(cv.parentElement);

const GUIDE_H = 160;   // 따라 하기 안내판(#tutGuide)이 차지하는 위쪽 높이(px)
const beatP = now => Math.min((now - S.beatTime)/BEAT, 1);

// 게임 상태 → 캐릭터 포즈
function poseOf(a, now){
  if(now - a.hitT < 300 && Math.floor((now - a.hitT)/60) % 2 === 0) return 'hit';
  if(a.def && now - S.beatTime < 470) return 'defend';
  if(a.cur === 'attack' && now - S.beatTime < 350) return 'attack';
  return 'idle';
}
function drawActor(a, T, ox, oy, now){
  const ms = now - S.beatTime;
  let x = RM.motion.slide(a.fx, a.x, ms), y = RM.motion.slide(a.fy, a.y, ms);
  const bt = (now - a.bumpT)/120;   // 벽·충돌에 부딪힘
  if(bt >= 0 && bt < 1){ const k = Math.sin(bt*Math.PI)*.18; x += DIRS[a.face][0]*k; y += DIRS[a.face][1]*k; }
  const cx = ox + (x+.5)*T, cy = oy + (y+.5)*T;
  RM.sprites.draw(ctx, { kind: a.isP ? 'player' : a.kind, x: cx, y: cy, size: T, face: a.face,
                         pose: poseOf(a, now), beat: beatP(now), beatIndex: S.beat });
  return [cx, cy];
}

// 적이 바로 다음 박자에 실행할 커맨드 번호 (없으면 -1)
function nextEnemyStep(){
  const rev = revOn();
  const actPhase = rev ? 'input' : 'output', planPhase = rev ? 'output' : 'input';
  if(S.phase === actPhase && S.step < 3) return S.step + 1;
  if(S.phase === planPhase && S.step === 3) return 0;
  return -1;
}

// 적 머리 위: 체력 칸 + 커맨드 창(기본 모드)
function drawEnemyHead(e, cx, cy, T){
  const pw = T*.2, pg = T*.05, ph = Math.max(3, T*.07), py0 = cy - T*.6 - ph;
  for(let i=0; i<e.maxHp; i++){
    const px = cx - (pw*e.maxHp + pg*(e.maxHp-1))/2 + i*(pw + pg);
    ctx.fillStyle = C.stroke; ctx.fillRect(px - 1, py0 - 1, pw + 2, ph + 2);
    ctx.fillStyle = i < e.hp ? C.out : C.chip; ctx.fillRect(px, py0, pw, ph);
  }
  if(hardOn() || !e.plan.length) return;
  const s = Math.max(14, T*.34), g = 2, pad = 3, W = s*4 + g*3 + pad*2;
  const x0 = cx - W/2, y0 = py0 - 3 - s - pad*2;
  ctx.fillStyle = C.deep; ctx.beginPath(); ctx.roundRect(x0, y0, W, s + pad*2, 6); ctx.fill();
  ctx.strokeStyle = C.stroke; ctx.lineWidth = 2; ctx.stroke();
  const eAct = revOn() ? S.phase === 'input' : S.phase === 'output';
  e.plan.forEach((a, i) => {
    const done = eAct && i < S.step, cur = eAct && i === S.step;
    const bx = x0 + pad + i*(s + g), by = y0 + pad;
    ctx.globalAlpha = done ? .3 : 1;
    ctx.fillStyle = C.chip; ctx.beginPath(); ctx.roundRect(bx, by, s, s, 4); ctx.fill();
    if(cur){ ctx.strokeStyle = C.beat; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(bx + 1, by + 1, s - 2, s - 2, 4); ctx.stroke(); }
    RM.icons.draw(ctx, a, bx, by, s);
    ctx.globalAlpha = 1;
  });
}

function render(now){
  requestAnimationFrame(render);
  if(!$('titleOv').hidden) titleTick(now);
  if(S && S.running && !S.paused){
    if(now - S.nextBeat > 1000) S.nextBeat = now;
    while(now >= S.nextBeat && S.running && !S.paused){ onBeat(S.nextBeat); S.nextBeat += BEAT; }
  }
  const w = cv.clientWidth, h = cv.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const gd = guided(), gEl = $('tutGuide');
  if(gEl.hidden === gd) gEl.hidden = !gd;
  if(!S) return;
  if(gd) updateGuide(now);
  const top = gd ? GUIDE_H : 0;   // 따라 하기 안내판 자리
  const T = Math.floor(Math.min((w - 48)/S.W, (h - 48 - top)/S.H));
  const ox = Math.floor((w - T*S.W)/2), oy = top + Math.floor((h - top - T*S.H)/2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  RM.tiles.board(ctx, ox, oy, T*S.W, T*S.H);
  RM.tiles.maze(ctx, S.grid, ox, oy, T);

  // 비트 타일 (캐릭터 밑)
  S.fx.forEach(f => { if(f.t === 'tile') RM.tiles.beat(ctx, ox + f.x*T, oy + f.y*T, T, (now - f.at)/RM.fx.life(f)); });

  // 경고 타일 (기본 모드)
  if(!hardOn()){
    const ns = nextEnemyStep();
    if(ns >= 0) S.enemies.forEach(e => {
      const a = e.plan[ns]; if(!DIRS[a]) return;
      const tx = e.x + DIRS[a][0], ty = e.y + DIRS[a][1];
      if(!isWall(tx, ty)) RM.tiles.warn(ctx, ox + tx*T, oy + ty*T, T);
    });
  }

  // 출구 (튜토리얼 이동·전투 맵에는 없음) · 튜토리얼 목표 칸
  if(S.exit) RM.tiles.exit(ctx, ox + S.exit.x*T, oy + S.exit.y*T, T, { beat: beatP(now), beats: (now - S.beatTime)/BEAT });
  if(S.tut && S.tut.target) RM.tiles.target(ctx, ox + S.tut.target.x*T, oy + S.tut.target.y*T, T, beatP(now));

  // 입력 중 예상 경로
  if(S.phase === 'input' && S.queue.length){
    let x = S.player.x, y = S.player.y, f = S.player.face;
    S.queue.forEach((a, i) => {
      if(DIRS[a]){ f = a; const nx = x + DIRS[a][0], ny = y + DIRS[a][1]; if(!isWall(nx, ny)){ x = nx; y = ny; } }
      if(a === 'attack') RM.tiles.attackHint(ctx, ox + (x+DIRS[f][0])*T, oy + (y+DIRS[f][1])*T, T);
      RM.tiles.pathDot(ctx, ox + (x+.5)*T, oy + (y+.5)*T, T, i+1);
    });
  }

  S.enemies.forEach(e => { const [cx, cy] = drawActor(e, T, ox, oy, now); drawEnemyHead(e, cx, cy, T); });
  drawActor(S.player, T, ox, oy, now);

  // 순간 효과
  S.fx = S.fx.filter(f => now - f.at < RM.fx.life(f));
  S.fx.forEach(f => { if(f.t !== 'tile') RM.fx.draw(ctx, f, (now - f.at)/RM.fx.life(f), ox + f.x*T, oy + f.y*T, T); });

  // 카운트다운 · 시작 · 일시정지
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if(S.startAt && now < S.startAt && S.running){
    const n = Math.ceil((S.startAt - now)/1000), f = 1 - ((S.startAt - now) % 1000)/1000;
    if(n !== S.cdLast && !S.paused){ S.cdLast = n; beep(n === 1 ? 990 : 660, .12, 'triangle', .08); }
    ctx.fillStyle = 'rgba(14,11,22,.6)'; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1 - f*.6;
    ctx.font = `400 ${Math.min(w, h)*.32*(1.15 - f*.15)}px ${RM.font.display}`;
    ctx.fillStyle = C.in; ctx.fillText(n, w/2, h/2);
    ctx.globalAlpha = 1;
    ctx.font = `700 18px ${RM.font.body}`; ctx.fillStyle = C.ink;
    ctx.fillText('곧 입력 시간이 시작돼요 · 첫 박자부터 커맨드를 넣으세요', w/2, h/2 + Math.min(w, h)*.22);
  } else if(S.startAt && now < S.startAt + 500 && S.beat >= 0 && S.beat < 1){
    const k = (now - S.startAt)/500;
    ctx.globalAlpha = 1 - k; ctx.font = `400 ${Math.min(w, h)*.16}px ${RM.font.display}`;
    ctx.fillStyle = C.in; ctx.fillText('시작!', w/2, h/2); ctx.globalAlpha = 1;
  }
  if(S.paused){ ctx.fillStyle = 'rgba(14,11,22,.66)'; ctx.fillRect(0, 0, w, h); }
}

renderLegend();
requestAnimationFrame(render);
})();
