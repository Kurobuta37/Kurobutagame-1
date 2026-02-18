// ===== スーパー黒豚サウナ (Super Kurobuta Sauna) =====
// Ver 4.0: Mario-Style Upgrade - Animation, Physics, Parallax

const SCREEN_WIDTH = 800;
const SCREEN_HEIGHT = 450;
const TILE_SIZE = 40;

// Retro Colors
const COLORS = {
    BLACK_PIG: '#2d2d2d',
    RED_PIG: '#e62e00',
    BLUE_PIG: '#0066cc',
    GROUND: '#c04000',
    GROUND_DARK: '#8B4513',
    SKY: '#5c94fc',
    ENEMY_LOUD: '#660066',
    ENEMY_PHONE: '#333333',
    ENEMY_NOTIF: '#ff00ff',
    BOSS: '#ff0000',
    QUESTION_BLOCK: '#ffd700',
    BRICK: '#b35900'
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN_WIDTH;
canvas.height = SCREEN_HEIGHT;

let audioCtx = null;
let bgmPlaying = false;
let gameState = 'title';
let currentStage = 0;
let maxUnlockedStage = 0;
let score = 0;
let coins = 0;
let gameTimer = 300;
let timerInterval = null;
let isHardMode = false;

let highScores = {
    overall: 0,
    stages: [0, 0, 0, 0, 0, 0], // 各ステージのベストスコア (Added 6th for secret boss)
    times: [999, 999, 999, 999, 999, 999], // 各ステージのベストタイム(秒)
    ranking: [0, 0, 0] // 総合ランキング Top 3
};

const HINTS = [
    "サウナの後は水風呂へ！HEATとCOOLのバランスが『整い』への鍵だブッ！",
    "外気浴（Rest Zone）でじっとしていれば体力が回復し、『整い』が発動するブッ！",
    "水分（Water）がなくなると体力が減り続けるブッ。お茶を見つけたら必ず飲むブッ！",
    "電撃攻撃（Yellow Mode）は複数の敵を貫通するブッ。囲まれた時に便利だブッ！",
    "高速移動（Green Mode）中は残像にも攻撃判定があるブッ（嘘だブッ、嘘だブッ）。",
    "シールド（Purple Mode）は一度だけダメージを無効化してくれるブッ。頼もしいブッ！",
    "コンボを繋げるとスコアが跳ね上がるブッ。敵を連続で踏みつけるんだブッ！",
    "サウナハットを被ると、サウナ内での熱ダメージを大幅に軽減できるブッ！",
    "敵を踏んだ直後にジャンプすると、より高く跳べるブッ。空中戦のコツだブッ！"
];

// Pause System
let isPaused = false;

// Combo System
let comboCount = 0;
let comboTimer = 0;
const COMBO_TIMEOUT = 180; // 約3秒 (60fps想定)
let shakeTimer = 0;

// Achievement System
let achievements = {
    first_stomp: { title: "初撃破！", desc: "敵を初めて踏みつけた", unlocked: false, icon: "👟" },
    first_totonoi: { title: "初整い！", desc: "初めてサウナ・水風呂・外気浴を完遂した", unlocked: false, icon: "✨" },
    totonoi_king: { title: "サウナ愛好家", desc: "レベル3の整いを達成した", unlocked: false, icon: "👑" },
    water_lover: { title: "水分補給の達人", desc: "お茶を5回飲んだ", unlocked: false, icon: "🍵" },
    combo_master: { title: "コンボマスター", desc: "10コンボ以上達成した", unlocked: false, icon: "🔥" },
    stage_master: { title: "完全整い", desc: "一度もダメージを受けずにステージをクリアした", unlocked: false, icon: "⭐" }
};
let achievementsUnlocked = [];
let teaDrankCount = 0;
let damageTakenInStage = 0;

// Settings
let settings = {
    bgmVolume: 0.5,
    seVolume: 0.5
};

// Sauna System - 整い (Totonoi) - Enhanced
let saunaState = {
    heat: 0,        // サウナで蓄積
    cool: 0,        // 水風呂で蓄積
    totonoi: 0,     // 整いゲージ
    isTotonoi: false,
    totonoiTimer: 0,
    totonoiLevel: 0, // 0: なし, 1: プチ, 2: 中, 3: 超

    // New: Water system
    water: 100,     // 水分ゲージ (0-100)

    // New: Loyly system
    loylyCharge: 0, // ロウリュチャージ (0-100)
    loylyActive: false,
    loylyTimer: 0,

    // New: Temperature
    roomTemp: 85,   // 室温 (80-100°C)
    waterTemp: 16,  // 水風呂温度 (12-18°C)

    // New: Sweat level
    sweatLevel: 0,  // 0: なし, 1: じんわり, 2: したたる, 3: 滝汗

    // New: Sauna hat
    hasSaunaHat: false
};

let player;
let blocks = [];
let zones = [];
let items = [];
let enemies = [];
let projectiles = [];
let particles = [];
let boss = null;
let camera;

const keys = {};

// Mobile Detect & Setup
const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
if (isMobile) {
    document.getElementById('controls-mobile').classList.remove('hidden');
    const bindBtn = (id, key) => {
        const btn = document.getElementById(id);
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; });
        btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; });
    };
    bindBtn('btn-left', 'ArrowLeft');
    bindBtn('btn-right', 'ArrowRight');
    bindBtn('btn-jump', 'Space');
    bindBtn('btn-attack', 'KeyZ');
}

let isLevelTransitioning = false;
let transitionCooldown = 0;

// Particle System
class Particle {
    constructor(x, y, type) {
        this.x = x; this.y = y;
        this.type = type;
        this.life = 30;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = -Math.random() * 5 - 2;
        this.size = 4 + Math.random() * 4;

        if (type === 'coin') {
            this.color = '#ffd700'; this.life = 40;
        } else if (type === 'steam') {
            this.color = '#fff'; this.vx = (Math.random() - 0.5) * 2; this.vy = -Math.random() * 2 - 0.5; this.life = 40 + Math.random() * 20;
        } else if (type === 'drop' || type === 'splash') {
            this.color = '#7ad'; this.vx = (Math.random() - 0.5) * 6; this.vy = -Math.random() * 6 - 2; this.life = 20 + Math.random() * 10;
        } else if (type === 'snow') {
            this.color = '#fff'; this.vx = (Math.random() - 0.5) * 1; this.vy = Math.random() * 1 + 0.5; this.life = 60;
            this.size = 2 + Math.random() * 2;
        } else if (type === 'totonoi') {
            this.color = ['#ff88ff', '#88ffff', '#ffff88', '#88ff88'][Math.floor(Math.random() * 4)];
            this.life = 50; this.vy = -Math.random() * 3 - 1; this.size = 6 + Math.random() * 6;
        } else {
            this.color = '#ffaa00';
        }
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        if (this.type === 'steam') {
            this.vy -= 0.02; // Float up
            this.size *= 1.02; // Expand
        } else if (this.type === 'splash') {
            this.vy += 0.3; // Gravity for water
        } else if (this.type === 'totonoi') {
            this.vx = Math.sin(this.life * 0.2) * 0.5;
        } else {
            this.vy += 0.2;
        }
        this.life--;
        if (this.type !== 'steam') this.size *= 0.95;
    }
    draw(ctx, cx) {
        if (this.life <= 0) return;
        ctx.globalAlpha = Math.min(1, this.life / 20);
        ctx.fillStyle = this.color;
        if (this.type === 'steam') {
            ctx.beginPath();
            ctx.arc(this.x - cx, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(this.x - cx - this.size / 2, this.y - this.size / 2, this.size, this.size);
        }
        ctx.globalAlpha = 1;
    }
}

// Spawn particles
function spawnParticles(x, y, type, count = 8) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, type));
    }
}

// Sweat particle - drips down from player
function spawnSweatDrip() {
    if (saunaState.sweatLevel >= 2) {
        const p = new Particle(player.x + Math.random() * 28, player.y + 15, 'splash');
        p.vy = Math.random() * 3 + 2; // Fall down
        p.vx = (Math.random() - 0.5) * 0.5;
        p.life = 20;
        p.size = 2;
        particles.push(p);
    }
}

// Levels
const LEVELS = [
    // Stage 1: Tutorial - Added Water Bottle and Oropo
    [
        "____________________________________________________________________________________________________",
        "_________________________________________________________________________________5__________________",
        "__________________________CCC__________________________________Q____________________________________",
        "________________________XXXXXXX__________T___________________________B______________________________",
        "P_______________________________________1_____________________*___XXXXX____________________________",
        "XXXXX___________XXXXX_________________XXXXX___________________XXXXX___________________4_____________",
        "XXXXX_______O_______________1_______________________________F_______________________________________",
        "XXXXX___________XXXXX_____XXXXX__________Y________XXXXX_____XXXXX__________S____W____R____G_________",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ],
    // Stage 2: Commute - Added Sauna Hat
    [
        "________________________________________________________________________________________________________________________",
        "_________________________________________________4_________________________________5____________________________________",
        "________________________________C__________C__________H__________________________2______________________________________",
        "_______________________________XXX________XXX__________M________________________XXXXX___________________________________",
        "P________1___________________________________________1______1__________T___________________________3________________________",
        "XXX____XXXXX_________B__________Q__________________XXXXX__XXXXX_______________________XXXXX___________________XXX_______",
        "XXX____XXXXX_______XXXXX__________________________________________F___________________________________S___W___R___G___XXX_______",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ],
    // Stage 3 - Balanced Items
    [
        "__________________________________________________________________________________________________________________________________",
        "_______________________________________________________3_______________________5__________________________________________________",
        "P_________Q_________2__________2__________Y__________XXXXX__________________________________*_____________XXXXXXX__________________",
        "XXX____1__________XXXXX______XXXXX________________________________1______1__________O_____XXXXX___________________4_______________",
        "XXX__XXXXX___________________M______________B___________________XXXXX__XXXXX____________________________________________XXX_______",
        "XXX__XXXXX_______H________________________XXXXX_______________________________________________________S___W___R___G_____XXX_______",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ],
    // Stage 4 - Scattered Items
    [
        "________________________________________________________________________________________________________________________________________________________________",
        "_________________________________5______________________________________________________________________4________________________________________________________",
        "P_______F_____________B_____Y_______F_____T_______B_______O_________________________Q___________________________________________________________________________",
        "XXX___XXXXX_________XXXXX_________XXXXX_________XXXXX__________2_______2_______2__________M_____________________________________________________________________",
        "XXX___________1_____________1_____________1___________H_______XXXXX___XXXXX___XXXXX___________3_______3_______3____________________________XXX___________________",
        "XXX_________XXXXX_________XXXXX_________XXXXX______________________________________________XXXXX___XXXXX___XXXXX_XXXXXXXXXXXXXXXXXXXXXXX_S___W___R___G_________",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX____________________________________XXXXX___XXXXX___XXXXX_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ],
    // Stage 5: Boss - Pre-boss items and Sauna cycle
    [
        "____________________________________________________________________________________________________________________________________________________",
        "____________________________________________________________________________________________________________________________________________________",
        "_________________T_________Y_________M_________Q___________O___________H____________________________________________________________________________",
        "P__________*___________F___________B________________________________________________K__________________S_________W_________R________________________",
        "XXX______XXXXX_______XXXXX_______XXXXX_________1__________1_______________________XXXXX_____________________________________________________________",
        "XXX______XXXXX_______XXXXX_______XXXXX_______XXXXX______XXXXX_____________________XXXXX_____________________________________________________________",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ],
    // Stage 6: Secret Final Boss - Creator Black Pig
    [
        "____________________________________________________________________________________________________________________________________________________",
        "P________T________Y________M________________________________________________________________________________________________________________________",
        "XXX___Q___O___H___*___F___B___Q___O___H_____________________________________________________________________________________________________________",
        "XXX___M___T___Y___Q___*___O___H___B___F_____________________________________________________________________________________________________________",
        "XXX___H___O___Q___*___M___T___Y___B___F___________________Z___________________________________G_____________________________________________________",
        "XXX___F___B___Q___O___H___*___M___T___Y__________S______W______R____________________________________________________________________________________",
        "XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
    ]
];

