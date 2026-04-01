// Core Engine
const ctx = document.getElementById('gameCanvas').getContext('2d');
let gameLoopId;
let isRunning = false;

// Cấu Trúc Dữ Liệu
let keysDown = {};
let mousePos = { x: 0, y: 0 };
let mapBorder = { width: 2000, height: 2000 };
let camera = { x: 0, y: 0, width: 0, height: 0 };

// Game State
let players = [];
let projectiles = [];
let obstacles = [];
let glooWalls = [];
let configLocal = null; // Từ app.js
let gameTime = 0;
let lastTime = 0;

// Các DOM Element Update
const hpText = document.getElementById('player-hp');
const hpFill = document.getElementById('player-hp-fill');
const ammoText = document.getElementById('player-ammo');
const glooText = document.getElementById('player-gloo');
const team1Alive = document.getElementById('team1-alive');
const team2Alive = document.getElementById('team2-alive');
const timerText = document.getElementById('game-timer');
const killFeed = document.getElementById('kill-feed');
const gameOverModal = document.getElementById('game-over-modal');

// Mẫu Map Ngẫu Nhiên
function generateMap() {
    obstacles = [];
    // Viền bản đồ
    obstacles.push({ x: 0, y: 0, w: mapBorder.width, h: 20 });
    obstacles.push({ x: 0, y: mapBorder.height - 20, w: mapBorder.width, h: 20 });
    obstacles.push({ x: 0, y: 0, w: 20, h: mapBorder.height });
    obstacles.push({ x: mapBorder.width - 20, y: 0, w: 20, h: mapBorder.height });
    
    // Random chướng ngại vật (Thùng gỗ, nhà)
    for(let i=0; i<30; i++) {
        obstacles.push({
            x: Math.random() * (mapBorder.width - 200) + 100,
            y: Math.random() * (mapBorder.height - 200) + 100,
            w: Math.random() * 100 + 50,
            h: Math.random() * 100 + 50
        });
    }
}

// Logic Cơ Bản Của Actor
class Actor {
    constructor(id, team, x, y, isBot = true) {
        this.id = id;
        this.team = team; // 1: Mình, 2: Địch
        this.x = x;
        this.y = y;
        this.radius = 15;
        this.speed = 4;
        this.maxHp = 200;
        this.hp = 200;
        this.isBot = isBot;
        this.alive = true;
        this.weaponName = 'AK-47';
        this.damage = 30; // base (bot level)
        this.fireRate = 500; // ms
        this.lastFired = 0;
        
        // AI State
        this.target = null;
        this.roamTarget = { x: Math.random()*mapBorder.width, y: Math.random()*mapBorder.height };
    }

    takeDamage(amount, isHeadshot, shooter) {
        if (!this.alive) return;
        this.hp -= amount;
        if (this.hp <= 0) {
            this.hp = 0;
            this.alive = false;
            addKillFeed(shooter.id, this.id, isHeadshot);
        }
    }

    shoot(targetX, targetY) {
        let now = performance.now();
        if (now - this.lastFired < this.fireRate) return false;
        
        this.lastFired = now;
        
        let dx = targetX - this.x;
        let dy = targetY - this.y;
        let angle = Math.atan2(dy, dx);
        
        projectiles.push({
            x: this.x,
            y: this.y,
            vx: Math.cos(angle) * 15,
            vy: Math.sin(angle) * 15,
            team: this.team,
            damage: this.damage,
            shooter: this,
            active: true
        });
        return true;
    }
}

// Global Exports cho App.js
window.startGameEngine = function(config) {
    if (isRunning) return;
    configLocal = config;
    
    canvas.width = window.innerWidth;
    camera.width = window.innerWidth;
    canvas.height = window.innerHeight;
    camera.height = window.innerHeight;

    initGame(config);
    keysDown = {};
    
    isRunning = true;
    lastTime = performance.now();
    gameTime = 0;
    gameLoopId = requestAnimationFrame(gameLoop);
};

window.stopGameEngine = function() {
    isRunning = false;
    cancelAnimationFrame(gameLoopId);
};

