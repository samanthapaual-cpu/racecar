const W = 15, H = 24, S = 24, CW = W * S, CH = H * S;       // 15 x 24 cells, 24px each
const cv = document.getElementById('c'), ctx = cv.getContext('2d'), wrap = document.getElementById('wrap');
cv.width = CW * 2; cv.height = CH * 2; ctx.scale(2, 2);        // sharp on phone screens
const COLORS = ['#e5412d', '#f5a623', '#2bb673', '#9b59d0', '#ff5fa2', '#22b8cf'];
let state = 'ready', carX, targetX, enemies, score, tick, frac = 0, last, prev = 0, overAt = 0, shake = 0, scroll = 0;
let best = 0, btnDir = 0, keyDir = 0;
let audioCtx;
try { best = +localStorage.getItem('race-car-best') || 0; } catch (e) {}

function tone(frequency, duration, type = 'sine', volume = 0.04, delay = 0){
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now); osc.stop(now + duration + 0.02);
  } catch (e) {}
}

function hud(){ document.getElementById('score').textContent = score; document.getElementById('best').textContent = best; }
function setup(){ carX = targetX = (W - 3) / 2; enemies = []; score = 0; tick = 0; frac = 0; scroll = 0; hud(); }
function start(){ setup(); state = 'play'; last = performance.now(); tone(880, .08, 'sine', .025); }
function clampX(x){ return Math.max(0, Math.min(W - 3, x)); }

function crash(){
  state = 'over'; overAt = performance.now(); shake = 14;
  tone(130, .35, 'sawtooth', .07); tone(80, .45, 'square', .04, .08);
  if (score > best){ best = score; try { localStorage.setItem('race-car-best', best); } catch (e) {} }
  hud();
  try { navigator.vibrate && navigator.vibrate(200); } catch (e) {}
}

function step(){
  tick++;
  const every = Math.max(5, 12 - Math.floor(score / 10));      // more traffic as your score grows
  if (tick % every === 0) enemies.push({x: Math.floor(Math.random() * (W - 2)), y: -2, c: COLORS[Math.floor(Math.random() * COLORS.length)]});
  enemies.forEach(e => e.y++);
  const n = enemies.length;
  enemies = enemies.filter(e => e.y < H);
  score += n - enemies.length;                                  // +1 per car passed
  if (score > 0 && n - enemies.length > 0){
    tone(880, .08, 'square', .03);
    tone(1175, .12, 'square', .035, .06);
  }
  for (const e of enemies){
    if (e.y + 1 >= H - 2 && e.y <= H - 1 && e.x < carX + 2.8 && e.x + 2.8 > carX){ crash(); return; }
  }
}