// Entity Base Class
class Entity {
    constructor(x, y, w, h) {
        this.x = x; this.y = y;
        this.width = w; this.height = h;
        this.vx = 0; this.vy = 0;
        this.markedForDeletion = false;
    }
    checkCollision(other) {
        return (this.x < other.x + other.width && this.x + this.width > other.x &&
            this.y < other.y + other.height && this.y + this.height > other.y);
    }
}

// Player Class with Mario-style physics and animation
class Player extends Entity {
    constructor(x, y) {
        super(x, y, 28, 32);
        this.hp = 3;
        this.mode = 'normal';
        this.maxSpeed = 5;
        this.acceleration = 0.4;
        this.friction = 0.15;
        this.jumpPower = -13;
        this.onGround = false;
        this.jumpCount = 0;
        this.invincibleTimer = 0;
        this.starTimer = 0;
        this.facingRight = true;
        this.spacePressed = false;

        // Animation
        this.animFrame = 0;
        this.animTimer = 0;
        this.runCycle = 0;
        this.isRunning = false;
        this.isDashing = false;

        // Wall kick
        this.touchingWallLeft = false;
        this.touchingWallRight = false;

        // Extra Jump logic
        this.extraJumpTimer = 0;
    }

    update() {
        // Dash check
        this.isDashing = keys['ShiftLeft'] || keys['ShiftRight'];
        let currentMaxSpeed = this.isDashing ? 8 : this.maxSpeed;
        if (this.mode === 'green') currentMaxSpeed *= 1.5;
        const currentAccel = this.isDashing ? 0.6 : this.acceleration;

        // Mario-style acceleration/deceleration
        if (keys['ArrowRight']) {
            this.vx += currentAccel;
            this.facingRight = true;
            this.isRunning = true;
        } else if (keys['ArrowLeft']) {
            this.vx -= currentAccel;
            this.facingRight = false;
            this.isRunning = true;
        } else {
            // Friction
            this.isRunning = false;
            if (this.onGround) {
                this.vx *= (1 - this.friction);
                if (Math.abs(this.vx) < 0.1) this.vx = 0;
            } else {
                this.vx *= 0.98;
            }
        }

        // Clamp speed
        this.vx = Math.max(-currentMaxSpeed, Math.min(currentMaxSpeed, this.vx));

        // Animation update
        if (this.isRunning && this.onGround) {
            this.animTimer++;
            if (this.animTimer > (this.isDashing ? 3 : 5)) {
                this.animTimer = 0;
                this.runCycle = (this.runCycle + 1) % 4;
            }
        } else if (!this.onGround) {
            this.runCycle = 0;
        }

        // Jump with wall kick
        if (keys['Space']) {
            if (!this.spacePressed) {
                const maxJumps = this.extraJumpTimer > 0 ? 5 : 3;
                if (this.onGround || this.jumpCount < maxJumps) {
                    this.vy = this.jumpPower * (this.onGround ? 1 : 0.85);
                    this.jumpCount++;
                    this.onGround = false;
                    playSound('jump');
                }
                this.spacePressed = true;
            }
        } else {
            this.spacePressed = false;
            // Short hop
            if (this.vy < -5) this.vy = -5;
        }

        if (keys['KeyZ']) { this.attack(); keys['KeyZ'] = false; }

        // Gravity
        this.vy += 0.55;
        if (this.vy > 12) this.vy = 12;

        this.y += this.vy;
        this.x += this.vx;

        // Collision
        this.onGround = false;
        this.touchingWallLeft = false;
        this.touchingWallRight = false;

        for (let b of blocks) {
            if (this.checkCollision(b)) {
                const ox = (this.width + b.width) / 2 - Math.abs((this.x + this.width / 2) - (b.x + b.width / 2));
                const oy = (this.height + b.height) / 2 - Math.abs((this.y + this.height / 2) - (b.y + b.height / 2));

                if (ox < oy) {
                    if (this.x < b.x) {
                        this.x = b.x - this.width;
                        this.touchingWallRight = true;
                    } else {
                        this.x = b.x + b.width;
                        this.touchingWallLeft = true;
                    }
                    this.vx = 0;
                } else {
                    if (this.y < b.y) {
                        this.y = b.y - this.height;
                        this.onGround = true;
                        this.vy = 0;
                        this.jumpCount = 0;
                    } else {
                        this.y = b.y + b.height;
                        this.vy = 1;
                        // Hit block from below
                        if (b.isQuestion && !b.used) {
                            b.used = true;
                            // Random item from block
                            const r = Math.random();
                            let itemType = 'coin';
                            if (r < 0.08) itemType = 'fire';
                            else if (r < 0.16) itemType = 'blue';
                            else if (r < 0.22) itemType = 'green';
                            else if (r < 0.28) itemType = 'yellow';
                            else if (r < 0.34) itemType = 'purple';
                            else if (r < 0.38) itemType = 'star';
                            else if (r < 0.50) itemType = 'towel';
                            else if (r < 0.65) itemType = 'water_bottle';
                            else if (r < 0.75) itemType = 'extra_jump';
                            else if (r < 0.80) itemType = 'sauna_hat';

                            if (itemType === 'coin') {
                                spawnParticles(b.x + 20, b.y, 'coin', 5);
                                coins++;
                                score += 100;
                                playSound('coin');
                            } else {
                                // Spawn actual item entity
                                items.push({
                                    x: b.x, y: b.y - 40, width: 40, height: 40,
                                    type: itemType, active: true
                                });
                                playSound('powerup');
                            }
                        }
                    }
                }
            }
        }

        if (this.invincibleTimer > 0) this.invincibleTimer--;
        if (this.starTimer > 0) this.starTimer--;
        if (this.extraJumpTimer > 0) this.extraJumpTimer--;

        // Stage 1-3: Don't die from falling, just bounce back or keep on screen
        if (this.y > SCREEN_HEIGHT + 100) {
            if (currentStage < 3) {
                this.y = SCREEN_HEIGHT - 80;
                this.vy = -15; // Bounce back up
                this.takeDamage(0); // Optional: no damage but show effect
            } else {
                this.takeDamage(999);
            }
        }
    }


    attack() {
        if (this.mode === 'red') {
            projectiles.push(new Projectile(this.x, this.y, this.facingRight ? 10 : -10, 0, 'fire'));
            playSound('fire');
        } else if (this.mode === 'blue') {
            projectiles.push(new Projectile(this.x, this.y, this.facingRight ? 6 : -6, -4, 'water'));
        } else if (this.mode === 'yellow') {
            // Thunder attack - Piercing
            projectiles.push(new Projectile(this.x, this.y, this.facingRight ? 12 : -12, 0, 'thunder'));
            playSound('fire');
        } else if (this.mode === 'normal' || this.mode === 'green' || this.mode === 'purple') {
            // Blower attack (風攻撃) - ノックバックのみ、ダメージなし
            projectiles.push(new Projectile(this.x, this.y, this.facingRight ? 8 : -8, 0, 'blower'));
            playSound('blower');
        }
    }


    takeDamage(amount) {
        if (this.invincibleTimer > 0 || this.starTimer > 0) return;

        // Shield check
        if (this.hasShield) {
            this.hasShield = false;
            this.invincibleTimer = 60;
            spawnParticles(this.x + 15, this.y + 15, 'star', 10);
            playSound('damage');
            return;
        }

        spawnParticles(this.x + 15, this.y + 15, 'damage', 10);

        if (this.mode !== 'normal') {
            this.mode = 'normal';
            this.invincibleTimer = 90;
        } else {
            this.hp -= amount;
            this.invincibleTimer = 90;
            damageTakenInStage++;
            shakeTimer = 20; // Trigger screen shake
        }
        playSound('damage');
        canvas.style.transform = `translate(${Math.random() * 8 - 4}px, ${Math.random() * 8 - 4}px)`;
        setTimeout(() => canvas.style.transform = 'translate(0,0)', 150);
    }

    transform(type) {
        spawnParticles(this.x + 15, this.y + 15, 'star', 15);
        playSound('buhi'); // ブヒっ！
        if (type === 'star') {
            this.starTimer = 600;
            playSound('powerup');
        } else {
            this.mode = type;
            if (this.mode === 'purple') this.hasShield = true;
            score += 1000;
            playSound('powerup');
        }
    }

    setExtraJump(duration) {
        this.extraJumpTimer = duration;
    }

    draw(ctx, cx, cy) {
        if (this.invincibleTimer > 0 && Math.floor(Date.now() / 50) % 2 === 0) return;

        const x = this.x - cx;
        const y = this.y - cy;

        // After-images for yellow mode
        if (this.mode === 'yellow' && Math.abs(this.vx) > 2) {
            ctx.globalAlpha = 0.3;
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(x - this.vx * 2, y, this.width, this.height);
            ctx.fillRect(x - this.vx * 4, y, this.width, this.height);
            ctx.globalAlpha = 1.0;
        }

        // Shield for purple mode
        if (this.hasShield) {
            ctx.strokeStyle = '#aa00ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x + this.width / 2, y + this.height / 2, 25 + Math.sin(Date.now() / 100) * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 0.2;
            ctx.fillStyle = '#aa00ff';
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }

        // Rainbow for star power
        let bodyColor = COLORS.BLACK_PIG;
        if (this.starTimer > 0) {
            const rainbow = ['#ff0000', '#ff7700', '#ffff00', '#00ff00', '#0077ff', '#8800ff'];
            bodyColor = rainbow[Math.floor(Date.now() / 60) % rainbow.length];
        } else if (this.mode === 'red') bodyColor = COLORS.RED_PIG;
        else if (this.mode === 'blue') bodyColor = COLORS.BLUE_PIG;
        else if (this.mode === 'green') bodyColor = '#00aa00';
        else if (this.mode === 'yellow') bodyColor = '#ffcc00';
        else if (this.mode === 'purple') bodyColor = '#aa00ff';

        // Body
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(x + 14, y + 20, 14, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Ears
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 10); ctx.lineTo(x + 0, y + 0); ctx.lineTo(x + 12, y + 6);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 24, y + 10); ctx.lineTo(x + 28, y + 0); ctx.lineTo(x + 16, y + 6);
        ctx.fill(); ctx.stroke();

        // Running legs animation
        const legOffset = this.onGround ? Math.sin(this.runCycle * Math.PI / 2) * 4 : 2;
        ctx.fillStyle = bodyColor;
        ctx.fillRect(x + 5, y + 28, 6, 6 + legOffset);
        ctx.fillRect(x + 17, y + 28, 6, 6 - legOffset);
        ctx.strokeRect(x + 5, y + 28, 6, 6 + legOffset);
        ctx.strokeRect(x + 17, y + 28, 6, 6 - legOffset);

        // Face
        const eyeX = this.facingRight ? x + 8 : x + 4;
        const eyeY = y + 16;

