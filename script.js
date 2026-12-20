(() => {
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  level: document.getElementById("level"),
  score: document.getElementById("score"),
  timer: document.getElementById("timer"),
  ammo: document.getElementById("ammo"),
  wave: document.getElementById("wave"),
  energy: document.getElementById("energyFill"),
  status: document.getElementById("status"),
  overlay: document.getElementById("overlay"),
  title: document.getElementById("messageTitle"),
  message: document.getElementById("messageText"),
  messageButton: document.getElementById("messageButton")
};

const W = canvas.width;
const H = canvas.height;
const MAX_AMMO = 6;
const keys = new Set();

const player = {
  x: W / 2,
  y: H - 65,
  radius: 17,
  speed: 260
};

let level = 1;
let score = 0;
let timer = 60;
let ammo = MAX_AMMO;
let wave = 1;
let cleared = 0;
let targets = [];
let pulses = [];
let obstacles = [];
let state = "ready";
let lastTime = 0;
let elapsed = 0;
let spawnClock = 0;
let rechargeClock = 0;
let nextTargetId = 0;

const LEVELS = {
  1: { time: 60, targetGoal: 12, spawn: 1.25, moving: false },
  2: { time: 90, targetGoal: 18, spawn: 0.9, moving: true }
};

function resetLevel() {
  const config = LEVELS[level];

  player.x = W / 2;
  player.y = H - 65;
  timer = config.time;
  ammo = MAX_AMMO;
  wave = 1;
  cleared = 0;
  targets = [];
  pulses = [];
  elapsed = 0;
  spawnClock = 0;
  rechargeClock = 0;
  obstacles = config.moving ? [
    { x: 180, y: 210, w: 125, h: 22, base: 180, range: 55 },
    { x: 590, y: 330, w: 125, h: 22, base: 590, range: 55 }
  ] : [
    { x: 130, y: 260, w: 115, h: 22, base: 130, range: 0 },
    { x: 655, y: 260, w: 115, h: 22, base: 655, range: 0 }
  ];

  state = "playing";
  ui.overlay.classList.add("hidden");
  updateHud();
}

function updateHud() {
  ui.level.textContent = level;
  ui.score.textContent = score;
  ui.timer.textContent = Math.max(0, Math.ceil(timer));
  ui.ammo.textContent = `${ammo} / ${MAX_AMMO}`;
  ui.wave.textContent = wave;
  ui.energy.style.width = `${ammo / MAX_AMMO * 100}%`;
  ui.status.textContent =
    rechargeClock > 0 ? "Recharging..." :
    ammo === 0 ? "Recharge needed" : "Ready";
}

function showMessage(title, message, buttonText) {
  ui.title.textContent = title;
  ui.message.textContent = message;
  ui.messageButton.textContent = buttonText;
  ui.overlay.classList.remove("hidden");
}

function spawnTarget() {
  if (targets.length >= 7) return;

  targets.push({
    id: nextTargetId++,
    x: 45 + Math.random() * (W - 90),
    y: 35,
    radius: 14 + Math.random() * 5,
    speed: 45 + Math.random() * 30 + level * 10,
    phase: Math.random() * 6
  });
}

function recharge() {
  if (state !== "playing" || rechargeClock > 0 || ammo === MAX_AMMO) {
    return;
  }

  rechargeClock = 1.2;
}

function firePulse() {
  if (state !== "playing" || ammo <= 0 || rechargeClock > 0) return;

  if (targets.length === 0) return;

  let nearest = null;
  let bestDistance = Infinity;

  for (const target of targets) {
    const distance = Math.hypot(
      target.x - player.x,
      target.y - player.y
    );

    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = target;
    }
  }

  if (!nearest) return;

  ammo--;

  const angle = Math.atan2(
    nearest.y - player.y,
    nearest.x - player.x
  );

  pulses.push({
    x: player.x,
    y: player.y,
    vx: Math.cos(angle) * 520,
    vy: Math.sin(angle) * 520,
    radius: 7
  });

  updateHud();
}

function circleRect(circle, rect) {
  const x = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const y = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  return Math.hypot(circle.x - x, circle.y - y) < circle.radius;
}

function movePlayer(dx, dy, dt) {
  const oldX = player.x;
  const oldY = player.y;

  player.x = Math.max(
    player.radius,
    Math.min(W - player.radius, player.x + dx * player.speed * dt)
  );

  player.y = Math.max(
    player.radius,
    Math.min(H - player.radius, player.y + dy * player.speed * dt)
  );

  if (obstacles.some(o => circleRect(player, o))) {
    player.x = oldX;
    player.y = oldY;
  }
}

