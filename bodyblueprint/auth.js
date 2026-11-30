/* BodyBlueprint — client-side demo authentication.
   Accounts live in localStorage (password stored as a salted PBKDF2-SHA256 hash). Fine for a college demo;
   a real product would verify passwords and manage sessions on a server (see README). */
'use strict';
const $ = (s) => document.querySelector(s);
const USERS_KEY = 'bb.users', SESSION_KEY = 'bb.session', LOCK_KEY = 'bb.lock';
const PBKDF2_ITER = 150000, MAX_TRIES = 5, LOCK_MS = 30000;

const store = { // localStorage can throw when blocked — never crash the page
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  remove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
};
const users = () => { try { return JSON.parse(store.get(USERS_KEY)) || {}; } catch (e) { return {}; } };

// Only skip the login form when the stored session really belongs to an account (or guest)
(function () {
  const s = store.get(SESSION_KEY);
  if (!s) return;
  if (s === 'guest' || users()[s.toLowerCase()]) location.replace('index.html');
  else store.remove(SESSION_KEY);
})();



const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const hasSubtle = () => !!(window.crypto && crypto.subtle);
function newSalt() {
  const a = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
  else for (let i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
  return hex(a);
}
/* algo: 'pbkdf2' (current) · 'sha256' (accounts created by the first version) · 'djb2' (weak fallback when
   crypto.subtle is unavailable, e.g. plain http://) */
async function hashPw(pw, salt, algo) {
  const enc = new TextEncoder();
  if (algo === 'pbkdf2') {
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: PBKDF2_ITER }, key, 256));
  }
  if (algo === 'sha256') return hex(await crypto.subtle.digest('SHA-256', enc.encode(salt + pw)));
  let h = 5381; for (const c of salt + pw) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return 'x' + h.toString(16);
}
const bestAlgo = () => (hasSubtle() ? 'pbkdf2' : 'djb2');
// constant-time-ish string compare
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