        let expression = 'normal';
        if (this.invincibleTimer > 0) expression = 'damaged';
        else if (saunaState.totonoiLevel > 0) expression = 'happy';
        else if (this.vy < -2) expression = 'jumping';

        ctx.fillStyle = 'black';
        if (expression === 'damaged') {
            // X X eyes
            ctx.strokeStyle = 'black'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(eyeX, eyeY); ctx.lineTo(eyeX + 6, eyeY + 6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(eyeX + 6, eyeY); ctx.lineTo(eyeX, eyeY + 6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(eyeX + 10, eyeY); ctx.lineTo(eyeX + 16, eyeY + 6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(eyeX + 16, eyeY); ctx.lineTo(eyeX + 10, eyeY + 6); ctx.stroke();
        } else if (expression === 'happy') {
            // ^ ^ eyes
            ctx.strokeStyle = 'black'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(eyeX, eyeY + 5); ctx.lineTo(eyeX + 3, eyeY); ctx.lineTo(eyeX + 6, eyeY + 5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(eyeX + 10, eyeY + 5); ctx.lineTo(eyeX + 13, eyeY); ctx.lineTo(eyeX + 16, eyeY + 5); ctx.stroke();
        } else if (expression === 'jumping') {
            // Wide eyes
            ctx.beginPath(); ctx.arc(eyeX + 3, eyeY + 3, 3, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(eyeX + 13, eyeY + 3, 3, 0, Math.PI * 2); ctx.fill();
        } else {
            // Normal dot eyes
            ctx.fillRect(eyeX + 2, eyeY + 2, 3, 4);
            ctx.fillRect(eyeX + 12, eyeY + 2, 3, 4);
        }

        // Nose
        ctx.fillStyle = '#ffaaaa';
        const noseX = this.facingRight ? x + 22 : x + 6;
        ctx.beginPath(); ctx.ellipse(noseX, y + 22, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cc8888';
        ctx.beginPath(); ctx.arc(noseX - 2, y + 22, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(noseX + 2, y + 22, 1.5, 0, Math.PI * 2); ctx.fill();

        // Sauna Hat (if equipped)
        if (saunaState.hasSaunaHat) {
            ctx.fillStyle = '#8B4513';
            ctx.beginPath();
            ctx.ellipse(x + 14, y - 2, 14, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(x + 2, y - 2);
            ctx.lineTo(x + 14, y - 12);
            ctx.lineTo(x + 26, y - 2);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#654321';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }
}

// Enemy Class
class Enemy extends Entity {
    constructor(x, y, type) {
        super(x, y, 30, 30);
        this.type = type;
        this.hp = 1;
        this.startX = x;
        this.startY = y;
        this.vx = -2;
        this.timer = 0;
        this.animFrame = 0;
        if (this.type === '2') this.vx = 0;
        if (this.type === '3') { this.vx = -3; this.amplitude = 50; }
        if (this.type === '4') { this.vx = -5; this.width = 20; this.height = 20; } // Running Kid
        if (this.type === '5') { this.vx = -1.5; this.amplitude = 80; this.opacity = 0.5; } // Steam Ghost
        if (isHardMode) this.vx *= 1.5;
    }

    update() {
        this.animFrame = (this.animFrame + 0.1) % 2;

        if (this.type === '1') {
            this.x += this.vx;
            if (Math.abs(this.x - this.startX) > 100) this.vx *= -1;
        } else if (this.type === '2') {
            this.timer++;
            if (this.timer > (isHardMode ? 50 : 100)) {
                projectiles.push(new Projectile(this.x, this.y, -4, 0, 'notify_bullet'));
                this.timer = 0;
                playSound('enemy');
            }
        } else if (this.type === '3') {
            this.x += this.vx;
            this.y = this.startY + Math.sin(this.x * 0.05) * this.amplitude;
        } else if (this.type === '4') {
            this.x += this.vx;
            if (Math.abs(this.x - this.startX) > 250) this.vx *= -1;
        } else if (this.type === '5') {
            this.x += this.vx;
            this.y = this.startY + Math.cos(this.x * 0.03) * this.amplitude;
            if (Math.abs(this.x - this.startX) > 300) this.vx *= -1;
        }
    }

    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;
        const bounce = Math.floor(this.animFrame) * 2;

        if (this.type === '1') {
            // Loud talker - goomba style
            ctx.fillStyle = '#8B4513';
            ctx.beginPath();
            ctx.ellipse(x + 15, y + 20 - bounce, 15, 12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000'; ctx.stroke();

            // Angry eyebrows and mouth
            ctx.fillStyle = 'white';
            ctx.beginPath(); ctx.arc(x + 10, y + 15, 4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 20, y + 15, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'black';
            ctx.beginPath(); ctx.arc(x + 10, y + 15, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 20, y + 15, 2, 0, Math.PI * 2); ctx.fill();

            // Speech lines
            ctx.strokeStyle = '#ff0';
            ctx.beginPath();
            ctx.moveTo(x + 30, y + 5); ctx.lineTo(x + 38, y + 2);
            ctx.moveTo(x + 30, y + 10); ctx.lineTo(x + 40, y + 10);
            ctx.moveTo(x + 30, y + 15); ctx.lineTo(x + 38, y + 18);
            ctx.stroke();
        } else if (this.type === '2') {
            // Phone zombie - koopa style
            ctx.fillStyle = '#444';
            ctx.fillRect(x + 5, y + 5, 20, 25);
            ctx.strokeStyle = '#000'; ctx.strokeRect(x + 5, y + 5, 20, 25);

            // Phone screen glow
            ctx.fillStyle = '#00ff00';
            ctx.fillRect(x + 8, y + 8, 14, 10);

            // Zombie eyes
            ctx.fillStyle = '#ff0000';
            ctx.beginPath(); ctx.arc(x + 11, y + 22, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 19, y + 22, 2, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === '3') {
            // Notification - flying
            ctx.fillStyle = '#ff00ff';
            ctx.beginPath();
            ctx.moveTo(x + 15, y);
            ctx.lineTo(x + 25, y + 15);
            ctx.lineTo(x + 20, y + 30);
            ctx.lineTo(x + 10, y + 30);
            ctx.lineTo(x + 5, y + 15);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.stroke();

            ctx.fillStyle = '#fff';
            ctx.font = '12px Arial';
            ctx.fillText('!', x + 12, y + 20);
        } else if (this.type === '4') {
            // Running Kid
            ctx.fillStyle = '#ff66aa';
            ctx.beginPath();
            ctx.arc(x + 10, y + 10 + bounce, 10, 0, Math.PI * 2);
            ctx.fill();
            // Tiny legs
            ctx.fillRect(x + 4, y + 18, 4, 4);
            ctx.fillRect(x + 12, y + 18, 4, 4);
        } else if (this.type === '5') {
            // Steam Ghost
            ctx.globalAlpha = 0.4 + Math.sin(Date.now() / 200) * 0.2;
            ctx.fillStyle = '#eee';
            ctx.beginPath();
            ctx.arc(x + 15, y + 15, 15, Math.PI, 0);
            ctx.lineTo(x + 30, y + 30);
            ctx.lineTo(x + 22, y + 25);
            ctx.lineTo(x + 15, y + 30);
            ctx.lineTo(x + 8, y + 25);
            ctx.lineTo(x, y + 30);
            ctx.fill();
            ctx.globalAlpha = 1.0;
            // Ghost eyes
            ctx.fillStyle = '#666';
            ctx.beginPath(); ctx.arc(x + 10, y + 12, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 20, y + 12, 2, 0, Math.PI * 2); ctx.fill();
        }
    }
}

// Boss Class - Now with movement!
class Boss extends Entity {
    constructor(x, y) {
        super(x, y, 60, 60);
        this.hp = isHardMode ? 20 : 10;
        this.maxHp = this.hp;
        this.timer = 0;
        this.phase = 1;
        this.startX = x;
        this.startY = y;
        this.moveDir = -1;
        this.jumpTimer = 0;
        this.onGround = true;
        this.vy = 0;
        this.animFrame = 0;
    }
    update() {
        this.timer++;
        this.animFrame += 0.1;

        // Movement - left and right patrol
        const moveSpeed = isHardMode ? 3 : 2;
        const moveRange = isHardMode ? 150 : 100;
        this.x += this.moveDir * moveSpeed;
        if (this.x < this.startX - moveRange || this.x > this.startX + moveRange) {
            this.moveDir *= -1;
        }

        // Jump periodically
        this.jumpTimer++;
        const jumpInterval = isHardMode ? 80 : 120;
        if (this.jumpTimer > jumpInterval && this.onGround) {
            this.vy = -12;
            this.onGround = false;
            this.jumpTimer = 0;
        }

        // Gravity
        this.vy += 0.5;
        this.y += this.vy;
        if (this.y >= this.startY) {
            this.y = this.startY;
            this.vy = 0;
            this.onGround = true;
        }

        // Fire projectiles
        const fireRate = this.hp <= this.maxHp / 2 ? (isHardMode ? 40 : 50) : (isHardMode ? 60 : 80);
        if (this.timer > fireRate) {
            // Aim at player
            const dx = player.x - this.x;
            const dy = player.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const speed = isHardMode ? 7 : 5;
            projectiles.push(new Projectile(this.x, this.y + 30, (dx / dist) * speed, (dy / dist) * speed * 0.5, 'heatwave'));

            if (this.hp <= this.maxHp / 2) {
                // Phase 2: spread shot
                projectiles.push(new Projectile(this.x, this.y + 20, -6, -3, 'heatwave'));
                projectiles.push(new Projectile(this.x, this.y + 20, -6, 3, 'heatwave'));
            }
            this.timer = 0;
            playSound('enemy');
        }
    }
    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;
        const bounce = Math.sin(this.animFrame) * 3;

        // Shadow when jumping
        if (!this.onGround) {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.ellipse(x + 30, this.startY - cy + 55, 25, 8, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // Boss body with bounce
        ctx.fillStyle = this.hp <= this.maxHp / 2 ? '#ff3300' : '#cc0000';
        ctx.beginPath();
        ctx.ellipse(x + 30, y + 35 + bounce, 30, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();

        // Crown
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 15 + bounce);
        ctx.lineTo(x + 15, y - 5 + bounce); ctx.lineTo(x + 20, y + 10 + bounce);
        ctx.lineTo(x + 30, y - 10 + bounce); ctx.lineTo(x + 40, y + 10 + bounce);
        ctx.lineTo(x + 45, y - 5 + bounce); ctx.lineTo(x + 50, y + 15 + bounce);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke();

        // Angry eyes - follow player direction
        const eyeOffsetX = this.moveDir > 0 ? 3 : -3;
        ctx.fillStyle = 'white';
        ctx.beginPath(); ctx.arc(x + 20, y + 30 + bounce, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 40, y + 30 + bounce, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = this.hp <= this.maxHp / 2 ? '#ffff00' : '#ff0000';
        ctx.beginPath(); ctx.arc(x + 20 + eyeOffsetX, y + 30 + bounce, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 40 + eyeOffsetX, y + 30 + bounce, 4, 0, Math.PI * 2); ctx.fill();

        // Angry eyebrows
        ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 20 + bounce); ctx.lineTo(x + 28, y + 24 + bounce);
        ctx.moveTo(x + 48, y + 20 + bounce); ctx.lineTo(x + 32, y + 24 + bounce);
        ctx.stroke();

        // HP Bar
        ctx.fillStyle = '#000'; ctx.fillRect(x - 10, y - 30, 80, 14);
        const hpColor = this.hp <= this.maxHp / 2 ? '#ff6600' : '#ff0000';
        ctx.fillStyle = hpColor; ctx.fillRect(x - 8, y - 28, 76 * (this.hp / this.maxHp), 10);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x - 10, y - 30, 80, 14);

        ctx.fillStyle = '#fff'; ctx.font = '8px "Press Start 2P"';
        ctx.fillText(isHardMode ? 'HARD BOSS' : 'BOSS', x + 5, y - 35);
    }
}

// Secret Final Boss: Creator Black Pig (Based on user image)
class FinalBoss extends Boss {
    constructor(x, y) {
        super(x, y);
        this.width = 80;
        this.height = 100;
        this.hp = isHardMode ? 60 : 30; // 30 hits as requested (doubled for hard mode)
        this.maxHp = this.hp;
        this.movementType = 'center';
        this.speechTimer = 0;
        this.currentSpeech = "";
        this.quotes = [
            "ブヒッ！サウナの極意を教えてやろう！",
            "ロウリュの熱波を受け止めてみろ！",
            "水風呂の冷たさ、それが試練だ！",
            "整うには、このブロワーが必要だ！",
            "私は黒豚サウナーの創造主なり！",
            "人生は、熱さと冷たさの繰り返しブッ！"
        ];
    }

    update() {
        super.update();
        // Custom movement: stay more centered
        const targetX = this.startX;
        this.x += (targetX - this.x) * 0.05;

        // Dialogue logic
        this.speechTimer--;
        if (this.speechTimer <= 0) {
            this.currentSpeech = this.quotes[Math.floor(Math.random() * this.quotes.length)];
            this.speechTimer = 180; // Show for 3 seconds
        }

        // Custom attack: Powerful heatwaves from a blower
        if (this.timer % (isHardMode ? 30 : 60) === 0) {
            playSound('blower');
            for (let i = -1; i <= 1; i++) {
                projectiles.push(new Projectile(this.x + 40, this.y + 40, -8, i * 2, 'heatwave'));
            }
        }
    }

    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;
        const bounce = Math.sin(this.animFrame) * 5;

        // Dialogue Bubble
        if (this.currentSpeech && this.speechTimer > 30) {
            ctx.fillStyle = 'white';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x - 50, y - 90 + bounce, 240, 35, 8);
            ctx.fill(); ctx.stroke();

            ctx.fillStyle = 'black';
            ctx.font = '12px "Arial"';
            ctx.textAlign = 'center';
            ctx.fillText(this.currentSpeech, x + 70, y - 68 + bounce);
            ctx.textAlign = 'left';
        }

        // Human body (Sun-tanned)
        ctx.fillStyle = '#d2b48c';
        ctx.fillRect(x + 20, y + 40 + bounce, 40, 60); // Torso

        // Arms holding blower
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#d2b48c';
        ctx.beginPath();
        ctx.moveTo(x + 20, y + 60 + bounce);
        ctx.lineTo(x, y + 70 + bounce);
        ctx.stroke();

        // Blower (Black machine)
        ctx.fillStyle = '#111';
        ctx.fillRect(x - 10, y + 60 + bounce, 30, 20); // Base
        ctx.fillRect(x - 20, y + 65 + bounce, 20, 10); // Nozzle

        // Black Pig Mask (The creator)
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.roundRect(x + 15, y + bounce, 50, 60, 15);
        ctx.fill();

        // Pig features on mask
        ctx.fillStyle = '#333';
        ctx.beginPath(); ctx.arc(x + 30, y + 25 + bounce, 5, 0, Math.PI * 2); ctx.fill(); // Eye
        ctx.beginPath(); ctx.arc(x + 50, y + 25 + bounce, 5, 0, Math.PI * 2); ctx.fill(); // Eye

        // Snout
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.ellipse(x + 40, y + 40 + bounce, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // HP Bar (Larger for final boss)
        ctx.fillStyle = '#000'; ctx.fillRect(x - 20, y - 40, 120, 20);
        const hpPercent = this.hp / this.maxHp;
        const hpColor = `hsl(${hpPercent * 120}, 100%, 50%)`;
        ctx.fillStyle = hpColor; ctx.fillRect(x - 18, y - 38, 116 * hpPercent, 16);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x - 20, y - 40, 120, 20);

        ctx.fillStyle = '#ffcc00'; ctx.font = '12px "Press Start 2P"';
        ctx.fillText('CREATOR KUROBUTA', x - 10, y - 45);
    }
}

// Projectile Class
class Projectile extends Entity {
    constructor(x, y, vx, vy, type) {
        super(x, y, 15, 15);
        this.vx = vx; this.vy = vy;
        this.type = type;
        this.life = 100;
        this.animFrame = 0;
        this.hitEnemies = []; // For piercing
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.animFrame += 0.3;
        if (this.type === 'water') this.vy += 0.15;
        if (this.type === 'fire') this.vy += 0.02;
        this.life--;
        if (this.life <= 0) this.markedForDeletion = true;
    }
    draw(ctx, cx, cy) {
        const x = this.x - cx;
        const y = this.y - cy;
        const pulse = Math.sin(this.animFrame) * 2;

        if (this.type === 'fire') {
            ctx.fillStyle = '#ff4400';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 8 + pulse, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffaa00';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 5, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'water') {
            ctx.fillStyle = '#00aaff';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 7 + pulse, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#88ddff';
            ctx.beginPath(); ctx.arc(x + 5, y + 5, 3, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'heatwave') {
            ctx.fillStyle = '#ff0000';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 10 + pulse, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ff8800';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 6, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'notify_bullet') {
            ctx.fillStyle = '#ff00ff';
            ctx.beginPath(); ctx.arc(x + 7, y + 7, 6 + pulse, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'thunder') {
            // Thunder effect - Electric bolt
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, y + 7);
            for (let i = 1; i < 4; i++) {
                ctx.lineTo(x + i * 5, y + 7 + (i % 2 === 0 ? 5 : -5));
            }
            ctx.stroke();
            // Glow
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffff00';
            ctx.stroke();
            ctx.shadowBlur = 0;
        } else if (this.type === 'blower') {
            // Blower wind effect - 風のビジュアル
            ctx.strokeStyle = '#aaddff';
            ctx.lineWidth = 3;
            ctx.globalAlpha = 0.7;
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.moveTo(x + i * 8, y + 7 + Math.sin(this.animFrame + i) * 3);
                ctx.lineTo(x + 15 + i * 8, y + 7 + Math.sin(this.animFrame + i + 0.5) * 3);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
    }
}

// Audio
function initAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;

    if (type === 'jump') {
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.15);
        osc.start(now); osc.stop(now + 0.15);
    } else if (type === 'coin') {
        osc.frequency.setValueAtTime(988, now);
        osc.frequency.setValueAtTime(1319, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.15);
        osc.start(now); osc.stop(now + 0.15);
    } else if (type === 'damage') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.linearRampToValueAtTime(50, now + 0.2);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.start(now); osc.stop(now + 0.2);
    } else if (type === 'powerup') {
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(784, now + 0.2);
        osc.frequency.setValueAtTime(1047, now + 0.3);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.4);
        osc.start(now); osc.stop(now + 0.4);
    } else if (type === 'fire') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.linearRampToValueAtTime(200, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
    } else if (type === 'enemy') {
        osc.frequency.setValueAtTime(150, now);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.08);
        osc.start(now); osc.stop(now + 0.08);
    } else if (type === 'stomp') {
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
    } else if (type === 'buhi') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(600, now + 0.05);
        osc.frequency.linearRampToValueAtTime(400, now + 0.1);
        osc.frequency.linearRampToValueAtTime(500, now + 0.15);
        osc.frequency.linearRampToValueAtTime(200, now + 0.25);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.linearRampToValueAtTime(0.1, now + 0.1);
        gain.gain.linearRampToValueAtTime(0, now + 0.25);
        osc.start(now); osc.stop(now + 0.25);
    } else if (type === 'steam') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.linearRampToValueAtTime(50, now + 0.5);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.5);
        osc.start(now); osc.stop(now + 0.5);
    } else if (type === 'blower') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.linearRampToValueAtTime(200, now + 0.2);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.2);
        osc.start(now); osc.stop(now + 0.2);
    } else if (type === 'splash') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(100, now + 0.2);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now); osc.stop(now + 0.2);
    } else if (type === 'totonoi') {
        const chords = [
            [440, 554, 659],
            [523, 659, 784, 1047],
            [392, 493, 587, 783, 987, 1174]
        ];
        const chord = chords[Math.min(chords.length - 1, (saunaState.totonoiLevel || 1) - 1)];
        chord.forEach((freq, i) => {
            const o = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            o.connect(g); g.connect(audioCtx.destination);
            o.type = (saunaState.totonoiLevel === 3) ? 'sawtooth' : 'sine';
            o.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0, now);
            g.gain.linearRampToValueAtTime(0.1 / chord.length, now + 0.1);
            g.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
            o.start(now); o.stop(now + 2.0);
        });
    } else if (type === 'loyly') {
        osc.type = 'sawtooth';
        const whiteNoise = audioCtx.createOscillator();
        const noiseGain = audioCtx.createGain();
        whiteNoise.connect(noiseGain); noiseGain.connect(audioCtx.destination);
        whiteNoise.type = 'sawtooth';
        whiteNoise.frequency.setValueAtTime(100 + Math.random() * 50, now);
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(80, now + 0.4);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        noiseGain.gain.setValueAtTime(0.08, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        osc.start(now); osc.stop(now + 0.8);
        whiteNoise.start(now); whiteNoise.stop(now + 0.8);
    }
}

