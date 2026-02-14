import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- DRAG LOGIC ---
const uiLayer = document.getElementById('ui-layer');
const uiHeader = document.getElementById('ui-header');
let isDown = false;
let offset = [0, 0];

uiHeader.addEventListener('mousedown', (e) => {
    isDown = true;
    offset = [
        uiLayer.offsetLeft - e.clientX,
        uiLayer.offsetTop - e.clientY
    ];
});

document.addEventListener('mouseup', () => {
    isDown = false;
});

document.addEventListener('mousemove', (e) => {
    if (isDown) {
        e.preventDefault();
        uiLayer.style.left = (e.clientX + offset[0]) + 'px';
        uiLayer.style.top = (e.clientY + offset[1]) + 'px';
    }
});

// --- GLOBAL STATE ---
const state = {
    mode: 'progression',
    dimension: 1,
    timeRotation: 2.0,
    flowSpeed: 1.0,
    magSpin: 20,
    elecSpin: 1.0,
    gravity: 0.5,
    vortexInversion: 0.0, // 0 = Torus, 1 = Sphere
    particleCount: 3000,
    gridRes: 10,
    lorentzV: 0.5,
    genStage: 0,
    genRatio: 1.0,
    genSpeed: 1.0,
    genTick: 0,
    interMass: 1.00754945,
    interPhase: 0,
    interRotationDeg: 0,
    interProgression: 1.0,
    atomADist: -5,
    atomBDist: 5,
    time: 0
};

const particleMasses = {
    'proton': 1.00754945286,
    'hydrogen': 1.00812815657,
    'neutron': 1.00899621212,
    'electron': 0.00057853382,
    'neutrino': 0.00028926691
};

// --- THREE.JS SETUP ---
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
// Fog to match background darkness
scene.fog = new THREE.FogExp2(0x000000, 0.02);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 10, 20);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x000000, 0); // Transparent background
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.listenToKeyEvents(window); // Enable Keyboard controls (Arrow keys to pan)
controls.enableDamping = true;
controls.enablePan = true; // Allow Right-Click Panning to "Float" the grid
controls.screenSpacePanning = true;

// --- PARTICLE ENGINE ---
const geometry = new THREE.BufferGeometry();
const pPositions = new Float32Array(state.particleCount * 3);
const pColors = new Float32Array(state.particleCount * 3);
const pMeta = [];

for(let i=0; i<state.particleCount; i++) {
    pMeta.push({
        phase: Math.random() * Math.PI * 2,
        life: Math.random(),
        theta: Math.random() * Math.PI * 2,
        phi: Math.acos(2 * Math.random() - 1)
    });
    pColors[i*3] = 0; pColors[i*3+1] = 1; pColors[i*3+2] = 1;
}

geometry.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

// Use theme color for particles default
const material = new THREE.PointsMaterial({
    size: 0.15, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending
});

const particles = new THREE.Points(geometry, material);
scene.add(particles);

// --- HELPERS (Reverted to Original Physics Colors) ---
// Red/Pink for Magnetic, Cyan for Electric
const axisA_Mag = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 3, 0xff0055);
const axisA_Elec = new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 2, 0x00ffff);
scene.add(axisA_Mag); scene.add(axisA_Elec);

const axisB_Mag = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 3, 0xff0055);
const axisB_Elec = new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 2, 0x00ffff);
scene.add(axisB_Mag); scene.add(axisB_Elec);

const bondLineGeom = new THREE.BufferGeometry();
const bondLinePos = new Float32Array(6);
bondLineGeom.setAttribute('position', new THREE.BufferAttribute(bondLinePos, 3));
// Original Cyan bond line
const bondLine = new THREE.Line(bondLineGeom, new THREE.LineBasicMaterial({ color: 0x4deeea, transparent: true, opacity: 0.5 }));
scene.add(bondLine);

const trailMax = 500;
const trailGeom = new THREE.BufferGeometry();
const trailPos = new Float32Array(trailMax * 3);
trailGeom.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
// Original Pink/Red Trail
const trailLine = new THREE.Line(trailGeom, new THREE.LineBasicMaterial({ color: 0xff0055 }));
scene.add(trailLine);
let trailIdx = 0;

// White grid, low opacity for "Scientific" feel
const gridHelper = new THREE.GridHelper(50, 50, 0x333333, 0x111111);
scene.add(gridHelper);

