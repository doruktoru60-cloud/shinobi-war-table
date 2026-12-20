// Shinobi Savaş Masası — Bespoke Spell, Hero Power & Combat Choreography VFX Engine
// Warm antique war-table aesthetic: sumi-e ink, mineral pigments, brass gold, vermilion wax.
import { sound } from './sound.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function centerOf(rect) {
  if (!rect) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function makeEl(tag, className = '', styles = {}) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  Object.assign(el.style, styles);
  return el;
}

function makeSvg(w, h, innerHtml, className = '', styles = {}) {
  const wrap = makeEl('div', `vfx-node ${className}`.trim(), {
    position: 'fixed',
    width: `${w}px`,
    height: `${h}px`,
    pointerEvents: 'none',
    transformOrigin: 'center center',
    ...styles,
  });
  wrap.innerHTML = `<svg xmlns="${SVG_NS}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" overflow="visible">${innerHtml}</svg>`;
  return wrap;
}

function placeCentered(el, x, y, w, h) {
  el.style.left = `${Math.round(x - w / 2)}px`;
  el.style.top = `${Math.round(y - h / 2)}px`;
  return el;
}

function runAnim(el, keyframes, options) {
  if (!el || typeof el.animate !== 'function') {
    return sleep(options?.duration || 300);
  }
  const anim = el.animate(keyframes, { fill: 'forwards', ...options });
  return anim.finished.catch(() => {});
}

function triggerBoardShake(heavy = false, speed = 2) {
  const stage = document.querySelector('.battle-stage');
  if (!stage) return;
  stage.classList.remove('is-shaking', 'is-shaking--heavy');
  void stage.offsetWidth;
  stage.classList.add(heavy ? 'is-shaking--heavy' : 'is-shaking');
  setTimeout(() => {
    stage.classList.remove('is-shaking', 'is-shaking--heavy');
  }, Math.round((heavy ? 480 : 340) * speed));
}

function spawnParticles(stageEl, x, y, count, opts = {}) {
  const {
    colors = ['#dcc082', '#cf3d2d', '#f2e8d4'],
    minDist = 28,
    maxDist = 88,
    minSize = 5,
    maxSize = 11,
    duration = 520,
    shape = 'circle', // 'circle' | 'shard' | 'ember'
    gravity = 0,
  } = opts;

  const nodes = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const dist = minDist + Math.random() * (maxDist - minDist);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist + gravity;
    const size = minSize + Math.random() * (maxSize - minSize);
    const color = colors[i % colors.length];
    const p = makeEl('div', 'vfx-particle', {
      position: 'fixed',
      left: `${Math.round(x - size / 2)}px`,
      top: `${Math.round(y - size / 2)}px`,
      width: `${size}px`,
      height: shape === 'shard' ? `${size * 1.5}px` : `${size}px`,
      borderRadius: shape === 'shard' ? '2px' : '50%',
      background: color,
      boxShadow: shape === 'ember' ? `0 0 8px ${color}` : '0 1px 3px rgba(0,0,0,0.55)',
      pointerEvents: 'none',
    });
    stageEl.appendChild(p);
    nodes.push(p);
    const rot = (Math.random() - 0.5) * 320;
    runAnim(
      p,
      [
        { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 0.95 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.25) rotate(${rot}deg)`, opacity: 0 },
      ],
      { duration: duration + Math.random() * 160, easing: 'cubic-bezier(0.16, 0.85, 0.3, 1)' }
    ).then(() => p.remove());
  }
  return nodes;
}

function spawnRing(stageEl, x, y, color, maxScale = 2.6, duration = 480, borderWidth = 3) {
  const size = 64;
  const ring = makeEl('div', 'vfx-fx-ring', {
    position: 'fixed',
    left: `${Math.round(x - size / 2)}px`,
    top: `${Math.round(y - size / 2)}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '50%',
    border: `${borderWidth}px solid ${color}`,
    pointerEvents: 'none',
    boxSizing: 'border-box',
  });
  stageEl.appendChild(ring);
  runAnim(
    ring,
    [
      { transform: 'scale(0.25)', opacity: 0.95 },
      { transform: `scale(${maxScale})`, opacity: 0 },
    ],
    { duration, easing: 'cubic-bezier(0.15, 0.85, 0.35, 1)' }
  ).then(() => ring.remove());
  return ring;
}

function spawnInkPuff(stageEl, x, y, duration = 520, tint = '#ece2cf') {
  const w = 110;
  const h = 110;
  const puff = makeSvg(
    w,
    h,
    `<g opacity="0.92">
      <circle cx="55" cy="55" r="24" fill="${tint}" stroke="#4b3c2d" stroke-width="2.5"/>
      <circle cx="36" cy="48" r="17" fill="${tint}" stroke="#4b3c2d" stroke-width="2"/>
      <circle cx="74" cy="49" r="18" fill="${tint}" stroke="#4b3c2d" stroke-width="2"/>
      <circle cx="44" cy="70" r="16" fill="${tint}" stroke="#4b3c2d" stroke-width="2"/>
      <circle cx="67" cy="69" r="15" fill="${tint}" stroke="#4b3c2d" stroke-width="2"/>
      <circle cx="55" cy="36" r="15" fill="${tint}"/>
    </g>`,
    'vfx-smoke-puff'
  );
  placeCentered(puff, x, y, w, h);
  stageEl.appendChild(puff);
  return runAnim(
    puff,
    [
      { transform: 'scale(0.35) rotate(-8deg)', opacity: 0.95 },
      { transform: 'scale(1.12) rotate(5deg)', opacity: 0.85, offset: 0.45 },
      { transform: 'scale(1.45) rotate(14deg)', opacity: 0 },
    ],
    { duration, easing: 'ease-out' }
  ).then(() => puff.remove());
}

function getLaneCenter(casterSide, enemy = true) {
  const side = enemy ? (casterSide === 'player' ? 'ai' : 'player') : casterSide;
  const lane = document.querySelector(`.battle-lane--${side}`);
  if (lane) return centerOf(lane.getBoundingClientRect());
  return {
    x: window.innerWidth * 0.45,
    y: side === 'ai' ? window.innerHeight * 0.34 : window.innerHeight * 0.62,
  };
}

function getHeroCenter(side) {
  const el = document.querySelector(`.hero-medallion[data-side="${side}"]`);
  if (el) return centerOf(el.getBoundingClientRect());
  return {
    x: window.innerWidth * 0.32,
    y: side === 'ai' ? 60 : window.innerHeight - 90,
  };
}

function getTargetsOrFallback(targetRects, casterSide, defaultEnemy = true) {
  if (Array.isArray(targetRects) && targetRects.length > 0) {
    return targetRects.map(centerOf);
  }
  return [getLaneCenter(casterSide, defaultEnemy)];
}

// =========================================================================
// ALL 22 UNIQUE SPELL VFX HANDLERS
// =========================================================================