function stopBGM() {
    bgmPlaying = false;
}

// BGM Melodies
const MELODIES = [
    [659, 659, 0, 659, 0, 523, 659, 0, 784, 0, 0, 0, 392], // Stage 1: Mario
    [523, 587, 659, 0, 523, 587, 659, 0, 698, 659, 587, 523], // Stage 2: Commute
    [330, 0, 392, 0, 440, 0, 330, 349, 330, 0, 293], // Stage 3: Relationship
    [261, 329, 392, 523, 493, 392, 329, 261], // Stage 4: Corporate
    [440, 440, 440, 349, 523, 440, 349, 523, 440] // Stage 5: Ultimate
];
let bmgNoteIdx = 0;
let lastBgmStage = -1;

function startBGM() {
    initAudio();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    if (bgmPlaying) return;
    bgmPlaying = true;

    const playNote = () => {
        if (!bgmPlaying || gameState !== 'playing') {
            bgmPlaying = false;
            return;
        }

        // Reset index if stage changed
        if (lastBgmStage !== currentStage) {
            bmgNoteIdx = 0;
            lastBgmStage = currentStage;
        }

        const melody = MELODIES[currentStage % MELODIES.length];
        const freq = melody[bmgNoteIdx % melody.length];

        if (freq > 0) {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain); gain.connect(audioCtx.destination);
            osc.type = (currentStage === 4) ? 'sawtooth' : 'square';
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
            osc.start(); osc.stop(audioCtx.currentTime + 0.15);
        }
        bmgNoteIdx++;
        const tempo = currentStage === 1 ? 100 : (currentStage === 4 ? 200 : 150);
        setTimeout(playNote, tempo);
    };
    playNote();
}

// ===== LocalStorage Functions =====
function saveHighScores() {
    try {
        const saveData = {
            highScores: highScores,
            maxUnlockedStage: maxUnlockedStage,
            achievements: achievementsUnlocked
        };
        localStorage.setItem('kurobuta_save_v4', JSON.stringify(saveData));
    } catch (e) {
        console.warn('Could not save high scores:', e);
    }
}