function initGame(config) {
    generateMap();
    players = [];
    projectiles = [];
    glooWalls = [];
    killFeed.innerHTML = '';
    
    // Load Thông số Vũ khí cho Player
    const wp = WeaponStatsBase[config.weapon] || WeaponStatsBase['AK47'];
    
    // Tạo Player (Team 1)
    let p = new Actor('PLAYER', 1, 100, mapBorder.height / 2, false);
    p.speed = 5;
    // Nâng cấp: Tăng 20% damage mỗi cấp
    p.damage = wp.damage * (1 + (config.weaponLevel - 1) * 0.2); 
    p.fireRate = wp.fireRate;
    p.weaponName = wp.name;
    p.currentAmmo = wp.currentAmmo; // Đạn thật
    p.maxAmmo = wp.maxAmmo;
    p.glooCount = 3; // Bom keo ban đầu
    players.push(p);

    // Tạo 9 Bot Team 1
    for(let i=0; i<9; i++) {
        players.push(new Actor(`Bot Ta ${i+1}`, 1, 150 + Math.random()*200, mapBorder.height/2 + Math.random()*200 - 100));
    }
    // Tạo 10 Bot Team 2
    for(let i=0; i<10; i++) {
        players.push(new Actor(`Địch ${i+1}`, 2, mapBorder.width - 200, mapBorder.height/2 + Math.random()*600 - 300));
    }
    
    updateHUD();
}

function updateHUD() {
    let p = players.find(x => x.id === 'PLAYER');
    if (p) {
        hpText.innerText = `${Math.ceil(p.hp)}`;
        hpFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
        ammoText.innerText = p.currentAmmo;
        glooText.innerText = p.glooCount;
    } else {
        hpText.innerText = "0";
        hpFill.style.width = "0%";
    }
    
    let t1 = players.filter(x => x.team === 1 && x.alive).length;
    let t2 = players.filter(x => x.team === 2 && x.alive).length;
    team1Alive.innerText = t1;
    team2Alive.innerText = t2;
    
    let m = Math.floor(gameTime / 60);
    let s = Math.floor(gameTime % 60);
    timerText.innerText = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    
    if ((t1 === 0 || t2 === 0) && document.getElementById('game-over-modal').classList.contains('hidden')) {
        endGame(t2 === 0 ? "TEAM BẠN ĐÃ CHIẾN THẮNG!" : "THẤT BẠI - BẠN ĐÃ BỊ LOẠI!");
    }
}

function endGame(msg) {
    document.getElementById('game-over-modal').classList.remove('hidden');
    document.getElementById('game-result').innerText = msg;
}

function addKillFeed(killer, victim, isHeadshot) {
    let d = document.createElement('div');
    d.className = 'kill-msg';
    let content = `<span class="killer">${killer}</span> hạ <span class="victim">${victim}</span>`;
    if (isHeadshot) content += ` <span class="headshot">(HEADSHOT)</span>`;
    d.innerHTML = content;
    killFeed.prepend(d);
    setTimeout(() => { d.style.opacity = '0'; setTimeout(()=>d.remove(), 500); }, 3000);
}

// Logic kiểm tra va chạm AABB (Vuông - Vuông hoặc Tròn - Vuông)
function circleRectCollide(cx, cy, r, rx, ry, rw, rh) {
    let testX = cx;
    let testY = cy;
    
    if (cx < rx) testX = rx;
    else if (cx > rx + rw) testX = rx + rw;
    
    if (cy < ry) testY = ry;
    else if (cy > ry + rh) testY = ry + rh;
    
    let distX = cx - testX;
    let distY = cy - testY;
    let distance = Math.sqrt((distX*distX) + (distY*distY));
    
    return distance <= r;
}

function checkObstacles(actor, newX, newY) {
    for (let obs of obstacles) {
        if (circleRectCollide(newX, newY, actor.radius, obs.x, obs.y, obs.w, obs.h)) return true;
    }
    for (let wall of glooWalls) {
        if (wall.active && circleRectCollide(newX, newY, actor.radius, wall.x, wall.y, wall.w, wall.h)) return true;
    }
    return false;
}

// --- Main Loop ---
function gameLoop(timestamp) {
    if (!isRunning) return;
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    gameTime += dt;

    update(dt);
    draw();
    
    if (gameTime % 0.2 < dt) updateHUD(); // Update hud ~5 times a sec
    
    gameLoopId = requestAnimationFrame(gameLoop);
}