// --- LORENTZ ---
function drawLorentz() {
    if(state.mode !== 'lorentz') return;
    const cvs = document.getElementById('lorentz-canvas');
    const ctx = cvs.getContext('2d');
    const w = cvs.width, h = cvs.height;
    const cx = w/2, cy = h/2;
    const r = h/2 - 40;
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
    const v = state.lorentzV;
    const gammaInv = Math.sqrt(1 - v*v);
    const px = cx + v * r; const py = cy - gammaInv * r;
    // Original Cyan stroke
    ctx.strokeStyle = '#4deeea'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
    // Original Pink/Red Dash
    ctx.strokeStyle = 'rgba(255, 0, 85, 0.5)'; ctx.setLineDash([5,5]); ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI*2); ctx.fill();
    document.getElementById('lorentz-stats').innerHTML = `Velocity (v/c): ${v.toFixed(3)}<br>Lorentz Factor (1/γ): ${gammaInv.toFixed(3)}`;
    ctx.font = '12px Courier Prime'; ctx.fillStyle = '#666'; ctx.fillText("+1 (c)", w-50, cy+20);
}

// --- DISCRETE ---
function drawDiscrete() {
    if(state.mode !== 'discrete') return;
    const cvs = document.getElementById('grid-canvas');
    const ctx = cvs.getContext('2d');
    const w = cvs.width, h = cvs.height;
    const res = state.gridRes;
    const cell = w / res;
    ctx.clearRect(0,0,w,h);
    const cx = Math.floor(res/2); const cy = Math.floor(res/2); const r = Math.floor(res/3);
    for(let y=0; y<res; y++) {
        for(let x=0; x<res; x++) {
            const dx = x - cx; const dy = y - cy; const dist = Math.sqrt(dx*dx + dy*dy); const isInside = dist <= r;
            if(isInside) { ctx.fillStyle = 'rgba(77, 238, 234, 0.1)'; ctx.fillRect(x*cell, y*cell, cell-1, cell-1); }
            if (isInside) {
                // Original Pink/Red Fill
                ctx.fillStyle = '#ff0055';
                if (y>0 && Math.sqrt((x-cx)**2 + (y-1-cy)**2) > r) ctx.fillRect(x*cell, y*cell, cell, 4);
                if (y<res-1 && Math.sqrt((x-cx)**2 + (y+1-cy)**2) > r) ctx.fillRect(x*cell, (y+1)*cell -4, cell, 4);
                if (x>0 && Math.sqrt((x-1-cx)**2 + (y-cy)**2) > r) ctx.fillRect(x*cell, y*cell, 4, cell);
                if (x<res-1 && Math.sqrt((x+1-cx)**2 + (y-cy)**2) > r) ctx.fillRect((x+1)*cell -4, y*cell, 4, cell);
            }
        }
    }
    document.getElementById('pi-calc').innerHTML = `Radius: ${r} units | Step Perimeter: ${r * 8} | Discrete Ratio (P/d): 4.00`;
}