function loadHighScores() {
    try {
        const saved = localStorage.getItem('kurobuta_save_v4');
        if (saved) {
            const data = JSON.parse(saved);
            highScores = data.highScores || highScores;
            if (!highScores.ranking) highScores.ranking = [0, 0, 0];
            maxUnlockedStage = data.maxUnlockedStage || 0;
            achievementsUnlocked = data.achievements || [];

            // Mark achievements as unlocked
            achievementsUnlocked.forEach(id => {
                if (achievements[id]) achievements[id].unlocked = true;
            });
        }
    } catch (e) {
        console.warn('Could not load high scores:', e);
    }
}

function saveSettings() {
    try {
        localStorage.setItem('kurobuta_settings', JSON.stringify(settings));
    } catch (e) {
        console.warn('Could not save settings:', e);
    }
}

function loadSettings() {
    try {
        const saved = localStorage.getItem('kurobuta_settings');
        if (saved) {
            settings = JSON.parse(saved);
        }
    } catch (e) {
        console.warn('Could not load settings:', e);
    }
}

function updateHighScore() {
    let updated = false;

    // 総合ハイスコア
    if (score > highScores.overall) {
        highScores.overall = score;
        updated = true;
    }

    // ランキング更新
    highScores.ranking.push(score);
    highScores.ranking.sort((a, b) => b - a);
    highScores.ranking = highScores.ranking.slice(0, 3);
    updated = true;

    // ステージ別ハイスコア
    if (score > highScores.stages[currentStage]) {
        highScores.stages[currentStage] = score;
        updated = true;
    }

    // ベストタイム
    const finalTime = Math.floor((300 - gameTimer));
    if (finalTime < highScores.times[currentStage]) {
        highScores.times[currentStage] = finalTime;
        updated = true;
    }

    // No Damage Clear Achievement
    if (damageTakenInStage === 0) {
        unlockAchievement('stage_master');
    }

    if (updated) {
        saveHighScores();
    }

    return updated;
}

// defeatEnemy helper
function defeatEnemy(e) {
    if (e.markedForDeletion) return;

    e.markedForDeletion = true;
    spawnParticles(e.x + 15, e.y + e.height / 2, 'damage', 8);

    // Combo Logic
    comboCount++;
    comboTimer = COMBO_TIMEOUT;

    // Score calculation with combo
    const baseScore = (e instanceof Boss) ? 5000 : 100;
    const comboBonus = Math.floor(baseScore * (comboCount * 0.2));
    score += baseScore + comboBonus;

    if (comboCount >= 10) unlockAchievement('combo_master');
    unlockAchievement('first_stomp');
}

// unlockAchievement helper
function unlockAchievement(id) {
    if (!achievements[id] || achievements[id].unlocked) return;

    achievements[id].unlocked = true;
    achievementsUnlocked.push(id);

    // Show popup
    const popup = document.getElementById('achievement-popup');
    const title = document.getElementById('achievement-title');
    const desc = document.getElementById('achievement-desc');
    const icon = popup.querySelector('.achievement-icon');

    if (popup && title && desc) {
        title.textContent = "実績解除: " + achievements[id].title;
        desc.textContent = achievements[id].desc;
        if (icon) icon.textContent = achievements[id].icon;

        popup.classList.remove('hidden');
        playSound('powerup');

        // Hide after 4 seconds
        setTimeout(() => {
            popup.classList.add('hidden');
        }, 4000);
    }

    saveHighScores();
}

function playEndingBGM() {
    const melody = [523, 659, 784, 1047, 784, 1047, 1319];
    let idx = 0;
    const play = () => {
        if (gameState !== 'win') return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(melody[idx % melody.length], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
        osc.start(); osc.stop(audioCtx.currentTime + 0.35);
        idx++;
        if (idx < melody.length * 2) setTimeout(play, 350);
    };
    play();
}

// (Redundant saveGame/loadGame removed - already handled by saveHighScores/loadHighScores)

// Show Sauna Action Text
function showSaunaAction(text) {
    const actionEl = document.getElementById('sauna-action');
    if (actionEl) {
        actionEl.textContent = text;
        actionEl.classList.remove('hidden');
        setTimeout(() => actionEl.classList.add('hidden'), 1500);
    }
}

// Parallax Background
function drawBackground(ctx, cameraX) {
    // Stage-based Time of Day / Sky color
    const skyColors = [
        ['#5c94fc', '#9cd8ff'], // Stage 1: Day
        ['#4b6ad8', '#90a0ff'], // Stage 2: Late Afternoon
        ['#ff8c00', '#ffd700'], // Stage 3: Sunset
        ['#2c3e50', '#000000'], // Stage 4: Night
        ['#1a1a2e', '#16213e'], // Stage 5: Deep Night
        ['#5d4037', '#8d6e63']  // Stage 6: Sauna Woody
    ];
    const colors = skyColors[currentStage % skyColors.length] || skyColors[0];

    // Stage 6 Special: Sauna Room Background
    if (currentStage === 5) {
        // Wooden walls
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

        ctx.strokeStyle = '#4e342e';
        ctx.lineWidth = 1;
        for (let i = 0; i < SCREEN_WIDTH; i += 40) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, SCREEN_HEIGHT); ctx.stroke();
        }

        // Steam effect
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        return;
    }

    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    // Layer 1: Far Clouds (Slowest parallax)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    for (let i = 0; i < 6; i++) {
        const x = (i * 300 - cameraX * 0.1) % (SCREEN_WIDTH + 400) - 200;
        const y = 80 + Math.sin(i + Date.now() / 2000) * 20;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.arc(x + 20, y - 10, 25, 0, Math.PI * 2);
        ctx.arc(x + 40, y, 30, 0, Math.PI * 2);
        ctx.fill();
    }

    // Layer 2: Mid Mountains
    ctx.fillStyle = (currentStage >= 3) ? '#1a2a3a' : '#4a6a2a'; // Darker for night/sunset
    for (let i = -1; i < 5; i++) {
        const x = i * 400 - (cameraX * 0.3) % 400;
        ctx.beginPath();
        ctx.moveTo(x, SCREEN_HEIGHT);
        ctx.lineTo(x + 200, SCREEN_HEIGHT - 150);
        ctx.lineTo(x + 400, SCREEN_HEIGHT);
        ctx.fill();
    }
}

function drawWeather(ctx) {
    const weather = currentStage;

    if (weather === 1) { // Rain
        ctx.strokeStyle = 'rgba(174, 194, 224, 0.6)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 30; i++) {
            const x = (i * 137 + Date.now() * 0.5) % SCREEN_WIDTH;
            const y = (i * 243 + Date.now() * 0.8) % SCREEN_HEIGHT;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 5, y + 15);
            ctx.stroke();
        }
    } else if (weather === 3) { // Snow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for (let i = 0; i < 20; i++) {
            const x = (i * 159 + Date.now() * 0.05 + Math.sin(Date.now() / 1000 + i) * 20) % SCREEN_WIDTH;
            const y = (i * 187 + Date.now() * 0.03) % SCREEN_HEIGHT;
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (currentStage === 2) { // Fog/Steam
        ctx.globalAlpha = 0.15 + Math.sin(Date.now() / 1500) * 0.05;
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 5; i++) {
            const x = (i * 200 + Date.now() * 0.02) % SCREEN_WIDTH;
            ctx.fillRect(x, 0, 150, SCREEN_HEIGHT);
        }
        ctx.globalAlpha = 1.0;
    }
}

// Initialize Game
function initGame(stageIdx) {
    currentStage = stageIdx;
    blocks = []; items = []; enemies = []; zones = []; projectiles = []; particles = [];
    boss = null;
    gameTimer = 300;
    startBGM(); // Ensure BGM is playing/updated for the new stage

    // Reset sauna state
    saunaState.water = 100;
    saunaState.loylyCharge = 0;
    saunaState.sweatLevel = 0;
    saunaState.totonoiLevel = 0;
    saunaState.heat = 0;
    saunaState.cool = 0;
    saunaState.totonoi = 0;
    saunaState.isTotonoi = false;
    damageTakenInStage = 0;
    this.stageStartTime = Date.now(); // Track when stage started for fade-in

    // Reset global score/coins if starting stage 0 or if called from a button that expects reset
    // Actually, usually initGame is for "starting" the level.
    // Let's ensure HUD is visible
    if (typeof showScreen === 'function') showScreen('none');

    // Force HP update by resetting the last known HP
    window._lastHP = null;

    // Reset combo
    comboCount = 0;
    comboTimer = 0;

    const map = LEVELS[currentStage];
    for (let r = 0; r < map.length; r++) {
        for (let c = 0; c < map[r].length; c++) {
            const char = map[r][c];
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;

            if (char === 'X') {
                const block = new Entity(x, y, TILE_SIZE, TILE_SIZE);
                block.isBrick = true;
                blocks.push(block);
            }
            if (char === 'P') player = new Player(x, y);
            if (char === 'F') items.push({ x, y, type: 'fire', active: true });
            if (char === 'B') items.push({ x, y, type: 'blue', active: true });
            if (char === 'C') items.push({ x, y, type: 'coin', active: true });
            if (char === '*') items.push({ x, y, type: 'star', active: true });
            if (char === '1' || char === '2' || char === '3' || char === '4' || char === '5') enemies.push(new Enemy(x, y, char));
            if (char === 'K') { boss = new Boss(x, y); enemies.push(boss); }
            if (char === 'S') zones.push({ x, y, type: 'sauna' });
            if (char === 'W') zones.push({ x, y, type: 'water' });
            if (char === 'R') zones.push({ x, y, type: 'rest' });
            if (char === 'G') zones.push({ x, y, type: 'goal' });
            // New sauna items (test placement)
            if (char === 'Q') items.push({ x, y, type: 'water_bottle', active: true });
            if (char === 'O') items.push({ x, y, type: 'oropo', active: true });
            if (char === 'H') items.push({ x, y, type: 'sauna_hat', active: true });
            if (char === 'T') items.push({ x, y, type: 'yellow', active: true }); // Thunder -> Yellow (Electric)
            if (char === 'Y') items.push({ x, y, type: 'green', active: true }); // Speed -> Green (High Speed)
            if (char === 'M') items.push({ x, y, type: 'purple', active: true }); // Shield
            if (char === 'Z') { boss = new FinalBoss(x, y); enemies.push(boss); } // Creator Final Boss
        }
    }

    if (!player) player = new Player(100, 100);
    camera = { x: 0, y: 0 };
    gameState = 'playing';

    // Timer
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (gameState === 'playing') {
            gameTimer--;
            if (gameTimer <= 0) player.takeDamage(999);
        }
    }, 1000);
}