export const SPELL_VFX_HANDLERS = {
  // 1. Çakra Parşömeni (0-cost Coin)
  async token_coin(stageEl, casterSide, sourceRect, _targetRects, speed = 2) {
    sound.seal();
    const pos = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const w = 140;
    const h = 110;
    const scroll = makeSvg(
      w,
      h,
      `<rect x="18" y="24" width="104" height="62" rx="6" fill="#f0e4cc" stroke="#8a6830" stroke-width="3"/>
       <rect x="10" y="18" width="12" height="74" rx="4" fill="#5e441c" stroke="#dcc082" stroke-width="2"/>
       <rect x="118" y="18" width="12" height="74" rx="4" fill="#5e441c" stroke="#dcc082" stroke-width="2"/>
       <circle cx="70" cy="55" r="22" fill="none" stroke="#2b6594" stroke-width="3" stroke-dasharray="6 3"/>
       <circle cx="70" cy="55" r="14" fill="#2b6594" opacity="0.22"/>
       <path d="M56 55 L84 55 M70 41 L70 69" stroke="#2b6594" stroke-width="3.5" stroke-linecap="round"/>`,
      'vfx-spell-coin'
    );
    placeCentered(scroll, pos.x, pos.y - 24, w, h);
    stageEl.appendChild(scroll);
    spawnRing(stageEl, pos.x, pos.y - 24, '#5594c2', 2.2, 520 * speed, 3);
    spawnParticles(stageEl, pos.x, pos.y - 24, 12, {
      colors: ['#5594c2', '#dcc082', '#f2e8d4'],
      duration: 500 * speed,
    });
    await runAnim(
      scroll,
      [
        { transform: 'scaleX(0.2) scaleY(0.8) translateY(16px)', opacity: 0 },
        { transform: 'scaleX(1.06) scaleY(1.02) translateY(-10px)', opacity: 1, offset: 0.35 },
        { transform: 'scaleX(1) scaleY(1) translateY(-22px)', opacity: 1, offset: 0.72 },
        { transform: 'scaleX(1.1) scaleY(0.92) translateY(-38px)', opacity: 0 },
      ],
      { duration: 640 * speed, easing: 'ease-out' }
    );
    scroll.remove();
  },

  // 2. Gölge Klonu Jutsusu (Summon 3 Shadow Clones)
  async konoha_kage_bunshin(stageEl, casterSide, _sourceRect, _targetRects, speed = 2) {
    sound.wind();
    const lane = getLaneCenter(casterSide, false);
    const seal = makeSvg(
      96,
      96,
      `<circle cx="48" cy="48" r="40" fill="rgba(46,92,62,0.22)" stroke="#dcc082" stroke-width="3"/>
       <path d="M34 26 L34 70 M62 26 L62 70 M24 48 L72 48" stroke="#f2e8d4" stroke-width="5" stroke-linecap="round"/>`,
      'vfx-kage-seal'
    );
    placeCentered(seal, lane.x, lane.y - 16, 96, 96);
    stageEl.appendChild(seal);
    runAnim(
      seal,
      [
        { transform: 'scale(0.4)', opacity: 0 },
        { transform: 'scale(1.1)', opacity: 1, offset: 0.35 },
        { transform: 'scale(1.4)', opacity: 0 },
      ],
      { duration: 420 * speed }
    ).then(() => seal.remove());

    const offsets = [-115, 0, 115];
    const jobs = offsets.map((dx, i) =>
      sleep(i * 110 * speed).then(() => {
        sound.playWoodThud();
        spawnParticles(stageEl, lane.x + dx, lane.y, 8, {
          colors: ['#f2e8d4', '#c5b293', '#2e5c3e'],
          duration: 420 * speed,
        });
        return spawnInkPuff(stageEl, lane.x + dx, lane.y, 480 * speed);
      })
    );
    await Promise.all(jobs);
  },

  // 3. Rasengan (Spiraling Azure Wind Sphere Launch + Impact Burst)
  async konoha_rasengan(stageEl, casterSide, sourceRect, targetRects, speed = 2) {
    sound.wind();
    const start = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const end = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const size = 78;
    const orb = makeSvg(
      size,
      size,
      `<defs>
         <radialGradient id="rasGrad">
           <stop offset="0%" stop-color="#f6fbff"/>
           <stop offset="45%" stop-color="#6db2df"/>
           <stop offset="85%" stop-color="#265b88"/>
           <stop offset="100%" stop-color="#173a58" stop-opacity="0"/>
         </radialGradient>
       </defs>
       <circle cx="39" cy="39" r="34" fill="url(#rasGrad)"/>
       <path d="M39 10 A29 29 0 0 1 68 39 M64 46 A24 24 0 0 1 28 60 M16 44 A22 22 0 0 1 42 18" fill="none" stroke="#f2f8fc" stroke-width="3.2" stroke-linecap="round"/>
       <path d="M22 24 A24 24 0 0 1 58 26 M55 56 A20 20 0 0 1 22 48" fill="none" stroke="#b5dff7" stroke-width="2.2" stroke-linecap="round"/>`,
      'vfx-rasengan-orb'
    );
    placeCentered(orb, start.x, start.y, size, size);
    stageEl.appendChild(orb);

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    await runAnim(
      orb,
      [
        { transform: 'translate(0, 0) scale(0.45) rotate(0deg)', opacity: 0.85 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 24}px) scale(1.08) rotate(380deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(1.25) rotate(720deg)`, opacity: 1, offset: 0.85 },
        { transform: `translate(${dx}px, ${dy}px) scale(1.9) rotate(960deg)`, opacity: 0 },
      ],
      { duration: 540 * speed, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)' }
    );
    orb.remove();
    sound.playBladeClash();
    triggerBoardShake(false, speed);
    spawnRing(stageEl, end.x, end.y, '#6db2df', 2.8, 420 * speed, 4);
    spawnRing(stageEl, end.x, end.y, '#f2e8d4', 2.0, 320 * speed, 2);
    spawnParticles(stageEl, end.x, end.y, 16, {
      colors: ['#f2f8fc', '#6db2df', '#2b6594', '#dcc082'],
      maxDist: 105,
      duration: 460 * speed,
    });
  },

  // 4. Katon: Ateş Topu Jutsusu (Sweeping Vermilion Fireball AoE + Embers)
  async konoha_fireball(stageEl, casterSide, sourceRect, targetRects, speed = 2) {
    sound.fire();
    const start = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const lane = getLaneCenter(casterSide, true);
    const targets = getTargetsOrFallback(targetRects, casterSide, true);

    const size = 128;
    const fireball = makeSvg(
      size,
      size,
      `<defs>
         <radialGradient id="katonG">
           <stop offset="0%" stop-color="#fff4cc"/>
           <stop offset="38%" stop-color="#e87a24"/>
           <stop offset="72%" stop-color="#b82c1a"/>
           <stop offset="100%" stop-color="#5a1109" stop-opacity="0"/>
         </radialGradient>
       </defs>
       <circle cx="64" cy="64" r="56" fill="url(#katonG)"/>
       <path d="M64 12 C84 26 98 46 92 72 C86 94 42 98 34 72 C28 48 44 26 64 12 Z" fill="#d9451e" opacity="0.65"/>
       <path d="M64 26 C76 38 82 54 76 70 C70 82 50 82 46 68 C42 52 52 38 64 26 Z" fill="#f6c758" opacity="0.85"/>`,
      'vfx-fx-fireball'
    );
    placeCentered(fireball, start.x, start.y, size, size);
    stageEl.appendChild(fireball);

    const dx = lane.x - start.x;
    const dy = lane.y - start.y;
    await runAnim(
      fireball,
      [
        { transform: 'translate(0, 0) scale(0.35)', opacity: 0.7 },
        { transform: `translate(${dx}px, ${dy}px) scale(1.25)`, opacity: 1, offset: 0.65 },
        { transform: `translate(${dx}px, ${dy}px) scale(2.4)`, opacity: 0 },
      ],
      { duration: 560 * speed, easing: 'cubic-bezier(0.2, 0.75, 0.3, 1)' }
    );
    fireball.remove();
    triggerBoardShake(true, speed);

    // Flame wash across every hit enemy target
    targets.forEach((pt) => {
      spawnRing(stageEl, pt.x, pt.y, '#d9451e', 2.4, 440 * speed, 4);
      spawnParticles(stageEl, pt.x, pt.y, 12, {
        colors: ['#fff2ba', '#e87a24', '#b82c1a', '#4a120a'],
        shape: 'ember',
        gravity: -28,
        maxDist: 92,
        duration: 540 * speed,
      });
    });
  },

  // 5. Kum Tabutu (Sand Coffin — Coiling Golden Sand Tendrils)
  async suna_sand_coffin(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.sand();
    const target = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const size = 148;
    const coffin = makeSvg(
      size,
      size,
      `<g fill="none" stroke-linecap="round">
         <path d="M18 118 C12 66 44 26 74 22 C110 18 134 58 124 104" stroke="#c89038" stroke-width="11" opacity="0.88"/>
         <path d="M132 114 C138 64 106 24 74 28 C38 32 18 72 28 110" stroke="#9d6620" stroke-width="8" opacity="0.9"/>
         <ellipse cx="74" cy="74" rx="44" ry="52" stroke="#e5c176" stroke-width="3.5" stroke-dasharray="14 8"/>
       </g>`,
      'vfx-fx-sand-coffin'
    );
    placeCentered(coffin, target.x, target.y, size, size);
    stageEl.appendChild(coffin);

    await runAnim(
      coffin,
      [
        { transform: 'scale(1.55) rotate(-35deg)', opacity: 0 },
        { transform: 'scale(1.0) rotate(12deg)', opacity: 1, offset: 0.48 },
        { transform: 'scale(0.68) rotate(30deg)', opacity: 1, offset: 0.78 },
        { transform: 'scale(0.4) rotate(45deg)', opacity: 0 },
      ],
      { duration: 600 * speed, easing: 'cubic-bezier(0.3, 0.1, 0.25, 1)' }
    );
    coffin.remove();
    triggerBoardShake(false, speed);
    spawnRing(stageEl, target.x, target.y, '#c89038', 2.2, 380 * speed, 4);
    spawnParticles(stageEl, target.x, target.y, 16, {
      colors: ['#e5c176', '#b57a2e', '#7a4c16'],
      duration: 480 * speed,
    });
  },

  // 6. Kukla İpleri (Puppet Threads — Descending Chakra Strings + Brass Crest)
  async suna_puppet_threads(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.seal();
    const target = getTargetsOrFallback(targetRects, casterSide, false)[0];
    const w = 130;
    const h = 190;
    const threads = makeSvg(
      w,
      h,
      `<g stroke="#68a2c8" stroke-width="2" opacity="0.88">
         <line x1="28" y1="0" x2="54" y2="115"/>
         <line x1="52" y1="0" x2="64" y2="108"/>
         <line x1="78" y1="0" x2="72" y2="108"/>
         <line x1="102" y1="0" x2="82" y2="115"/>
       </g>
       <rect x="44" y="6" width="42" height="9" rx="3" fill="#6b4420" stroke="#dcc082" stroke-width="1.5"/>
       <polygon points="65,92 84,116 65,140 46,116" fill="rgba(181,122,46,0.34)" stroke="#e5c176" stroke-width="3"/>`,
      'vfx-fx-puppet-threads'
    );
    placeCentered(threads, target.x, target.y - 36, w, h);
    stageEl.appendChild(threads);
    spawnRing(stageEl, target.x, target.y, '#dcc082', 2.1, 460 * speed, 3);
    await runAnim(
      threads,
      [
        { transform: 'translateY(-38px) scaleY(0.4)', opacity: 0 },
        { transform: 'translateY(0) scaleY(1)', opacity: 1, offset: 0.42 },
        { transform: 'translateY(0) scaleY(1)', opacity: 1, offset: 0.78 },
        { transform: 'translateY(-14px) scaleY(0.85)', opacity: 0 },
      ],
      { duration: 600 * speed, easing: 'ease-out' }
    );
    threads.remove();
  },

  // 7. Rüzgâr Tırpanı (Wind Scythe — 3 Sweeping Crescent Blades across Enemy Lane)
  async suna_wind_scythe(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.wind();
    const lane = getLaneCenter(casterSide, true);
    const targets = getTargetsOrFallback(targetRects, casterSide, true);
    const slashes = [-26, 4, 30].map((dy, idx) =>
      sleep(idx * 95 * speed).then(() => {
        if (idx === 1) sound.slash();
        const blade = makeSvg(
          260,
          90,
          `<path d="M12 68 Q130 4 248 44 Q134 26 22 76 Z" fill="#e6ebd8" stroke="#6d8a68" stroke-width="2.5"/>
           <path d="M26 72 Q132 18 238 48" fill="none" stroke="#f7f4e8" stroke-width="3" opacity="0.8"/>`,
          'vfx-fx-wind-scythe'
        );
        placeCentered(blade, lane.x - 120, lane.y + dy, 260, 90);
        stageEl.appendChild(blade);
        return runAnim(
          blade,
          [
            { transform: 'translateX(-80px) rotate(-14deg) scaleX(0.6)', opacity: 0 },
            { transform: 'translateX(120px) rotate(-6deg) scaleX(1.15)', opacity: 1, offset: 0.45 },
            { transform: 'translateX(280px) rotate(4deg) scaleX(0.8)', opacity: 0 },
          ],
          { duration: 380 * speed, easing: 'cubic-bezier(0.2, 0.85, 0.3, 1)' }
        ).then(() => blade.remove());
      })
    );
    await Promise.all(slashes);
    targets.forEach((pt) => {
      spawnParticles(stageEl, pt.x, pt.y, 8, {
        colors: ['#e6ebd8', '#c89038', '#8aa384'],
        duration: 400 * speed,
      });
    });
  },

  // 8. Kum Mezar (Sand Burial — DESTRUCTIVE! Vortex -> Pyramid Implosion -> Golden Armor Streams)
  async suna_sand_burial(stageEl, casterSide, sourceRect, targetRects, speed = 2) {
    sound.sand();
    const target = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const caster = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);

    // Phase 1: Towering golden sand vortex
    const vortex = makeSvg(
      170,
      190,
      `<ellipse cx="85" cy="155" rx="64" ry="18" fill="rgba(181,122,46,0.45)" stroke="#e5c176" stroke-width="2.5"/>
       <path d="M30 152 Q62 110 42 54 Q85 88 128 50 Q108 106 140 152 Z" fill="rgba(205,150,62,0.58)" stroke="#9d6620" stroke-width="3"/>
       <path d="M48 134 C66 122 104 122 122 134 M54 102 C70 92 100 92 116 102 M60 72 C74 64 96 64 110 72" fill="none" stroke="#f5dca2" stroke-width="3"/>`,
      'vfx-sand-vortex'
    );
    placeCentered(vortex, target.x, target.y - 12, 170, 190);
    stageEl.appendChild(vortex);

    await runAnim(
      vortex,
      [
        { transform: 'scaleY(0.2) scaleX(0.7)', opacity: 0 },
        { transform: 'scaleY(1.1) scaleX(1.05)', opacity: 1, offset: 0.55 },
        { transform: 'scaleY(0.85) scaleX(1.18)', opacity: 0.9 },
      ],
      { duration: 380 * speed, easing: 'ease-out' }
    );

    // Phase 2: Crushing pyramidal sand tomb implosion
    sound.earth();
    triggerBoardShake(true, speed);
    const pyramid = makeSvg(
      166,
      166,
      `<polygon points="83,16 152,144 14,144" fill="#b57a2e" stroke="#f5dca2" stroke-width="3.5"/>
       <polygon points="83,16 152,144 83,144" fill="#824f16" opacity="0.65"/>
       <path d="M83 16 L66 84 L96 104 L76 144" fill="none" stroke="#2a1608" stroke-width="3.5"/>`,
      'vfx-sand-pyramid'
    );
    placeCentered(pyramid, target.x, target.y - 8, 166, 166);
    stageEl.appendChild(pyramid);
    vortex.remove();

    spawnRing(stageEl, target.x, target.y, '#e5c176', 3.1, 480 * speed, 5);
    spawnParticles(stageEl, target.x, target.y, 22, {
      colors: ['#f5dca2', '#cf943a', '#7a4c16', '#3a220c'],
      shape: 'shard',
      maxDist: 120,
      duration: 560 * speed,
    });

    await runAnim(
      pyramid,
      [
        { transform: 'scale(1.35)', opacity: 0.95 },
        { transform: 'scale(0.88)', opacity: 1, offset: 0.35 },
        { transform: 'scale(0.22)', opacity: 0 },
      ],
      { duration: 420 * speed, easing: 'cubic-bezier(0.5, 0, 0.85, 0.25)' }
    );
    pyramid.remove();

    // Phase 3: Golden sand streams arcing back to caster Hero for +2 Zırh
    const streamJobs = [-18, 0, 18].map((offset, idx) =>
      sleep(idx * 65 * speed).then(() => {
        const mote = makeEl('div', 'vfx-sand-stream', {
          position: 'fixed',
          left: `${Math.round(target.x - 10)}px`,
          top: `${Math.round(target.y - 10)}px`,
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, #fff3c4 0%, #cf943a 60%, transparent 100%)',
          pointerEvents: 'none',
        });
        stageEl.appendChild(mote);
        const dx = caster.x - target.x;
        const dy = caster.y - target.y;
        return runAnim(
          mote,
          [
            { transform: 'translate(0, 0) scale(1)', opacity: 0.95 },
            { transform: `translate(${dx * 0.5 + offset * 2}px, ${dy * 0.5 - 30}px) scale(1.25)`, opacity: 1, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0 },
          ],
          { duration: 420 * speed, easing: 'ease-in-out' }
        ).then(() => mote.remove());
      })
    );
    await Promise.all(streamJobs);
    spawnRing(stageEl, caster.x, caster.y, '#e5c176', 2.0, 360 * speed, 3);
  },

  // 9. Gizli Sis (Hidden Mist — Rolling Silver-Indigo Sumi-e Fog Bank)
  async kiri_hidden_mist(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.water();
    const target = getTargetsOrFallback(targetRects, casterSide, false)[0];
    const w = 190;
    const h = 130;
    const mist = makeSvg(
      w,
      h,
      `<g opacity="0.88">
         <ellipse cx="64" cy="76" rx="52" ry="26" fill="#bccbd4"/>
         <ellipse cx="122" cy="70" rx="54" ry="28" fill="#9fb5c2"/>
         <ellipse cx="94" cy="54" rx="48" ry="24" fill="#d9e4ea"/>
         <path d="M22 92 Q68 82 110 92 T174 88" fill="none" stroke="#395c70" stroke-width="3" stroke-linecap="round"/>
       </g>`,
      'vfx-fx-hidden-mist'
    );
    placeCentered(mist, target.x, target.y, w, h);
    stageEl.appendChild(mist);
    spawnRing(stageEl, target.x, target.y, '#7fa4b8', 2.1, 520 * speed, 3);
    await runAnim(
      mist,
      [
        { transform: 'translateX(-28px) scale(0.75)', opacity: 0 },
        { transform: 'translateX(0) scale(1.08)', opacity: 0.92, offset: 0.45 },
        { transform: 'translateX(28px) scale(1.22)', opacity: 0 },
      ],
      { duration: 640 * speed, easing: 'ease-in-out' }
    );
    mist.remove();
  },

  // 10. Su Ejderhası (Water Dragon — Serpentine Hokusai Wave Dragon + Frost Seal)
  async kiri_water_dragon(stageEl, casterSide, sourceRect, targetRects, speed = 2) {
    sound.water();
    const start = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const end = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
    const w = 160;
    const h = 84;
    const dragon = makeSvg(
      w,
      h,
      `<path d="M8 48 Q42 18 76 44 T144 38" fill="none" stroke="#255a78" stroke-width="18" stroke-linecap="round"/>
       <path d="M12 48 Q46 22 80 44 T146 38" fill="none" stroke="#7ab3d1" stroke-width="8" stroke-linecap="round"/>
       <path d="M128 24 L156 38 L128 54 L138 38 Z" fill="#e6f2f8" stroke="#1b435a" stroke-width="2.5"/>
       <circle cx="136" cy="34" r="3" fill="#182b38"/>`,
      'vfx-fx-water-dragon'
    );
    placeCentered(dragon, start.x, start.y, w, h);
    stageEl.appendChild(dragon);

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    await runAnim(
      dragon,
      [
        { transform: `translate(0, 0) rotate(${angle}deg) scale(0.5)`, opacity: 0.7 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 26}px) rotate(${angle}deg) scale(1.12)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${angle}deg) scale(1.22)`, opacity: 0 },
      ],
      { duration: 560 * speed, easing: 'cubic-bezier(0.22, 0.78, 0.3, 1)' }
    );
    dragon.remove();
    triggerBoardShake(false, speed);

    // Frost Genjutsu crystal burst at impact
    const frost = makeSvg(
      110,
      110,
      `<polygon points="55,8 68,42 102,55 68,68 55,102 42,68 8,55 42,42" fill="rgba(146,198,224,0.42)" stroke="#e6f5fc" stroke-width="3"/>
       <circle cx="55" cy="55" r="24" fill="none" stroke="#6a9ab6" stroke-width="2.5"/>`,
      'vfx-frost-seal'
    );
    placeCentered(frost, end.x, end.y, 110, 110);
    stageEl.appendChild(frost);
    spawnParticles(stageEl, end.x, end.y, 16, {
      colors: ['#e6f5fc', '#7ab3d1', '#274e63'],
      duration: 480 * speed,
    });
    await runAnim(
      frost,
      [
        { transform: 'scale(0.3) rotate(-25deg)', opacity: 0 },
        { transform: 'scale(1.1) rotate(0deg)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.3) rotate(18deg)', opacity: 0 },
      ],
      { duration: 420 * speed }
    );
    frost.remove();
  },

  // 11. Asit Sisi (Acid Mist — Corrosive Jade-Copper Vapor Blanket across Enemy Lane)
  async kiri_acid_mist(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.water();
    const lane = getLaneCenter(casterSide, true);
    const targets = getTargetsOrFallback(targetRects, casterSide, true);
    const w = 440;
    const h = 140;
    const cloud = makeSvg(
      w,
      h,
      `<g opacity="0.82">
         <ellipse cx="90" cy="78" rx="82" ry="38" fill="#5e7d3d"/>
         <ellipse cx="220" cy="68" rx="110" ry="46" fill="#466330"/>
         <ellipse cx="348" cy="78" rx="84" ry="38" fill="#6d8c46"/>
         <ellipse cx="170" cy="88" rx="68" ry="26" fill="#9fb86c" opacity="0.55"/>
         <ellipse cx="285" cy="82" rx="66" ry="24" fill="#b4974e" opacity="0.45"/>
       </g>`,
      'vfx-fx-acid-mist'
    );
    placeCentered(cloud, lane.x, lane.y, w, h);
    stageEl.appendChild(cloud);

    targets.forEach((pt, idx) => {
      sleep(idx * 55 * speed).then(() => {
        spawnRing(stageEl, pt.x, pt.y, '#8cb058', 1.9, 440 * speed, 3);
        spawnParticles(stageEl, pt.x, pt.y, 10, {
          colors: ['#a9c972', '#5e7d3d', '#c6a24a'],
          gravity: -22,
          duration: 500 * speed,
        });
      });
    });

    await runAnim(
      cloud,
      [
        { transform: 'scaleX(0.5) scaleY(0.6)', opacity: 0 },
        { transform: 'scaleX(1.06) scaleY(1.05)', opacity: 0.88, offset: 0.4 },
        { transform: 'scaleX(1.18) scaleY(1.15)', opacity: 0 },
      ],
      { duration: 680 * speed, easing: 'ease-out' }
    );
    cloud.remove();
  },

  // 12. Yıldırım Lariat (Lightning Lariat — High-Impact Storm-Gold Bolt Slash)
  async kumo_lariat(stageEl, casterSide, sourceRect, targetRects, speed = 2) {
    sound.lightning();
    const start = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const end = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const bolt = makeSvg(
      window.innerWidth,
      window.innerHeight,
      `<polyline points="${start.x},${start.y} ${(start.x * 2 + end.x) / 3 + 28},${(start.y * 2 + end.y) / 3 - 22} ${(start.x + end.x * 2) / 3 - 26},${(start.y + end.y * 2) / 3 + 18} ${end.x},${end.y}"
         fill="none" stroke="#8c6d23" stroke-width="11" stroke-linejoin="round" stroke-linecap="round" opacity="0.75"/>
       <polyline points="${start.x},${start.y} ${(start.x * 2 + end.x) / 3 + 28},${(start.y * 2 + end.y) / 3 - 22} ${(start.x + end.x * 2) / 3 - 26},${(start.y + end.y * 2) / 3 + 18} ${end.x},${end.y}"
         fill="none" stroke="#fff0b3" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`,
      'vfx-lightning-bolt',
      { left: '0px', top: '0px' }
    );
    stageEl.appendChild(bolt);
    triggerBoardShake(false, speed);
    spawnRing(stageEl, end.x, end.y, '#e8c152', 2.5, 400 * speed, 4);
    spawnParticles(stageEl, end.x, end.y, 16, {
      colors: ['#fff4c4', '#e8c152', '#8c6d23'],
      shape: 'shard',
      duration: 420 * speed,
    });
    await runAnim(
      bolt,
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 0.4, offset: 0.35 },
        { opacity: 1, offset: 0.55 },
        { opacity: 0 },
      ],
      { duration: 460 * speed }
    );
    bolt.remove();
  },

  // 13. Yıldırım Pelerini (Lightning Cloak — Crackling Storm-Gold Aura + Windfury Twin Rings)
  async kumo_lightning_cloak(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.lightning();
    const target = getTargetsOrFallback(targetRects, casterSide, false)[0];
    const size = 144;
    const cloak = makeSvg(
      size,
      size,
      `<circle cx="72" cy="72" r="52" fill="rgba(200,157,40,0.2)" stroke="#f5d97e" stroke-width="3" stroke-dasharray="10 6"/>
       <polyline points="24,52 46,24 58,42 86,18 96,44 122,56" fill="none" stroke="#fff3be" stroke-width="3.5" stroke-linejoin="round"/>
       <polyline points="22,94 48,118 64,98 88,124 118,92" fill="none" stroke="#e4b54c" stroke-width="3.5" stroke-linejoin="round"/>`,
      'vfx-fx-lightning-cloak'
    );
    placeCentered(cloak, target.x, target.y, size, size);
    stageEl.appendChild(cloak);
    spawnRing(stageEl, target.x, target.y, '#f5d97e', 2.2, 420 * speed, 3);
    spawnRing(stageEl, target.x, target.y, '#fff3be', 1.6, 320 * speed, 2);
    await runAnim(
      cloak,
      [
        { transform: 'scale(0.5) rotate(-20deg)', opacity: 0 },
        { transform: 'scale(1.08) rotate(12deg)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.22) rotate(28deg)', opacity: 0 },
      ],
      { duration: 560 * speed }
    );
    cloak.remove();
  },

  // 14. Kara Panter Yıldırımı (Black Panther — Prowling Ink-Gold Panther Bounding Across Enemy Lane)
  async kumo_black_panther(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.lightning();
    const lane = getLaneCenter(casterSide, true);
    const targets = getTargetsOrFallback(targetRects, casterSide, true);
    const w = 180;
    const h = 110;
    const panther = makeSvg(
      w,
      h,
      `<path d="M18 76 Q52 30 98 34 Q134 36 160 22 L148 48 Q166 56 154 70 L122 66 Q94 64 70 84 L48 72 Z" fill="#181312" stroke="#f0c858" stroke-width="3.5" stroke-linejoin="round"/>
       <polyline points="32,54 68,38 92,50 132,32" fill="none" stroke="#fff2ba" stroke-width="2.5"/>
       <circle cx="144" cy="36" r="3.5" fill="#f5d97e"/>`,
      'vfx-fx-black-panther'
    );
    placeCentered(panther, lane.x - 160, lane.y, w, h);
    stageEl.appendChild(panther);

    setTimeout(() => {
      sound.slash();
      triggerBoardShake(true, speed);
      targets.forEach((pt) => {
        spawnRing(stageEl, pt.x, pt.y, '#f0c858', 2.2, 420 * speed, 3);
        spawnParticles(stageEl, pt.x, pt.y, 12, {
          colors: ['#1a1412', '#f0c858', '#fff2ba'],
          shape: 'shard',
          duration: 460 * speed,
        });
      });
    }, 220 * speed);

    await runAnim(
      panther,
      [
        { transform: 'translate(-120px, 20px) scale(0.75) rotate(-8deg)', opacity: 0 },
        { transform: 'translate(80px, -22px) scale(1.18) rotate(2deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(290px, 12px) scale(0.9) rotate(10deg)', opacity: 0 },
      ],
      { duration: 600 * speed, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)' }
    );
    panther.remove();
  },

  // 15. Toprak Duvarı (Earth Wall — Rising Terracotta Masonry Slabs)
  async iwa_earth_wall(stageEl, casterSide, _sourceRect, _targetRects, speed = 2) {
    sound.earth();
    triggerBoardShake(false, speed);
    const lane = getLaneCenter(casterSide, false);
    const slabs = [-90, 90].map((dx, i) =>
      sleep(i * 90 * speed).then(() => {
        const wall = makeSvg(
          110,
          126,
          `<rect x="14" y="14" width="82" height="98" rx="6" fill="#7a3e28" stroke="#dcc082" stroke-width="3"/>
           <path d="M14 48 H96 M14 82 H96 M55 14 V48 M36 48 V82 M74 48 V82 M55 82 V112" stroke="#3b1d12" stroke-width="3"/>
           <circle cx="55" cy="65" r="14" fill="none" stroke="#dcc082" stroke-width="2.5"/>`,
          'vfx-fx-earth-wall'
        );
        placeCentered(wall, lane.x + dx, lane.y, 110, 126);
        stageEl.appendChild(wall);
        spawnParticles(stageEl, lane.x + dx, lane.y + 38, 12, {
          colors: ['#a8472c', '#6b3b28', '#d4c3a3'],
          gravity: -20,
          duration: 480 * speed,
        });
        return runAnim(
          wall,
          [
            { transform: 'translateY(48px) scaleY(0.2)', opacity: 0 },
            { transform: 'translateY(-4px) scaleY(1.04)', opacity: 1, offset: 0.4 },
            { transform: 'translateY(0) scaleY(1)', opacity: 1, offset: 0.78 },
            { transform: 'translateY(8px) scaleY(0.95)', opacity: 0 },
          ],
          { duration: 580 * speed, easing: 'cubic-bezier(0.2, 0.85, 0.3, 1)' }
        ).then(() => wall.remove());
      })
    );
    await Promise.all(slabs);
  },

  // 16. Ağır Kaya Mührü (Weighted Boulder — Gravity Drop + Cracked Earth Seal)
  async iwa_weighted_boulder(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    const target = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const size = 122;
    const rock = makeSvg(
      size,
      size,
      `<polygon points="36,16 88,12 110,48 98,96 46,108 14,76 20,38" fill="#5e4334" stroke="#2a1b14" stroke-width="3.5"/>
       <polygon points="36,16 88,12 72,54 20,38" fill="#825f4b" opacity="0.7"/>
       <path d="M44 38 L66 64 L54 90 M66 64 L92 58" stroke="#1e130d" stroke-width="3" fill="none"/>
       <circle cx="61" cy="61" r="18" fill="none" stroke="#dcc082" stroke-width="2.5" stroke-dasharray="5 4"/>`,
      'vfx-boulder'
    );
    placeCentered(rock, target.x, target.y, size, size);
    stageEl.appendChild(rock);

    await runAnim(
      rock,
      [
        { transform: 'translateY(-150px) scale(0.85) rotate(-14deg)', opacity: 0 },
        { transform: 'translateY(-120px) scale(1.05) rotate(-6deg)', opacity: 1, offset: 0.25 },
        { transform: 'translateY(4px) scale(1.1) rotate(4deg)', opacity: 1, offset: 0.65 },
        { transform: 'translateY(6px) scale(0.95) rotate(6deg)', opacity: 0 },
      ],
      { duration: 560 * speed, easing: 'cubic-bezier(0.55, 0, 0.9, 0.25)' }
    );
    rock.remove();
    sound.earth();
    triggerBoardShake(true, speed);
    spawnRing(stageEl, target.x, target.y, '#a8472c', 2.6, 440 * speed, 5);
    spawnParticles(stageEl, target.x, target.y, 18, {
      colors: ['#8f3e29', '#5e4334', '#d4c3a3'],
      shape: 'shard',
      maxDist: 105,
      duration: 500 * speed,
    });
  },

  // 17. Jinton: Parçacık Stili (Particle Style — DESTRUCTIVE! White-Gold 3D Cube -> Vaporize Beam -> AoE Shockwave)
  async iwa_particle_style(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.seal();
    const targets = getTargetsOrFallback(targetRects, casterSide, true);
    const primary = targets[0];

    // Phase 1: White-gold geometric Jinton cube locking around victim
    const cube = makeSvg(
      166,
      166,
      `<g fill="rgba(255,248,224,0.22)" stroke="#fff6d6" stroke-width="3">
         <polygon points="83,16 144,48 144,118 83,150 22,118 22,48"/>
         <line x1="83" y1="16" x2="83" y2="84"/>
         <line x1="22" y1="48" x2="83" y2="84"/>
         <line x1="144" y1="48" x2="83" y2="84"/>
         <line x1="83" y1="84" x2="83" y2="150"/>
       </g>
       <circle cx="83" cy="83" r="18" fill="#fffdf2" stroke="#dcc082" stroke-width="3"/>`,
      'vfx-jinton-cube'
    );
    placeCentered(cube, primary.x, primary.y, 166, 166);
    stageEl.appendChild(cube);

    await runAnim(
      cube,
      [
        { transform: 'scale(1.6) rotate(-22deg)', opacity: 0 },
        { transform: 'scale(1.0) rotate(0deg)', opacity: 1, offset: 0.55 },
        { transform: 'scale(0.92) rotate(0deg)', opacity: 1 },
      ],
      { duration: 380 * speed, easing: 'ease-out' }
    );

    // Phase 2: Atomic vaporization beam & shatter
    sound.shatter();
    triggerBoardShake(true, speed);
    const beam = makeEl('div', 'vfx-jinton-beam', {
      position: 'fixed',
      left: `${Math.round(primary.x - 42)}px`,
      top: '0px',
      width: '84px',
      height: '100vh',
      background: 'linear-gradient(90deg, transparent 0%, rgba(220,192,130,0.4) 20%, #fffdf2 50%, rgba(220,192,130,0.4) 80%, transparent 100%)',
      pointerEvents: 'none',
    });
    stageEl.appendChild(beam);
    runAnim(
      beam,
      [
        { transform: 'scaleX(0.2)', opacity: 0.95 },
        { transform: 'scaleX(1.35)', opacity: 1, offset: 0.35 },
        { transform: 'scaleX(0.05)', opacity: 0 },
      ],
      { duration: 420 * speed }
    ).then(() => beam.remove());

    await runAnim(
      cube,
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: 'scale(1.75)', opacity: 0 },
      ],
      { duration: 340 * speed, easing: 'ease-in' }
    );
    cube.remove();

    // Phase 3: Outward shockwave hitting all enemies
    spawnRing(stageEl, primary.x, primary.y, '#fff6d6', 4.4, 520 * speed, 5);
    spawnRing(stageEl, primary.x, primary.y, '#d4a238', 3.2, 460 * speed, 3);
    targets.forEach((pt) => {
      spawnParticles(stageEl, pt.x, pt.y, 14, {
        colors: ['#fffdf2', '#f2e0a8', '#dcc082', '#a8472c'],
        maxDist: 115,
        duration: 500 * speed,
      });
    });
  },

  // 18. Akatsuki Mühür Ritüeli (Crimson Chains & Ritual Seal)
  async akatsuki_muhur_ritueli(stageEl, casterSide, sourceRect, _targetRects, speed = 2) {
    sound.akatsuki();
    const pos = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const size = 160;
    const ritual = makeSvg(
      size,
      size,
      `<circle cx="80" cy="80" r="64" fill="rgba(143,29,29,0.28)" stroke="#c94032" stroke-width="3.5" stroke-dasharray="10 5"/>
       <circle cx="80" cy="80" r="44" fill="none" stroke="#dcc082" stroke-width="2"/>
       <polygon points="80,22 130,110 30,110" fill="none" stroke="#c94032" stroke-width="3"/>
       <polygon points="80,138 130,50 30,50" fill="none" stroke="#c94032" stroke-width="3"/>`,
      'vfx-akatsuki-ritual'
    );
    placeCentered(ritual, pos.x, pos.y - 16, size, size);
    stageEl.appendChild(ritual);
    spawnParticles(stageEl, pos.x, pos.y - 16, 16, {
      colors: ['#c94032', '#8f1d1d', '#1c1010', '#dcc082'],
      duration: 580 * speed,
    });
    await runAnim(
      ritual,
      [
        { transform: 'scale(0.35) rotate(-45deg)', opacity: 0 },
        { transform: 'scale(1.12) rotate(25deg)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.3) rotate(90deg)', opacity: 0 },
      ],
      { duration: 640 * speed, easing: 'ease-out' }
    );
    ritual.remove();
  },

  // 19. Shinra Tensei (DESTRUCTIVE! Rinnegan Ripples + 3 Massive Gravity Shockwaves)
  async akatsuki_shinra_tensei(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.akatsuki();
    const lane = getLaneCenter(casterSide, true);
    const targets = getTargetsOrFallback(targetRects, casterSide, true);

    const eye = makeSvg(
      140,
      140,
      `<circle cx="70" cy="70" r="56" fill="rgba(36,16,18,0.82)" stroke="#c94032" stroke-width="3.5"/>
       <circle cx="70" cy="70" r="42" fill="none" stroke="#d4c3a3" stroke-width="2.5"/>
       <circle cx="70" cy="70" r="28" fill="none" stroke="#c94032" stroke-width="2.5"/>
       <circle cx="70" cy="70" r="14" fill="none" stroke="#d4c3a3" stroke-width="2.5"/>
       <circle cx="70" cy="70" r="5" fill="#180d0d"/>`,
      'vfx-rinnegan'
    );
    placeCentered(eye, lane.x, lane.y, 140, 140);
    stageEl.appendChild(eye);

    await runAnim(
      eye,
      [
        { transform: 'scale(0.3)', opacity: 0 },
        { transform: 'scale(1.05)', opacity: 1, offset: 0.6 },
        { transform: 'scale(0.85)', opacity: 1 },
      ],
      { duration: 300 * speed }
    );

    sound.earth();
    triggerBoardShake(true, speed);
    [0, 110, 220].forEach((delay, idx) => {
      sleep(delay * speed).then(() => {
        spawnRing(
          stageEl,
          lane.x,
          lane.y,
          idx % 2 === 0 ? '#c94032' : '#e5d7bd',
          4.6 + idx * 1.1,
          520 * speed,
          5 - idx
        );
      });
    });

    targets.forEach((pt) => {
      spawnParticles(stageEl, pt.x, pt.y, 14, {
        colors: ['#c94032', '#261414', '#e5d7bd'],
        maxDist: 125,
        duration: 540 * speed,
      });
    });

    await runAnim(
      eye,
      [
        { transform: 'scale(0.85)', opacity: 1 },
        { transform: 'scale(2.4)', opacity: 0 },
      ],
      { duration: 460 * speed, easing: 'ease-out' }
    );
    eye.remove();
  },

  // 20. Kawarimi (Substitution — Smoke Burst + Tumbling Cedar Log)
  async neutral_kawarimi(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.playWoodThud();
    sound.wind();
    const target = getTargetsOrFallback(targetRects, casterSide, false)[0];
    spawnInkPuff(stageEl, target.x, target.y, 460 * speed);

    const log = makeSvg(
      92,
      64,
      `<rect x="14" y="16" width="64" height="32" rx="8" fill="#7c5332" stroke="#2b1a0e" stroke-width="3"/>
       <ellipse cx="78" cy="32" rx="8" ry="16" fill="#d9c098" stroke="#2b1a0e" stroke-width="2.5"/>
       <ellipse cx="78" cy="32" rx="4" ry="8" fill="none" stroke="#8a623c" stroke-width="1.5"/>
       <path d="M24 26 H62 M30 38 H58" stroke="#4a2e18" stroke-width="2.5" stroke-linecap="round"/>`,
      'vfx-fx-kawarimi-log'
    );
    placeCentered(log, target.x, target.y, 92, 64);
    stageEl.appendChild(log);
    await runAnim(
      log,
      [
        { transform: 'scale(0.4) rotate(-25deg)', opacity: 0 },
        { transform: 'scale(1.08) rotate(12deg) translateY(-16px)', opacity: 1, offset: 0.4 },
        { transform: 'scale(0.95) rotate(48deg) translateY(22px)', opacity: 0 },
      ],
      { duration: 540 * speed, easing: 'ease-out' }
    );
    log.remove();
  },

  // 21. Kai: Genjutsu Bozma (Dispel — Golden Kanji Seal + Shattering Illusion Shards)
  async neutral_kai_dispel(stageEl, casterSide, _sourceRect, targetRects, speed = 2) {
    sound.shatter();
    const target = getTargetsOrFallback(targetRects, casterSide, true)[0];
    const seal = makeSvg(
      116,
      116,
      `<polygon points="58,6 106,32 106,84 58,110 10,84 10,32" fill="rgba(220,192,130,0.24)" stroke="#f2dca0" stroke-width="3"/>
       <circle cx="58" cy="58" r="30" fill="none" stroke="#dcc082" stroke-width="2.5"/>
       <path d="M36 36 L80 80 M80 36 L36 80" stroke="#fff4d0" stroke-width="4" stroke-linecap="round"/>`,
      'vfx-kai-dispel'
    );
    placeCentered(seal, target.x, target.y, 116, 116);
    stageEl.appendChild(seal);
    spawnRing(stageEl, target.x, target.y, '#f2dca0', 2.4, 420 * speed, 3);
    spawnParticles(stageEl, target.x, target.y, 16, {
      colors: ['#fff4d0', '#dcc082', '#6a9ab6', '#8f2d56'],
      shape: 'shard',
      maxDist: 100,
      duration: 500 * speed,
    });
    await runAnim(
      seal,
      [
        { transform: 'scale(0.4) rotate(-18deg)', opacity: 0 },
        { transform: 'scale(1.12) rotate(0deg)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.5) rotate(24deg)', opacity: 0 },
      ],
      { duration: 500 * speed }
    );
    seal.remove();
  },

  // 22. Çakra Parşömeni (Draw 2 Scroll Unfurl + Twin Card Glints)
  async neutral_chakra_scroll(stageEl, casterSide, sourceRect, _targetRects, speed = 2) {
    sound.seal();
    const pos = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);
    const scroll = makeSvg(
      176,
      106,
      `<rect x="20" y="20" width="136" height="66" rx="6" fill="#f2e6ce" stroke="#8a6830" stroke-width="3"/>
       <rect x="10" y="12" width="14" height="82" rx="4" fill="#4e3622" stroke="#dcc082" stroke-width="2"/>
       <rect x="152" y="12" width="14" height="82" rx="4" fill="#4e3622" stroke="#dcc082" stroke-width="2"/>
       <path d="M40 42 H136 M40 56 H120 M40 70 H104" stroke="#2b6594" stroke-width="3" stroke-linecap="round" opacity="0.72"/>`,
      'vfx-chakra-scroll'
    );
    placeCentered(scroll, pos.x, pos.y - 24, 176, 106);
    stageEl.appendChild(scroll);
    spawnParticles(stageEl, pos.x, pos.y - 24, 14, {
      colors: ['#dcc082', '#5594c2', '#f2e8d4'],
      duration: 520 * speed,
    });
    await runAnim(
      scroll,
      [
        { transform: 'scaleX(0.15) translateY(14px)', opacity: 0 },
        { transform: 'scaleX(1.06) translateY(-10px)', opacity: 1, offset: 0.4 },
        { transform: 'scaleX(1) translateY(-18px)', opacity: 1, offset: 0.75 },
        { transform: 'scaleX(1.1) translateY(-34px)', opacity: 0 },
      ],
      { duration: 600 * speed, easing: 'ease-out' }
    );
    scroll.remove();
  },
};

