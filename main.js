/* Background: a wireframe landscape under an eclipse. Scrolling flies you
   forward along the road, and the code symbols light up near the cursor. */

/* settings you can tweak */
const BG_COLOR = '#000000';
const READ_DIM = 0.55;   // brightness behind your text after the hero (1 = full)
const TRAVEL = 80;     // how far you fly over the whole page (world units)
const DRIFT = 0.35;   // slow forward drift when idle (0 = still)
const GLYPH_COUNT = 90;     // floating code symbols
const STAR_COUNT = 170;
const PULSE = true;   // scan pulse that sweeps over the terrain
const GLOW = 0.055;   // soft background glow (0 = off)
const GLOW_COLOR = '220, 205, 255';   // r, g, b of the glow (use '255, 255, 255' for pure white)

const cv = document.getElementById('bg');
const ctx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = Math.random;
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* terrain */
const DX = 1.25, DZ = 0.85;          // grid spacing (world units)
const CAM_H = 1.3, NEAR = 0.12;
const MAX_COLS = 53, MAX_ROWS = 30;
const PX = new Float32Array(MAX_ROWS * MAX_COLS);
const PY = new Float32Array(MAX_ROWS * MAX_COLS);
const RD = new Float32Array(MAX_ROWS);

const pathX = Z => Math.sin(Z * 0.07) * 4 + Math.sin(Z * 0.031 + 1) * 3;   // the winding road
function height(X, Z, A) {
    const e = 0.08 + 0.92 * smooth(1.8, 12, Math.abs(X - pathX(Z)));      // calm near the road, rough away from it
    const n = 0.55 * Math.sin(X * 0.31 + Z * 0.17)
        + 0.30 * Math.sin(X * 0.77 - Z * 0.43 + 1.3)
        + 0.15 * Math.sin(X * 1.9 + Z * 0.9 + 4.0);
    return A * e * (0.55 + 0.45 * n);
}

/* sky: stars and floating code symbols */
const TOKENS = ['{', '}', '</>', '=>', '()', '[]', '0', '1', '#', '*', ';', '&&', '//', 'fn', '<>', '::', '01', '0x', '++', '!='];
const GLYPH_PX = [9, 12, 15];
const glyphsByClass = [[], [], []];
for (let i = 0; i < GLYPH_COUNT; i++) {
    const z = 0.35 + rnd() * 0.65;
    glyphsByClass[z < 0.55 ? 0 : z < 0.8 ? 1 : 2].push({
        x: rnd(), y: rnd(), z, tok: TOKENS[(rnd() * TOKENS.length) | 0],
        sp: 0.004 + rnd() * 0.012, ph: rnd() * 6.2832
    });
}
const stars = [];
for (let i = 0; i < STAR_COUNT; i++) stars.push({ x: rnd(), y: rnd() * 0.62, r: 0.5 + rnd() * 0.9, ph: rnd() * 6.2832 });

/* sizing */
let vw = 0, vh = 0, dpr = 1;
function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = innerWidth; vh = innerHeight;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    draw(performance.now());
}
addEventListener('resize', resize);

/* motion state */
let prog = 0, sp = 0, vel = 0, turb = 0, lastY = scrollY;
let mx = 0.5, px = -999, py = -999;
function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    prog = clamp01(scrollY / max);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('pointermove', e => { mx = e.clientX / vw; px = e.clientX; py = e.clientY; }, { passive: true });
document.documentElement.addEventListener('mouseleave', () => { px = py = -999; });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') { px = py = -999; } }, { passive: true });