function update() {
    if (gameState !== 'playing') return;

    // 超整い時のスローモーション
    const timeScale = (saunaState.totonoiLevel === 3 && saunaState.isTotonoi) ? 0.7 : 1.0;

    player.update();
    camera.x = player.x - SCREEN_WIDTH / 2;
    camera.x = Math.max(0, Math.min(camera.x, LEVELS[currentStage][0].length * TILE_SIZE - SCREEN_WIDTH));

    // Screen Shake (Damage or Heat)
    let totalShake = 0;
    if (shakeTimer > 0) {
        totalShake = (shakeTimer / 20) * 10;
        shakeTimer--;
    } else if (saunaState.heat > 75) {
        totalShake = (saunaState.heat - 75) / 25 * 3;
    }

    if (totalShake > 0) {
        canvas.style.transform = `translate(${(Math.random() - 0.5) * totalShake}px, ${(Math.random() - 0.5) * totalShake}px)`;
    } else {
        canvas.style.transform = 'translate(0, 0)';
    }

    // スローモーション時は敵と弾の動きを遅くする
    if (Math.random() < timeScale) {
        enemies.forEach(e => e.update());
        projectiles.forEach(p => p.update());
    }
    particles.forEach(p => p.update());

    enemies = enemies.filter(e => e && !e.markedForDeletion);
    projectiles = projectiles.filter(p => p && !p.markedForDeletion);
    particles = particles.filter(p => p && p.life > 0);

    if (transitionCooldown > 0) transitionCooldown--;

    // Player vs Items
    items.forEach(i => {
        if (i.active && player.checkCollision({ ...i, width: 30, height: 30 })) {
            i.active = false;
            spawnParticles(i.x + 15, i.y + 15, i.type === 'coin' ? 'coin' : 'star', 8);

            if (i.type === 'coin') { score += 100; coins++; playSound('coin'); }
            else if (i.type === 'fire') { player.transform('red'); player.hp = Math.min(player.hp + 1, 3); }
            else if (i.type === 'blue') { player.transform('blue'); player.hp = Math.min(player.hp + 1, 3); }
            else if (i.type === 'green') { player.transform('green'); player.hp = Math.min(player.hp + 1, 3); }
            else if (i.type === 'yellow') { player.transform('yellow'); player.hp = Math.min(player.hp + 1, 3); }
            else if (i.type === 'purple') { player.transform('purple'); player.hp = Math.min(player.hp + 1, 3); }
            else if (i.type === 'star') { player.transform('star'); }
            else if (i.type === 'towel') { player.hp = Math.min(3, player.hp + 1); score += 500; playSound('powerup'); showSaunaAction('体力回復!'); }
            else if (i.type === 'water_bottle') {
                saunaState.water = Math.min(100, saunaState.water + 50);
                score += 300;
                playSound('powerup');
                showSaunaAction('水分補給!');
                teaDrankCount++;
                if (teaDrankCount >= 5) unlockAchievement('water_lover');
            }
            else if (i.type === 'extra_jump') { player.setExtraJump(600); score += 300; playSound('powerup'); showSaunaAction('ジャンプ強化!'); }
            else if (i.type === 'oropo') { saunaState.water = 100; player.hp = Math.min(3, player.hp + 1); score += 1000; playSound('powerup'); showSaunaAction('オロポ!'); }
            else if (i.type === 'sauna_hat') { saunaState.hasSaunaHat = true; score += 500; playSound('powerup'); showSaunaAction('サウナハット!'); }
        }
    });

    // Player vs Enemies
    enemies.forEach(e => {
        if (player.checkCollision(e)) {
            if (player.starTimer > 0) {
                e.markedForDeletion = true;
                score += 500;
                spawnParticles(e.x + 15, e.y + 15, 'star', 10);
                playSound('stomp');
                return;
            }
            // Stomp
            if (player.vy > 0 && player.y + player.height < e.y + e.height / 2) {
                player.vy = -10;
                playSound('stomp');
                if (e instanceof Boss) {
                    e.hp--;
                    spawnParticles(e.x + 15, e.y + 15, 'damage', 8);
                    if (e.hp <= 0) {
                        defeatEnemy(e);
                        zones.push({ x: e.x, y: e.y + 20, type: 'goal', isNoren: true });
                    }
                } else {
                    defeatEnemy(e);
                }
            } else {
                player.takeDamage(1);
            }
        }
    });

    // Projectiles
    projectiles.forEach(p => {
        if (p.type === 'fire' || p.type === 'water' || p.type === 'thunder') {
            enemies.forEach(e => {
                if (p.checkCollision(e)) {
                    if (p.type === 'thunder') {
                        // Piercing: only hit each enemy once
                        if (p.hitEnemies.includes(e)) return;
                        p.hitEnemies.push(e);
                        // Thunder doesn't disappear on hit
                    } else {
                        p.markedForDeletion = true;
                    }

                    spawnParticles(e.x + 15, e.y + 15, 'damage', 6);
                    if (e instanceof Boss) {
                        e.hp--;
                        if (e.hp <= 0 && !e.markedForDeletion) {
                            e.markedForDeletion = true;
                            // Ensure only one goal is spawned
                            if (!zones.some(z => z.isNoren)) {
                                const goalZone = { x: e.x, y: e.y + 20, type: 'goal', isNoren: true };
                                zones.push(goalZone);
                            }
                            score += 5000;
                        }
                    } else {
                        e.markedForDeletion = true;
                        score += 100;
                    }
                }
            });
        }
        // Blower - ノックバックのみ、ダメージなし
        if (p.type === 'blower') {
            enemies.forEach(e => {
                if (p.checkCollision(e)) {
                    p.markedForDeletion = true;
                    // ノックバック効果（ダメージなし）
                    const knockbackForce = 15;
                    const knockbackDirection = p.vx > 0 ? 1 : -1;
                    e.x += knockbackForce * knockbackDirection;
                    // パーティクル（風エフェクト）
                    spawnParticles(e.x + 15, e.y + 15, 'steam', 5);
                    playSound('stomp');
                }
            });
            // ボスにも効果
            if (boss && p.checkCollision(boss)) {
                p.markedForDeletion = true;
                const knockbackForce = 8; // ボスは軽めにノックバック
                const knockbackDirection = p.vx > 0 ? 1 : -1;
                boss.x += knockbackForce * knockbackDirection;
                spawnParticles(boss.x + 30, boss.y + 30, 'steam', 8);
                playSound('stomp');
            }
        }
        if (p.type === 'heatwave' || p.type === 'notify_bullet') {
            if (p.checkCollision(player)) { player.takeDamage(1); p.markedForDeletion = true; }
        }
    });

    // Sauna Zones - Check for sauna, water, rest
    zones.forEach(z => {
        const zoneRect = { ...z, width: 40, height: 40 };

        if (z.type === 'sauna' && player.checkCollision(zoneRect)) {
            // サウナで熱を蓄積（サウナハットで緩和）
            const heatRate = saunaState.hasSaunaHat ? 0.4 : 0.5;
            saunaState.heat = Math.min(100, saunaState.heat + heatRate);

            // 水分消費
            saunaState.water = Math.max(0, saunaState.water - 0.08);

            // ロウリュチャージ蓄積
            saunaState.loylyCharge = Math.min(100, saunaState.loylyCharge + 0.3);

            // 室温設定
            saunaState.roomTemp = 85 + currentStage * 3;

            // 発汗レベル更新
            if (saunaState.heat > 80) saunaState.sweatLevel = 3;
            else if (saunaState.heat > 50) saunaState.sweatLevel = 2;
            else if (saunaState.heat > 20) saunaState.sweatLevel = 1;

            // 汗パーティクル
            if (Math.random() < 0.3) spawnSweatDrip();

            // 蒸気パーティクル
            if (Math.random() < 0.1) {
                spawnParticles(z.x + Math.random() * 40, z.y + 40, 'steam', 1);
            }
            // サウナ効果音（たまに）
            if (Math.random() < 0.01 && saunaState.heat > 50) {
                playSound('steam');
            }
        }

        if (z.type === 'water' && player.checkCollision(zoneRect)) {
            // 水風呂で冷却（熱がある時のみ効果的）
            if (saunaState.heat > 30) {
                saunaState.cool = Math.min(100, saunaState.cool + 1);
                saunaState.heat = Math.max(0, saunaState.heat - 0.3);

                // 水温設定
                saunaState.waterTemp = 16 - currentStage * 0.5;

                // 水しぶきパーティクル強化
                if (Math.random() < 0.2) {
                    spawnParticles(player.x + 15, player.y + 30, 'splash', 3);
                }
                if (Math.random() < 0.02) {
                    playSound('splash');
                }
            }
        }

        if (z.type === 'rest' && player.checkCollision(zoneRect)) {
            // 整いゾーン - 3段階システム
            let newLevel = 0;
            let bonusScore = 0;
            let bonusHP = 0;
            let effectText = '';

            // 超整い
            if (saunaState.heat > 80 && saunaState.cool > 70) {
                newLevel = 3;
                bonusScore = 5000;
                bonusHP = 3 - player.hp;
                effectText = '超整い！！';
                player.starTimer = 600;
            }
            // 中整い
            else if (saunaState.heat > 65 && saunaState.cool > 45) {
                newLevel = 2;
                bonusScore = 3000;
                bonusHP = Math.min(2, 3 - player.hp);
                effectText = '中整い！';
                player.maxSpeed = 7;
            }
            // プチ整い
            else if (saunaState.heat > 50 && saunaState.cool > 30) {
                newLevel = 1;
                bonusScore = 1000;
                bonusHP = Math.min(1, 3 - player.hp);
                effectText = 'プチ整い';
            }

            // 新しい整いレベルに到達した場合のみ実行
            if (newLevel > saunaState.totonoiLevel) {
                saunaState.totonoiLevel = newLevel;
                saunaState.isTotonoi = true;
                saunaState.totonoiTimer = 180 + newLevel * 60;
                saunaState.totonoi = 100;

                score += bonusScore;
                player.hp = Math.min(3, player.hp + bonusHP);

                playSound('totonoi');
                showSaunaAction(effectText);

                unlockAchievement('first_totonoi');
                if (newLevel === 3) unlockAchievement('totonoi_king');

                const particleCount = 15 + newLevel * 10;
                for (let i = 0; i < particleCount; i++) {
                    spawnParticles(player.x + Math.random() * 30, player.y + Math.random() * 30, 'totonoi', 1);
                }
            }
        }

        // Goal processing
        if (z.type === 'goal' && player.checkCollision(zoneRect)) {
            // 素通り回避: 整っていない（サウナ・水風呂・外気浴を完了していない）場合はゴールできない
            if (!saunaState.isTotonoi && saunaState.totonoi <= 0) {
                // まだ整っていないことを視覚的に知らせる（任意）
                if (Math.random() < 0.05) showSaunaAction('まだ整っていないブッ！');
                return;
            }

            if (isLevelTransitioning || transitionCooldown > 0) return;
            isLevelTransitioning = true;
            transitionCooldown = 120; // 2 seconds safety

            // 整いボーナス
            const totonoiBonus = (saunaState && saunaState.totonoi > 0) ? 3000 : 0;
            score += 1000 + (gameTimer || 0) * 10 + totonoiBonus;

            setTimeout(() => {
                try {
                    if (currentStage < LEVELS.length - 1) {
                        currentStage++;
                        if (currentStage > maxUnlockedStage) maxUnlockedStage = currentStage;
                        saveHighScores();
                        initGame(currentStage);
                    } else {
                        gameState = 'win';
                        const titleEl = document.getElementById('message-title');
                        const subEl = document.getElementById('message-subtitle');
                        const overEl = document.getElementById('message-overlay');
                        const restartBtn = document.getElementById('restart-btn');

                        if (currentStage === 5) { // Stage 6 (index 5) Secret Ending
                            if (titleEl) titleEl.textContent = 'LEGENDARY TRIUMPH!';
                            if (subEl) {
                                subEl.style.fontSize = '12px';
                                subEl.style.lineHeight = '1.6';
                                subEl.innerHTML = '製作者を超え、真のサウナ神となった黒豚。<br>その背中は、どんな水風呂よりも輝いていた...<br><br>〜 黒豚サウナクエスト 完 〜';
                            }
                            if (restartBtn) restartBtn.textContent = 'BACK TO TITLE';

                            // Special Win Particles
                            for (let i = 0; i < 100; i++) {
                                setTimeout(() => spawnParticles(SCREEN_WIDTH / 2 + (Math.random() - 0.5) * 400, SCREEN_HEIGHT / 2 + (Math.random() - 0.5) * 200, 'totonoi', 1), i * 20);
                            }
                        } else {
                            if (titleEl) titleEl.textContent = 'TOTONOTTA!';
                            if (subEl) subEl.textContent = 'おめでとう！黒豚は完全に整った！♨️';
                        }

                        if (overEl) overEl.classList.remove('hidden');
                        bgmPlaying = false;

                        // playEndingBGM equivalent for simplicity:
                        setTimeout(() => {
                            if (audioCtx) {
                                const now = audioCtx.currentTime;
                                [523, 659, 784, 1047].forEach((f, i) => {
                                    const o = audioCtx.createOscillator();
                                    const g = audioCtx.createGain();
                                    o.connect(g); g.connect(audioCtx.destination);
                                    o.type = 'sine';
                                    o.frequency.setValueAtTime(f, now + i * 0.1);
                                    g.gain.setValueAtTime(0, now + i * 0.1);
                                    g.gain.linearRampToValueAtTime(0.1, now + i * 0.1 + 0.1);
                                    g.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
                                    o.start(now + i * 0.1); o.stop(now + 2.0);
                                });
                            }
                        }, 500);
                    }
                } catch (err) {
                    console.error("Goal Error:", err);
                } finally {
                    isLevelTransitioning = false;
                }
            }, 100);
        }
    });

    // Update totonoi state
    if (saunaState.isTotonoi) {
        saunaState.totonoiTimer--;
        if (saunaState.totonoiTimer <= 0) {
            saunaState.isTotonoi = false;
        }
        // 整い中はパーティクル継続
        if (Math.random() < 0.1) {
            spawnParticles(player.x + Math.random() * 30, player.y - 10, 'totonoi', 1);
        }
    }

    // Loyly system - Zキーでロウリュ
    if (keys['KeyZ'] && saunaState.loylyCharge >= 100) {
        saunaState.loylyCharge = 0;
        saunaState.loylyActive = true;
        saunaState.loylyTimer = 60; // 1秒間

        // ロウリュエフェクト
        playSound('loyly');
        showSaunaAction('ロウリュ！');

        // 蒸気爆発
        for (let i = 0; i < 30; i++) {
            spawnParticles(player.x + Math.random() * 60 - 15, player.y + Math.random() * 40, 'steam', 1);
        }

        // HEAT急上昇
        saunaState.heat = Math.min(100, saunaState.heat + 20);

        // 敵を気絶させる
        enemies.forEach(e => {
            if (Math.abs(e.x - player.x) < 200 && !(e instanceof Boss)) {
                e.markedForDeletion = true;
                spawnParticles(e.x + 15, e.y + 15, 'steam', 5);
                score += 200;
            }
        });

        keys['KeyZ'] = false;
    }

    if (saunaState.loylyTimer > 0) {
        saunaState.loylyTimer--;
    }

    // Slowly decay heat/cool outside zones
    saunaState.heat = Math.max(0, saunaState.heat - 0.05);
    saunaState.cool = Math.max(0, saunaState.cool - 0.03);

    // 水分不足のペナルティ
    if (saunaState.water <= 0) {
        if (Math.random() < 0.01) {
            player.takeDamage(1);
            showSaunaAction('水分不足!');
        }
    }

    // Combo Timer
    if (comboTimer > 0) {
        comboTimer--;
    } else {
        comboCount = 0;
    }

    if (player.hp <= 0) {
        gameState = 'gameover';
        document.getElementById('message-title').textContent = 'GAME OVER';
        document.getElementById('message-subtitle').textContent = 'サウナ道に終わりはない...';
        showScreen('message');
    }

    updateUI();
}