// =========================================================================
// PUBLIC VFX ENTRY POINTS
// =========================================================================

export async function playSpellVfx(stageEl, cardId, casterSide, sourceRect, targetRects, speed = 2) {
  if (!stageEl) return;
  const handler = SPELL_VFX_HANDLERS[cardId];
  if (typeof handler === 'function') {
    await handler(stageEl, casterSide, sourceRect, targetRects, speed);
    return;
  }
  // Safe fallback for any non-listed spell or Jutsu
  sound.seal();
  const target = getTargetsOrFallback(targetRects, casterSide, true)[0];
  spawnRing(stageEl, target.x, target.y, '#dcc082', 2.4, 420 * speed, 3);
  spawnParticles(stageEl, target.x, target.y, 12, { duration: 420 * speed });
  await sleep(360 * speed);
}

export async function playHeroPowerVfx(stageEl, villageId, casterSide, sourceRect, targetRect, speed = 2) {
  if (!stageEl) return;
  const heroPos = sourceRect ? centerOf(sourceRect) : getHeroCenter(casterSide);

  if (villageId === 'konoha') {
    sound.wind();
    const lane = getLaneCenter(casterSide, false);
    await spawnInkPuff(stageEl, lane.x, lane.y, 440 * speed);
  } else if (villageId === 'suna') {
    sound.sand();
    spawnRing(stageEl, heroPos.x, heroPos.y, '#e5c176', 2.1, 460 * speed, 4);
    spawnParticles(stageEl, heroPos.x, heroPos.y, 14, {
      colors: ['#f5dca2', '#cf943a', '#8a591c'],
      duration: 460 * speed,
    });
    await sleep(380 * speed);
  } else if (villageId === 'kiri') {
    sound.water();
    const slash = makeSvg(
      110,
      110,
      `<path d="M18 92 Q56 30 96 18 Q64 56 26 98 Z" fill="#d9edf7" stroke="#274e63" stroke-width="2.5"/>`,
      'vfx-kiri-dagger'
    );
    placeCentered(slash, heroPos.x - 42, heroPos.y, 110, 110);
    stageEl.appendChild(slash);
    await runAnim(
      slash,
      [
        { transform: 'scale(0.3) rotate(-30deg)', opacity: 0 },
        { transform: 'scale(1.1) rotate(0deg)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.25) rotate(16deg)', opacity: 0 },
      ],
      { duration: 420 * speed }
    );
    slash.remove();
  } else if (villageId === 'kumo') {
    await SPELL_VFX_HANDLERS.kumo_lariat(
      stageEl,
      casterSide,
      sourceRect,
      targetRect ? [targetRect] : [],
      speed
    );
  } else if (villageId === 'iwa') {
    sound.earth();
    const lane = getLaneCenter(casterSide, false);
    spawnRing(stageEl, lane.x, lane.y, '#a8472c', 2.0, 420 * speed, 4);
    spawnParticles(stageEl, lane.x, lane.y, 14, {
      colors: ['#a8472c', '#6b3b28', '#dcc082'],
      shape: 'shard',
      duration: 440 * speed,
    });
    await sleep(360 * speed);
  } else {
    sound.playChakraChime();
    spawnRing(stageEl, heroPos.x, heroPos.y, '#dcc082', 2.0, 400 * speed, 3);
    await sleep(320 * speed);
  }
}