// --- SIMULATION ---
function updateSimulation() {
    state.time += 0.01 * state.genSpeed;
    state.genTick += 0.05 * state.genSpeed * state.genRatio;

    const positions = particles.geometry.attributes.position.array;
    const colors = particles.geometry.attributes.color.array;

    // --- MODE 4: VORTEX ATOM ---
    if (state.mode === 'vortex') {
        trailLine.visible = false; bondLine.visible = false;
        axisA_Mag.visible = false; axisA_Elec.visible = false; axisB_Mag.visible = false; axisB_Elec.visible = false;

        for(let i=0; i<state.particleCount; i++) {
            const idx = i*3; const meta = pMeta[i];
            const u = meta.phase + state.time * state.magSpin * 0.05;
            const v = (i/state.particleCount)*Math.PI*20 + state.time * state.elecSpin;

            const inv = state.vortexInversion;
            const R_base = 4;
            const r_base = 1.5;

            const R = R_base * (1 - inv);
            const r = r_base * (1 + inv * 0.5);

            const gravScale = 1 / (0.1 + state.gravity);

            const tx = (R + r * Math.cos(v)) * Math.cos(u);
            const ty = (R + r * Math.cos(v)) * Math.sin(u);
            const tz = r * Math.sin(v);

            positions[idx] = tx * gravScale * 0.3;
            positions[idx+1] = ty * gravScale * 0.3;
            positions[idx+2] = tz * gravScale * 0.3;

            // Reverted: Vortex colors (Red/Yellow/Orange spectrum)
            colors[idx] = 1; colors[idx+1] = Math.abs(Math.sin(v)); colors[idx+2] = 0.2;
        }
    }

    // --- MODE 6: INTERACTIONS ---
    else if (state.mode === 'interactions') {
        trailLine.visible = false; bondLine.visible = true;
        axisA_Mag.visible = true; axisA_Elec.visible = true;
        axisB_Mag.visible = true; axisB_Elec.visible = true;

        const rotDeg = state.interRotationDeg;
        const rotRad = rotDeg * (Math.PI/180);
        const alignment = Math.sin(rotRad);
        const isLocked = Math.abs(rotDeg - 90) < 10;
        const targetDist = isLocked ? 2.5 : 5.0;
        const distForce = (targetDist - (state.atomBDist - state.atomADist)) * 0.05;

        if (Math.abs(state.atomBDist - state.atomADist - targetDist) > 0.01) {
            state.atomADist -= distForce * 0.5;
            state.atomBDist += distForce * 0.5;
        }

        axisA_Mag.position.set(state.atomADist, 0, 0); axisA_Elec.position.set(state.atomADist, 0, 0);
        axisB_Mag.position.set(state.atomBDist, 0, 0); axisB_Elec.position.set(state.atomBDist, 0, 0);
        const dirB = new THREE.Vector3(Math.cos(rotRad), 0, Math.sin(rotRad));
        axisB_Mag.setDirection(dirB);

        const statusEl = document.getElementById('bond-status');
        const meterEl = document.getElementById('bond-meter');
        meterEl.style.width = (alignment * 100) + "%";

        if (isLocked) {
            statusEl.innerHTML = "STATUS: LOCKED (Orthogonal Gearing)";
            statusEl.style.color = "#00ff88";
            statusEl.style.background = "rgba(0,255,136,0.1)";
            bondLine.material.opacity = 1.0;
            bondLine.material.color.setHex(0x00ff88);
        } else {
            statusEl.innerHTML = "STATUS: Unlocked (Drifting)";
            statusEl.style.color = "#8a8a8a";
            statusEl.style.background = "#1a1a1a";
            bondLine.material.opacity = 0.2;
            // Reverted: Bond line unlock color (Cyan)
            bondLine.material.color.setHex(0x4deeea);
        }

        const bPos = bondLine.geometry.attributes.position.array;
        bPos[0] = state.atomADist; bPos[1] = 0; bPos[2] = 0;
        bPos[3] = state.atomBDist; bPos[4] = 0; bPos[5] = 0;
        bondLine.geometry.attributes.position.needsUpdate = true;

        const halfCount = Math.floor(state.particleCount / 2);
        for(let i=0; i<state.particleCount; i++) {
            const idx = i*3; const meta = pMeta[i];
            const isAtomA = i < halfCount;
            const centerX = isAtomA ? state.atomADist : state.atomBDist;

            const u = meta.phase + state.time * 2.0;
            const v = (i/halfCount)*Math.PI*20 + state.time;
            const R = 1.5; const r = 0.5;

            let tx = (R + r * Math.cos(v)) * Math.cos(u);
            let ty = (R + r * Math.cos(v)) * Math.sin(u);
            let tz = r * Math.sin(v);

            if (!isAtomA) {
                const rx = tx * Math.cos(rotRad) - tz * Math.sin(rotRad);
                const rz = tx * Math.sin(rotRad) + tz * Math.cos(rotRad);
                tx = rx; tz = rz;
            }

            positions[idx] = centerX + tx; positions[idx+1] = ty; positions[idx+2] = tz;
            // Reverted: Atom A (Red/Orange), Atom B (Cyan/Blue)
            if (isAtomA) { colors[idx] = 1; colors[idx+1] = 0.2; colors[idx+2] = 0; }
            else { colors[idx] = 0; colors[idx+1] = 0.8; colors[idx+2] = 1; }
        }
    }

    // --- OTHER MODES ---
    else {
        trailLine.visible = (state.mode === 'generator'); bondLine.visible = false;
        axisA_Mag.visible = false; axisA_Elec.visible = false; axisB_Mag.visible = false; axisB_Elec.visible = false;

        if (state.mode === 'generator') {
             for(let i=0; i<state.particleCount*3; i++) positions[i] = 9999;
             let x=0, y=0, z=0;
             if (state.genStage < 1.0) {
                const t = state.genTick; const lerp = state.genStage; const step = Math.floor(t) % 4;
                let dx=0, dy=0; if (step === 0) { dx=1; dy=-1; } else if (step === 1) { dx=1; dy=1; } else if (step === 2) { dx=-1; dy=1; } else if (step === 3) { dx=-1; dy=-1; }
                const cx = Math.cos(t * (Math.PI/2)); const cy = Math.sin(t * (Math.PI/2));
                x = (dx * (1-lerp) + cx * lerp) * 5; y = (dy * (1-lerp) + cy * lerp) * 5;
             } else {
                const lerp = state.genStage - 1.0; const t = state.genTick;
                const cx = Math.cos(t * 0.5); const cy = Math.sin(t * 0.5);
                const qx = (Math.cos(t) + 2) * Math.cos(t * 0.5); const qy = (Math.cos(t) + 2) * Math.sin(t * 0.5); const qz = Math.sin(t);
                x = (cx * (1-lerp) + qx * lerp) * 5; y = (cy * (1-lerp) + qy * lerp) * 5; z = (0 * (1-lerp) + qz * lerp) * 5;
             }
             trailPos[trailIdx*3] = x; trailPos[trailIdx*3+1] = y; trailPos[trailIdx*3+2] = z;
             trailIdx = (trailIdx + 1) % trailMax; trailGeom.attributes.position.needsUpdate = true;
             positions[0] = x; positions[1] = y; positions[2] = z; colors[0] = 1; colors[1] = 1; colors[2] = 1;
        }
        else if (state.mode === 'progression') {
            for(let i=0; i<state.particleCount; i++) {
                const idx = i*3; const meta = pMeta[i];
                meta.life += state.flowSpeed * 0.005; if(meta.life > 1) meta.life = 0;
                const r = meta.life * 15; let x=0, y=0, z=0;
                if(state.dimension === 1) { x = (meta.life - 0.5) * 30; y = Math.sin(x + state.time*5) * 0.5; }
                else if(state.dimension === 2) { const theta = meta.phase + state.time * state.timeRotation * (1-meta.life); x = Math.cos(theta) * r; y = Math.sin(theta) * r; }
                else { x = r * Math.sin(meta.phi) * Math.cos(meta.theta); y = r * Math.sin(meta.phi) * Math.sin(meta.theta); z = r * Math.cos(meta.phi); }

                positions[idx] = x; positions[idx+1] = y; positions[idx+2] = z;

                // Reverted: Cyan gradient (Progression mode)
                colors[idx] = 0;
                colors[idx+1] = 1 - meta.life;
                colors[idx+2] = 1;
            }
        }
    }

    particles.geometry.attributes.position.needsUpdate = true;
    particles.geometry.attributes.color.needsUpdate = true;
}

