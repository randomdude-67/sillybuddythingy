// ========================================
// MOOD → COLOR MAP
// ========================================

const MOODS = [
    { keywords: ['happy', 'great', 'good', 'joyful', 'amazing', 'wonderful', 'content', 'cheerful', 'glad', 'fantastic'], color: '#2e7d32', label: 'Happy' },
    { keywords: ['sad', 'unhappy', 'depressed', 'down', 'upset', 'miserable', 'gloomy', 'heartbroken', 'lonely'], color: '#1565c0', label: 'Sad' },
    { keywords: ['mad', 'angry', 'anger', 'furious', 'rage', 'annoyed', 'frustrated', 'irritated'], color: '#e65100', label: 'Angry' },
    { keywords: ['scared', 'afraid', 'anxious', 'nervous', 'fearful', 'worried', 'stressed', 'panic'], color: '#6a1b9a', label: 'Anxious' },
    { keywords: ['excited', 'thrilled', 'hyped', 'pumped', 'enthusiastic', 'energetic', 'ecstatic'], color: '#f9a825', label: 'Excited' },
    { keywords: ['tired', 'exhausted', 'sleepy', 'drained', 'worn', 'bored'], color: '#546e7a', label: 'Tired' },
    { keywords: ['meh', 'okay', 'fine', 'alright', 'neutral', 'ok'], color: '#78909c', label: 'Meh' },
    { keywords: ['love', 'loved', 'loving', 'romantic', 'affectionate'], color: '#ad1457', label: 'Loved' },
    { keywords: ['surprised', 'shocked', 'astonished', 'wow'], color: '#00838f', label: 'Surprised' },
    { keywords: ['sick', 'ill', 'unwell', 'gross', 'disgusted'], color: '#558b2f', label: 'Sick' },
];

function getMood(input) {
    const lower = input.toLowerCase().trim();
    for (const mood of MOODS) {
        if (mood.keywords.some(k => lower.includes(k))) return mood;
    }
    return null;
}

// ========================================
// COLOR HELPERS
// ========================================

function hexToRgb(hex) {
    return {
        r: parseInt(hex.slice(1, 3), 16),
        g: parseInt(hex.slice(3, 5), 16),
        b: parseInt(hex.slice(5, 7), 16)
    };
}

function lerpColor(a, b, t) {
    return {
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t
    };
}

function rgbToInt(c) {
    return (Math.round(c.r) << 16) | (Math.round(c.g) << 8) | Math.round(c.b);
}

function lighten(c, amount) {
    return {
        r: Math.min(255, c.r + amount),
        g: Math.min(255, c.g + amount),
        b: Math.min(255, c.b + amount)
    };
}

// ========================================
// LAVA LAMP PHYSICS CONSTANTS
// ========================================

const BLOB_COUNT   = 7;
const BUOYANCY     = 0.018;  // upward push when near the heat source (bottom)
const COOLING      = 0.014;  // downward pull when near the top
const GRAVITY      = 0.003;  // constant mild gravity
const DAMPING      = 0.988;  // viscosity — high value = thick, slow fluid
const MAX_VY       = 1.6;
const MAX_VX       = 0.55;
const INITIAL_COLOR = '#1a1a2e';

let blobs = [];
let gfx;
let currentColor = hexToRgb(INITIAL_COLOR);
let targetColor  = hexToRgb(INITIAL_COLOR);
let promptText, moodLabel;

// ========================================
// BLOB FACTORY
// ========================================

function makeBlobs() {
    blobs = [];
    for (let i = 0; i < BLOB_COUNT; i++) {
        // Distribute: some pooling at bottom, some mid-rise, one near top
        const zone = i / BLOB_COUNT; // 0 → 1
        const startY = 480 - zone * 380 + (Math.random() - 0.5) * 60;
        blobs.push({
            x:          180 + Math.random() * 440,
            y:          startY,
            baseRadius: 48 + Math.random() * 52,     // 48–100 px
            vx:         (Math.random() - 0.5) * 0.3,
            vy:         zone < 0.5 ? -0.8 - Math.random() * 0.5 : 0.3 + Math.random() * 0.4,
            phase:      Math.random() * Math.PI * 2,
            phaseSpeed: 0.010 + Math.random() * 0.010, // slow wobble
        });
    }
}

// ========================================
// BLOB PHYSICS
// ========================================

