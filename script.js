
(() => {
"use strict";

// ==========================================
// RANGER RELOAD G0314 - FIVE LEVEL GAME
// ==========================================

const canvas = document.getElementById("game");

if (!canvas) {
    console.error("Canvas with id 'game' was not found.");
    return;
}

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
    messageButton: document.getElementById("messageButton"),
    reloadButton: document.getElementById("reloadButton"),
    pauseButton: document.getElementById("pauseButton"),
    restartButton: document.getElementById("restartButton")
};

const required = Object.entries(ui);

for (const [name, element] of required) {
    if (!element) {
        console.error("Missing HTML element:", name);
        return;
    }
}

const W = canvas.width;
const H = canvas.height;

const MAX_AMMO = 6;
const keys = new Set();

// ==========================================
// PLAYER
// ==========================================

const player = {
    x: W / 2,
    y: H - 65,
    radius: 17,
    speed: 260
};

// ==========================================
// FIVE LEVEL CONFIGURATION
// ==========================================

const LEVELS = {
    1: {
        name: "Training Zone",
        time: 60,
        targetGoal: 10,
        spawn: 1.3,
        targetSpeed: 45,
        moving: false,
        obstacleCount: 2
    },

    2: {
        name: "Moving Barriers",
        time: 75,
        targetGoal: 14,
        spawn: 1.1,
        targetSpeed: 60,
        moving: true,
        obstacleCount: 2
    },

    3: {
        name: "Speed Challenge",
        time: 80,
        targetGoal: 17,
        spawn: 0.9,
        targetSpeed: 85,
        moving: false,
        obstacleCount: 3
    },

    4: {
        name: "Barrier Challenge",
        time: 90,
        targetGoal: 20,
        spawn: 0.8,
        targetSpeed: 100,
        moving: true,
        obstacleCount: 4
    },

    5: {
        name: "Final Energy Challenge",
        time: 100,
        targetGoal: 25,
        spawn: 0.65,
        targetSpeed: 120,
        moving: true,
        obstacleCount: 5
    }
};

// ==========================================
// GAME VARIABLES
// ==========================================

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

let animationId = 0;

// ==========================================
// CREATE OBSTACLES
// ==========================================

function createObstacles() {
    const config = LEVELS[level];

    const positions = [
        { x: 130, y: 230, w: 115, h: 20 },
        { x: 640, y: 300, w: 115, h: 20 },
        { x: 350, y: 160, w: 110, h: 20 },
        { x: 180, y: 380, w: 110, h: 20 },
        { x: 570, y: 430, w: 110, h: 20 }
    ];

    obstacles = positions.slice(0, config.obstacleCount).map((o, i) => ({
        x: o.x,
        y: o.y,
        w: o.w,
        h: o.h,
        base: o.x,
        range: config.moving ? 45 + i * 5 : 0,
        phase: i * 1.2
    }));
}

// ==========================================
// RESET LEVEL
// ==========================================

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

    createObstacles();

    keys.clear();

    state = "playing";

    ui.overlay.classList.add("hidden");

    updateHud();
}

// ==========================================
// HUD
// ==========================================

function updateHud() {
    const config = LEVELS[level];

    ui.level.textContent = level;
    ui.score.textContent = score;
    ui.timer.textContent = Math.max(0, Math.ceil(timer));
    ui.ammo.textContent = `${ammo} / ${MAX_AMMO}`;
    ui.wave.textContent = wave;

    ui.energy.style.width =
        `${(ammo / MAX_AMMO) * 100}%`;

    if (rechargeClock > 0) {
        ui.status.textContent = "Recharging...";
    } else if (ammo === 0) {
        ui.status.textContent = "Recharge needed";
    } else {
        ui.status.textContent = "Ready";
    }
}

// ==========================================
// MESSAGE SCREEN
// ==========================================

function showMessage(title, message, buttonText) {
    ui.title.textContent = title;
    ui.message.textContent = message;
    ui.messageButton.textContent = buttonText;

    ui.overlay.classList.remove("hidden");
}

// ==========================================
// SPAWN TARGETS
// ==========================================

