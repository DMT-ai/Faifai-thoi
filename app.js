// Quản lý trạng thái UI và Cài đặt
const AppState = {
    weapon: 'AK47',
    weaponLevel: 1, // Mức nâng cấp
    keys: {
        up: 'KeyW',
        down: 'KeyS',
        left: 'KeyA',
        right: 'KeyD',
        gloo: 'KeyE',
        shoot: 'Mouse0' // Mouse0 = Trái, Mouse2 = Phải
    }
};

const WeaponStatsBase = {
    AK47: { name: 'AK-47', damage: 30, fireRate: 150, currentAmmo: 30, maxAmmo: 30, bulletSpeed: 15 },
    MP40: { name: 'MP40', damage: 15, fireRate: 60, currentAmmo: 40, maxAmmo: 40, bulletSpeed: 12 },
    AWM:  { name: 'AWM', damage: 150, fireRate: 1500, currentAmmo: 5, maxAmmo: 5, bulletSpeed: 30 }
};

// --- DOM Elements ---
const lobbyScreen = document.getElementById('lobby');
const hudScreen = document.getElementById('hud');
const canvas = document.getElementById('gameCanvas');
const btnStart = document.getElementById('btn-start');
const btnQuit = document.getElementById('btn-quit');

// Vũ khí
const weaponSelect = document.getElementById('weapon-select');
const btnUpgrade = document.getElementById('btn-upgrade');
const weaponDisplay = document.getElementById('weapon-display');

// Phím bấm DOMs
const keyButtons = {
    shoot: document.getElementById('bind-shoot'),
    gloo: document.getElementById('bind-gloo'),
    up: document.getElementById('bind-up'),
    down: document.getElementById('bind-down'),
    left: document.getElementById('bind-left'),
    right: document.getElementById('bind-right'),
};

// --- Logic Hệ Thống ---

// Cập nhật text hiển thị vũ khí
function updateWeaponDisplay() {
    weaponDisplay.innerText = `Đang chọn: ${WeaponStatsBase[AppState.weapon].name} (Level ${AppState.weaponLevel})`;
}

weaponSelect.addEventListener('change', (e) => {
    AppState.weapon = e.target.value;
    AppState.weaponLevel = 1; // Reset level khi đổi súng
    updateWeaponDisplay();
});

btnUpgrade.addEventListener('click', () => {
    if (AppState.weaponLevel < 5) {
        AppState.weaponLevel++;
        updateWeaponDisplay();
    } else {
        alert('Súng đã đạt cấp độ TỐI ĐA!');
    }
});

// Logic Binding Phím
let waitingForKey = null;

function formatKeyName(code) {
    if (code === 'Mouse0') return 'Chuột Trái';
    if (code === 'Mouse1') return 'Chuột Giữa';
    if (code === 'Mouse2') return 'Chuột Phải';
    if (code.startsWith('Key')) return code.replace('Key', '');
    if (code === 'Space') return 'Space';
    return code;
}

Object.keys(keyButtons).forEach(action => {
    keyButtons[action].addEventListener('click', () => {
        if (waitingForKey) {
            keyButtons[waitingForKey].classList.remove('waiting');
            keyButtons[waitingForKey].innerText = formatKeyName(AppState.keys[waitingForKey]);
        }
        
        waitingForKey = action;
        keyButtons[action].classList.add('waiting');
        keyButtons[action].innerText = 'Nhấn phím...';
    });
});

window.addEventListener('keydown', (e) => {
    if (waitingForKey) {
        e.preventDefault();
        AppState.keys[waitingForKey] = e.code;
        keyButtons[waitingForKey].innerText = formatKeyName(e.code);
        keyButtons[waitingForKey].classList.remove('waiting');
        waitingForKey = null;
    }
});

// Lắng nghe click chuột cho việc binding
window.addEventListener('mousedown', (e) => {
    if (waitingForKey) {
        const mouseCode = `Mouse${e.button}`;
        AppState.keys[waitingForKey] = mouseCode;
        keyButtons[waitingForKey].innerText = formatKeyName(mouseCode);
        keyButtons[waitingForKey].classList.remove('waiting');
        waitingForKey = null;
    }
});


// Logic Bắt Đầu Game
btnStart.addEventListener('click', () => {
    // Ẩn lobby
    lobbyScreen.classList.remove('active');
    
    // Hiện Canvas & HUD
    canvas.style.display = 'block';
    hudScreen.classList.add('active');
    
    // Resize Canvas
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Start Engine
    if (window.startGameEngine) {
        // Khởi tạo thông số cho engine
        window.startGameEngine(AppState);
    }
});

btnQuit.addEventListener('click', () => {
    // Quay về sảnh
    hudScreen.classList.remove('active');
    canvas.style.display = 'none';
    lobbyScreen.classList.add('active');
    document.getElementById('game-over-modal').classList.add('hidden');
    
    // Stop Engine
    if (window.stopGameEngine) window.stopGameEngine();
});

// Setup khi Init
updateWeaponDisplay();
