// ==================== GAME CONFIG ====================
const API_BASE = 'https://solas-9156b5f9.base44.app/functions';
const SAVE_URL = API_BASE + '/saveHighScore';
const GET_URL = API_BASE + '/getHighScores';

// ==================== AUDIO ENGINE ====================
const Audio = {
  ctx: null,
  enabled: true,
  init() {
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  play(type) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);

    if (type === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(600, t + 0.15);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t); osc.stop(t + 0.2);
    } else if (type === 'doubleJump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(500, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.12);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t); osc.stop(t + 0.15);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.setValueAtTime(1320, t + 0.06);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t); osc.stop(t + 0.15);
    } else if (type === 'hit') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.3);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.start(t); osc.stop(t + 0.3);
    } else if (type === 'click') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(600, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.start(t); osc.stop(t + 0.05);
    }
  }
};

// ==================== CANVAS SETUP ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let W, H, GROUND_Y, SCALE;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  W = window.innerWidth;
  H = window.innerHeight;
  GROUND_Y = H * 0.78;
  SCALE = Math.max(0.7, Math.min(1.4, W / 500));
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==================== GAME STATE ====================
const game = {
  state: 'menu', // menu, playing, paused, gameover
  score: 0,
  coins: 0,
  highScore: 0,
  speed: 3,
  baseSpeed: 3,
  maxSpeed: 10,
  distance: 0,
  frameCount: 0,
  obstacles: [],
  coinsArr: [],
  particles: [],
  clouds: [],
  hills: [],
  bgOffset: 0,
  groundOffset: 0,
  obstacleTimer: 0,
  coinTimer: 0,
  nextObstacleGap: 140,
  nextCoinGap: 60,
  scoreSaved: false,
};

const player = {
  x: 80,
  y: 0,
  w: 36 * SCALE,
  h: 48 * SCALE,
  vy: 0,
  gravity: 0.65,
  jumpPower: -13.5,
  onGround: true,
  jumps: 0,
  maxJumps: 2,
  runFrame: 0,
  rotation: 0,
};

// ==================== INIT BACKGROUND ====================
function initBackground() {
  game.clouds = [];
  for (let i = 0; i < 6; i++) {
    game.clouds.push({
      x: Math.random() * W,
      y: 40 + Math.random() * (GROUND_Y * 0.35),
      size: 20 + Math.random() * 40,
      speed: 0.3 + Math.random() * 0.5,
      opacity: 0.3 + Math.random() * 0.3,
    });
  }
  game.hills = [];
  for (let i = 0; i < 5; i++) {
    game.hills.push({
      x: i * (W * 0.35),
      w: W * 0.3 + Math.random() * 80,
      h: 60 + Math.random() * 80,
      speed: 0.8,
    });
  }
}