function spawnTarget() {
    if (targets.length >= 7) return;

    const config = LEVELS[level];

    targets.push({
        id: nextTargetId++,

        x: 45 + Math.random() * (W - 90),

        y: 35,

        radius: 14 + Math.random() * 5,

        speed: config.targetSpeed + Math.random() * 25,

        phase: Math.random() * 6
    });
}

// ==========================================
// RECHARGE ENERGY
// ==========================================

function recharge() {
    if (
        state !== "playing" ||
        rechargeClock > 0 ||
        ammo === MAX_AMMO
    ) {
        return;
    }

    rechargeClock = 1.2;

    updateHud();
}

// ==========================================
// FIRE ENERGY PULSE
// ==========================================

function firePulse() {
    if (
        state !== "playing" ||
        ammo <= 0 ||
        rechargeClock > 0
    ) {
        return;
    }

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

// ==========================================
// COLLISION
// ==========================================

function circleRect(circle, rect) {
    const x = Math.max(
        rect.x,
        Math.min(circle.x, rect.x + rect.w)
    );

    const y = Math.max(
        rect.y,
        Math.min(circle.y, rect.y + rect.h)
    );

    return Math.hypot(
        circle.x - x,
        circle.y - y
    ) < circle.radius;
}

// ==========================================
// PLAYER MOVEMENT
// ==========================================

function movePlayer(dx, dy, dt) {
    const oldX = player.x;
    const oldY = player.y;

    player.x = Math.max(
        player.radius,
        Math.min(
            W - player.radius,
            player.x + dx * player.speed * dt
        )
    );

    player.y = Math.max(
        player.radius,
        Math.min(
            H - player.radius,
            player.y + dy * player.speed * dt
        )
    );

    if (obstacles.some(o => circleRect(player, o))) {
        player.x = oldX;
        player.y = oldY;
    }
}

// ==========================================
// LEVEL COMPLETION
// ==========================================

function completeLevel() {
    state = "between";

    if (level < 5) {
        showMessage(
            `Level ${level} complete!`,
            `Great work! You completed ${LEVELS[level].name}. Get ready for Level ${level + 1}: ${LEVELS[level + 1].name}.`,
            `Start Level ${level + 1}`
        );
    } else {
        state = "won";

        showMessage(
            "Congratulations!",
            `You completed all 5 levels! Final score: ${score}.`,
            "Play Again"
        );
    }
}

// ==========================================
// MAIN UPDATE
// ==========================================

function update(dt) {
    if (state !== "playing") return;

    const config = LEVELS[level];

    elapsed += dt;
    timer -= dt;
    spawnClock += dt;

    // Energy recharge
    if (rechargeClock > 0) {
        rechargeClock -= dt;

        if (rechargeClock <= 0) {
            ammo = MAX_AMMO;
            rechargeClock = 0;
        }
    }

    // Target spawning
    if (spawnClock >= config.spawn) {
        spawnClock = 0;
        spawnTarget();
    }

    // Player controls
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

    // Moving barriers
    obstacles.forEach(o => {
        if (config.moving) {
            o.x = o.base +
                Math.sin(elapsed * 1.3 + o.phase) * o.range;
        }
    });

    // Move targets
    targets.forEach(target => {
        target.y += target.speed * dt;

        target.x +=
            Math.sin(elapsed * 2 + target.phase) * 24 * dt;
    });

    // Move energy pulses
    pulses.forEach(pulse => {
        pulse.x += pulse.vx * dt;
        pulse.y += pulse.vy * dt;
    });

    // Check pulse collisions
    for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];

        if (
            pulse.x < 0 ||
            pulse.x > W ||
            pulse.y < 0 ||
            pulse.y > H
        ) {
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

    // Remove targets that leave the screen
    targets = targets.filter(target => target.y < H + 25);

    // Check level completion
    if (cleared >= config.targetGoal) {
        completeLevel();
        updateHud();
        return;
    }

    // Check timer
    if (timer <= 0) {
        timer = 0;
        state = "lost";

        showMessage(
            "Time expired!",
            `You cleared ${cleared} of ${config.targetGoal} targets. Try again!`,
            "Retry Level"
        );
    }

    updateHud();
}

// ==========================================
// BACKGROUND
// ==========================================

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

// ==========================================
// DRAW GAME
// ==========================================

function draw() {
    drawBackground();

    // Draw obstacles
    obstacles.forEach(o => {
        ctx.fillStyle = "#647d91";
        ctx.fillRect(o.x, o.y, o.w, o.h);

        ctx.strokeStyle = "#a9d5e8";
        ctx.strokeRect(o.x, o.y, o.w, o.h);
    });

    // Draw targets
    targets.forEach(target => {
        ctx.beginPath();

        ctx.fillStyle = "#ffbd65";
        ctx.shadowColor = "#ff9c48";
        ctx.shadowBlur = 16;

        ctx.arc(
            target.x,
            target.y,
            target.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();
        ctx.shadowBlur = 0;
    });

    // Draw pulses
    pulses.forEach(pulse => {
        ctx.beginPath();

        ctx.fillStyle = "#78f3ff";
        ctx.shadowColor = "#78f3ff";
        ctx.shadowBlur = 15;

        ctx.arc(
            pulse.x,
            pulse.y,
            pulse.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();
        ctx.shadowBlur = 0;
    });

    // Draw player
    ctx.beginPath();

    ctx.fillStyle = "#70e6bd";

    ctx.arc(
        player.x,
        player.y,
        player.radius,
        0,
        Math.PI * 2
    );

    ctx.fill();

    ctx.beginPath();
    ctx.fillStyle = "#102b32";

    ctx.arc(
        player.x,
        player.y,
        5,
        0,
        Math.PI * 2
    );

    ctx.fill();

    // Target counter
    ctx.fillStyle = "#d9eaf6";
    ctx.font = "14px Arial";

    ctx.fillText(
        `Targets cleared: ${cleared} / ${LEVELS[level].targetGoal}`,
        15,
        24
    );

    // Level name
    ctx.fillText(
        LEVELS[level].name,
        15,
        45
    );

    // Pause screen
    if (state === "paused") {
        ctx.fillStyle = "#07111dcc";
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "bold 34px Arial";

        ctx.fillText(
            "PAUSED",
            W / 2,
            H / 2
        );

        ctx.textAlign = "left";
    }
}

// ==========================================
// PAUSE AND RESUME
// ==========================================

function togglePause() {
    if (state === "playing") {
        state = "paused";
        keys.clear();
    } else if (state === "paused") {
        state = "playing";
    }
}

// ==========================================
// MESSAGE BUTTON
// ==========================================

function handleMessage() {
    if (state === "between") {
        level++;
        resetLevel();
        return;
    }

    if (state === "won") {
        level = 1;
        score = 0;
        resetLevel();
        return;
    }

    // Start game or retry current level
    resetLevel();
}

// ==========================================
// KEYBOARD CONTROLS
// ==========================================

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
        ["arrowup", "arrowdown", "arrowleft",
         "arrowright", " "].includes(key)
    ) {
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

    if (state === "playing") {
        keys.add(key);
    }
});

document.addEventListener("keyup", event => {
    keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
    keys.clear();
});

// ==========================================
// BUTTON EVENTS
// ==========================================

ui.reloadButton.addEventListener("click", recharge);

ui.pauseButton.addEventListener("click", togglePause);

ui.restartButton.addEventListener("click", resetLevel);

ui.messageButton.addEventListener("click", handleMessage);

// ==========================================
// GAME LOOP
// ==========================================

function frame(timestamp) {
    const dt = lastTime
        ? Math.min((timestamp - lastTime) / 1000, 0.04)
        : 0;

    lastTime = timestamp;

    if (state === "playing") {
        update(dt);
    }

    draw();

    animationId = requestAnimationFrame(frame);
}

// ==========================================
// START GAME
// ==========================================

function start() {
    level = 1;
    score = 0;

    resetLevel();

    showMessage(
        "Ranger Reload",
        "Welcome! Clear the glowing targets using energy pulses. Manage your energy and complete all five levels!",
        "Start Game"
    );

    state = "ready";

    cancelAnimationFrame(animationId);

    lastTime = 0;

    animationId = requestAnimationFrame(frame);
}

start();

})();
