/* ============================================================
   ROCK PAPER SCISSORS — game.js
   Full game logic: AI, modes, stats, achievements, storage
   ============================================================ */

'use strict';

// ── Constants ───────────────────────────────────────────────
const CHOICES = ['rock', 'paper', 'scissors'];
const EMOJI   = { rock: '🪨', paper: '📄', scissors: '✂️' };
const BEATS   = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const MODE_TARGETS = { bo3: 2, bo5: 3, bo10: 6 };

const ACHIEVEMENTS = [
  { id: 'first',   icon: '⭐', name: 'First blood',    desc: 'Win your first game',      check: g => g.pScore >= 1 },
  { id: 'streak3', icon: '🔥', name: 'On fire',         desc: 'Win 3 in a row',           check: g => g.maxStreak >= 3 },
  { id: 'streak5', icon: '🌋', name: 'Unstoppable',     desc: 'Win 5 in a row',           check: g => g.maxStreak >= 5 },
  { id: 'play10',  icon: '🎮', name: 'Veteran',         desc: 'Play 10 games',            check: g => g.total >= 10 },
  { id: 'play25',  icon: '🏅', name: 'Dedicated',       desc: 'Play 25 games',            check: g => g.total >= 25 },
  { id: 'play50',  icon: '💎', name: 'Obsessed',        desc: 'Play 50 games',            check: g => g.total >= 50 },
  { id: 'draw5',   icon: '🤝', name: 'Peacekeeper',     desc: 'Draw 5 times',             check: g => g.draws >= 5 },
  { id: 'hard1',   icon: '🧠', name: 'Brainiac',        desc: 'Beat the hard AI',         check: g => g.hardWin },
  { id: 'bo5win',  icon: '🏆', name: 'Champion',        desc: 'Win a Best-of-5',          check: g => g.bo5win },
  { id: 'allMoves',icon: '🎯', name: 'Versatile',       desc: 'Use all 3 moves',          check: g => CHOICES.every(c => g.playerMoves[c] > 0) },
  { id: 'win10',   icon: '👑', name: 'Dominant',        desc: 'Win 10 total games',       check: g => g.pScore >= 10 },
  { id: 'comeback',icon: '🦅', name: 'Comeback king',   desc: 'Win after losing 3 in row',check: g => g.comeback },
];

// ── Game State ──────────────────────────────────────────────
let G = {
  mode: 'classic', diff: 'easy',
  pScore: 0, cScore: 0, draws: 0, total: 0,
  streak: 0, maxStreak: 0, loseStreak: 0,
  history: [],
  playerMoves: { rock: 0, paper: 0, scissors: 0 },
  ach: {},
  bo5win: false, hardWin: false, comeback: false,
  muted: false, theme: 'dark', paused: false,
};

// ── DOM refs ────────────────────────────────────────────────
const $ = id => document.getElementById(id);

// ── AI Logic ────────────────────────────────────────────────
function cpuChoice() {
  const rand = Math.random();

  if (G.diff === 'easy') {
    return CHOICES[Math.floor(rand * 3)];
  }

  if (G.diff === 'medium') {
    if (rand < 0.3) return CHOICES[Math.floor(Math.random() * 3)];
    return predictAndCounter();
  }

  // Hard: always predict + counter
  if (rand < 0.1) return CHOICES[Math.floor(Math.random() * 3)]; // small randomness
  return predictAndCounter();
}

function predictAndCounter() {
  const total = Object.values(G.playerMoves).reduce((a, b) => a + b, 0) || 1;
  // Find most-used player move and counter it
  let best = 'rock', bestCount = 0;
  for (const c of CHOICES) {
    if (G.playerMoves[c] > bestCount) { bestCount = G.playerMoves[c]; best = c; }
  }
  // Return the move that beats `best`
  return CHOICES.find(c => BEATS[c] === best) || CHOICES[Math.floor(Math.random() * 3)];
}

// ── Game Result ─────────────────────────────────────────────
function getResult(player, cpu) {
  if (player === cpu) return 'draw';
  return BEATS[player] === cpu ? 'win' : 'lose';
}