/* drawing */
function draw(now) {
    const t = now * 0.001;
    const mobile = vw < 760;
    const NC = mobile ? 33 : MAX_COLS, NR = mobile ? 24 : MAX_ROWS;
    const f = vh * 0.5;
    const horizon = vh * (0.60 - 0.05 * sp);
    const dim = (1 - (1 - READ_DIM) * smooth(0.02, 0.14, sp)) * (mobile ? 0.8 : 1);
    const s = sp * TRAVEL + (reduce ? 0 : t * DRIFT);              // camera position along the road
    const A = 2.4 + 1.5 * sp + turb * 1.2;                          // ridge height
    const camX = pathX(s + 2.5) * 0.85 + (mx - 0.5) * 2.5;
    const cxS = vw * 0.5 - (mx - 0.5) * vw * 0.03;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG_COLOR; ctx.fillRect(0, 0, vw, vh);

    /* stars */
    ctx.fillStyle = '#fff';
    for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        ctx.globalAlpha = (0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.5 + st.ph))) * dim;
        ctx.fillRect(st.x * vw, st.y * vh, st.r, st.r);
    }

    /* eclipse */
    const R = Math.min(vw * (mobile ? 0.30 : 0.20), vh * 0.27);
    const ex = cxS, ey = horizon - R * (0.25 + 1.15 * sp);
    const ea = dim * (1 - 0.6 * sp);
    const glow = ctx.createRadialGradient(ex, ey, R * 0.95, ex, ey, R * 3.4);
    glow.addColorStop(0, 'rgba(255,255,255,' + (0.16 * ea) + ')');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = glow; ctx.fillRect(0, 0, vw, vh);

    const rot = reduce ? sp * 1.5 : t * 0.02 + sp * 1.5;            // outer tick ring
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.globalAlpha = 0.22 * ea;
    ctx.beginPath();
    for (let i = 0; i < 72; i++) {
        const a = rot + i * 0.08727, long = i % 6 === 0, r0 = R * 1.14, r1 = R * (long ? 1.24 : 1.19);
        ctx.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0);
        ctx.lineTo(ex + Math.cos(a) * r1, ey + Math.sin(a) * r1);
    }
    ctx.stroke();

    ctx.globalAlpha = 1; ctx.fillStyle = BG_COLOR;                 // the dark disc
    ctx.beginPath(); ctx.arc(ex, ey, R, 0, 6.2832); ctx.fill();

    ctx.setLineDash([2, 9]); ctx.globalAlpha = 0.14 * ea; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(ex, ey, R * 0.86, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);

    const rims = [[14, 0.035], [7, 0.07], [3, 0.18], [1.6, 0.85]];  // glowing rim
    for (let i = 0; i < rims.length; i++) {
        ctx.lineWidth = rims[i][0]; ctx.globalAlpha = rims[i][1] * ea;
        ctx.beginPath(); ctx.arc(ex, ey, R, 0, 6.2832); ctx.stroke();
    }
    const ang = -2.3 + sp * 5 + (reduce ? 0 : Math.sin(t * 0.3) * 0.1);   // diamond ring turns with scroll
    ctx.lineWidth = 12; ctx.globalAlpha = 0.22 * ea;
    ctx.beginPath(); ctx.arc(ex, ey, R, ang - 0.35, ang + 0.35); ctx.stroke();
    ctx.lineWidth = 4; ctx.globalAlpha = 0.9 * ea;
    ctx.beginPath(); ctx.arc(ex, ey, R, ang - 0.3, ang + 0.3); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.globalAlpha = ea;
    ctx.beginPath(); ctx.arc(ex + Math.cos(ang) * R, ey + Math.sin(ang) * R, 3.2, 0, 6.2832); ctx.fill();

    /* floating code symbols (light up near the cursor) */
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const scY = scrollY;
    for (let c = 0; c < 3; c++) {
        ctx.font = GLYPH_PX[c] + 'px ui-monospace, Menlo, Consolas, monospace';
        const list = glyphsByClass[c];
        for (let i = 0; i < list.length; i++) {
            const g = list[i];
            let gy = g.y - (reduce ? 0 : t * g.sp) - scY * g.z * 0.00035;
            gy -= Math.floor(gy);
            const X = g.x * vw + (reduce ? 0 : Math.sin(t * 0.4 + g.ph) * 8 * g.z), Y = gy * vh;
            let a = (0.07 + 0.13 * g.z) * (0.6 + 0.4 * Math.sin(t * 1.3 + g.ph)) * dim;
            if (px > -900) {
                const dx = X - px, dy = Y - py, q = 1 - Math.sqrt(dx * dx + dy * dy) / 150;
                if (q > 0) a += 0.75 * q * q;
            }
            ctx.globalAlpha = a > 1 ? 1 : a;
            ctx.fillText(g.tok, X, Y);
        }
    }

    /* terrain: project the grid (it is locked to the world, so it slides past as you scroll) */
    const baseX = Math.round(camX / DX), farD = DZ * NR, r0 = Math.floor(s / DZ) + 1;
    for (let r = 0; r < NR; r++) {
        const Z = (r0 + r) * DZ, d = Z - s;
        RD[r] = d;
        if (d < NEAR) continue;
        const k = f / d, o = r * NC;
        for (let c = 0; c < NC; c++) {
            const X = (baseX + c - (NC >> 1)) * DX;
            PX[o + c] = cxS + (X - camX) * k;
            PY[o + c] = horizon + (CAM_H - height(X, Z, A)) * k;
        }
    }

    /* paint far to near: each ridge hides what is behind it */
    const dp = (PULSE && !reduce) ? (t * 4.5) % (farD + 4) : -99;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff';
    for (let r = NR - 1; r >= 0; r--) {
        const d = RD[r];
        if (d < NEAR) continue;
        const o = r * NC;
        const fade = Math.pow(clamp01(1 - d / farD), 1.4);
        const pb = Math.exp(-((d - dp) * (d - dp)) / 2.42);
        const aRow = clamp01((0.55 + 0.7 * pb) * fade) * dim;
        const aCol = clamp01((0.26 + 0.3 * pb) * fade) * dim;
        const lw = 0.6 + 1.2 * clamp01(1 - d / 12);

        ctx.globalAlpha = 1; ctx.fillStyle = BG_COLOR;
        ctx.beginPath(); ctx.moveTo(PX[o], PY[o]);
        for (let c = 1; c < NC; c++) ctx.lineTo(PX[o + c], PY[o + c]);
        ctx.lineTo(PX[o + NC - 1], vh + 4); ctx.lineTo(PX[o], vh + 4); ctx.closePath(); ctx.fill();

        ctx.globalAlpha = aRow; ctx.lineWidth = lw;
        ctx.beginPath(); ctx.moveTo(PX[o], PY[o]);
        for (let c = 1; c < NC; c++) ctx.lineTo(PX[o + c], PY[o + c]);
        ctx.stroke();

        if (r > 0 && RD[r - 1] >= NEAR) {
            ctx.globalAlpha = aCol; ctx.lineWidth = lw * 0.8;
            ctx.beginPath();
            for (let c = 0; c < NC; c++) { ctx.moveTo(PX[o + c], PY[o + c]); ctx.lineTo(PX[o - NC + c], PY[o - NC + c]); }
            ctx.stroke();
        }
    }

    /* soft glow: haze along the horizon plus a faint wash over the page */
    if (GLOW > 0) {
        const breathe = reduce ? 1 : 0.9 + 0.1 * Math.sin(t * 0.6);
        const haze = ctx.createRadialGradient(cxS, horizon, 0, cxS, horizon, Math.max(vw * 0.55, vh * 0.6));
        haze.addColorStop(0, 'rgba(' + GLOW_COLOR + ',' + (GLOW * 1.5 * breathe) + ')');
        haze.addColorStop(1, 'rgba(' + GLOW_COLOR + ',0)');
        const wash = ctx.createRadialGradient(vw / 2, vh * 0.42, 0, vw / 2, vh * 0.42, Math.hypot(vw, vh) * 0.55);
        wash.addColorStop(0, 'rgba(' + GLOW_COLOR + ',' + (GLOW * 0.7 * breathe) + ')');
        wash.addColorStop(1, 'rgba(' + GLOW_COLOR + ',0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
        ctx.fillStyle = haze; ctx.fillRect(0, 0, vw, vh);
        ctx.fillStyle = wash; ctx.fillRect(0, 0, vw, vh);
        ctx.globalCompositeOperation = 'source-over';
    }

    /* vignette keeps the edges dark and your text readable */
    const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.45, vw / 2, vh / 2, Math.hypot(vw, vh) * 0.55);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.globalAlpha = 1; ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
}