export async function playAttackLungeVfx(stageEl, attackerEl, targetEl, opts = {}) {
  const {
    onImpact = null,
    heavy = false,
    speed = 2,
    attackerRect = null,
    targetRect = null,
  } = opts;

  const aRect = attackerRect || attackerEl?.getBoundingClientRect();
  const tRect = targetRect || targetEl?.getBoundingClientRect();

  if (!aRect || !tRect) {
    if (typeof onImpact === 'function') onImpact();
    return;
  }

  const aCenter = centerOf(aRect);
  const tCenter = centerOf(tRect);
  const dx = (tCenter.x - aCenter.x) * 0.78;
  const dy = (tCenter.y - aCenter.y) * 0.78;

  const totalDur = Math.round(540 * speed);

  if (attackerEl) {
    attackerEl.style.setProperty('--lunge-x', `${Math.round(dx)}px`);
    attackerEl.style.setProperty('--lunge-y', `${Math.round(dy)}px`);
    attackerEl.classList.remove('is-lunging');
    void attackerEl.offsetWidth;
    attackerEl.classList.add('is-lunging');
  }

  // Trigger slash + impact burst + mutation callback right at collision frame (~48%)
  await sleep(Math.round(totalDur * 0.48));

  sound.slash();
  triggerBoardShake(heavy, speed);

  if (stageEl) {
    const slash = makeSvg(
      132,
      132,
      `<path d="M18 112 Q58 48 116 18 Q74 68 30 118 Z" fill="#fff3d0" stroke="#cf3d2d" stroke-width="3"/>`,
      'vfx-fx-slash'
    );
    placeCentered(slash, tCenter.x, tCenter.y, 132, 132);
    stageEl.appendChild(slash);
    runAnim(
      slash,
      [
        { transform: 'scale(0.35) rotate(-18deg)', opacity: 0 },
        { transform: 'scale(1.15) rotate(0deg)', opacity: 1, offset: 0.4 },
        { transform: 'scale(1.3) rotate(12deg)', opacity: 0 },
      ],
      { duration: 300 * speed }
    ).then(() => slash.remove());

    const burst = makeEl('div', `vfx-impact-burst ${heavy ? 'vfx-impact-burst--heavy' : ''}`.trim(), {
      left: `${Math.round(tCenter.x)}px`,
      top: `${Math.round(tCenter.y)}px`,
    });
    stageEl.appendChild(burst);
    setTimeout(() => burst.remove(), Math.round(450 * speed));

    spawnRing(stageEl, tCenter.x, tCenter.y, heavy ? '#cf3d2d' : '#e4b54c', heavy ? 2.6 : 2.0, 340 * speed, heavy ? 4 : 3);
    spawnParticles(stageEl, tCenter.x, tCenter.y, heavy ? 16 : 10, {
      colors: ['#fff2c6', '#e4b54c', '#cf3d2d'],
      shape: 'shard',
      maxDist: heavy ? 96 : 68,
      duration: 380 * speed,
    });
  }

  if (typeof onImpact === 'function') {
    onImpact();
  }

  await sleep(Math.round(totalDur * 0.54));
  if (attackerEl) {
    attackerEl.classList.remove('is-lunging');
  }
}