// ── Play Round ──────────────────────────────────────────────
function play(choice) {
  if (G.paused) { showToast('Game is paused!', '#f5a623'); return; }

  playSound('click');

  G.playerMoves[choice]++;
  G.total++;

  const cpu    = cpuChoice();
  const result = getResult(choice, cpu);

  // Animate emojis
  const pe = $('playerEmoji'), ce = $('cpuEmoji');
  pe.classList.remove('pop'); ce.classList.remove('pop');
  void pe.offsetWidth; // reflow
  pe.textContent = EMOJI[choice];
  ce.textContent = EMOJI[cpu];
  pe.classList.add('pop'); ce.classList.add('pop');
  $('playerName').textContent = choice.charAt(0).toUpperCase() + choice.slice(1);
  $('cpuName').textContent    = cpu.charAt(0).toUpperCase() + cpu.slice(1);

  // Update scores + streak
  const rt = $('resultText');
  if (result === 'win') {
    G.pScore++;
    G.streak++;
    G.maxStreak = Math.max(G.maxStreak, G.streak);
    if (G.loseStreak >= 3) G.comeback = true;
    G.loseStreak = 0;
    if (G.diff === 'hard') G.hardWin = true;

    rt.textContent  = 'You win!';
    rt.className    = 'result-text win';
    playSound('win');

    if (G.streak >= 3) launchConfetti();
    showToast(G.streak >= 3 ? `🔥 ${G.streak} in a row!` : 'You win! 🎉', '#2ecc71');
    bumpScore('playerScore');
  } else if (result === 'lose') {
    G.cScore++;
    G.loseStreak++;
    G.streak = 0;

    rt.textContent = 'You lose!';
    rt.className   = 'result-text lose';
    playSound('lose');
    showToast('AI wins this round 🤖', '#e74c3c');
    bumpScore('cpuScore');
  } else {
    G.draws++;
    G.streak = 0;
    G.loseStreak = 0;

    rt.textContent = 'Draw!';
    rt.className   = 'result-text draw';
    playSound('draw');
    showToast("It's a draw! 🤝", '#f5a623');
  }

  // Record history
  G.history.unshift({ n: G.total, p: choice, c: cpu, r: result });
  if (G.history.length > 50) G.history.pop();

  updateUI();
  checkBestOf(result);
  checkAchievements();
  saveState();
}

// ── Score bump animation ─────────────────────────────────────
function bumpScore(id) {
  const el = $(id);
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
  setTimeout(() => el.classList.remove('bump'), 300);
}

// ── Best-of Series Check ─────────────────────────────────────
function checkBestOf(result) {
  const need = MODE_TARGETS[G.mode];
  if (!need) return;

  if (G.pScore >= need) {
    if (G.mode === 'bo5') G.bo5win = true;
    launchConfetti();
    showToast(`🏆 You won the ${G.mode.toUpperCase().replace('BO','Best-of-')} series!`, '#6c63ff');
    setTimeout(() => resetSeriesScores(), 2800);
  } else if (G.cScore >= need) {
    showToast(`AI won the series. Try again!`, '#e74c3c');
    setTimeout(() => resetSeriesScores(), 2800);
  }
}

function resetSeriesScores() {
  G.pScore = 0; G.cScore = 0; G.draws = 0;
  updateUI();
}

// ── UI Update ────────────────────────────────────────────────
function updateUI() {
  $('playerScore').textContent = G.pScore;
  $('cpuScore').textContent    = G.cScore;
  $('streakLabel').textContent = G.streak;
  $('drawLabel').textContent   = G.draws;
  $('totalLabel').textContent  = G.total;
  $('streakBar').textContent   = G.streak >= 3 ? `🔥 ${G.streak} win streak!`
                                : G.streak === 2 ? '🔥 2 in a row!' : '';

  // Best-of pips
  const row  = $('ringRow');
  const need = MODE_TARGETS[G.mode];
  if (need) {
    row.style.display = 'block';
    let html = '<div class="ring-mini">';
    for (let i = 0; i < need * 2 - 1; i++) {
      if (i < G.pScore)  html += '<div class="pip p" title="Your win"></div>';
      else if (i < G.pScore + G.cScore) html += '<div class="pip c" title="AI win"></div>';
      else html += '<div class="pip empty"></div>';
    }
    html += '</div>';
    row.innerHTML = html;
  } else {
    row.style.display = 'none';
  }

  updateHistory();
  updateStats();
}