function updateUI() {
    document.getElementById('score-display').textContent = score.toString().padStart(6, '0');
    document.getElementById('totonoi-display').textContent = 'x ' + coins.toString().padStart(2, '0');
    document.getElementById('timer-display').textContent = gameTimer.toString().padStart(3, '0');

    const names = ["ENTRANCE", "COMMUTE", "RELATION", "CORPORATE", "ULTIMATE"];
    document.getElementById('world-display').textContent = `${currentStage + 1}-1`;

    // Update combo
    const comboEl = document.getElementById('combo-display');
    if (comboEl) {
        comboEl.textContent = comboCount;
        if (comboCount > 0) {
            comboEl.parentElement.classList.add('active');
        } else {
            comboEl.parentElement.classList.remove('active');
        }
    }

    // Optimize HP update - only when changed
    if (window._lastHP !== player.hp) {
        const hpEl = document.getElementById('hp-bar');
        if (hpEl) {
            hpEl.innerHTML = '';
            for (let i = 0; i < 3; i++) {
                const div = document.createElement('div');
                div.className = 'hp-segment ' + (i < player.hp ? 'filled' : '');
                hpEl.appendChild(div);
            }
        }
        window._lastHP = player.hp;
    }

    // Update Sauna Meters
    const heatFill = document.getElementById('heat-fill');
    if (heatFill) heatFill.style.width = saunaState.heat + '%';

    const coolFill = document.getElementById('cool-fill');
    if (coolFill) coolFill.style.width = saunaState.cool + '%';

    const totonoiFill = document.getElementById('totonoi-fill');
    if (totonoiFill) totonoiFill.style.width = saunaState.totonoi + '%';

    // New: Water meter
    const waterFill = document.getElementById('water-fill');
    if (waterFill) waterFill.style.width = saunaState.water + '%';

    // New: Loyly charge
    const loylyFill = document.getElementById('loyly-fill');
    if (loylyFill) loylyFill.style.width = saunaState.loylyCharge + '%';

    // Room temperature
    const roomTempEl = document.getElementById('room-temp');
    if (roomTempEl) roomTempEl.textContent = Math.floor(saunaState.roomTemp) + '°C';

    // Sweat level display
    const sweatEl = document.getElementById('sweat-level');
    if (sweatEl) {
        const sweatIcons = ['—', '💧', '💧💧', '💧💧💧'];
        sweatEl.textContent = sweatIcons[saunaState.sweatLevel];
    }

    // Totonoi level
    const totonoiLevelEl = document.getElementById('totonoi-level');
    if (totonoiLevelEl) totonoiLevelEl.textContent = saunaState.totonoiLevel;
}