function update(dt) {
    let p = players.find(x => x.id === 'PLAYER');
    if (p && p.alive) {
        // Smooth Movement
        let dx = 0; let dy = 0;
        if (keysDown[configLocal.keys.up]) dy -= p.speed;
        if (keysDown[configLocal.keys.down]) dy += p.speed;
        if (keysDown[configLocal.keys.left]) dx -= p.speed;
        if (keysDown[configLocal.keys.right]) dx += p.speed;

        // Xử lý va chạm Map & Chướng ngại vật
        if (!checkObstacles(p, p.x + dx, p.y)) p.x += dx;
        if (!checkObstacles(p, p.x, p.y + dy)) p.y += dy;

        // Camera follow
        camera.x = p.x - camera.width / 2;
        camera.y = p.y - camera.height / 2;
        
        // Auto reload nếu đệm
        if (keysDown[configLocal.keys.shoot] && p.currentAmmo > 0) {
            let worldMouseX = mousePos.x + camera.x;
            let worldMouseY = mousePos.y + camera.y;
            if (p.shoot(worldMouseX, worldMouseY)) {
                p.currentAmmo--; // Giảm đạn
                updateHUD();
            }
        } else if (p.currentAmmo === 0) {
            // Fake Reload mechanism
            if (performance.now() - p.lastFired > 2000) {
                p.currentAmmo = p.maxAmmo; 
                updateHUD();
            }
        }
    } else if (p && !p.alive) {
        // Xem bot đánh nếu chết
        let spectate = players.find(x => x.alive && x.team === 1);
        if (spectate) {
            camera.x += (spectate.x - camera.width/2 - camera.x) * 0.1;
            camera.y += (spectate.y - camera.height/2 - camera.y) * 0.1;
        }
    }

    // Bot Logic
    players.forEach(bot => {
        if (!bot.isBot || !bot.alive) return;
        
        // Tìm địch gần nhất
        let enemies = players.filter(e => e.team !== bot.team && e.alive);
        if (enemies.length > 0) {
            let closest = enemies.reduce((prev, curr) => {
                let d1 = Math.hypot(bot.x - prev.x, bot.y - prev.y);
                let d2 = Math.hypot(bot.x - curr.x, bot.y - curr.y);
                return d2 < d1 ? curr : prev;
            });
            
            let dist = Math.hypot(bot.x - closest.x, bot.y - closest.y);
            
            // Di chuyển gần địch nếu xa
            if (dist > 300) {
                let angle = Math.atan2(closest.y - bot.y, closest.x - bot.x);
                let bx = bot.x + Math.cos(angle) * bot.speed * 0.5;
                let by = bot.y + Math.sin(angle) * bot.speed * 0.5;
                if (!checkObstacles(bot, bx, bot.y)) bot.x = bx;
                if (!checkObstacles(bot, bot.x, by)) bot.y = by;
            } else if (dist < 150) {
                // Lùi lại nếu quá gần
                 let angle = Math.atan2(closest.y - bot.y, closest.x - bot.x);
                let bx = bot.x - Math.cos(angle) * bot.speed * 0.5;
                let by = bot.y - Math.sin(angle) * bot.speed * 0.5;
                if (!checkObstacles(bot, bx, bot.y)) bot.x = bx;
                if (!checkObstacles(bot, bot.x, by)) bot.y = by;
            }

            // Bắn
            if (dist < 500) {
                // Lệch đạn tí cho chân thực
                let errorMax = 50;
                bot.shoot(closest.x + (Math.random()*errorMax - errorMax/2), closest.y + (Math.random()*errorMax - errorMax/2));
            }
        } else {
             // Đứng chơi nếu thắng
        }
    });

    // Cập nhật GlooWall
    glooWalls.forEach(w => {
        if (w.active && gameTime - w.spawnTime > 10) w.active = false; // Tồn tại 10 giây
    });

    // Cập nhật Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        let b = projectiles[i];
        if(!b.active) continue;
        
        b.x += b.vx;
        b.y += b.vy;
        
        // Ra khỏi map
        if (b.x < 0 || b.y < 0 || b.x > mapBorder.width || b.y > mapBorder.height) { b.active = false; continue; }

        // Mắc chướng ngại vật
        let hitWall = false;
        for (let obs of obstacles) {
            if (b.x > obs.x && b.x < obs.x + obs.w && b.y > obs.y && b.y < obs.y + obs.h) { hitWall = true; break; }
        }
        for (let wall of glooWalls) {
            if (wall.active && b.x > wall.x && b.x < wall.x + wall.w && b.y > wall.y && b.y < wall.y + wall.h) { hitWall = true; break; }
        }
        if (hitWall) { b.active = false; continue; }

        // Trúng người
        for (let p of players) {
            if (!p.alive || p.team === b.team) continue;
            let distToP = Math.hypot(b.x - p.x, b.y - p.y);
            if (distToP < p.radius) {
                // 70% HEADSHOT RATE KHI BOT BẮN, Player bắn thì tùy hứng
                let isHeadshot = false;
                let dmg = b.damage;
                
                if (b.shooter.isBot) {
                    if (Math.random() < 0.7) { // Tỉ lệ 70% 
                        isHeadshot = true;
                        dmg *= 2.5; // x2.5 sát thương headshot
                    }
                } else {
                    // Người chơi phụ thuộc may mắn
                    if (Math.random() < 0.2) { 
                        isHeadshot = true;
                        dmg *= 2.5; 
                    }
                }
                
                p.takeDamage(dmg, isHeadshot, b.shooter);
                b.active = false;
                break;
            }
        }
    }
}