export function playSummonSlamVfx(stageEl, targetEl, villageId = 'neutral', speed = 2) {
  if (!targetEl) return;
  targetEl.classList.remove('is-summon-slam');
  void targetEl.offsetWidth;
  targetEl.classList.add('is-summon-slam');
  setTimeout(() => targetEl.classList.remove('is-summon-slam'), Math.round(460 * speed));

  if (!stageEl) return;
  const rect = targetEl.getBoundingClientRect();
  const c = centerOf(rect);
  const colorMap = {
    konoha: '#497d5a',
    suna: '#cf943a',
    kiri: '#4e7d96',
    kumo: '#c89d28',
    iwa: '#a8472c',
    akatsuki: '#b82828',
    neutral: '#b8924a',
  };
  const col = colorMap[villageId] || '#b8924a';
  spawnRing(stageEl, c.x, c.y, col, 1.85, Math.round(380 * speed), 3);
  spawnParticles(stageEl, c.x, c.y + 18, 8, {
    colors: [col, '#e5d7bd', '#dcc082'],
    minDist: 18,
    maxDist: 56,
    duration: Math.round(380 * speed),
  });
}

export function playDeathShatterVfx(stageEl, rect, isAkatsuki = false, speed = 2) {
  if (!stageEl || !rect) return;
  const c = centerOf(rect);
  sound.shatter();

  const wrap = makeEl('div', `vfx-death-shatter ${isAkatsuki ? 'vfx-death-shatter--akatsuki' : ''}`.trim(), {
    left: `${Math.round(c.x)}px`,
    top: `${Math.round(c.y)}px`,
  });
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35;
    const dist = 36 + Math.random() * 44;
    const shard = makeEl('span', 'vfx-death-shatter__shard');
    shard.style.setProperty('--sx', `${Math.round(Math.cos(angle) * dist)}px`);
    shard.style.setProperty('--sy', `${Math.round(Math.sin(angle) * dist)}px`);
    shard.style.setProperty('--sr', `${Math.round((Math.random() - 0.5) * 320)}deg`);
    wrap.appendChild(shard);
  }
  stageEl.appendChild(wrap);
  setTimeout(() => wrap.remove(), Math.round(680 * speed));

  spawnRing(stageEl, c.x, c.y, isAkatsuki ? '#c94032' : '#8a6830', 2.4, Math.round(460 * speed), 3);
  spawnParticles(stageEl, c.x, c.y, 12, {
    colors: isAkatsuki
      ? ['#c94032', '#1c0b0b', '#f0b6b0', '#dcc082']
      : ['#d7c8ad', '#8a6830', '#a93226', '#2b2016'],
    shape: 'shard',
    minDist: 22,
    maxDist: 86,
    gravity: 22,
    duration: Math.round(540 * speed),
  });
}