// ==================== DRAWING ====================
function drawBackground() {
  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  skyGrad.addColorStop(0, '#1a1a3e');
  skyGrad.addColorStop(0.5, '#2d1b4e');
  skyGrad.addColorStop(1, '#4a3060');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  for (let i = 0; i < 30; i++) {
    const sx = (i * 73 + game.bgOffset * 0.1) % W;
    const sy = (i * 37) % (GROUND_Y * 0.5);
    const tw = 1 + Math.sin(game.frameCount * 0.05 + i) * 0.5;
    ctx.globalAlpha = 0.3 + tw * 0.3;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Distant hills
  game.hills.forEach(hill => {
    hill.x -= game.speed * hill.speed * 0.15;
    if (hill.x + hill.w < -50) hill.x = W + Math.random() * 50;
    ctx.fillStyle = 'rgba(80, 50, 100, 0.5)';
    ctx.beginPath();
    ctx.moveTo(hill.x, GROUND_Y);
    ctx.quadraticCurveTo(hill.x + hill.w / 2, GROUND_Y - hill.h, hill.x + hill.w, GROUND_Y);
    ctx.lineTo(hill.x + hill.w, GROUND_Y);
    ctx.fill();
  });

  // Clouds
  game.clouds.forEach(cloud => {
    cloud.x -= cloud.speed * game.speed * 0.1;
    if (cloud.x + cloud.size * 2 < 0) {
      cloud.x = W + Math.random() * 100;
      cloud.y = 40 + Math.random() * (GROUND_Y * 0.35);
    }
    ctx.fillStyle = `rgba(255,255,255,${cloud.opacity})`;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, cloud.size * 0.5, 0, Math.PI * 2);
    ctx.arc(cloud.x + cloud.size * 0.4, cloud.y - cloud.size * 0.15, cloud.size * 0.4, 0, Math.PI * 2);
    ctx.arc(cloud.x + cloud.size * 0.8, cloud.y, cloud.size * 0.45, 0, Math.PI * 2);
    ctx.arc(cloud.x + cloud.size * 0.4, cloud.y + cloud.size * 0.1, cloud.size * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  // Ground
  const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
  groundGrad.addColorStop(0, '#5c3d6e');
  groundGrad.addColorStop(0.3, '#3d2a4e');
  groundGrad.addColorStop(1, '#2a1a3e');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

  // Ground line accent
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(W, GROUND_Y);
  ctx.stroke();

  // Ground dashes
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  game.groundOffset = (game.groundOffset + game.speed) % 40;
  for (let x = -game.groundOffset; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 20);
    ctx.lineTo(x + 20, GROUND_Y + 20);
    ctx.stroke();
  }
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  
  const s = SCALE;
  const w = 36 * s;
  const h = 48 * s;

  // Shadow
  ctx.save();
  ctx.globalAlpha = player.onGround ? 0.4 : 0.15;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(0, (GROUND_Y - player.y) > 0 ? GROUND_Y - player.y : 0, w * 0.5, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body - rounded square character
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, '#00f5d4');
  bodyGrad.addColorStop(1, '#00bbf9');
  ctx.fillStyle = bodyGrad;
  
  ctx.beginPath();
  ctx.roundRect(-w/2, -h, w, h, 8 * s);
  ctx.fill();

  // Glow outline
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w/2 - 2, -h - 2, w + 4, h + 4, 10 * s);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#fff';
  const eyeY = -h + 14 * s;
  ctx.beginPath();
  ctx.arc(-7 * s, eyeY, 5 * s, 0, Math.PI * 2);
  ctx.arc(7 * s, eyeY, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = '#0f0f23';
  const pupilOffset = player.vy < 0 ? -1 : (player.vy > 2 ? 2 : 0);
  ctx.beginPath();
  ctx.arc(-7 * s, eyeY + pupilOffset * s, 3 * s, 0, Math.PI * 2);
  ctx.arc(7 * s, eyeY + pupilOffset * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.strokeStyle = '#0f0f23';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  if (player.onGround) {
    // Running mouth
    ctx.arc(0, -h + 28 * s, 5 * s, 0, Math.PI);
  } else {
    // Jumping mouth (O shape)
    ctx.arc(0, -h + 28 * s, 3 * s, 0, Math.PI * 2);
  }
  ctx.stroke();

  // Legs animation when running
  if (player.onGround) {
    const legPhase = Math.sin(game.frameCount * 0.3) * 6 * s;
    ctx.fillStyle = '#00bbf9';
    ctx.beginPath();
    ctx.roundRect(-10 * s, -2 * s, 7 * s, 6 * s + Math.abs(legPhase), 3 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(4 * s, -2 * s, 7 * s, 6 * s + Math.abs(-legPhase), 3 * s);
    ctx.fill();
  } else {
    // Tucked legs when jumping
    ctx.fillStyle = '#00bbf9';
    ctx.beginPath();
    ctx.roundRect(-10 * s, -4 * s, 7 * s, 4 * s, 3 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(4 * s, -4 * s, 7 * s, 4 * s, 3 * s);
    ctx.fill();
  }

  ctx.restore();
}

function drawObstacles() {
  game.obstacles.forEach(obs => {
    ctx.save();
    const s = SCALE;
    
    if (obs.type === 'spike') {
      // Spike obstacle
      const grad = ctx.createLinearGradient(obs.x, GROUND_Y - obs.h, obs.x, GROUND_Y);
      grad.addColorStop(0, '#f15bb5');
      grad.addColorStop(1, '#c0306f');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(obs.x, GROUND_Y);
      ctx.lineTo(obs.x + obs.w / 2, GROUND_Y - obs.h);
      ctx.lineTo(obs.x + obs.w, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(241, 91, 181, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      // Inner highlight
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.moveTo(obs.x + obs.w * 0.35, GROUND_Y);
      ctx.lineTo(obs.x + obs.w / 2, GROUND_Y - obs.h * 0.7);
      ctx.lineTo(obs.x + obs.w * 0.5, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    } else if (obs.type === 'block') {
      // Block obstacle
      const grad = ctx.createLinearGradient(obs.x, GROUND_Y - obs.h, obs.x, GROUND_Y);
      grad.addColorStop(0, '#fee440');
      grad.addColorStop(1, '#f5a623');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 6 * s);
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(254, 228, 64, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 6 * s);
      ctx.stroke();

      // Pattern
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(obs.x + 4 * s, GROUND_Y - obs.h + 4 * s, obs.w - 8 * s, 3 * s);
      ctx.fillRect(obs.x + 4 * s, GROUND_Y - 10 * s, obs.w - 8 * s, 3 * s);
    } else if (obs.type === 'tall') {
      // Tall obstacle
      const grad = ctx.createLinearGradient(obs.x, GROUND_Y - obs.h, obs.x, GROUND_Y);
      grad.addColorStop(0, '#9b5de5');
      grad.addColorStop(1, '#6a30a0');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 4 * s);
      ctx.fill();

      ctx.strokeStyle = 'rgba(155, 93, 229, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 4 * s);
      ctx.stroke();
      
      // Top glow
      ctx.fillStyle = 'rgba(0, 245, 212, 0.6)';
      ctx.beginPath();
      ctx.arc(obs.x + obs.w / 2, GROUND_Y - obs.h, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawCoins() {
  game.coinsArr.forEach(coin => {
    ctx.save();
    const s = SCALE;
    const cx = coin.x + 14 * s;
    const cy = coin.y;
    const r = 14 * s;
    
    // Spin effect
    const spin = Math.sin(game.frameCount * 0.1 + coin.x * 0.05);
    const radiusX = r * Math.abs(spin);
    
    // Coin body
    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(0.5, '#ffd700');
    grad.addColorStop(1, '#daa520');
    ctx.fillStyle = grad;
    
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(2, radiusX), r, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Inner shine
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(cx - radiusX * 0.3, cy - r * 0.3, Math.max(1, radiusX * 0.3), r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Star symbol
    if (Math.abs(spin) > 0.5) {
      ctx.fillStyle = 'rgba(255, 140, 0, 0.7)';
      ctx.font = `${10 * s}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cx, cy);
    }
    
    // Glow ring
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    
    ctx.restore();
  });
}

function drawParticles() {
  game.particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function spawnParticle(x, y, color, count = 5) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6 - 2,
      size: 2 + Math.random() * 3,
      color,
      life: 30,
      maxLife: 30,
    });
  }
}

// ==================== GAME LOGIC ====================
function resetGame() {
  game.score = 0;
  game.coins = 0;
  game.speed = game.baseSpeed;
  game.distance = 0;
  game.frameCount = 0;
  game.obstacles = [];
  game.coinsArr = [];
  game.particles = [];
  game.obstacleTimer = 0;
  game.coinTimer = 0;
  game.nextObstacleGap = 80;
  game.nextCoinGap = 60;
  game.scoreSaved = false;
  
  player.y = GROUND_Y;
  player.vy = 0;
  player.onGround = true;
  player.jumps = 0;
  
  initBackground();
  updateHUD();
}

function startGame() {
  Audio.init();
  Audio.resume();
  Audio.play('click');
  resetGame();
  game.state = 'playing';
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameOverScreen').classList.add('hidden');
  document.getElementById('pauseScreen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('touchHint').classList.remove('hidden');
  setTimeout(() => document.getElementById('touchHint').classList.add('hidden'), 3000);
}

function pauseGame() {
  if (game.state !== 'playing') return;
  game.state = 'paused';
  document.getElementById('pauseScreen').classList.remove('hidden');
  Audio.play('click');
}

function resumeGame() {
  if (game.state !== 'paused') return;
  game.state = 'playing';
  document.getElementById('pauseScreen').classList.add('hidden');
  Audio.play('click');
}

function jump() {
  if (game.state !== 'playing') return;
  if (player.jumps < player.maxJumps) {
    player.vy = player.jumpPower * (player.jumps === 0 ? 1 : 0.85);
    player.onGround = false;
    player.jumps++;
    Audio.play(player.jumps === 2 ? 'doubleJump' : 'jump');
    spawnParticle(player.x, player.y, 'rgba(0, 245, 212, 0.6)', 4);
  }
}

function spawnObstacle() {
  const s = SCALE;
  const types = ['spike', 'block', 'tall'];
  const weights = [0.4, 0.35, 0.25];
  let r = Math.random(), type, w, h;
  if (r < weights[0]) { type = 'spike'; w = 30 * s; h = 35 * s; }
  else if (r < weights[0] + weights[1]) { type = 'block'; w = 34 * s; h = 40 * s; }
  else { type = 'tall'; w = 26 * s; h = 65 * s; }

  game.obstacles.push({
    x: W + 20,
    y: GROUND_Y,
    w, h, type,
    passed: false,
  });
}

function spawnCoin() {
  const s = SCALE;
  const heights = [GROUND_Y - 50 * s, GROUND_Y - 100 * s, GROUND_Y - 150 * s];
  const y = heights[Math.floor(Math.random() * heights.length)];
  game.coinsArr.push({
    x: W + 20,
    y,
    collected: false,
  });
}

function checkCollision(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function update() {
  if (game.state !== 'playing') return;
  
  game.frameCount++;
  game.distance += game.speed;
  
  // Increase difficulty
  game.speed = Math.min(game.maxSpeed, game.baseSpeed + game.distance / 800);
  
  // Score from distance
  game.score = Math.floor(game.distance / 10) + game.coins * 5;
  
  // Player physics
  player.vy += player.gravity;
  player.y += player.vy;
  
  if (player.y >= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = 0;
    player.onGround = true;
    player.jumps = 0;
  }
  
  // Spawn obstacles
  game.obstacleTimer++;
  if (game.obstacleTimer >= game.nextObstacleGap) {
    spawnObstacle();
    game.obstacleTimer = 0;
    // Gap decreases as speed increases
    const speedFactor = game.speed / game.baseSpeed;
    game.nextObstacleGap = Math.max(45, 100 / speedFactor + Math.random() * 40);
  }
  
  // Spawn coins
  game.coinTimer++;
  if (game.coinTimer >= game.nextCoinGap) {
    spawnCoin();
    game.coinTimer = 0;
    game.nextCoinGap = 50 + Math.random() * 60;
  }
  
  // Move and check obstacles
  const playerBox = {
    x: player.x - player.w / 2 + 4,
    y: player.y - player.h + 4,
    w: player.w - 8,
    h: player.h - 4,
  };
  
  for (let i = game.obstacles.length - 1; i >= 0; i--) {
    const obs = game.obstacles[i];
    obs.x -= game.speed;
    
    const obsBox = {
      x: obs.x + 3,
      y: GROUND_Y - obs.h + 3,
      w: obs.w - 6,
      h: obs.h - 3,
    };
    
    if (checkCollision(playerBox, obsBox)) {
      gameOver();
      return;
    }
    
    if (!obs.passed && obs.x + obs.w < player.x - player.w / 2) {
      obs.passed = true;
      spawnParticle(player.x, player.y - player.h / 2, 'rgba(0, 245, 212, 0.8)', 3);
    }
    
    if (obs.x + obs.w < -50) {
      game.obstacles.splice(i, 1);
    }
  }
  
  // Move and check coins
  for (let i = game.coinsArr.length - 1; i >= 0; i--) {
    const coin = game.coinsArr[i];
    coin.x -= game.speed;
    
    const s = SCALE;
    const dx = (player.x) - (coin.x + 14 * s);
    const dy = (player.y - player.h / 2) - coin.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist < 24 * s) {
      game.coins++;
      Audio.play('coin');
      spawnParticle(coin.x + 14 * s, coin.y, 'rgba(255, 215, 0, 0.8)', 8);
      game.coinsArr.splice(i, 1);
      continue;
    }
    
    if (coin.x < -50) {
      game.coinsArr.splice(i, 1);
    }
  }
  
  // Update particles
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.2;
    p.life--;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  
  // Background offset
  game.bgOffset += game.speed;
  
  updateHUD();
}

function updateHUD() {
  document.getElementById('scoreDisplay').textContent = game.score;
  document.getElementById('coinCount').textContent = game.coins;
  document.getElementById('highScoreDisplay').textContent = game.highScore;
}

function gameOver() {
  game.state = 'gameover';
  Audio.play('hit');
  
  // Big particle burst
  for (let i = 0; i < 15; i++) {
    spawnParticle(player.x, player.y - player.h / 2, 
      ['#f15bb5', '#00f5d4', '#fee440', '#9b5de5'][Math.floor(Math.random() * 4)], 1);
  }
  
  const isNewRecord = game.score > game.highScore;
  if (isNewRecord) game.highScore = game.score;
  
  document.getElementById('finalScore').textContent = game.score;
  document.getElementById('finalBest').textContent = game.highScore;
  document.getElementById('newRecordWrap').classList.toggle('hidden', !isNewRecord);
  document.getElementById('finalBest').classList.toggle('new-record', isNewRecord);
  
  // Show game over screen after small delay for particles
  setTimeout(() => {
    document.getElementById('gameOverScreen').classList.remove('hidden');
    document.getElementById('nameInput').focus();
  }, 600);
}

// ==================== RENDER ====================
function render() {
  ctx.clearRect(0, 0, W, H);
  drawBackground();
  drawCoins();
  drawObstacles();
  drawPlayer();
  drawParticles();
}

// ==================== GAME LOOP ====================
function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

// ==================== API ====================
async function fetchHighScores() {
  try {
    const res = await fetch(GET_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const data = await res.json();
    if (data.success && data.topScores) {
      game.highScore = data.highestScore || 0;
      updateHUD();
      return data.topScores;
    }
  } catch (e) { console.error('Failed to fetch scores:', e); }
  return [];
}

async function saveHighScore(name) {
  try {
    const res = await fetch(SAVE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: name || 'Anonymous', score: game.score }),
    });
    const data = await res.json();
    if (data.success) {
      game.highScore = data.highestScore || game.score;
      updateHUD();
      return data.topScores || [];
    }
  } catch (e) { console.error('Failed to save score:', e); }
  return [];
}

function renderLeaderboard(scores, listId) {
  const list = document.getElementById(listId);
  list.innerHTML = '';
  if (scores.length === 0) {
    list.innerHTML = '<li style="color:rgba(255,255,255,0.3);font-size:13px;text-align:center;padding:10px;">No scores yet. Be the first!</li>';
    return;
  }
  scores.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    li.innerHTML = `
      <span class="lb-rank lb-rank-${i + 1 <= 3 ? i + 1 : ''}">${i + 1}</span>
      <span class="lb-name">${escapeHtml(s.playerName)}</span>
      <span class="lb-score">${s.score}</span>
    `;
    list.appendChild(li);
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==================== EVENT LISTENERS ====================
// Keyboard
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    if (game.state === 'menu') { startGame(); }
    else if (game.state === 'playing') { jump(); }
    else if (game.state === 'gameover') { /* do nothing */ }
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
  }
  if (e.code === 'Enter') {
    if (game.state === 'gameover' && !game.scoreSaved) {
      document.getElementById('saveScoreBtn').click();
    }
  }
});

// Touch / click on canvas
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (game.state === 'playing') {
    jump();
  }
});

// Buttons
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', pauseGame);
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.getElementById('restartFromPauseBtn').addEventListener('click', () => { document.getElementById('pauseScreen').classList.add('hidden'); startGame(); });
document.getElementById('quitBtn').addEventListener('click', () => {
  document.getElementById('pauseScreen').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  game.state = 'menu';
  fetchHighScores().then(scores => renderLeaderboard(scores, 'startLeaderboardList'));
  Audio.play('click');
});

document.getElementById('playAgainBtn').addEventListener('click', startGame);
document.getElementById('mainMenuBtn').addEventListener('click', () => {
  document.getElementById('gameOverScreen').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('startScreen').classList.remove('hidden');
  game.state = 'menu';
  fetchHighScores().then(scores => renderLeaderboard(scores, 'startLeaderboardList'));
  Audio.play('click');
});

document.getElementById('saveScoreBtn').addEventListener('click', async () => {
  if (game.scoreSaved) return;
  const name = document.getElementById('nameInput').value.trim() || 'Anonymous';
  const btn = document.getElementById('saveScoreBtn');
  btn.textContent = 'Saving...';
  btn.disabled = true;
  
  const scores = await saveHighScore(name);
  game.scoreSaved = true;
  btn.textContent = '✓ Saved!';
  btn.style.opacity = '0.6';
  
  renderLeaderboard(scores, 'gameOverLeaderboardList');
  fetchHighScores().then(s => renderLeaderboard(s, 'startLeaderboardList'));
});

// ==================== INIT ====================
window.addEventListener('load', () => {
  fetchHighScores().then(scores => {
    renderLeaderboard(scores, 'startLeaderboardList');
  });
  player.y = GROUND_Y;
  initBackground();
  loop();
});

// Resume audio on first interaction
document.addEventListener('click', () => Audio.resume(), { once: true });
document.addEventListener('touchstart', () => Audio.resume(), { once: true });