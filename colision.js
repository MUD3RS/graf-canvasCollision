const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const pauseBtn = document.getElementById("pauseBtn");
const resetBtn = document.getElementById("resetBtn");
const scoreCount = document.getElementById("scoreCount");
const scoreHud = document.getElementById("scoreHud");
const objectCount = document.getElementById("objectCount");
const speedLevel = document.getElementById("speedLevel");
const speedFactor = document.getElementById("speedFactor");
const statusText = document.getElementById("statusText");

const TOTAL = 25;
const GRAVITY = 440; // px/s²
const RESTITUTION = 0.62; // pérdida de energía al rebotar
const random = (min, max) => min + Math.random() * (max - min);
let canvasWidth = 0;
let canvasHeight = 0;
let objects = [];
let particles = [];
let score = 0;
let isPaused = false;
let lastTime = null;

function multiplier() {
    return score > 20 ? 2 : score > 10 ? 1.5 : 1;
}

function updateHUD() {
    scoreCount.textContent = score;
    scoreHud.textContent = score;
    objectCount.textContent = objects.length;
    const level = score > 20 ? "ALTA" : score > 10 ? "MEDIA" : "NORMAL";
    speedLevel.textContent = level;
    speedLevel.dataset.level = level.toLowerCase();
    speedFactor.textContent = multiplier().toFixed(1) + "×";
}

class Crystal {
    constructor(id) {
        this.id = id;
        this.color = `hsl(${(id * 137.5 + 180) % 360}, 95%, 65%)`;
        this.respawn();
    }
    respawn() {
        this.radius = Math.min(19, Math.max(10, canvasWidth / 45));
        this.halfHeight = this.radius * 1.25;
        this.x = random(this.radius + 1, Math.max(this.radius + 1, canvasWidth - this.radius - 1));
        this.y = this.halfHeight + 1; // siempre comienza dentro del margen superior
        this.vx = random(-65, 65);
        this.vy = random(15, 150);
        this.gravityScale = random(0.75, 1.25);
    }
    update(dt) {
        this.vy += GRAVITY * this.gravityScale * dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.x < this.radius || this.x > canvasWidth - this.radius) {
            this.x = Math.max(this.radius, Math.min(canvasWidth - this.radius, this.x));
            this.vx = -this.vx;
        }
        const floor = canvasHeight - this.halfHeight;
        if (this.y >= floor && this.vy > 0) {
            this.y = floor;
            this.vy = -this.vy * RESTITUTION;
            if (Math.abs(this.vy) < 45) this.respawn();
        }
    }
    contains(mouseX, mouseY) {
        // El rombo se define por |dx|/ancho + |dy|/alto <= 1.
        return Math.abs(mouseX - this.x) / this.radius +
               Math.abs(mouseY - this.y) / this.halfHeight <= 1;
    }
    draw(context) {
        const {x, y, radius: r, halfHeight: h, color} = this;
        context.save();
        context.translate(x, y);
        context.beginPath();
        context.moveTo(0, -h);
        context.lineTo(r, 0);
        context.lineTo(0, h);
        context.lineTo(-r, 0);
        context.closePath();
        context.shadowColor = color;
        context.shadowBlur = 14;
        context.fillStyle = color;
        context.globalAlpha = 0.35;
        context.fill();
        context.globalAlpha = 1;
        context.strokeStyle = color;
        context.lineWidth = 2;
        context.stroke();
        context.shadowBlur = 0;
        context.beginPath();
        context.moveTo(0, -h);
        context.lineTo(r * 0.35, 0);
        context.lineTo(0, h);
        context.moveTo(-r, 0);
        context.lineTo(r, 0);
        context.strokeStyle = "rgba(255,255,255,.55)";
        context.lineWidth = 1;
        context.stroke();
        context.restore();
    }
}

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    canvasWidth = rect.width;
    canvasHeight = rect.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(canvasWidth * dpr);
    canvas.height = Math.round(canvasHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const object of objects) {
        object.radius = Math.min(19, Math.max(10, canvasWidth / 45));
        object.halfHeight = object.radius * 1.25;
        object.x = Math.max(object.radius, Math.min(canvasWidth - object.radius, object.x));
        object.y = Math.max(object.halfHeight, Math.min(canvasHeight - object.halfHeight, object.y));
    }
}

function resetGame() {
    score = 0;
    particles = [];
    objects = Array.from({length: TOTAL}, (_, i) => new Crystal(i));
    isPaused = false;
    lastTime = null;
    pauseBtn.textContent = "⏸ PAUSAR";
    statusText.textContent = "SYSTEM ONLINE";
    updateHUD();
}

function burst(object) {
    for (let i = 0; i < 12; i++) {
        const angle = random(0, Math.PI * 2);
        const speed = random(45, 150);
        particles.push({x: object.x, y: object.y, vx: Math.cos(angle)*speed,
            vy: Math.sin(angle)*speed, life: 0.35, color: object.color});
    }
}

canvas.addEventListener("click", event => {
    if (isPaused || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = (event.clientX - rect.left) * canvasWidth / rect.width;
    const mouseY = (event.clientY - rect.top) * canvasHeight / rect.height;
    // Revisar del último dibujado al primero si se superponen.
    for (let i = objects.length - 1; i >= 0; i--) {
        if (objects[i].contains(mouseX, mouseY)) {
            burst(objects[i]);
            objects[i].respawn(); // sustituirlo inmediatamente, siempre quedan 25
            score++;
            updateHUD();
            break;
        }
    }
});

function drawGrid() {
    ctx.save();
    ctx.strokeStyle = "rgba(100, 205, 255, 0.075)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < canvasWidth; x += 35) {
        ctx.moveTo(x, 0); ctx.lineTo(x, canvasHeight);
    }
    for (let y = 0; y < canvasHeight; y += 35) {
        ctx.moveTo(0, y); ctx.lineTo(canvasWidth, y);
    }
    ctx.stroke();
    ctx.restore();
}

function animate(time) {
    const dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    if (!isPaused) {
        // Subpasos para evitar saltos grandes a velocidad alta.
        const scaled = dt * multiplier();
        const steps = Math.max(1, Math.ceil(scaled / 0.012));
        for (let step = 0; step < steps; step++) {
            objects.forEach(object => object.update(scaled / steps));
        }
        particles.forEach(p => { p.x += p.vx*dt; p.y += p.vy*dt; p.life -= dt; });
        particles = particles.filter(p => p.life > 0);
    }
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    drawGrid();
    objects.forEach(object => object.draw(ctx));
    ctx.save();
    particles.forEach(p => {
        ctx.globalAlpha = p.life / 0.35;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 3, 3);
    });
    ctx.restore();
    requestAnimationFrame(animate);
}

pauseBtn.addEventListener("click", () => {
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "▶ REANUDAR" : "⏸ PAUSAR";
    statusText.textContent = isPaused ? "SYSTEM PAUSED" : "SYSTEM ONLINE";
});
resetBtn.addEventListener("click", resetGame);
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
resetGame();
requestAnimationFrame(animate);