function tickBlob(blob) {
    const ny = blob.y / 600; // 0 = top, 1 = bottom

    // Thermal convection
    if (ny > 0.80) blob.vy -= BUOYANCY;          // heat zone: buoyancy kicks in
    if (ny < 0.20) blob.vy += COOLING;            // cool zone: gravity wins

    blob.vy += GRAVITY;                            // baseline gravity
    blob.vx += (Math.random() - 0.5) * 0.025;    // gentle horizontal wander

    // Viscous damping
    blob.vx *= DAMPING;
    blob.vy *= DAMPING;

    // Speed caps
    blob.vx = Math.max(-MAX_VX, Math.min(MAX_VX, blob.vx));
    blob.vy = Math.max(-MAX_VY, Math.min(MAX_VY, blob.vy));

    blob.x += blob.vx;
    blob.y += blob.vy;

    // Advance wobble phase
    blob.phase += blob.phaseSpeed;

    // Side walls (soft bounce)
    const wx = blob.baseRadius * 0.65;
    if (blob.x < wx)       { blob.x = wx;       blob.vx =  Math.abs(blob.vx) * 0.4; }
    if (blob.x > 800 - wx) { blob.x = 800 - wx; blob.vx = -Math.abs(blob.vx) * 0.4; }

    // Floor — blob pools here before heat pushes it back up
    const floor = 600 - blob.baseRadius * 0.45;
    if (blob.y > floor) { blob.y = floor; blob.vy = -Math.abs(blob.vy) * 0.15; }

    // Ceiling — blob cools and peels away
    const ceil = blob.baseRadius * 0.45;
    if (blob.y < ceil)  { blob.y = ceil;  blob.vy =  Math.abs(blob.vy) * 0.15; }
}

// ========================================
// BLOB RENDERING
// ========================================

function drawBlob(blob, baseInt, midInt, hlInt) {
    const ny = blob.y / 600;

    // Position squish: flat when pooled at bottom, round in middle, stretched when rising
    let sx = 1.0 + ny * 0.40;          // wider near bottom
    let sy = 1.0 - ny * 0.28;          // flatter near bottom

    // Velocity squish: stretches in direction of travel
    const velFactor = Math.min(0.28, blob.vy * blob.vy * 0.05);
    if (blob.vy < -0.4) { sy += velFactor; sx -= velFactor * 0.5; }  // rising: tall
    if (blob.vy >  0.4) { sy -= velFactor; sx += velFactor * 0.5; }  // falling: squished

    // Breathing radius
    const r = blob.baseRadius + Math.sin(blob.phase) * blob.baseRadius * 0.10;
    const w = r * 2 * sx;
    const h = r * 2 * sy;

    // Outer soft glow
    gfx.fillStyle(baseInt, 0.05);
    gfx.fillEllipse(blob.x, blob.y, w * 2.3, h * 2.3);

    // Mid halo
    gfx.fillStyle(midInt, 0.14);
    gfx.fillEllipse(blob.x, blob.y, w * 1.45, h * 1.45);

    // Main body
    gfx.fillStyle(baseInt, 0.68);
    gfx.fillEllipse(blob.x, blob.y, w, h);

    // Specular highlight (top-left)
    gfx.fillStyle(hlInt, 0.28);
    gfx.fillEllipse(
        blob.x - r * sx * 0.22,
        blob.y - r * sy * 0.28,
        w * 0.42,
        h * 0.34
    );
}

// ========================================
// GAME CONFIGURATION
// ========================================

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    backgroundColor: '#0a0a0f',
    scene: { preload, create, update }
};

// ========================================
// PRELOAD
// ========================================

function preload() {}

// ========================================
// CREATE
// ========================================

function create() {
    makeBlobs();

    gfx = this.add.graphics().setDepth(0);

    promptText = this.add.text(400, 210, 'How are you feeling?', {
        fontSize: '42px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        fontStyle: 'bold',
        align: 'center'
    }).setOrigin(0.5).setDepth(10).setStroke('#000000', 7);

    moodLabel = this.add.text(400, 285, '', {
        fontSize: '28px',
        fill: '#ffffff',
        fontFamily: 'Arial',
        align: 'center'
    }).setOrigin(0.5).setDepth(10).setStroke('#000000', 5);

    window.applyMood = function (input) {
        const mood = getMood(input);
        if (mood) {
            targetColor = hexToRgb(mood.color);
            moodLabel.setText('Feeling: ' + mood.label);
        } else {
            targetColor = hexToRgb(INITIAL_COLOR);
            moodLabel.setText("Hmm, not sure about that one!");
        }
    };
}

// ========================================
// UPDATE
// ========================================

function update() {
    // Smooth colour transition
    currentColor = lerpColor(currentColor, targetColor, 0.020);

    const baseInt = rgbToInt(currentColor);
    const midInt  = rgbToInt(lighten(currentColor, 45));
    const hlInt   = rgbToInt(lighten(currentColor, 95));

    gfx.clear();

    // Dark background
    gfx.fillStyle(0x0a0a0f, 1);
    gfx.fillRect(0, 0, 800, 600);

    // Subtle warm glow at bottom (heat source)
    const warmR = Math.round(Math.min(255, currentColor.r * 0.6 + 20));
    const warmG = Math.round(Math.min(255, currentColor.g * 0.3 + 10));
    const warmB = Math.round(Math.min(255, currentColor.b * 0.2 + 5));
    const warmInt = (warmR << 16) | (warmG << 8) | warmB;
    gfx.fillStyle(warmInt, 0.18);
    gfx.fillEllipse(400, 640, 700, 260);

    blobs.forEach(blob => {
        tickBlob(blob);
        drawBlob(blob, baseInt, midInt, hlInt);
    });
}

// ========================================
// START THE GAME
// ========================================

const game = new Phaser.Game(config);