function draw() {
    if (gameState === 'title') {
        // Dynamic Title Background
        const autoScrollX = Date.now() * 0.05;
        drawBackground(ctx, autoScrollX);
        drawWeather(ctx); // Show current stage weather (rain/snow etc)

        // Darken slightly for readability
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        return;
    }

    if (!player || !camera) return;

    // Parallax background
    drawBackground(ctx, camera.x);
    // Draw Weather
    drawWeather(ctx);

    // Fade Effects - Smooth fade-in at stage start
    const fadeEl = document.getElementById('fade-overlay');
    if (fadeEl && gameState === 'playing') {
        const elapsed = Date.now() - (this.stageStartTime || 0);
        const fadeDuration = 800; // 0.8 seconds
        const opacity = Math.max(0, 1.0 - (elapsed / fadeDuration));
        fadeEl.style.opacity = opacity;
    } else if (fadeEl) {
        fadeEl.style.opacity = 0;
    }

    // 整い時の背景色変化
    if (saunaState.isTotonoi && saunaState.totonoiLevel > 0) {
        const alpha = Math.sin(Date.now() / 200) * 0.1 + 0.1;
        if (saunaState.totonoiLevel === 1) {
            ctx.fillStyle = `rgba(0, 255, 0, ${alpha})`;
        } else if (saunaState.totonoiLevel === 2) {
            ctx.fillStyle = `rgba(0, 150, 255, ${alpha})`;
        } else if (saunaState.totonoiLevel === 3) {
            // 虹色グラデーション
            const hue = (Date.now() / 10) % 360;
            ctx.fillStyle = `hsla(${hue}, 100%, 50%, ${alpha * 2})`;
        }
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    }

    // Ground/Blocks - Mario style bricks
    blocks.forEach(b => {
        if (b.x > camera.x - 50 && b.x < camera.x + SCREEN_WIDTH + 50) {
            const x = b.x - camera.x;
            const y = b.y;

            // Brick pattern
            ctx.fillStyle = '#c04000';
            ctx.fillRect(x, y, b.width, b.height);

            // Brick lines
            ctx.strokeStyle = '#8B4513';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, b.width, b.height);

            // Inner brick pattern
            ctx.strokeStyle = '#5a2e0a';
            ctx.beginPath();
            ctx.moveTo(x, y + 20); ctx.lineTo(x + 40, y + 20);
            ctx.moveTo(x + 20, y); ctx.lineTo(x + 20, y + 20);
            ctx.moveTo(x + 10, y + 20); ctx.lineTo(x + 10, y + 40);
            ctx.moveTo(x + 30, y + 20); ctx.lineTo(x + 30, y + 40);
            ctx.stroke();

            // Highlight
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fillRect(x + 2, y + 2, 36, 2);
        }
    });

    // Zones
    zones.forEach(z => {
        if (z.x > camera.x - 50 && z.x < camera.x + SCREEN_WIDTH + 50) {
            const x = z.x - camera.x;
            if (z.type === 'goal') {
                if (z.isNoren) {
                    ctx.fillStyle = '#0033cc';
                    ctx.fillRect(x, z.y - 50, 60, 50);
                    ctx.fillStyle = 'white';
                    ctx.font = '24px Arial';
                    ctx.fillText('ゆ', x + 18, z.y - 18);
                } else {
                    // Flag pole
                    ctx.fillStyle = '#00aa00';
                    ctx.fillRect(x + 18, z.y - 80, 4, 120);
                    ctx.fillStyle = '#ff0000';
                    ctx.beginPath();
                    ctx.moveTo(x + 22, z.y - 80);
                    ctx.lineTo(x + 50, z.y - 65);
                    ctx.lineTo(x + 22, z.y - 50);
                    ctx.fill();
                }
            } else {
                // Zone Icons (Instead of color blocks)
                const x = z.x - camera.x;
                const y = z.y;

                // Draw Icon background (Optional for visibility)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
                ctx.beginPath();
                ctx.arc(x + 20, y + 20, 25, 0, Math.PI * 2);
                ctx.fill();

                ctx.font = '32px Arial';
                ctx.textAlign = 'center';
                let icon = '';
                if (z.type === 'sauna') icon = '🔥';
                if (z.type === 'water') icon = '💧';
                if (z.type === 'rest') icon = '🪑';

                ctx.fillText(icon, x + 20, y + 32);
                ctx.textAlign = 'start'; // Reset

                // Extra Effects
                if (z.type === 'sauna') {
                    const wave = Math.sin(Date.now() / 100 + x) * 5;
                    ctx.fillStyle = `rgba(255, 100, 0, ${0.1 + Math.random() * 0.1})`;
                    ctx.fillRect(x, y + 10 + wave, 40, 30);
                }
                if (z.type === 'water') {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                    const ripple = (Date.now() / 50) % 20;
                    ctx.beginPath();
                    ctx.arc(x + 20, y + 20, ripple, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
        }
    });

    // Items
    items.forEach(i => {
        if (!i.active) return;
        const x = i.x - camera.x;
        const y = i.y + Math.sin(Date.now() / 150) * 3; // Floating animation

        if (i.type === 'coin') {
            ctx.fillStyle = '#ffd700';
            ctx.beginPath(); ctx.arc(x + 20, y + 20, 12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffaa00';
            ctx.beginPath(); ctx.arc(x + 20, y + 20, 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#aa7700'; ctx.lineWidth = 2; ctx.stroke();
        } else if (i.type === 'fire') {
            // Fire flower style
            ctx.fillStyle = '#ff4400';
            ctx.beginPath(); ctx.arc(x + 20, y + 15, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffaa00';
            for (let a = 0; a < 5; a++) {
                const angle = a * Math.PI * 2 / 5 - Math.PI / 2;
                ctx.beginPath();
                ctx.arc(x + 20 + Math.cos(angle) * 12, y + 15 + Math.sin(angle) * 12, 5, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (i.type === 'blue') {
            // Ice flower style
            ctx.fillStyle = '#00aaff';
            ctx.beginPath(); ctx.arc(x + 20, y + 15, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#88ddff';
            for (let a = 0; a < 6; a++) {
                const angle = a * Math.PI / 3;
                ctx.beginPath();
                ctx.moveTo(x + 20, y + 15);
                ctx.lineTo(x + 20 + Math.cos(angle) * 15, y + 15 + Math.sin(angle) * 15);
                ctx.stroke();
            }
        } else if (i.type === 'star') {
            // Star
            ctx.fillStyle = '#ffff00';
            ctx.beginPath();
            for (let a = 0; a < 5; a++) {
                const angle = a * Math.PI * 2 / 5 - Math.PI / 2;
                const r = a % 2 === 0 ? 15 : 7;
                const px = x + 20 + Math.cos(angle) * r;
                const py = y + 20 + Math.sin(angle) * r;
                if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                const angle2 = (a + 0.5) * Math.PI * 2 / 5 - Math.PI / 2;
                const r2 = 7;
                ctx.lineTo(x + 20 + Math.cos(angle2) * r2, y + 20 + Math.sin(angle2) * r2);
            }
            ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#ffaa00'; ctx.stroke();
        } else if (i.type === 'green') {
            // Thunder Mode Item
            ctx.fillStyle = '#11ff11';
            ctx.beginPath(); ctx.moveTo(x + 20, y + 5); ctx.lineTo(x + 10, y + 25); ctx.lineTo(x + 20, y + 25); ctx.lineTo(x + 15, y + 40); ctx.lineTo(x + 30, y + 15); ctx.lineTo(x + 20, y + 15); ctx.fill();
        } else if (i.type === 'yellow') {
            // Speed Mode Item
            ctx.fillStyle = '#ffff33';
            ctx.beginPath(); ctx.moveTo(x + 5, y + 20); ctx.lineTo(x + 35, y + 10); ctx.lineTo(x + 35, y + 30); ctx.fill();
            ctx.fillRect(x + 5, y + 15, 20, 10);
        } else if (i.type === 'purple') {
            // Shield Mode Item
            ctx.strokeStyle = '#aa00ff'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(x + 20, y + 20, 15, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = 'rgba(170, 0, 255, 0.4)'; ctx.fill();
        } else if (i.type === 'water_bottle') {
            // 水分ボトル
            ctx.fillStyle = '#00aaff';
            ctx.fillRect(x + 12, y + 10, 16, 20);
            ctx.strokeStyle = '#0077cc'; ctx.lineWidth = 2; ctx.strokeRect(x + 12, y + 10, 16, 20);
            ctx.fillStyle = '#88ddff';
            ctx.fillRect(x + 14, y + 12, 12, 8);
        } else if (i.type === 'oropo') {
            // オロポ（オロナミンC+ポカリ）
            ctx.fillStyle = '#ffaa00';
            ctx.fillRect(x + 12, y + 8, 16, 24);
            ctx.strokeStyle = '#cc7700'; ctx.lineWidth = 2; ctx.strokeRect(x + 12, y + 8, 16, 24);
            ctx.fillStyle = '#ffdd33';
            ctx.font = '10px Arial';
            ctx.fillText('O', x + 16, y + 24);
        } else if (i.type === 'sauna_hat') {
            // サウナハット
            ctx.font = '24px Arial';
            ctx.fillText('👒', x + 10, y + 25);
        }
    });

    enemies.forEach(e => e.draw(ctx, camera.x, 0));
    projectiles.forEach(p => p.draw(ctx, camera.x, 0));
    particles.forEach(p => p.draw(ctx, camera.x));
    player.draw(ctx, camera.x, 0);

    // Win overlay
    if (gameState === 'win') {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
        ctx.fillStyle = '#ffd700';
        ctx.font = '48px "Press Start 2P"';
        ctx.fillText('♨️', SCREEN_WIDTH / 2 - 30, SCREEN_HEIGHT / 2);
    }
}

function loop() {
    try {
        if (!isPaused) {
            update();
        }
        draw();
    } catch (err) {
        console.error("Game Loop Error:", err);
        // Fallback to title if something goes horribly wrong to allow recovery
        if (gameState !== 'title') {
            // isPaused = true;
        }
    }
    requestAnimationFrame(loop);
}

// (Initial load handled at end of file)
selectedTitleStage = maxUnlockedStage;

// --- Final Event Listeners & Initialization ---

document.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Escape' && gameState === 'playing') togglePause();

    if (e.code === 'Space' && gameState === 'title') {
        score = 0; coins = 0;
        initGame(selectedTitleStage);
        startBGM();
    }
    if (gameState === 'title') {
        if (e.code === 'ArrowRight') {
            selectedTitleStage = Math.min(selectedTitleStage + 1, Math.min(maxUnlockedStage, LEVELS.length - 1));
            updateTitleUI();
        }
        if (e.code === 'ArrowLeft') {
            selectedTitleStage = Math.max(selectedTitleStage - 1, 0);
            updateTitleUI();
        }
    }
});
document.addEventListener('keyup', e => keys[e.code] = false);

document.getElementById('restart-btn')?.addEventListener('click', () => {
    if (gameState === 'win' && currentStage === 5) {
        // Return to title after secret ending
        gameState = 'title';
        showScreen('start');
        return;
    }
    score = 0; coins = 0;
    initGame(currentStage);
    startBGM();
});

document.getElementById('resume-btn')?.addEventListener('click', () => togglePause());
document.getElementById('quit-btn')?.addEventListener('click', () => {
    isPaused = false;
    isLevelTransitioning = false;
    gameState = 'title';
    showScreen('start');
});

// Failsafe: Add a skip stage function to help user if stuck
function skipStage() {
    if (gameState === 'playing') {
        isLevelTransitioning = false;
        transitionCooldown = 0;
        const fakeGoal = { type: 'goal', x: player.x, y: player.y, width: 40, height: 40 };
        // Trigger goal logic
        if (currentStage < LEVELS.length - 1) {
            currentStage++;
            initGame(currentStage);
        } else {
            gameState = 'win';
            showScreen('message');
        }
    }
}
window.skipStage = skipStage;

document.getElementById('normal-mode-btn')?.addEventListener('click', () => {
    isHardMode = false;
    document.getElementById('normal-mode-btn').classList.add('active');
    document.getElementById('hard-mode-btn').classList.remove('active');
});

document.getElementById('hard-mode-btn')?.addEventListener('click', () => {
    isHardMode = true;
    document.getElementById('hard-mode-btn').classList.add('active');
    document.getElementById('normal-mode-btn').classList.remove('active');
});

document.getElementById('help-btn')?.addEventListener('click', () => showScreen('help'));
document.getElementById('help-close-btn')?.addEventListener('click', () => showScreen('start'));

document.getElementById('stage-select-btn')?.addEventListener('click', () => {
    showScreen('stage-select');
    generateStageSelect();
});

document.getElementById('stage-back-btn')?.addEventListener('click', () => showScreen('start'));

document.getElementById('bgm-toggle')?.addEventListener('click', () => {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    bgmPlaying = !bgmPlaying;
    document.getElementById('bgm-toggle').textContent = bgmPlaying ? '🔊 BGM ON' : '🔈 BGM OFF';
});

function togglePause() {
    isPaused = !isPaused;
    const overlay = document.getElementById('pause-overlay');
    if (overlay) {
        if (isPaused) overlay.classList.remove('hidden');
        else overlay.classList.add('hidden');
    }
}

function showScreen(screenId) {
    const screens = ['start', 'message', 'help', 'pause', 'stage-select'];
    screens.forEach(s => {
        const el = document.getElementById(s + '-screen') || document.getElementById(s + '-overlay');
        if (el) el.classList.add('hidden');
    });

    const hud = document.getElementById('ui-overlay');
    const saunaHud = document.getElementById('sauna-ui');

    if (screenId === 'none') {
        if (hud) hud.classList.remove('hidden');
        if (saunaHud) saunaHud.classList.remove('hidden');
    } else {
        if (hud) hud.classList.add('hidden');
        if (saunaHud) saunaHud.classList.add('hidden');
    }

    const target = document.getElementById(screenId + '-screen') || document.getElementById(screenId + '-overlay');
    if (target) {
        target.classList.remove('hidden');
        if (screenId === 'start') {
            document.getElementById('rank-1').textContent = highScores.ranking[0].toString().padStart(6, '0');
            document.getElementById('rank-2').textContent = highScores.ranking[1].toString().padStart(6, '0');
            document.getElementById('rank-3').textContent = highScores.ranking[2].toString().padStart(6, '0');
            updateTitleUI();
        } else if (screenId === 'message' && gameState === 'gameover') {
            const hintBox = document.getElementById('hint-box');
            const hintText = document.getElementById('hint-text');
            if (hintBox && hintText) {
                hintBox.classList.remove('hidden');
                hintText.textContent = HINTS[Math.floor(Math.random() * HINTS.length)];
            }
        }
    }
}

function generateStageSelect() {
    const list = document.getElementById('stage-list');
    if (!list) return;
    list.innerHTML = '';
    LEVELS.forEach((level, index) => {
        const isLocked = index > maxUnlockedStage;
        const card = document.createElement('div');
        card.className = `stage-card ${isLocked ? 'locked' : ''}`;
        const best = highScores.stages[index] || 0;
        const time = highScores.times[index] === 999 ? '--' : highScores.times[index];
        card.innerHTML = `<h3>STAGE ${index + 1}</h3><div class="best-score">BEST: ${best.toString().padStart(6, '0')}</div><div class="best-score">TIME: ${time}s</div>`;
        if (!isLocked) {
            card.addEventListener('click', () => {
                score = 0; coins = 0;
                currentStage = index;
                initGame(index);
                startBGM();
            });
        }
        list.appendChild(card);
    });
}

function updateTitleUI() {
    const el = document.getElementById('stage-select-display');
    if (el) el.textContent = `STAGE ${selectedTitleStage + 1}`;
    const hs = document.getElementById('overall-highscore');
    if (hs) hs.textContent = highScores.overall.toString().padStart(6, '0');
}

// Initialization
loadHighScores();
loadSettings();
selectedTitleStage = Math.min(maxUnlockedStage, LEVELS.length - 1);

// Add dynamic UI elements if missing
if (!document.getElementById('stage-select-display')) {
    const menu = document.querySelector('.menu-area');
    if (menu) {
        const div = document.createElement('div');
        div.style.marginTop = '20px';
        div.innerHTML = 'SELECT STAGE<br><br><span id="stage-select-display">STAGE 1</span><br><span style="font-size:10px">◀ OR ▶</span>';
        menu.appendChild(div);
    }
}

updateTitleUI();
loop();