/* loop */
function frame(now) {
    const dy = scrollY - lastY; lastY = scrollY;
    vel += (dy - vel) * 0.18;
    turb += (Math.min(1, Math.abs(vel) * 0.02) - turb) * 0.1;      // fast scrolling shakes the terrain
    sp += (prog - sp) * 0.08;                                       // the flight eases toward the scroll position
    draw(now);
    requestAnimationFrame(frame);
}
onScroll(); sp = prog; resize();
if (reduce) { addEventListener('scroll', () => { sp = prog; draw(performance.now()); }, { passive: true }); }
else requestAnimationFrame(frame);


// called by the links in the mobile menu
function closeMobileNav() {
    const btn = document.getElementById('hamburger');
    const mobileNav = document.getElementById('mobileNav');
    mobileNav.classList.remove('open');
    mobileNav.setAttribute('aria-hidden', 'true');
    btn.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
}

// scroll progress bar
(function () {
    const bar = document.getElementById('scrollProgress');

    function updateProgress() {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        bar.style.width = pct + '%';
    }

    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
})();

// little dots that appear while scrolling
(function () {
    let lastScrollTop = 0;
    let ticking = false;

    function spawnDomParticle() {
        const el = document.createElement('div');
        el.className = 'dom-particle';
        el.style.left = Math.random() * window.innerWidth + 'px';
        el.style.top = (window.innerHeight * 0.5) + 'px';
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 1800);
    }

    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const st = window.scrollY;
            if (Math.abs(st - lastScrollTop) > 5) spawnDomParticle();
            lastScrollTop = st;
            ticking = false;
        });
    }, { passive: true });
})();

