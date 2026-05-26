(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const ui = {
    startScreen: document.getElementById('startScreen'),
    pauseScreen: document.getElementById('pauseScreen'),
    gameOverScreen: document.getElementById('gameOverScreen'),
    startButton: document.getElementById('startButton'),
    resumeButton: document.getElementById('resumeButton'),
    restartButton: document.getElementById('restartButton'),
    restartFromPauseButton: document.getElementById('restartFromPauseButton'),
    pauseButton: document.getElementById('pauseButton'),
    score: document.getElementById('scoreValue'),
    life: document.getElementById('lifeValue'),
    wave: document.getElementById('waveValue'),
    status: document.getElementById('statusValue'),
    menuBest: document.getElementById('menuBest'),
    finalScore: document.getElementById('finalScore'),
    finalBest: document.getElementById('finalBest'),
    finalWave: document.getElementById('finalWave'),
    bossBar: document.getElementById('bossBar'),
    bossHealth: document.getElementById('bossHealth')
  };

  const TWO_PI = Math.PI * 2;
  const STORAGE_KEY = 'neon-sky-raid-best';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const distanceSq = (a, b) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    mode: 'menu',
    lastTime: 0,
    elapsed: 0,
    score: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    wave: 1,
    difficulty: 1,
    shake: 0,
    slowMo: 0,
    spawnTimer: 0,
    bossTimer: 0,
    nextBossScore: 2500,
    boss: null,
    mouseActive: false,
    pointer: { x: 0, y: 0, down: false },
    keys: new Set(),
    stars: [],
    bullets: [],
    enemyBullets: [],
    enemies: [],
    powerups: [],
    particles: [],
    floaters: []
  };

  const player = {
    x: 0,
    y: 0,
    radius: 17,
    speed: 430,
    lives: 3,
    maxLives: 5,
    fireCooldown: 0,
    invincible: 0,
    shield: 0,
    doubleShot: 0,
    bombFlash: 0
  };

  function setScreen(active) {
    for (const screen of [ui.startScreen, ui.pauseScreen, ui.gameOverScreen]) {
      screen.classList.remove('screen--active');
      screen.setAttribute('aria-hidden', 'true');
    }
    if (active) {
      active.classList.add('screen--active');
      active.setAttribute('aria-hidden', 'false');
    }
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    state.width = Math.max(320, window.innerWidth);
    state.height = Math.max(360, window.innerHeight);
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    if (!state.stars.length) {
      createStars();
    }

    player.x = clamp(player.x || state.width / 2, 36, state.width - 36);
    player.y = clamp(player.y || state.height - 92, 72, state.height - 48);
  }

  function createStars() {
    const count = Math.round(clamp((state.width * state.height) / 7600, 70, 180));
    state.stars = Array.from({ length: count }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      size: rand(0.7, 2.4),
      speed: rand(35, 170),
      hue: Math.random() > 0.72 ? 190 : 220,
      pulse: rand(0, TWO_PI)
    }));
  }

  function resetGame() {
    state.mode = 'playing';
    state.elapsed = 0;
    state.score = 0;
    state.wave = 1;
    state.difficulty = 1;
    state.shake = 0;
    state.slowMo = 0;
    state.spawnTimer = 1.25;
    state.bossTimer = 0;
    state.nextBossScore = 2500;
    state.boss = null;
    state.mouseActive = false;
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.powerups = [];
    state.particles = [];
    state.floaters = [];

    player.x = state.width / 2;
    player.y = state.height - 96;
    player.lives = 3;
    player.fireCooldown = 0;
    player.invincible = 2.6;
    player.shield = 0;
    player.doubleShot = 0;
    player.bombFlash = 0;

    setScreen(null);
    updateHud();
  }

  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    ui.status.textContent = '暂停';
    setScreen(ui.pauseScreen);
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    state.mode = 'playing';
    state.lastTime = performance.now();
    setScreen(null);
    updateHud();
  }

  function endGame() {
    state.mode = 'gameover';
    state.best = Math.max(state.best, Math.floor(state.score));
    localStorage.setItem(STORAGE_KEY, String(state.best));
    ui.finalScore.textContent = Math.floor(state.score).toLocaleString('zh-CN');
    ui.finalBest.textContent = state.best.toLocaleString('zh-CN');
    ui.finalWave.textContent = state.wave;
    ui.menuBest.textContent = state.best.toLocaleString('zh-CN');
    setScreen(ui.gameOverScreen);
    updateHud();
  }

  function updateHud() {
    ui.score.textContent = Math.floor(state.score).toLocaleString('zh-CN');
    ui.life.textContent = player.lives;
    ui.wave.textContent = state.wave;
    ui.pauseButton.disabled = state.mode === 'menu' || state.mode === 'gameover';

    if (state.mode === 'menu') {
      ui.status.textContent = '待命';
    } else if (state.mode === 'paused') {
      ui.status.textContent = '暂停';
    } else if (state.mode === 'gameover') {
      ui.status.textContent = '任务结束';
    } else {
      const effects = [];
      if (player.shield > 0) effects.push('护盾');
      if (player.doubleShot > 0) effects.push('双发');
      if (player.invincible > 0) effects.push('无敌');
      ui.status.textContent = effects.length ? effects.join(' / ') : '作战中';
    }

    if (state.boss) {
      ui.bossBar.classList.add('is-visible');
      ui.bossBar.setAttribute('aria-hidden', 'false');
      ui.bossHealth.style.width = `${clamp(state.boss.hp / state.boss.maxHp, 0, 1) * 100}%`;
    } else {
      ui.bossBar.classList.remove('is-visible');
      ui.bossBar.setAttribute('aria-hidden', 'true');
    }
  }

  function firePlayerBullet() {
    const nowDouble = player.doubleShot > 0;
    const bulletSpeed = -720;
    const base = {
      y: player.y - 22,
      radius: 4.5,
      vy: bulletSpeed,
      damage: nowDouble ? 22 : 26,
      life: 1.45
    };

    if (nowDouble) {
      state.bullets.push({ ...base, x: player.x - 12, vx: -35, color: '#57f6ff' });
      state.bullets.push({ ...base, x: player.x + 12, vx: 35, color: '#ffd166' });
    } else {
      state.bullets.push({ ...base, x: player.x, vx: 0, color: '#57f6ff' });
    }
  }

  function spawnEnemy() {
    const roll = Math.random();
    const margin = 44;
    const x = rand(margin, state.width - margin);
    const speedBoost = Math.min(110, state.difficulty * 12);

    let enemy;
    if (roll > 0.82 && state.wave >= 3) {
      enemy = {
        kind: 'heavy',
        x,
        y: -48,
        radius: 28,
        hp: 110 + state.wave * 10,
        maxHp: 110 + state.wave * 10,
        score: 320,
        vx: rand(-20, 20),
        vy: 62 + speedBoost * 0.42,
        fireTimer: rand(1.8, 2.6),
        age: 0
      };
    } else if (roll > 0.48 && state.wave >= 2) {
      enemy = {
        kind: 'weaver',
        x,
        baseX: x,
        y: -36,
        radius: 21,
        hp: 56 + state.wave * 5,
        maxHp: 56 + state.wave * 5,
        score: 160,
        vx: 0,
        vy: 96 + speedBoost * 0.82,
        amp: rand(30, 90),
        freq: rand(2.2, 3.8),
        fireTimer: rand(1.8, 2.5),
        age: 0
      };
    } else {
      enemy = {
        kind: 'hunter',
        x,
        y: -32,
        radius: 18,
        hp: 38 + state.wave * 4,
        maxHp: 38 + state.wave * 4,
        score: 100,
        vx: 0,
        vy: 118 + speedBoost * 0.88,
        fireTimer: rand(2, 2.8),
        age: 0
      };
    }

    state.enemies.push(enemy);
  }

  function spawnBoss() {
    const hp = 900 + state.wave * 120;
    state.boss = {
      kind: 'boss',
      x: state.width / 2,
      y: -92,
      targetY: Math.min(138, state.height * 0.23),
      radius: 74,
      hp,
      maxHp: hp,
      score: 1800 + state.wave * 120,
      fireTimer: 1,
      beamTimer: 3.2,
      age: 0,
      phase: 1
    };
    state.enemies = state.enemies.filter(enemy => enemy.y > state.height * 0.12);
    addFloater(state.width / 2, state.height * 0.32, 'BOSS 来袭', '#ff4fd8');
  }

  function enemyFire(enemy) {
    if (enemy.kind === 'boss') {
      const hpRatio = enemy.hp / enemy.maxHp;
      const count = hpRatio < 0.45 ? 9 : 7;
      const spread = hpRatio < 0.45 ? 1.05 : 0.78;
      for (let i = 0; i < count; i += 1) {
        const t = count === 1 ? 0 : i / (count - 1);
        const angle = Math.PI / 2 + (t - 0.5) * spread;
        const speed = hpRatio < 0.45 ? 245 : 215;
        state.enemyBullets.push({
          x: enemy.x,
          y: enemy.y + 48,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 6,
          damage: 1,
          life: 5,
          color: '#ff4fd8'
        });
      }
      return;
    }

    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = enemy.kind === 'heavy' ? 215 : 245;
    state.enemyBullets.push({
      x: enemy.x,
      y: enemy.y + enemy.radius * 0.7,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      radius: enemy.kind === 'heavy' ? 6 : 5,
      damage: 1,
      life: 4.2,
      color: enemy.kind === 'heavy' ? '#ffd166' : '#ff4fd8'
    });
  }

  function spawnPowerup(x, y, forcedType) {
    const types = ['heal', 'double', 'shield', 'bomb'];
    const type = forcedType || types[Math.floor(Math.random() * types.length)];
    state.powerups.push({
      type,
      x,
      y,
      vy: 105,
      radius: 15,
      age: 0,
      life: 8
    });
  }

  function collectPowerup(powerup) {
    if (powerup.type === 'heal') {
      player.lives = clamp(player.lives + 1, 0, player.maxLives);
      addFloater(player.x, player.y - 36, '+生命', '#6aff9f');
    } else if (powerup.type === 'double') {
      player.doubleShot = 9;
      addFloater(player.x, player.y - 36, '双发火力', '#ffd166');
    } else if (powerup.type === 'shield') {
      player.shield = 8;
      addFloater(player.x, player.y - 36, '护盾启动', '#57f6ff');
    } else {
      detonateBomb();
      addFloater(player.x, player.y - 36, '清屏脉冲', '#ff4fd8');
    }
  }

  function detonateBomb() {
    player.bombFlash = 0.34;
    state.shake = Math.max(state.shake, 14);
    for (const bullet of state.enemyBullets) {
      burst(bullet.x, bullet.y, '#ff4fd8', 4);
    }
    state.enemyBullets = [];
    for (const enemy of state.enemies) {
      enemy.hp -= 140;
      burst(enemy.x, enemy.y, '#ffd166', 10);
    }
    if (state.boss) {
      state.boss.hp -= 180;
      burst(state.boss.x, state.boss.y, '#ff4fd8', 24);
    }
  }

  function damagePlayer() {
    if (player.invincible > 0) return;
    if (player.shield > 0) {
      player.shield = 0;
      player.invincible = 1.1;
      state.shake = 9;
      burst(player.x, player.y, '#57f6ff', 22);
      addFloater(player.x, player.y - 40, '护盾破碎', '#57f6ff');
      return;
    }

    player.lives -= 1;
    player.invincible = 1.7;
    state.shake = 16;
    burst(player.x, player.y, '#ff4fd8', 32);
    updateHud();

    if (player.lives <= 0) {
      endGame();
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TWO_PI;
      const speed = rand(45, 330);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(1.5, 4.6),
        life: rand(0.35, 0.95),
        maxLife: 1,
        color
      });
    }
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15
    });
  }

  function updatePlayer(dt) {
    let mx = 0;
    let my = 0;
    if (state.keys.has('arrowleft') || state.keys.has('a')) mx -= 1;
    if (state.keys.has('arrowright') || state.keys.has('d')) mx += 1;
    if (state.keys.has('arrowup') || state.keys.has('w')) my -= 1;
    if (state.keys.has('arrowdown') || state.keys.has('s')) my += 1;

    if (state.pointer.down) {
      state.mouseActive = true;
      player.x += (state.pointer.x - player.x) * clamp(dt * 18, 0, 1);
      player.y += (state.pointer.y - player.y) * clamp(dt * 18, 0, 1);
    } else if (mx || my) {
      state.mouseActive = false;
      const len = Math.hypot(mx, my) || 1;
      player.x += (mx / len) * player.speed * dt;
      player.y += (my / len) * player.speed * dt;
    }

    player.x = clamp(player.x, 28, state.width - 28);
    player.y = clamp(player.y, Math.max(74, state.height * 0.18), state.height - 42);

    player.fireCooldown -= dt;
    player.invincible = Math.max(0, player.invincible - dt);
    player.shield = Math.max(0, player.shield - dt);
    player.doubleShot = Math.max(0, player.doubleShot - dt);
    player.bombFlash = Math.max(0, player.bombFlash - dt);

    const manualFire = state.pointer.down || state.keys.has(' ') || state.keys.has('spacebar') || state.keys.has('space');
    const wantsFire = true;
    if (wantsFire && player.fireCooldown <= 0) {
      firePlayerBullet();
      if (manualFire) {
        player.fireCooldown = player.doubleShot > 0 ? 0.105 : 0.135;
      } else {
        player.fireCooldown = player.doubleShot > 0 ? 0.16 : 0.22;
      }
    }
  }

  function updateSpawning(dt) {
    if (state.boss) return;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      const minGap = clamp(0.42 - state.wave * 0.01, 0.18, 0.42);
      const maxGap = clamp(1.05 - state.wave * 0.02, 0.38, 1.05);
      state.spawnTimer = rand(minGap, maxGap);
    }

    if (state.score >= state.nextBossScore) {
      spawnBoss();
      state.nextBossScore += 3200 + state.wave * 800;
    }
  }

  function updateEntities(dt) {
    for (const bullet of state.bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }

    for (const bullet of state.enemyBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
    }

    for (const enemy of state.enemies) {
      enemy.age += dt;
      if (enemy.kind === 'weaver') {
        enemy.y += enemy.vy * dt;
        enemy.x = enemy.baseX + Math.sin(enemy.age * enemy.freq) * enemy.amp;
      } else if (enemy.kind === 'hunter') {
        enemy.y += enemy.vy * dt;
        enemy.x += clamp((player.x - enemy.x) * 0.45, -90, 90) * dt;
      } else {
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        if (enemy.x < 34 || enemy.x > state.width - 34) enemy.vx *= -1;
      }

      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && enemy.y > 80 && enemy.y < state.height * 0.66) {
        enemyFire(enemy);
        enemy.fireTimer = enemy.kind === 'heavy' ? rand(1.45, 2.1) : rand(1.7, 2.5);
      }
    }

    if (state.boss) {
      const boss = state.boss;
      boss.age += dt;
      boss.y += (boss.targetY - boss.y) * clamp(dt * 1.8, 0, 1);
      boss.x = state.width / 2 + Math.sin(boss.age * 1.45) * Math.min(170, state.width * 0.24);
      boss.phase = boss.hp < boss.maxHp * 0.45 ? 2 : 1;
      boss.fireTimer -= dt;
      boss.beamTimer -= dt;

      if (boss.fireTimer <= 0) {
        enemyFire(boss);
        boss.fireTimer = boss.phase === 2 ? 0.54 : 0.82;
      }

      if (boss.beamTimer <= 0) {
        for (let i = -1; i <= 1; i += 1) {
          state.enemyBullets.push({
            x: boss.x + i * 42,
            y: boss.y + 58,
            vx: i * 38,
            vy: 300,
            radius: 8,
            damage: 1,
            life: 4,
            color: '#ffd166'
          });
        }
        boss.beamTimer = boss.phase === 2 ? 2.15 : 3.3;
      }
    }

    for (const powerup of state.powerups) {
      powerup.age += dt;
      powerup.y += powerup.vy * dt;
      powerup.x += Math.sin(powerup.age * 4) * 26 * dt;
      powerup.life -= dt;
    }

    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 1 - dt * 1.8;
      particle.vy *= 1 - dt * 1.8;
      particle.life -= dt;
    }

    for (const floater of state.floaters) {
      floater.y -= 42 * dt;
      floater.life -= dt;
    }

    state.bullets = state.bullets.filter(bullet => bullet.life > 0 && bullet.y > -40 && bullet.y < state.height + 40);
    state.enemyBullets = state.enemyBullets.filter(bullet => bullet.life > 0 && bullet.y > -80 && bullet.y < state.height + 80 && bullet.x > -80 && bullet.x < state.width + 80);
    state.enemies = state.enemies.filter(enemy => enemy.hp > 0 && enemy.y < state.height + 80);
    state.powerups = state.powerups.filter(powerup => powerup.life > 0 && powerup.y < state.height + 50);
    state.particles = state.particles.filter(particle => particle.life > 0);
    state.floaters = state.floaters.filter(floater => floater.life > 0);
  }

  function handleCollisions() {
    for (const bullet of state.bullets) {
      if (bullet.dead) continue;
      for (const enemy of state.enemies) {
        if (enemy.dead) continue;
        const reach = bullet.radius + enemy.radius;
        if (distanceSq(bullet, enemy) <= reach * reach) {
          bullet.dead = true;
          enemy.hp -= bullet.damage;
          burst(bullet.x, bullet.y, bullet.color, 4);
          if (enemy.hp <= 0) {
            enemy.dead = true;
            state.score += enemy.score;
            state.shake = Math.max(state.shake, enemy.kind === 'heavy' ? 9 : 5);
            burst(enemy.x, enemy.y, enemy.kind === 'heavy' ? '#ffd166' : '#57f6ff', enemy.kind === 'heavy' ? 24 : 16);
            addFloater(enemy.x, enemy.y, `+${enemy.score}`, '#e9fbff');
            if (Math.random() < 0.16) spawnPowerup(enemy.x, enemy.y);
          }
          break;
        }
      }

      const boss = state.boss;
      if (!bullet.dead && boss) {
        const reach = bullet.radius + boss.radius * 0.82;
        if (distanceSq(bullet, boss) <= reach * reach) {
          bullet.dead = true;
          boss.hp -= bullet.damage;
          burst(bullet.x, bullet.y, bullet.color, 5);
          if (boss.hp <= 0) {
            defeatBoss();
          }
        }
      }
    }

    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const reach = player.radius + enemy.radius * 0.78;
      if (distanceSq(player, enemy) <= reach * reach) {
        enemy.dead = true;
        enemy.hp = 0;
        burst(enemy.x, enemy.y, '#ff4fd8', 18);
        damagePlayer();
      }
    }

    const boss = state.boss;
    if (boss) {
      const reach = player.radius + boss.radius * 0.74;
      if (distanceSq(player, boss) <= reach * reach) {
        damagePlayer();
      }
    }

    for (const bullet of state.enemyBullets) {
      if (bullet.dead) continue;
      const reach = player.radius + bullet.radius;
      if (distanceSq(player, bullet) <= reach * reach) {
        bullet.dead = true;
        burst(bullet.x, bullet.y, bullet.color, 8);
        damagePlayer();
      }
    }

    for (const powerup of state.powerups) {
      if (powerup.dead) continue;
      const reach = player.radius + powerup.radius;
      if (distanceSq(player, powerup) <= reach * reach) {
        powerup.dead = true;
        collectPowerup(powerup);
      }
    }

    state.bullets = state.bullets.filter(bullet => !bullet.dead);
    state.enemyBullets = state.enemyBullets.filter(bullet => !bullet.dead);
    state.enemies = state.enemies.filter(enemy => !enemy.dead);
    state.powerups = state.powerups.filter(powerup => !powerup.dead);
  }

  function defeatBoss() {
    const boss = state.boss;
    if (!boss) return;
    state.score += boss.score;
    state.wave += 1;
    state.nextBossScore = Math.max(state.nextBossScore, state.score + 2600 + state.wave * 700);
    burst(boss.x, boss.y, '#ff4fd8', 70);
    burst(boss.x, boss.y + 40, '#ffd166', 46);
    addFloater(boss.x, boss.y, `核心击破 +${boss.score}`, '#ffd166');
    spawnPowerup(boss.x - 34, boss.y + 52, 'shield');
    spawnPowerup(boss.x + 34, boss.y + 52, 'double');
    state.shake = 22;
    state.slowMo = 0.25;
    state.boss = null;
  }

  function updateStars(dt) {
    for (const star of state.stars) {
      star.y += star.speed * dt * (state.mode === 'playing' ? 1 : 0.35);
      star.pulse += dt * 2;
      if (star.y > state.height + 6) {
        star.y = -6;
        star.x = Math.random() * state.width;
      }
    }
  }

  function update(dt) {
    updateStars(dt);
    if (state.mode !== 'playing') return;

    const scaledDt = state.slowMo > 0 ? dt * 0.55 : dt;
    state.slowMo = Math.max(0, state.slowMo - dt);
    state.elapsed += dt;
    state.score += dt * (10 + state.wave * 1.5);
    state.wave = Math.max(state.wave, 1 + Math.floor(state.score / 1800));
    state.difficulty = 1 + state.elapsed * 0.035 + state.wave * 0.18;
    state.shake = Math.max(0, state.shake - dt * 36);

    updatePlayer(scaledDt);
    updateSpawning(scaledDt);
    updateEntities(scaledDt);
    handleCollisions();
    updateHud();
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, state.height);
    grad.addColorStop(0, '#061125');
    grad.addColorStop(0.55, '#030812');
    grad.addColorStop(1, '#070314');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const star of state.stars) {
      const alpha = 0.36 + Math.sin(star.pulse) * 0.18;
      ctx.fillStyle = `hsla(${star.hue}, 100%, 72%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, TWO_PI);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(87, 246, 255, 0.08)';
    ctx.lineWidth = 1;
    const gridSize = 56;
    const offset = (state.elapsed * 48) % gridSize;
    for (let y = state.height * 0.44 + offset; y < state.height + gridSize; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(state.width, y);
      ctx.stroke();
    }
    for (let x = -state.width; x < state.width * 2; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(state.width / 2, state.height * 0.42);
      ctx.lineTo(x, state.height);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer() {
    const flicker = player.invincible > 0 && Math.floor(player.invincible * 16) % 2 === 0;
    if (flicker) return;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.globalCompositeOperation = 'lighter';

    if (player.shield > 0) {
      const pulse = 1 + Math.sin(state.elapsed * 8) * 0.04;
      ctx.strokeStyle = 'rgba(87, 246, 255, 0.76)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, 29 * pulse, 0, TWO_PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(87, 246, 255, 0.08)';
      ctx.fill();
    }

    const flame = 10 + Math.sin(state.elapsed * 34) * 4;
    ctx.fillStyle = 'rgba(255, 209, 102, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-7, 17);
    ctx.lineTo(0, 17 + flame);
    ctx.lineTo(7, 17);
    ctx.closePath();
    ctx.fill();

    const hull = ctx.createLinearGradient(0, -26, 0, 24);
    hull.addColorStop(0, '#e9fbff');
    hull.addColorStop(0.4, '#57f6ff');
    hull.addColorStop(1, '#195a89');
    ctx.fillStyle = hull;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(18, 18);
    ctx.lineTo(6, 12);
    ctx.lineTo(0, 24);
    ctx.lineTo(-6, 12);
    ctx.lineTo(-18, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff4fd8';
    ctx.beginPath();
    ctx.ellipse(0, -6, 5, 10, 0, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  function drawEnemy(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.globalCompositeOperation = 'lighter';
    const hpRatio = clamp(enemy.hp / enemy.maxHp, 0, 1);

    if (enemy.kind === 'heavy') {
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 27);
      ctx.lineTo(28, -6);
      ctx.lineTo(13, -27);
      ctx.lineTo(-13, -27);
      ctx.lineTo(-28, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff4fd8';
      ctx.fillRect(-14, -4, 28 * hpRatio, 6);
    } else if (enemy.kind === 'weaver') {
      ctx.fillStyle = '#ff4fd8';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(22, -10);
      ctx.lineTo(6, -18);
      ctx.lineTo(0, -7);
      ctx.lineTo(-6, -18);
      ctx.lineTo(-22, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8a7dff';
      ctx.strokeStyle = 'rgba(87, 246, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(17, -11);
      ctx.lineTo(0, -21);
      ctx.lineTo(-17, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBoss(boss) {
    ctx.save();
    ctx.translate(boss.x, boss.y);
    ctx.globalCompositeOperation = 'lighter';

    const pulse = Math.sin(boss.age * 5) * 4;
    const body = ctx.createRadialGradient(0, 0, 8, 0, 0, 94);
    body.addColorStop(0, '#fff2fb');
    body.addColorStop(0.28, '#ff4fd8');
    body.addColorStop(1, '#35135e');
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.76)';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(0, -72 - pulse);
    ctx.lineTo(70, -12);
    ctx.lineTo(54, 48);
    ctx.lineTo(0, 72 + pulse);
    ctx.lineTo(-54, 48);
    ctx.lineTo(-70, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(87, 246, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + Math.sin(boss.age * 7) * 3, 0, TWO_PI);
    ctx.stroke();

    ctx.fillStyle = '#57f6ff';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TWO_PI);
    ctx.fill();

    ctx.restore();
  }

  function drawBullets() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const bullet of state.bullets) {
      ctx.fillStyle = bullet.color;
      ctx.shadowBlur = 16;
      ctx.shadowColor = bullet.color;
      ctx.beginPath();
      ctx.ellipse(bullet.x, bullet.y, bullet.radius, bullet.radius * 2.7, 0, 0, TWO_PI);
      ctx.fill();
    }

    for (const bullet of state.enemyBullets) {
      ctx.fillStyle = bullet.color;
      ctx.shadowBlur = 14;
      ctx.shadowColor = bullet.color;
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPowerups() {
    const colors = {
      heal: '#6aff9f',
      double: '#ffd166',
      shield: '#57f6ff',
      bomb: '#ff4fd8'
    };
    const labels = {
      heal: '+',
      double: 'Ⅱ',
      shield: '◇',
      bomb: '✦'
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 16px system-ui';

    for (const powerup of state.powerups) {
      const color = colors[powerup.type];
      ctx.strokeStyle = color;
      ctx.fillStyle = 'rgba(4, 12, 24, 0.76)';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 18;
      ctx.shadowColor = color;
      ctx.beginPath();
      ctx.arc(powerup.x, powerup.y, powerup.radius + Math.sin(powerup.age * 8) * 2, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(labels[powerup.type], powerup.x, powerup.y + 1);
    }

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of state.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * alpha, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 18px system-ui';
    for (const floater of state.floaters) {
      const alpha = clamp(floater.life / floater.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = floater.color;
      ctx.shadowBlur = 12;
      ctx.shadowColor = floater.color;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.restore();
  }

  function drawFlash() {
    if (player.bombFlash <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(player.bombFlash / 0.34, 0, 1) * 0.36;
    ctx.fillStyle = '#e9fbff';
    ctx.fillRect(0, 0, state.width, state.height);
    ctx.restore();
  }

  function draw() {
    ctx.save();
    const shakeX = state.shake > 0 ? rand(-state.shake, state.shake) : 0;
    const shakeY = state.shake > 0 ? rand(-state.shake, state.shake) : 0;
    ctx.translate(shakeX, shakeY);

    drawBackground();
    drawPowerups();
    drawBullets();
    for (const enemy of state.enemies) drawEnemy(enemy);
    if (state.boss) drawBoss(state.boss);
    drawPlayer();
    drawParticles();
    drawFlash();
    ctx.restore();
  }

  function tick(time) {
    const rawDt = state.lastTime ? (time - state.lastTime) / 1000 : 0;
    const dt = Math.min(rawDt, 0.033);
    state.lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(tick);
  }

  function clientPoint(event) {
    const touch = event.touches && event.touches[0] ? event.touches[0] : event.changedTouches && event.changedTouches[0] ? event.changedTouches[0] : event;
    const rect = canvas.getBoundingClientRect();
    return {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top
    };
  }

  function bindEvents() {
    ui.startButton.addEventListener('click', resetGame);
    ui.restartButton.addEventListener('click', resetGame);
    ui.restartFromPauseButton.addEventListener('click', resetGame);
    ui.resumeButton.addEventListener('click', resumeGame);
    ui.pauseButton.addEventListener('click', () => {
      if (state.mode === 'playing') pauseGame();
      else if (state.mode === 'paused') resumeGame();
    });

    window.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'spacebar'].includes(key)) {
        event.preventDefault();
      }

      if (key === 'p' || key === 'escape') {
        if (state.mode === 'playing') pauseGame();
        else if (state.mode === 'paused') resumeGame();
        return;
      }

      if ((key === 'enter' || key === ' ') && (state.mode === 'menu' || state.mode === 'gameover')) {
        event.preventDefault();
        resetGame();
        return;
      }

      state.keys.add(key);
      if (event.code === 'Space') state.keys.add('space');
    });

    window.addEventListener('keyup', event => {
      state.keys.delete(event.key.toLowerCase());
      if (event.code === 'Space') state.keys.delete('space');
    });

    canvas.addEventListener('pointerdown', event => {
      if (state.mode === 'menu') resetGame();
      if (state.mode !== 'playing') return;
      canvas.setPointerCapture(event.pointerId);
      const point = clientPoint(event);
      state.pointer.down = true;
      state.pointer.x = point.x;
      state.pointer.y = point.y;
    });

    canvas.addEventListener('pointermove', event => {
      const point = clientPoint(event);
      state.pointer.x = point.x;
      state.pointer.y = point.y;
    });

    const releasePointer = event => {
      state.pointer.down = false;
      if (event.pointerId !== undefined && canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    };
    canvas.addEventListener('pointerup', releasePointer);
    canvas.addEventListener('pointercancel', releasePointer);
    canvas.addEventListener('pointerleave', () => {
      if (!state.pointer.down) state.mouseActive = false;
    });

    window.addEventListener('blur', () => {
      if (state.mode === 'playing') pauseGame();
      state.keys.clear();
      state.pointer.down = false;
    });

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.mode === 'playing') pauseGame();
    });
  }

  resize();
  bindEvents();
  setScreen(ui.startScreen);
  ui.menuBest.textContent = state.best.toLocaleString('zh-CN');
  updateHud();
  requestAnimationFrame(tick);
})();