function updateHistory() {
  const hl = $('historyList');
  if (!G.history.length) {
    hl.innerHTML = '<div class="empty-state">No games yet — make your first move!</div>';
    return;
  }
  hl.innerHTML = G.history.slice(0, 25).map(h => `
    <div class="history-item">
      <span class="hi-num">#${h.n}</span>
      <div class="hi-choices">${EMOJI[h.p]}<span class="hi-vs">vs</span>${EMOJI[h.c]}</div>
      <span class="hi-result ${h.r === 'win' ? 'W' : h.r === 'lose' ? 'L' : 'D'}">
        ${h.r === 'win' ? 'WIN' : h.r === 'lose' ? 'LOSE' : 'DRAW'}
      </span>
      <span class="hi-detail">${h.p} vs ${h.c}</span>
    </div>`).join('');
}

function updateStats() {
  const t  = G.total || 1;
  const wp = Math.round(G.pScore  / t * 100);
  const lp = Math.round(G.cScore  / t * 100);
  const dp = Math.round(G.draws   / t * 100);

  $('sWin').textContent    = wp + '%';
  $('sLose').textContent   = lp + '%';
  $('sDraw').textContent   = dp + '%';
  $('sStreak').textContent = G.maxStreak;

  const pmTotal = G.playerMoves.rock + G.playerMoves.paper + G.playerMoves.scissors || 1;
  const COLORS  = { rock: '#e74c3c', paper: '#2ecc71', scissors: '#6c63ff' };

  $('pickStats').innerHTML = CHOICES.map(c => {
    const pct = Math.round(G.playerMoves[c] / pmTotal * 100);
    return `<div class="stat-bar-row">
      <span class="stat-bar-emoji">${EMOJI[c]}</span>
      <div class="stat-bar-track">
        <div class="stat-bar-fill" style="width:${pct}%;background:${COLORS[c]}"></div>
      </div>
      <span class="stat-bar-pct">${pct}%</span>
    </div>`;
  }).join('');
}

// ── Achievements ─────────────────────────────────────────────
function checkAchievements() {
  let newUnlock = false;
  for (const a of ACHIEVEMENTS) {
    if (!G.ach[a.id] && a.check(G)) {
      G.ach[a.id] = true;
      newUnlock   = true;
      showToast(`🏅 Achievement unlocked: ${a.name}`, '#6c63ff');
    }
  }
  renderAchievements();
  if (newUnlock) saveState();
}

function renderAchievements() {
  $('achGrid').innerHTML = ACHIEVEMENTS.map(a => `
    <div class="ach-card ${G.ach[a.id] ? 'unlocked' : ''}">
      <div class="ach-icon">${a.icon}</div>
      <div class="ach-name">${a.name}</div>
      <div class="ach-desc">${a.desc}</div>
    </div>`).join('');
}

// ── Sound Effects (Web Audio API) ────────────────────────────
function playSound(type) {
  if (G.muted) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o   = ctx.createOscillator();
    const gn  = ctx.createGain();
    o.connect(gn); gn.connect(ctx.destination);

    const now = ctx.currentTime;
    gn.gain.setValueAtTime(0.001, now);

    if (type === 'win') {
      o.type = 'sine'; o.frequency.value = 523;
      gn.gain.linearRampToValueAtTime(0.28, now + .05);
      gn.gain.exponentialRampToValueAtTime(0.001, now + .45);
    } else if (type === 'lose') {
      o.type = 'sawtooth'; o.frequency.value = 180;
      gn.gain.linearRampToValueAtTime(0.18, now + .05);
      gn.gain.exponentialRampToValueAtTime(0.001, now + .5);
    } else if (type === 'draw') {
      o.type = 'triangle'; o.frequency.value = 350;
      gn.gain.linearRampToValueAtTime(0.15, now + .04);
      gn.gain.exponentialRampToValueAtTime(0.001, now + .3);
    } else { // click
      o.type = 'sine'; o.frequency.value = 660;
      gn.gain.linearRampToValueAtTime(0.12, now + .02);
      gn.gain.exponentialRampToValueAtTime(0.001, now + .12);
    }
    o.start(now); o.stop(now + .55);
  } catch(e) {}
}

// ── Confetti ─────────────────────────────────────────────────
function launchConfetti() {
  const canvas = $('confetti');
  const ctx    = canvas.getContext('2d');
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;

  const particles = Array.from({ length: 100 }, () => ({
    x:    Math.random() * canvas.width,
    y:    -10,
    vx:   (Math.random() - .5) * 5,
    vy:   Math.random() * 5 + 2,
    color:`hsl(${Math.random() * 360},75%,60%)`,
    size: Math.random() * 9 + 4,
    rot:  Math.random() * 360,
    rv:   (Math.random() - .5) * 12,
  }));

  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += .06; p.rot += p.rv;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
    frame++;
    if (frame < 130) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  tick();
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(msg, color = '#2ecc71') {
  const t = $('toast');
  t.textContent     = msg;
  t.style.background = color;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2400);
}