/* simple brute-force throttle (client-side deterrent only) */
const lockInfo = () => { try { return JSON.parse(store.get(LOCK_KEY)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
function lockedFor() { return Math.max(0, Math.ceil((lockInfo().until - Date.now()) / 1000)); }
function noteFailure() { const l = lockInfo(); l.n += 1; if (l.n >= MAX_TRIES) { l.until = Date.now() + LOCK_MS; l.n = 0; } store.set(LOCK_KEY, JSON.stringify(l)); }
const clearFailures = () => store.remove(LOCK_KEY);

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 2400);
}
function fail(msg) {
  $('#err').textContent = msg;
  const c = $('#loginCard'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
}
function enter(name) {
  if (!store.set(SESSION_KEY, name)) return fail('Your browser is blocking storage, so sign-in cannot be saved.');
  $('#loginCard').classList.add('leaving');
  toast('Access granted — welcome, ' + name);
  setTimeout(() => location.replace('index.html'), 750);
}

/* tabs */
function setMode(m) {
  mode = m; $('#err').textContent = '';
  $('#tabLogin').classList.toggle('active', m === 'login');
  $('#tabSignup').classList.toggle('active', m === 'signup');
  $('#tabInd').style.transform = m === 'login' ? 'translateX(0)' : 'translateX(100%)';
  $('#confirmRow').hidden = $('#strength').hidden = m === 'login';
  $('#pass2').required = m === 'signup';
  $('#submitBtn').textContent = m === 'login' ? 'Log in' : 'Create account';
  $('#pass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
  $('#pass').dispatchEvent(new Event('input'));
}
$('#tabLogin').onclick = () => setMode('login');
$('#tabSignup').onclick = () => setMode('signup');
$('#showPw').onclick = () => { const p = $('#pass'); p.type = p.type === 'password' ? 'text' : 'password'; };

/* password strength meter */
$('#pass').addEventListener('input', () => {
  const v = $('#pass').value;
  const score = (v.length >= 6) + (v.length >= 10) + /[A-Z]/.test(v) + /\d/.test(v) + /[^A-Za-z0-9]/.test(v);
  const bar = $('#strength i');
  bar.style.width = score * 20 + '%';
  bar.style.background = score <= 2 ? '#ff4d6d' : score <= 3 ? '#ffc23d' : '#2dffa0';
});

/* submit */
$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#user').value.trim(), pw = $('#pass').value, db = users(), key = name.toLowerCase();
  const wait = lockedFor();
  if (wait) return fail(`Too many failed attempts. Try again in ${wait}s.`);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return fail('Username: 3–20 letters, numbers or _');
  if (key === 'guest') return fail('“guest” is reserved — choose another username.');
  if (pw.length < 6) return fail('Password must be at least 6 characters.');
  try {
    if (mode === 'signup') {
      if (db[key]) return fail('That username is already taken.');
      if (pw !== $('#pass2').value) return fail('Passwords do not match.');
      const salt = newSalt(), algo = bestAlgo();
      db[key] = { name, salt, algo, hash: await hashPw(pw, salt, algo) };
      if (!store.set(USERS_KEY, JSON.stringify(db))) return fail('Could not save the account (storage blocked or full).');
      clearFailures();
      enter(name);
    } else {
      const u = db[key], algo = u && (u.algo || 'sha256');
      if (!u || (algo !== 'djb2' && !hasSubtle()) || !same(u.hash, await hashPw(pw, u.salt, algo))) { noteFailure(); return fail('Invalid username or password.'); }
      if (algo !== 'pbkdf2' && hasSubtle()) { // silently upgrade older hashes
        u.salt = newSalt(); u.algo = 'pbkdf2'; u.hash = await hashPw(pw, u.salt, 'pbkdf2'); store.set(USERS_KEY, JSON.stringify(db));
      }
      clearFailures();
      enter(u.name);
    }
  } catch (err) {
    fail('Something went wrong while signing in. Please try again.');
  }
});
$('#guestBtn').onclick = () => enter('guest');

/* ---- visuals: particle network + cursor ---- */
const bg = $('#bgfx'), ctx = bg.getContext('2d');
let nodes = [], mouse = { x: -999, y: -999 };
function init() {
  bg.width = innerWidth; bg.height = innerHeight;
  nodes = Array.from({ length: Math.min(70, Math.floor(innerWidth / 18)) }, () => ({
    x: Math.random() * bg.width, y: Math.random() * bg.height, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4 }));
}
init(); addEventListener('resize', init);
(function loop() {
  ctx.clearRect(0, 0, bg.width, bg.height);
  nodes.forEach((a, i) => {
    a.x += a.vx; a.y += a.vy;
    if (a.x < 0 || a.x > bg.width) a.vx *= -1;
    if (a.y < 0 || a.y > bg.height) a.vy *= -1;
    ctx.fillStyle = 'rgba(0,240,255,.7)'; ctx.fillRect(a.x, a.y, 2, 2);
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 110) { ctx.strokeStyle = `rgba(120,160,255,${.16 * (1 - d / 110)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
    if (dm < 160) { ctx.strokeStyle = `rgba(168,85,255,${.5 * (1 - dm / 160)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
  });
  requestAnimationFrame(loop);
})();
const dot = $('#cursorDot'), ring = $('#cursorRing'); let rx = 0, ry = 0;
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  dot.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  ring.classList.toggle('big', !!e.target.closest('button,input'));
});
(function trail() { rx += (mouse.x - rx) * .15; ry += (mouse.y - ry) * .15; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(trail); })();
// 3D tilt on the login card
const card = $('#loginCard');
card.addEventListener('mousemove', (e) => {
  const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  card.style.setProperty('--mx', x * 100 + '%'); card.style.setProperty('--my', y * 100 + '%');
  card.style.transform = `perspective(900px) rotateX(${(.5 - y) * 6}deg) rotateY(${(x - .5) * 8}deg)`;
});
card.addEventListener('mouseleave', () => (card.style.transform = ''));
document.addEventListener('click', (e) => {
  const b = e.target.closest('.btn'); if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'ripple'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px';
  b.appendChild(s); setTimeout(() => s.remove(), 650);
});