function animate() {
    requestAnimationFrame(animate);
    updateSimulation();
    drawLorentz();
    drawDiscrete();
    controls.update();
    renderer.render(scene, camera);
}
animate();

// --- UI HANDLERS ---
window.setMode = (mode) => {
    state.mode = mode;
    document.querySelectorAll('.control-group').forEach(el => el.style.display = 'none');
    document.getElementById(`controls-${mode}`).style.display = 'block';

    document.querySelectorAll('#ui-content > .tab-container > .tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if(btn.textContent.toLowerCase().includes(mode.substring(0,3))) btn.classList.add('active');
    });
    const stats = document.getElementById('stats-display');
    const map = {
        'progression': "Simulating: The Progression of the Natural Reference System.",
        'lorentz': "Simulating: The Unit Speed Boundary (c).",
        'discrete': "Simulating: Discrete Topology (Manhattan Distance).",
        'vortex': "Simulating: Projective Inversion (Donut/Sphere).",
        'generator': "Simulating: Motion Ratio Evolution.",
        'interactions': "Simulating: Structural Bonding & Gearing."
    };
    stats.innerHTML = map[mode];
    if (mode === 'interactions') { camera.position.set(0, 15, 10); controls.update(); }
};

window.setDimension = (dim) => { state.dimension = dim; document.querySelectorAll('#controls-progression .tab-btn').forEach((b,i) => { if(i+1 === dim) b.classList.add('active'); else b.classList.remove('active'); }); };

document.getElementById('flow-speed').addEventListener('input', e => state.flowSpeed = parseFloat(e.target.value));
document.getElementById('lorentz-v').addEventListener('input', e => state.lorentzV = parseFloat(e.target.value));
document.getElementById('grid-res').addEventListener('input', e => state.gridRes = parseInt(e.target.value));
document.getElementById('mag-spin').addEventListener('input', e => state.magSpin = parseFloat(e.target.value));
document.getElementById('elec-spin').addEventListener('input', e => state.elecSpin = parseFloat(e.target.value));
document.getElementById('gravity-pull').addEventListener('input', e => state.gravity = parseFloat(e.target.value));
document.getElementById('vortex-inversion').addEventListener('input', e => state.vortexInversion = parseFloat(e.target.value));
document.getElementById('gen-ratio').addEventListener('input', e => state.genRatio = parseFloat(e.target.value));
document.getElementById('gen-speed').addEventListener('input', e => state.genSpeed = parseFloat(e.target.value));
document.getElementById('gen-stage').addEventListener('input', e => {
    state.genStage = parseFloat(e.target.value);
    const lbl = document.getElementById('gen-stage-label');
    if (state.genStage < 0.5) lbl.innerHTML = "Stage 0: Discrete Steps (Quantum 4)";
    else if (state.genStage < 1.5) lbl.innerHTML = "Stage 1: Complex Rotation (2D)";
    else lbl.innerHTML = "Stage 2: Quaternion Vortex (3D)";
});

document.getElementById('inter-rot').addEventListener('input', e => {
    state.interRotationDeg = parseInt(e.target.value);
    document.getElementById('rot-readout').innerText = state.interRotationDeg + "°";
});

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