// ── Mode & Difficulty Setters ────────────────────────────────
function setMode(btn) {
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  G.mode = btn.dataset.mode;
  resetSeriesScores();
  updateUI();
}

function setDiff(btn) {
  document.querySelectorAll('[data-diff]').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  G.diff = btn.dataset.diff;
  $('diffLabel').textContent = btn.textContent.trim();
}

// ── Tab Switching ────────────────────────────────────────────
function showTab(name, btn) {
  ['history', 'stats', 'achievements'].forEach(t => {
    const el = $('tab-' + t);
    if (el) el.style.display = (t === name) ? '' : 'none';
  });
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });
  btn.classList.add('active');
  btn.setAttribute('aria-selected', 'true');
  if (name === 'achievements') renderAchievements();
  if (name === 'stats')        updateStats();
}

// ── Controls ─────────────────────────────────────────────────
$('muteBtn').addEventListener('click', function () {
  G.muted = !G.muted;
  this.querySelector('i').className = G.muted ? 'ti ti-volume-off' : 'ti ti-volume';
  this.classList.toggle('active', G.muted);
  showToast(G.muted ? 'Sound muted 🔇' : 'Sound on 🔊', '#6c63ff');
});

$('themeBtn').addEventListener('click', function () {
  G.theme = G.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', G.theme);
  this.querySelector('i').className = G.theme === 'dark' ? 'ti ti-moon' : 'ti ti-sun';
  showToast(G.theme === 'dark' ? '🌙 Dark mode' : '☀️ Light mode', '#6c63ff');
  saveState();
});

$('pauseBtn').addEventListener('click', function () {
  G.paused = !G.paused;
  this.querySelector('i').className = G.paused ? 'ti ti-player-play' : 'ti ti-player-pause';
  this.classList.toggle('active', G.paused);
  showToast(G.paused ? '⏸ Game paused' : '▶ Game resumed', '#f5a623');
});

$('resetBtn').addEventListener('click', function () {
  if (!confirm('Reset all stats and history?')) return;

  G.pScore = 0; G.cScore = 0; G.draws = 0; G.total = 0;
  G.streak = 0; G.maxStreak = 0; G.loseStreak = 0;
  G.history = [];
  G.playerMoves = { rock: 0, paper: 0, scissors: 0 };
  G.ach = {}; G.bo5win = false; G.hardWin = false; G.comeback = false;

  $('playerEmoji').textContent = '🤔'; $('playerName').textContent = '—';
  $('cpuEmoji').textContent    = '🤖'; $('cpuName').textContent    = '—';
  $('resultText').textContent  = '?'; $('resultText').className    = 'result-text';

  updateUI(); renderAchievements();
  showToast('Game reset! Fresh start 🔄', '#6c63ff');
  saveState();
});

// ── Keyboard Shortcuts ────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
  const map = { r: 'rock', p: 'paper', s: 'scissors' };
  const choice = map[e.key.toLowerCase()];
  if (choice) play(choice);
});

// ── LocalStorage Persistence ──────────────────────────────────
function saveState() {
  try {
    localStorage.setItem('rps_v2', JSON.stringify({
      pScore: G.pScore, cScore: G.cScore, draws: G.draws, total: G.total,
      maxStreak: G.maxStreak, playerMoves: G.playerMoves,
      ach: G.ach, history: G.history.slice(0, 25),
      bo5win: G.bo5win, hardWin: G.hardWin, comeback: G.comeback,
      theme: G.theme, muted: G.muted,
    }));
  } catch(e) {}
}

function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem('rps_v2') || '{}');
    if (s.total) {
      Object.assign(G, s);
      // Restore theme
      document.documentElement.setAttribute('data-theme', G.theme || 'dark');
      $('themeBtn').querySelector('i').className = (G.theme === 'light') ? 'ti ti-sun' : 'ti ti-moon';
      // Restore mute
      if (G.muted) {
        $('muteBtn').querySelector('i').className = 'ti ti-volume-off';
        $('muteBtn').classList.add('active');
      }
      updateUI();
      renderAchievements();
    }
  } catch(e) {}
}

// ── Init ──────────────────────────────────────────────────────
renderAchievements();
loadState();