function draw() {
    // Clear screen
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Vẽ lưới Map (Tile base)
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    for(let i=0; i<mapBorder.width; i+=100) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, mapBorder.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(mapBorder.width, i); ctx.stroke();
    }

    // Vẽ Chướng ngại vật
    ctx.fillStyle = '#555';
    obstacles.forEach(obs => {
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
    });

    // Vẽ Bom Keo (Gloo Walls)
    ctx.fillStyle = 'rgba(0, 255, 255, 0.6)';
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'cyan';
    glooWalls.forEach(wall => {
        if(wall.active) {
            ctx.beginPath();
            ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 10);
            ctx.fill();
        }
    });
    ctx.shadowBlur = 0; // reset

    // Vẽ đạn
    ctx.fillStyle = 'yellow';
    projectiles.forEach(b => {
        if(b.active) {
            ctx.beginPath();
            ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // Vẽ người chơi
    players.forEach(p => {
        if(!p.alive) {
            // Mộ hoặc vệt máu
            ctx.fillStyle = 'darkred';
            ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill();
            return;
        }
        
        // Màu team
        ctx.fillStyle = p.team === 1 ? (p.id === 'PLAYER' ? '#00e5ff' : '#0077b6') : '#d90429';
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        // HP bar nhỏ trên đầu
        if (p.hp < p.maxHp) {
            ctx.fillStyle = 'red';
            ctx.fillRect(p.x - 15, p.y - 25, 30, 4);
            ctx.fillStyle = 'lightgreen';
            ctx.fillRect(p.x - 15, p.y - 25, 30 * (p.hp / p.maxHp), 4);
        }

        // Tên
        ctx.fillStyle = 'white';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(p.id, p.x, p.y - 30);
    });

    ctx.restore();
}

// Lắng nghe sự kiện Smooth Movement & Action
window.addEventListener('keydown', (e) => {
    keysDown[e.code] = true;
    
    // Đặt bom keo (Chỉ với phím Setting)
    if (configLocal && e.code === configLocal.keys.gloo && isRunning) {
        let p = players.find(x => x.id === 'PLAYER');
        if (p && p.alive && p.glooCount > 0) {
            let worldMouseX = mousePos.x + camera.x;
            let worldMouseY = mousePos.y + camera.y;
            let dx = worldMouseX - p.x;
            let dy = worldMouseY - p.y;
            let angle = Math.atan2(dy, dx);
            
            // Đặt keo cách mặt 40px
            let gx = p.x + Math.cos(angle) * 40;
            let gy = p.y + Math.sin(angle) * 40;
            
            // Xoay hướng tường (Dọc hay ngang tùy góc)
            let isVertical = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle));
            let gw = isVertical ? 20 : 80;
            let gh = isVertical ? 80 : 20;

            glooWalls.push({
                x: gx - gw/2, y: gy - gh/2, w: gw, h: gh,
                active: true, spawnTime: gameTime
            });
            p.glooCount--;
            updateHUD();
        }
    }
});

window.addEventListener('keyup', (e) => {
    keysDown[e.code] = false;
});

window.addEventListener('mousemove', (e) => {
    mousePos.x = e.clientX;
    mousePos.y = e.clientY;
});

window.addEventListener('mousedown', (e) => {
    let mouseCode = `Mouse${e.button}`;
    keysDown[mouseCode] = true;
});

window.addEventListener('mouseup', (e) => {
    let mouseCode = `Mouse${e.button}`;
    keysDown[mouseCode] = false;
});

// Chặn menu chuột phải để có thể bind nút chuột phải thành nút bắn
window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});