function update(dt) {
  if (state !== "playing") return;

  const config = LEVELS[level];

  elapsed += dt;
  timer -= dt;
  spawnClock += dt;

  if (rechargeClock > 0) {
    rechargeClock -= dt;

    if (rechargeClock <= 0) {
      ammo = MAX_AMMO;
      rechargeClock = 0;
    }
  }

  if (spawnClock >= config.spawn) {
    spawnClock = 0;
    spawnTarget();
  }

  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a")) dx--;
  if (keys.has("arrowright") || keys.has("d")) dx++;
  if (keys.has("arrowup") || keys.has("w")) dy--;
  if (keys.has("arrowdown") || keys.has("s")) dy++;

  if (dx && dy) {
    dx *= Math.SQRT1_2;
    dy *= Math.SQRT1_2;
  }

  movePlayer(dx, dy, dt);

  if (config.moving) {
    obstacles.forEach((o, i) => {
      o.x = o.base + Math.sin(elapsed * 1.3 + i) * o.range;
    });
  }

  targets.forEach(target => {
    target.y += target.speed * dt;
    target.x += Math.sin(elapsed * 2 + target.phase) * 24 * dt;
  });

  pulses.forEach(pulse => {
    pulse.x += pulse.vx * dt;
    pulse.y += pulse.vy * dt;
  });

  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];

    if (pulse.x < 0 || pulse.x > W || pulse.y < 0 || pulse.y > H) {
      pulses.splice(i, 1);
      continue;
    }

    const hitIndex = targets.findIndex(target =>
      Math.hypot(
        pulse.x - target.x,
        pulse.y - target.y
      ) < pulse.radius + target.radius
    );

    if (hitIndex !== -1) {
      targets.splice(hitIndex, 1);
      pulses.splice(i, 1);
      score += 10;
      cleared++;

      wave = Math.floor(cleared / 4) + 1;
    }
  }

  targets = targets.filter(target => target.y < H + 25);

  if (cleared >= config.targetGoal) {
    if (level === 1) {
      state = "between";
      showMessage(
        "Level 1 complete!",
        "Excellent energy management! Level 2 adds moving barriers.",
        "Start Level 2"
      );
    } else {
      state = "won";
      showMessage(
        "Mission complete!",
        `You cleared both levels. Final score: ${score}.`,
        "Play again"
      );
    }
  }

  if (timer <= 0 && state === "playing") {
    timer = 0;
    state = "lost";
    showMessage(
      "Time expired",
      "The wave is not complete. Recharge and try again.",
      "Retry level"
    );
  }

  updateHud();
}

function drawBackground() {
  ctx.fillStyle = "#142338";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(130,190,220,0.08)";
  ctx.lineWidth = 1;

  for (let x = 0; x < W; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  for (let y = 0; y < H; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function draw() {
  drawBackground();

  obstacles.forEach(o => {
    ctx.fillStyle = "#647d91";
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.strokeStyle = "#a9d5e8";
    ctx.strokeRect(o.x, o.y, o.w, o.h);
  });

  targets.forEach(target => {
    ctx.beginPath();
    ctx.fillStyle = "#ffbd65";
    ctx.shadowColor = "#ff9c48";
    ctx.shadowBlur = 16;
    ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  pulses.forEach(pulse => {
    ctx.beginPath();
    ctx.fillStyle = "#78f3ff";
    ctx.shadowColor = "#78f3ff";
    ctx.shadowBlur = 15;
    ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  ctx.beginPath();
  ctx.fillStyle = "#70e6bd";
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#102b32";
  ctx.beginPath();
  ctx.arc(player.x, player.y, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#d9eaf6";
  ctx.font = "14px Arial";
  ctx.fillText(`Targets cleared: ${cleared} / ${LEVELS[level].targetGoal}`, 15, 24);

  if (state === "paused") {
    ctx.fillStyle = "#07111dcc";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 34px Arial";
    ctx.fillText("PAUSED", W / 2, H / 2);
    ctx.textAlign = "left";
  }
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    keys.clear();
  } else if (state === "paused") {
    state = "playing";
  }
}

function handleMessage() {
  if (state === "between") {
    level = 2;
    resetLevel();
  } else if (state === "won") {
    level = 1;
    score = 0;
    resetLevel();
  } else {
    resetLevel();
  }
}

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === "p") {
    togglePause();
    return;
  }

  if (key === "r") {
    recharge();
    return;
  }

  if (key === " " && !event.repeat) {
    firePulse();
    return;
  }

  if (state === "playing") keys.add(key);
});

document.addEventListener("keyup", event => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => keys.clear());

document.getElementById("reloadButton").addEventListener("click", recharge);
document.getElementById("pauseButton").addEventListener("click", togglePause);
document.getElementById("restartButton").addEventListener("click", resetLevel);
ui.messageButton.addEventListener("click", handleMessage);

let animationId = 0;

function frame(timestamp) {
  const dt = lastTime
    ? Math.min((timestamp - lastTime) / 1000, 0.04)
    : 0;

  lastTime = timestamp;

  if (state === "playing") update(dt);
  draw();

  animationId = requestAnimationFrame(frame);
}

function start() {
  level = 1;
  score = 0;
  resetLevel();
  showMessage(
    "Ranger Reload",
    "Use energy pulses to clear the glowing targets. Manage your charges carefully!",
    "Start Game"
  );
  state = "ready";
  cancelAnimationFrame(animationId);
  lastTime = 0;
  animationId = requestAnimationFrame(frame);
}

start();

})();