// light that follows the mouse inside cards
document.querySelectorAll('.glass-card, .project-card').forEach(card => {
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mouse-x', x + '%');
        card.style.setProperty('--mouse-y', y + '%');
    });
});

// fade things in as they scroll into view
(function () {
    let scrollingUpward = false;
    let lastScrollY = window.scrollY;

    window.addEventListener('scroll', () => {
        const currentY = window.scrollY;
        scrollingUpward = currentY < lastScrollY;
        lastScrollY = currentY;
    }, { passive: true });

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;

            const el = entry.target;
            // start from above or below with transitions off, then animate in
            el.style.transition = 'none';
            el.classList.toggle('up', scrollingUpward);
            void el.offsetWidth;
            el.style.transition = '';
            el.classList.add('active');
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
})();

// typing effect in the hero
(function () {
    const words = ['Aazib Khan', 'a Frontend Developer'];
    const el = document.getElementById('typing-text');
    let wordIndex = 0;
    let charIndex = 0;
    let deleting = false;

    function typeEffect() {
        const word = words[wordIndex];

        if (!deleting) {
            // Typing forward
            charIndex++;
            el.textContent = word.substring(0, charIndex);

            if (charIndex === word.length) {
                // Done typing — pause, then start deleting
                deleting = true;
                setTimeout(typeEffect, 1500);
                return;
            }
            setTimeout(typeEffect, 120);
        } else {
            // Deleting
            charIndex--;
            el.textContent = word.substring(0, charIndex);

            if (charIndex === 0) {
                // Done deleting — move to next word
                deleting = false;
                wordIndex = (wordIndex + 1) % words.length;
                setTimeout(typeEffect, 300);
                return;
            }
            setTimeout(typeEffect, 80);
        }
    }

    typeEffect();
})();

// mobile menu button
(function () {
    const btn = document.getElementById('hamburger');
    const mobileNav = document.getElementById('mobileNav');

    btn.addEventListener('click', () => {
        const isOpen = mobileNav.classList.toggle('open');
        mobileNav.setAttribute('aria-hidden', String(!isOpen));
        btn.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', String(isOpen));
        document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    // close the menu with Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && mobileNav.classList.contains('open')) {
            closeMobileNav();
        }
    });

    // close it if the window is widened to desktop size while it's open
    matchMedia('(min-width: 769px)').addEventListener('change', (e) => {
        if (e.matches) closeMobileNav();
    });
})();