function rr(x, y, w, h, r){
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Top-down car, front at the top. flip = true makes it face down the road.
function car(px, py, color, player, flip){
  const w = 3 * S, h = 2 * S;
  ctx.save(); ctx.translate(px, py);
  if (flip){ ctx.translate(0, h); ctx.scale(1, -1); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(5, 6, w - 6, h - 2, 11); ctx.fill();            // shadow
  ctx.fillStyle = '#12151a';                                                           // wheels
  [[0, 6], [w - 8, 6], [0, h - 18], [w - 8, h - 18]].forEach(([x, y]) => { rr(x, y, 8, 13, 3); ctx.fill(); });
  rr(5, 1, w - 10, h - 2, 12); ctx.fillStyle = color; ctx.fill();                      // body
  const g = ctx.createLinearGradient(5, 0, w - 5, 0);
  g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(.5, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(0,0,0,.38)');
  rr(5, 1, w - 10, h - 2, 12); ctx.fillStyle = g; ctx.fill();                          // rounded shading
  if (player){ ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(w / 2 - 3, 2, 6, h - 10); }  // racing stripe
  ctx.fillStyle = '#17233a'; rr(w * .25, h * .33, w * .5, h * .36, 7); ctx.fill();    // glass
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.beginPath(); ctx.moveTo(w * .3, h * .36); ctx.lineTo(w * .48, h * .36); ctx.lineTo(w * .36, h * .66); ctx.lineTo(w * .29, h * .66); ctx.fill();
  ctx.fillStyle = '#fff6c4'; rr(9, 2, 11, 5, 2); ctx.fill(); rr(w - 20, 2, 11, 5, 2); ctx.fill();   // headlights
  if (player){ ctx.fillStyle = '#12151a'; rr(8, h - 9, w - 16, 6, 2); ctx.fill(); }  // spoiler
  ctx.fillStyle = '#ff2a2a'; rr(9, h - 6, 11, 4, 2); ctx.fill(); rr(w - 20, h - 6, 11, 4, 2); ctx.fill(); // taillights
  ctx.restore();
}

function draw(){
  ctx.save();
  if (shake > 0){ ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake -= .8; }
  ctx.fillStyle = '#343a44'; ctx.fillRect(0, 0, CW, CH);                               // asphalt
  const off = (scroll * S) % (2 * S);
  for (let y = -2 * S + off; y < CH; y += 2 * S){
    ctx.fillStyle = '#f0f0f0'; ctx.fillRect(0, y, 7, S); ctx.fillRect(CW - 7, y, 7, S);          // curbs
    ctx.fillStyle = '#d63a2c'; ctx.fillRect(0, y + S, 7, S); ctx.fillRect(CW - 7, y + S, 7, S);
    ctx.fillStyle = 'rgba(255,255,255,.75)';                                                      // lane dashes
    ctx.fillRect(5 * S - 2, y, 4, S * 1.2); ctx.fillRect(10 * S - 2, y, 4, S * 1.2);
  }
  const px = carX * S, py = (H - 2) * S;
  const beam = ctx.createLinearGradient(0, py, 0, py - 150);
  beam.addColorStop(0, 'rgba(255,240,170,.28)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = beam; ctx.beginPath();
  ctx.moveTo(px + 8, py + 2); ctx.lineTo(px + 3 * S - 8, py + 2); ctx.lineTo(px + 3 * S + 20, py - 150); ctx.lineTo(px - 20, py - 150); ctx.fill();
  enemies.forEach(e => car(e.x * S, (e.y + frac) * S, e.c, false, true));
  car(px, py, '#2f7bff', true, false);
  ctx.restore();

  if (state !== 'play'){
    ctx.fillStyle = 'rgba(8,10,14,.62)'; ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    if (state === 'ready'){
      ctx.font = '800 44px system-ui, sans-serif'; ctx.fillText('RACE CAR', CW / 2, 220);
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('Drag your finger to steer', CW / 2, 270);
      ctx.fillText('or use the arrow keys', CW / 2, 296);
      ctx.fillStyle = '#ffd34d'; ctx.font = '700 22px system-ui, sans-serif'; ctx.fillText('Tap to start', CW / 2, 360);
    } else {
      ctx.font = '800 46px system-ui, sans-serif'; ctx.fillText('CRASH!', CW / 2, 220);
      ctx.font = '700 24px system-ui, sans-serif'; ctx.fillText('Score ' + score, CW / 2, 268);
      ctx.font = '600 16px system-ui, sans-serif'; ctx.fillText('Best ' + best, CW / 2, 298);
      ctx.fillStyle = '#ffd34d'; ctx.font = '700 22px system-ui, sans-serif'; ctx.fillText('Tap to retry', CW / 2, 360);
    }
  }
}

function loop(t){
  const dt = Math.min(50, t - prev); prev = t;
  if (state === 'play'){
    targetX = clampX(targetX + (btnDir || keyDir) * dt * 0.013);                       // hold to steer
    const delay = Math.max(40, 90 - score * 2);                                         // faster with score
    if (t - last >= delay){ last = t; step(); hud(); }
    frac = state === 'play' ? Math.min(1, (t - last) / delay) : 0;
    scroll = tick + frac;
  }
  carX += (targetX - carX) * Math.min(1, dt * 0.02);                                    // smooth steering
  draw();
  requestAnimationFrame(loop);
}

function tryStart(){
  if (state === 'ready' || (state === 'over' && performance.now() - overAt > 500)) start();
}

// Touch / mouse: press the road and drag to steer
let dragging = false;
function dragTo(e){
  const r = cv.getBoundingClientRect();
  targetX = clampX((e.clientX - r.left) / r.width * W - 1.5);
}
cv.addEventListener('pointerdown', e => { tryStart(); dragging = true; cv.setPointerCapture(e.pointerId); if (state === 'play') dragTo(e); });
cv.addEventListener('pointermove', e => { if (dragging && state === 'play') dragTo(e); });
['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, () => { dragging = false; }));

// Keyboard
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a'){ keyDir = -1; e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd'){ keyDir = 1; e.preventDefault(); }
  else if (k === ' ' || k === 'enter' || k === 'r'){ tryStart(); e.preventDefault(); }
  if (keyDir) tryStart();
});
document.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if ((k === 'arrowleft' || k === 'a') && keyDir < 0) keyDir = 0;
  if ((k === 'arrowright' || k === 'd') && keyDir > 0) keyDir = 0;
});

// On-screen buttons: hold to steer
function hold(id, d){
  const b = document.getElementById(id);
  const on = e => { e.preventDefault(); tryStart(); btnDir = d; b.classList.add('on'); };
  const off = () => { if (btnDir === d) btnDir = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, off));
}
hold('left', -1); hold('right', 1);

function fit(){
  const k = Math.min(wrap.clientWidth / CW, wrap.clientHeight / CH);
  cv.style.width = CW * k + 'px'; cv.style.height = CH * k + 'px';
}
addEventListener('resize', fit); addEventListener('orientationchange', fit);

setup(); fit();
requestAnimationFrame(loop);
