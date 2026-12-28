import * as THREE from 'three';
import { InteriorRoomId } from '../types/campus';

export interface SouthEastWingInteriorController {
  interiorGroup: THREE.Group;
  ceilingGroup: THREE.Group;
  roomHitMeshes: THREE.Mesh[];
  fanBladesList: THREE.Group[];
  update?: (delta: number) => void;
  setCutawayMode: (isCutaway: boolean) => void;
  setHighlightedRoom: (roomId: InteriorRoomId | null) => void;
  dispose: () => void;
}

// ----------------------------------------------------
// PROCEDURAL CANVAS TEXTURE GENERATORS
// ----------------------------------------------------

/**
 * Polished vitrified floor tiles matching Image 2 (FLoor_40aad44c.jpeg)
 * Warm ivory/cream vitrified tile base with subtle marble clouding and precise grout grid
 */
function createTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm cream/ivory vitrified tile base
  ctx.fillStyle = '#f6f2e9';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle marble / vitrified cloud texture
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 20 + Math.random() * 40;
    ctx.fillStyle = `rgba(238, 230, 218, ${0.05 + Math.random() * 0.08})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4x4 Tile Grout Lines
  ctx.strokeStyle = '#d8cfbe';
  ctx.lineWidth = 3;
  const step = 512 / 4;
  for (let i = 0; i <= 4; i++) {
    // Vertical
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 512);
    ctx.stroke();

    // Horizontal
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(512, i * step);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, 4);
  return texture;
}

/**
 * CR-101 Whiteboard: Analog & Digital Communications formulas & BJT Amplifier
 */
function createWhiteboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth ceramic whiteboard surface
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#f8fafc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Header banner
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillText('ECE 301: ANALOG & DIGITAL COMMUNICATIONS — LECTURE 14', 40, 48);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 62);
  ctx.lineTo(984, 62);
  ctx.stroke();

  // Left Column: Formulas
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('1. Fourier Transform Formulation:', 40, 105);

  ctx.fillStyle = '#1e40af';
  ctx.font = '16px monospace';
  ctx.fillText('   X(f) = ∫ x(t) · e^(-j2πft) dt   [ -∞ to +∞ ]', 40, 135);
  ctx.fillText('   x(t) = ∫ X(f) · e^(+j2πft) df   [ Inverse Synthesis ]', 40, 162);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('2. Amplitude Modulation (AM):', 40, 205);

  ctx.fillStyle = '#047857';
  ctx.font = '16px monospace';
  ctx.fillText('   s(t) = [ A_c + m(t) ] · cos(2π f_c t)', 40, 235);
  ctx.fillText('   Modulation Index: μ = A_m / A_c  (μ ≤ 1.0)', 40, 262);
  ctx.fillText('   Total Power: P_t = P_c · [ 1 + (μ² / 2) ]', 40, 290);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('3. Nyquist Sampling Criterion:', 40, 335);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '16px monospace';
  ctx.fillText('   f_s ≥ 2 · f_max  (Avoid aliasing distortion)', 40, 365);
  ctx.fillText('   Guard Band: B_g = f_s - 2B > 0', 40, 392);

  // Right Column: BJT Amplifier Schematic
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('4. BJT Common-Emitter Amplifier:', 520, 105);

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(560, 140);
  ctx.lineTo(880, 140);
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.font = '14px monospace';
  ctx.fillText('+V_CC (12V)', 890, 145);

  ctx.strokeStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(760, 140);
  ctx.lineTo(760, 180);
  ctx.lineTo(750, 190);
  ctx.lineTo(770, 200);
  ctx.lineTo(750, 210);
  ctx.lineTo(770, 220);
  ctx.lineTo(760, 230);
  ctx.lineTo(760, 250);
  ctx.stroke();
  ctx.fillText('R_C = 4.7kΩ', 785, 215);

  // Transistor
  ctx.beginPath();
  ctx.arc(740, 280, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(725, 265);
  ctx.lineTo(725, 295);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(725, 272);
  ctx.lineTo(760, 250);
  ctx.moveTo(725, 288);
  ctx.lineTo(760, 310);
  ctx.stroke();

  // Gain Box
  ctx.fillStyle = 'rgba(238, 242, 255, 0.9)';
  ctx.fillRect(520, 430, 440, 56);
  ctx.strokeStyle = '#6366f1';
  ctx.strokeRect(520, 430, 440, 56);
  ctx.fillStyle = '#312e81';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('Gain A_v = - g_m · (R_C || R_L)  [Phase Inversion: 180°]', 535, 465);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * CR-102 Traditional Green Chalkboard: CMOS VLSI & Logic Minimization
 */
function createChalkboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep matte slate chalkboard green
  ctx.fillStyle = '#1e382b';
  ctx.fillRect(0, 0, 1024, 512);

  // Faint chalk dust smudges
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.015 + Math.random() * 0.03})`;
    ctx.fillRect(x, y, 60 + Math.random() * 120, 20 + Math.random() * 40);
  }

  // Chalk Title
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('ECE 302: VLSI DESIGN — CMOS INVERTER DYNAMICS & K-MAPS', 40, 48);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 62);
  ctx.lineTo(984, 62);
  ctx.stroke();

  // Left Column: CMOS Inverter equations (Chalk White)
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('1. CMOS Inverter Switching Threshold (V_th):', 40, 110);
  ctx.font = '16px monospace';
  ctx.fillText('   V_th = [ V_DD + V_tp + V_tn √(β_n / β_p) ] / [ 1 + √(β_n / β_p) ]', 40, 145);
  ctx.fillText('   For Symmetric Inverter: β_n = β_p  ⇒  (W/L)_p ≈ 2.5 · (W/L)_n', 40, 180);

  ctx.font = 'bold 18px monospace';
  ctx.fillText('2. Propagation Delay & Power Dissipation:', 40, 230);
  ctx.font = '16px monospace';
  ctx.fillText('   t_pd = (t_pHL + t_pLH) / 2 = 0.69 · C_L · (R_eqn + R_eqp) / 2', 40, 265);
  ctx.fillText('   Dynamic Power: P_dyn = α · C_L · V_DD² · f_clk', 40, 300);
  ctx.fillText('   Static Leakage: P_stat = I_leak · V_DD', 40, 335);

  // Right Column: Karnaugh Map Grid (Yellow Chalk)
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('3. 4-Variable Karnaugh Map Optimization:', 540, 110);

  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  const kx = 580;
  const ky = 150;
  const sz = 60;

  for (let r = 0; r <= 4; r++) {
    ctx.beginPath();
    ctx.moveTo(kx, ky + r * sz);
    ctx.lineTo(kx + 4 * sz, ky + r * sz);
    ctx.stroke();
  }
  for (let c = 0; c <= 4; c++) {
    ctx.beginPath();
    ctx.moveTo(kx + c * sz, ky);
    ctx.lineTo(kx + c * sz, ky + 4 * sz);
    ctx.stroke();
  }

  // Values in K-map
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  const kVals = [
    ['1', '1', '0', '0'],
    ['1', '1', '1', '0'],
    ['0', '1', '1', '1'],
    ['0', '0', '1', '1']
  ];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillText(kVals[r][c], kx + c * sz + 24, ky + r * sz + 38);
    }
  }

  // Result
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('F(A,B,C,D) = A\'B\' + BC + CD + A\'D\'', 580, 440);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * CR-103 Whiteboard: Digital Signal Processing (DSP) & Z-Transforms
 */
function createDSPWhiteboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 512);

  ctx.fillStyle = '#0f766e';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillText('ECE 401: DIGITAL SIGNAL PROCESSING & FILTER DESIGN', 40, 48);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 62);
  ctx.lineTo(984, 62);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('1. Discrete-Time Fourier Transform (DTFT):', 40, 110);
  ctx.fillStyle = '#0369a1';
  ctx.font = '16px monospace';
  ctx.fillText('   X(e^jω) = ∑ x[n] · e^(-jωn)   [ n = -∞ to +∞ ]', 40, 145);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('2. Z-Transform & Region of Convergence (ROC):', 40, 205);
  ctx.fillStyle = '#047857';
  ctx.font = '16px monospace';
  ctx.fillText('   X(z) = ∑ x[n] · z^(-n) ,  ROC: |z| > |a| for causal systems', 40, 240);
  ctx.fillText('   Stability Condition: All poles strictly inside unit circle |z| < 1', 40, 275);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('3. IIR Butterworth Filter Design Equations:', 40, 335);
  ctx.fillStyle = '#b91c1c';
  ctx.font = '16px monospace';
  ctx.fillText('   |H(jΩ)|² = 1 / [ 1 + (Ω / Ω_c)^(2N) ]', 40, 370);
  ctx.fillText('   Order N ≥ log₁₀[ (10^(0.1α_s) - 1) / (10^(0.1α_p) - 1) ] / 2 log₁₀(Ω_s / Ω_p)', 40, 405);

  // Right Side: Pole-Zero Plot in Z-Plane
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('4. Pole-Zero Constellation (Unit Circle):', 540, 110);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  // Axes
  ctx.beginPath();
  ctx.moveTo(560, 260);
  ctx.lineTo(920, 260);
  ctx.moveTo(740, 140);
  ctx.lineTo(740, 380);
  ctx.stroke();

  // Unit circle
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(740, 260, 95, 0, Math.PI * 2);
  ctx.stroke();

  // Poles (X) inside unit circle
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  for (const [px, py] of [[700, 220], [700, 300], [760, 210], [760, 310]]) {
    ctx.beginPath();
    ctx.moveTo(px - 7, py - 7);
    ctx.lineTo(px + 7, py + 7);
    ctx.moveTo(px + 7, py - 7);
    ctx.lineTo(px - 7, py + 7);
    ctx.stroke();
  }

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '14px monospace';
  ctx.fillText('Unit Circle |z| = 1', 770, 160);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('Poles (Stable)', 770, 390);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Microprocessor Intel 8086 Wall Chart
 */
function createMicroprocessorPosterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 768);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 512, 64);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText('INTEL 8086 MICROPROCESSOR', 70, 38);
  ctx.font = '11px monospace';
  ctx.fillText('16-BIT ARCHITECTURAL BUS DIAGRAM • ECE DEPT', 95, 55);

  ctx.fillStyle = '#e0e7ff';
  ctx.strokeStyle = '#3730a3';
  ctx.lineWidth = 2;

  const registers = ['AX (AH:AL)', 'BX (BH:BL)', 'CX (CH:CL)', 'DX (DH:DL)', 'SP', 'BP', 'SI', 'DI'];
  registers.forEach((reg, i) => {
    ctx.fillRect(40, 85 + i * 36, 180, 28);
    ctx.strokeRect(40, 85 + i * 36, 180, 28);
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(reg, 60, 104 + i * 36);
    ctx.fillStyle = '#e0e7ff';
  });

  const segs = ['CS: Code Segment', 'DS: Data Segment', 'SS: Stack Segment', 'ES: Extra Segment', 'IP: Instruction Ptr'];
  segs.forEach((seg, i) => {
    ctx.fillRect(280, 85 + i * 44, 190, 34);
    ctx.strokeRect(280, 85 + i * 44, 190, 34);
    ctx.fillStyle = '#1e1b4b';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(seg, 295, 107 + i * 44);
    ctx.fillStyle = '#e0e7ff';
  });

  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#b45309';
  ctx.fillRect(40, 400, 430, 90);
  ctx.strokeRect(40, 400, 430, 90);
  ctx.fillStyle = '#78350f';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText('ARITHMETIC LOGIC UNIT (ALU) & 16-BIT FLAGS', 60, 435);
  ctx.font = '12px monospace';
  ctx.fillText('CF • PF • AF • ZF • SF • TF • IF • DF • OF', 120, 465);

  ctx.fillStyle = '#0f172a';
  ctx.font = '10px monospace';
  ctx.fillText('P.B.R. VISVODAYA INSTITUTE OF TECHNOLOGY & SCIENCE • LAB REFERENCE', 40, 740);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * HOD Vision & Mission Wooden Framed Plaque
 */
function createHODVisionBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 512, 340);

  // Gold border
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 324);
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 308);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P.B.R. VISVODAYA INSTITUTE OF TECHNOLOGY & SCIENCE', 256, 45);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 13px Inter, sans-serif';
  ctx.fillText('DEPARTMENT OF ELECTRONICS & COMMUNICATION ENGINEERING', 256, 70);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.fillText('VISION OF THE DEPARTMENT', 256, 105);

  ctx.font = '11px Inter, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('To develop globally competent, ethical, and research-oriented electronics', 256, 128);
  ctx.fillText('engineers contributing to technological innovation and societal needs.', 256, 146);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.fillText('MISSION OF THE DEPARTMENT', 256, 185);

  ctx.font = '10.5px Inter, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('M1: Impart robust technical education with state-of-the-art laboratory infrastructure.', 256, 208);
  ctx.fillText('M2: Foster industry-academia partnerships and experiential circuit design culture.', 256, 226);
  ctx.fillText('M3: Inculcate professional ethics, leadership qualities, and lifelong learning.', 256, 244);

  ctx.fillStyle = '#b45309';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('★ NBA ACCREDITED PROGRAMME • ISO 9001:2015 CERTIFIED ★', 256, 285);
  ctx.fillText('HEAD OF THE DEPARTMENT SUITE', 256, 305);

  ctx.textAlign = 'left';
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Royal Blue Acrylic Door Nameplate
 */
function createRoomDoorNameplateTexture(title: string, sub: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(8, 8, 496, 112);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 488, 104);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillText(title, 256, 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(sub, 256, 85);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '10px monospace';
  ctx.fillText('PBR VITS • DEPARTMENT OF ECE', 256, 108);

  ctx.textAlign = 'left';
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Computer Screen displaying live digital twin telemetry
 */
function createComputerScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0a0a0f';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('BMS TELEMETRY • PBR VITS', 10, 18);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(10, 40, 110, 35);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9px monospace';
  ctx.fillText('POWER: 392 kW', 16, 55);
  ctx.fillText('STATUS: OPTIMAL', 16, 68);

  ctx.fillStyle = '#6366f1';
  ctx.fillRect(135, 40, 110, 35);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CAMPUS: 2,640 STU', 140, 55);
  ctx.fillText('SE WING: 96 STU', 140, 68);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 10; x < 246; x += 5) {
    const y = 140 + Math.sin(x * 0.08) * 25 + Math.cos(x * 0.04) * 12;
    if (x === 10) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '9px monospace';
  ctx.fillText('ECE DEPT CAD MODEL • REV 5.0', 12, 230);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * Cork Notice Board with pinned memos
 */
function createCorkNoticeBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c28854';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? '#b07945' : '#d69e6b';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#5c3a21';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 244);

  // Memo 1: Exam Timetable
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, 30, 130, 180);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 9px Inter, sans-serif';
  ctx.fillText('JNTUA EXAM SCHEDULE', 36, 50);
  ctx.fillStyle = '#475569';
  ctx.font = '7px monospace';
  ctx.fillText('III B.Tech I Sem 2026', 36, 66);
  ctx.fillText('ECE-301: Digital Comm', 36, 80);
  ctx.fillText('ECE-302: VLSI Design', 36, 94);
  ctx.fillText('ECE-303: DSP Systems', 36, 108);
  ctx.fillText('Lab Exams: Nov 14-18', 36, 122);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(95, 34, 4, 0, Math.PI * 2);
  ctx.fill();

  // Memo 2: Placement Drive
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(180, 40, 140, 160);
  ctx.fillStyle = '#854d0e';
  ctx.font = 'bold 10px Inter, sans-serif';
  ctx.fillText('CAMPUS PLACEMENT', 188, 60);
  ctx.font = '8px Inter, sans-serif';
  ctx.fillText('TCS, INFOSYS & QUALCOMM', 188, 76);
  ctx.fillStyle = '#1e293b';
  ctx.font = '7px monospace';
  ctx.fillText('Eligible: ECE, CSE, EEE', 188, 95);
  ctx.fillText('Package: 5.5 - 14.0 LPA', 188, 110);
  ctx.fillText('Date: 28th October', 188, 125);
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.arc(250, 44, 4, 0, Math.PI * 2);
  ctx.fill();

  // Memo 3: Technical Symposium
  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(340, 35, 140, 175);
  ctx.fillStyle = '#1e40af';
  ctx.font = 'bold 10px Inter, sans-serif';
  ctx.fillText('VITS-TECHFEST 2026', 350, 55);
  ctx.font = '8px Inter, sans-serif';
  ctx.fillText('National Level Symposium', 350, 70);
  ctx.fillStyle = '#0f172a';
  ctx.font = '7px monospace';
  ctx.fillText('• Circuit Debugging', 350, 90);
  ctx.fillText('• Paper Presentation', 350, 105);
  ctx.fillText('• IoT Hackathon', 350, 120);
  ctx.fillText('Cash Prizes: ₹75,000', 350, 140);
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(410, 40, 4, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

// ----------------------------------------------------
// BUILD SOUTH-EAST WING GROUND FLOOR INTERIOR DIGITAL TWIN
// ----------------------------------------------------

export function buildSouthEastWingInterior(wingGroup: THREE.Group): SouthEastWingInteriorController {
  const interiorGroup = new THREE.Group();
  // Keep floor tiles above the exterior turf and paving.
  interiorGroup.position.y = 0.22;
  interiorGroup.name = 'interior_ground_floor';
  wingGroup.add(interiorGroup);

  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'interior_ceiling_group';
  interiorGroup.add(ceilingGroup);

  const roomHitMeshes: THREE.Mesh[] = [];
  const fixtures: THREE.PointLight[] = [];
  const fanBladesList: THREE.Group[] = [];

  // ----------------------------------------------------
  // REALISTIC PBR MATERIALS MATCHING IMAGE 1 & IMAGE 2
  // ----------------------------------------------------
  const tileTexture = createTileTexture();
  const floorTileMat = new THREE.MeshStandardMaterial({
    map: tileTexture,
    roughness: 0.28,
    metalness: 0.12,
  });

  // Authentic Indian Engineering College Two-Tone Plaster:
  // Upper plaster: Warm cream / off-white (#f4efe6)
  const wallCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.82,
    metalness: 0.04,
  });

  // Lower wainscot: Vibrant terracotta / ochre orange (#c85a27) matching Image 2
  const wallOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xc85a27,
    roughness: 0.78,
    metalness: 0.05,
  });

  // Dividing trim bead between orange and cream
  const wallTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5a230e,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Skirting baseboard along floor
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x362b22,
    roughness: 0.45,
    metalness: 0.1,
  });

  // Structural concrete beam & corbel bracket material
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d2,
    roughness: 0.85,
    metalness: 0.08,
  });

  // Rich mahogany executive desk & door finish
  const woodMahoganyMat = new THREE.MeshStandardMaterial({
    color: 0x4a2e1b,
    roughness: 0.35,
    metalness: 0.15,
  });

  // Warm institutional teak for student benches
  const studentWoodMat = new THREE.MeshStandardMaterial({
    color: 0x96633b,
    roughness: 0.52,
    metalness: 0.05,
  });

  // Powder-coated Godrej steel almirahs & furniture frames
  const steelGreyMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.4,
    metalness: 0.55,
  });

  // Brushed chrome / stainless steel
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.15,
  });

  // Black leather executive upholstery
  const blackLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.42,
    metalness: 0.1,
  });

  // Classic maroon visitor chair upholstery
  const maroonFabricMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Architectural glass with transmission
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcae8f5,
    transparent: true,
    opacity: 0.38,
    roughness: 0.1,
    transmission: 0.7,
    thickness: 0.3,
  });

  // White porcelain washbasin
  const whitePorcelainMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.08,
  });

  // Glowing fluorescent tube light
  const tubeLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf0fdf4,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  // Anti-static blue ESD mat for electronics lab
  const esdBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.45,
    metalness: 0.1,
  });

  // Fire safety red
  const safetyRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.2,
  });

  // Procedural canvas textures
  const whiteboardTexture = createWhiteboardTexture();
  const whiteboardMat = new THREE.MeshStandardMaterial({
    map: whiteboardTexture,
    roughness: 0.25,
    metalness: 0.05,
  });

  const chalkboardTexture = createChalkboardTexture();
  const chalkboardMat = new THREE.MeshStandardMaterial({
    map: chalkboardTexture,
    roughness: 0.65,
    metalness: 0.02,
  });

  const dspBoardTexture = createDSPWhiteboardTexture();
  const dspBoardMat = new THREE.MeshStandardMaterial({
    map: dspBoardTexture,
    roughness: 0.25,
    metalness: 0.05,
  });

  const posterTexture = createMicroprocessorPosterTexture();
  const posterMat = new THREE.MeshStandardMaterial({
    map: posterTexture,
    roughness: 0.4,
    metalness: 0.05,
  });

  const visionBoardTexture = createHODVisionBoardTexture();
  const visionBoardMat = new THREE.MeshStandardMaterial({
    map: visionBoardTexture,
    roughness: 0.35,
    metalness: 0.1,
  });

  const noticeBoardTexture = createCorkNoticeBoardTexture();
  const noticeBoardMat = new THREE.MeshStandardMaterial({
    map: noticeBoardTexture,
    roughness: 0.8,
    metalness: 0.05,
  });

  const computerScreenTexture = createComputerScreenTexture();
  const computerScreenMat = new THREE.MeshStandardMaterial({
    map: computerScreenTexture,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
    roughness: 0.3,
  });

  // ----------------------------------------------------
  // GEOMETRY & ARCHITECTURAL DIMENSIONS
  // Exact Preservation of Existing Model Layout:
  // Radial length: X = 20.8 to 61.6 (totalLength = 40.8m)
  // Total width: Z = -6.8 to +6.8 (13.6m)
  // Height: Y = 0 to 3.65m
  // Corridor: Z = -1.3 to +1.3 (2.6m wide)
  // Right flank: Z = -6.8 to -1.3 (width 5.5m): HOD Office, CR-103, CR-104 / Circuits Lab
  // Left flank: Z = +1.3 to +6.8 (width 5.5m): Staircase Lobby, CR-101, CR-102
  // ----------------------------------------------------
  const rStart = 20.8;
  const rEnd = 61.6;
  const totalLength = rEnd - rStart; // 40.8m
  const wingWidth = 13.6;
  const floorY = 0.05;
  const wallH = 3.65;
  const wainscotH = 1.2; // 1.2m orange lower wall section matching Image 2
  const skirtingH = 0.12;

  // 1. Polished Vitrified Tile Floor Slab
  const floorGeo = new THREE.BoxGeometry(totalLength, 0.15, wingWidth);
  const floorMesh = new THREE.Mesh(floorGeo, floorTileMat);
  floorMesh.position.set(rStart + totalLength / 2, floorY, 0);
  floorMesh.receiveShadow = true;
  interiorGroup.add(floorMesh);

  // 2. Ceiling Structural Slab (For Cutaway View: reveals beams and rim)
  const ceilingSlabGeo = new THREE.BoxGeometry(totalLength, 0.22, wingWidth);
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.9,
  });
  const ceilingMesh = new THREE.Mesh(ceilingSlabGeo, ceilingMat);
  ceilingMesh.position.set(rStart + totalLength / 2, wallH + 0.11, 0);
  ceilingGroup.add(ceilingMesh);

  // ----------------------------------------------------
  // HELPER: BUILD AUTHENTIC TWO-TONE ARCHITECTURAL WALL
  // (Skirting at bottom + Orange Wainscot + Dark Trim Bead + Cream Plaster Upper)
  // ----------------------------------------------------
  const addTwoToneWall = (
    w: number,
    d: number,
    x: number,
    z: number,
    targetGroup: THREE.Group = interiorGroup
  ) => {
    const wallGroup = new THREE.Group();
    wallGroup.position.set(x, 0, z);

    // 1. Baseboard skirting (0 to 0.12m)
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, skirtingH, d + 0.01), baseboardMat);
    skirting.position.y = skirtingH / 2;
    skirting.receiveShadow = true;
    wallGroup.add(skirting);

    // 2. Lower wainscot: Vibrant terracotta / ochre orange (0.12m to 1.2m)
    const orangeH = wainscotH - skirtingH;
    const lowerOrange = new THREE.Mesh(new THREE.BoxGeometry(w, orangeH, d), wallOrangeMat);
    lowerOrange.position.y = skirtingH + orangeH / 2;
    lowerOrange.castShadow = true;
    lowerOrange.receiveShadow = true;
    wallGroup.add(lowerOrange);

    // 3. Dividing accent trim bead at 1.2m height (0.04m high, slightly proud)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.015, 0.04, d + 0.015), wallTrimMat);
    trim.position.y = wainscotH;
    trim.castShadow = true;
    wallGroup.add(trim);

    // 4. Upper wall: Warm cream / off-white plaster (1.22m to 3.65m)
    const upperH = wallH - (wainscotH + 0.02);
    const upperCream = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), wallCreamMat);
    upperCream.position.y = (wainscotH + 0.02) + upperH / 2;
    upperCream.castShadow = true;
    upperCream.receiveShadow = true;
    wallGroup.add(upperCream);

    targetGroup.add(wallGroup);
    return wallGroup;
  };

  // ----------------------------------------------------
  // HELPER: STRUCTURAL COLUMN WITH CANTILEVER STEPPED CORBEL BRACKET
  // (Direct match to Image 2 - FLoor_40aad44c.jpeg)
  // ----------------------------------------------------
  const addCorridorColumnWithCorbels = (x: number, z: number, corbelDirectionZ: number) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(x, 0, z);

    const colW = 0.44;
    const colD = 0.44;

    // 1. Base skirting
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.02, skirtingH, colD + 0.02), baseboardMat);
    skirting.position.y = skirtingH / 2;
    colGroup.add(skirting);

    // 2. Lower orange section (up to 1.2m)
    const orangeH = wainscotH - skirtingH;
    const colOrange = new THREE.Mesh(new THREE.BoxGeometry(colW, orangeH, colD), wallOrangeMat);
    colOrange.position.y = skirtingH + orangeH / 2;
    colOrange.castShadow = true;
    colOrange.receiveShadow = true;
    colGroup.add(colOrange);

    // 3. Trim bead
    const trim = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.02, 0.04, colD + 0.02), wallTrimMat);
    trim.position.y = wainscotH;
    colGroup.add(trim);

    // 4. Upper cream column (1.22m to 2.85m)
    const upperColH = 2.85 - (wainscotH + 0.02);
    const colCream = new THREE.Mesh(new THREE.BoxGeometry(colW, upperColH, colD), wallCreamMat);
    colCream.position.y = (wainscotH + 0.02) + upperColH / 2;
    colCream.castShadow = true;
    colCream.receiveShadow = true;
    colGroup.add(colCream);

    // 5. Authentic Stepped Concrete Corbel Bracket (Y = 2.85 to 3.65m)
    // 3 progressive stepped tiers cantilevered out towards the corridor ceiling
    const corbelGroup = new THREE.Group();
    corbelGroup.position.set(0, 2.85, 0);

    // Step 1: slight expansion
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.06, 0.25, colD + 0.12), concreteMat);
    s1.position.set(0, 0.125, corbelDirectionZ * 0.06);
    corbelGroup.add(s1);

    // Step 2: wider cantilever
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.12, 0.28, colD + 0.24), concreteMat);
    s2.position.set(0, 0.39, corbelDirectionZ * 0.12);
    corbelGroup.add(s2);

    // Step 3: full beam seat
    const s3 = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.16, 0.27, colD + 0.36), concreteMat);
    s3.position.set(0, 0.665, corbelDirectionZ * 0.18);
    corbelGroup.add(s3);

    colGroup.add(corbelGroup);
    interiorGroup.add(colGroup);
  };

  // Helper: Doorway with Mahogany leaf, vision pane, lever handle, and blue acrylic nameplate
  const addDoorway = (
    x: number,
    z: number,
    isRotated: boolean,
    doorPlateText: { title: string; sub: string }
  ) => {
    const doorW = 1.35;
    const doorH = 2.45;

    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, doorH / 2, z);
    if (isRotated) doorGroup.rotation.y = Math.PI / 2;

    // Outer door jamb frame (dark wood)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.1, doorH + 0.08, 0.22), woodMahoganyMat);
    frame.castShadow = true;
    doorGroup.add(frame);

    // Door leaf
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.06, doorH - 0.04, 0.08), woodMahoganyMat);
    leaf.castShadow = true;
    doorGroup.add(leaf);

    // Glass vision pane in door upper half
    const visionPane = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.75, 0.09), glassMat);
    visionPane.position.set(0, 0.35, 0);
    doorGroup.add(visionPane);

    // Brushed steel lever handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(doorW / 2 - 0.18, -0.15, 0.07);
    doorGroup.add(handle);

    // Kick plate on bottom of door
    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.08, 0.22, 0.085), chromeMat);
    kickPlate.position.set(0, -doorH / 2 + 0.14, 0);
    doorGroup.add(kickPlate);

    // Royal Blue Acrylic Door Nameplate mounted above door
    const plateGeo = new THREE.PlaneGeometry(1.25, 0.34);
    const plateTexture = createRoomDoorNameplateTexture(doorPlateText.title, doorPlateText.sub);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTexture,
      roughness: 0.25,
      metalness: 0.1,
    });
    const plateMesh = new THREE.Mesh(plateGeo, plateMat);
    plateMesh.position.set(0, doorH / 2 + 0.24, 0.08);
    doorGroup.add(plateMesh);

    interiorGroup.add(doorGroup);
  };

  // Helper: Fluorescent Batten Tube Light Fixture
  const addTubeLight = (x: number, y: number, z: number, length: number = 1.8) => {
    const fixtureGroup = new THREE.Group();
    fixtureGroup.position.set(x, y, z);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.06, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 })
    );
    fixtureGroup.add(housing);

    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, length - 0.1, 8),
      tubeLightMat
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = -0.04;
    fixtureGroup.add(tube);

    // Soft downward illumination point light
    const pl = new THREE.PointLight(0xf8fafc, 0.85, 7.5, 1.8);
    pl.position.y = -0.15;
    fixtureGroup.add(pl);
    fixtures.push(pl);

    ceilingGroup.add(fixtureGroup);
  };

  // Helper: 3-Blade Indian Ceiling Fan
  const addCeilingFan = (x: number, y: number, z: number) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(x, y, z);

    const downrod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    downrod.position.y = -0.275;
    fanGroup.add(downrod);

    const cup = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
    );
    cup.position.y = -0.04;
    fanGroup.add(cup);

    // Rotating Hub and Blades
    const rotatingHub = new THREE.Group();
    rotatingHub.position.y = -0.55;

    const motor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    rotatingHub.add(motor);

    for (let b = 0; b < 3; b++) {
      const bladeAngle = (b * Math.PI * 2) / 3;
      const bladeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.01, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
      );
      bladeMesh.rotation.y = bladeAngle;
      bladeMesh.position.set(
        Math.cos(bladeAngle) * 0.45,
        0,
        Math.sin(bladeAngle) * 0.45
      );
      rotatingHub.add(bladeMesh);
    }

    fanGroup.add(rotatingHub);
    ceilingGroup.add(fanGroup);
    fanBladesList.push(rotatingHub);
  };

  // ----------------------------------------------------
  // CORRIDOR WALLS (Two-Tone Cream & Orange Plaster)
  // Corridor width: 2.6m (Z = -1.3 to +1.3)
  // ----------------------------------------------------

  // Right Corridor Wall (Z = -1.3, separating Corridor from HOD, CR-103, CR-104)
  // Segment 1: X = 20.8 to 24.5 (3.7m)
  addTwoToneWall(3.7, 0.22, 22.65, -1.3);
  // Doorway 1: HOD Office entrance at X = 25.5
  addDoorway(25.5, -1.3, false, {
    title: 'HEAD OF THE DEPARTMENT',
    sub: 'Dr. K. RAMANJANEYULU • ECE SUITE',
  });
  // Segment 2: X = 26.5 to 33.0 (6.5m)
  addTwoToneWall(6.5, 0.22, 29.75, -1.3);
  // Doorway 2: Classroom CR-103 entrance at X = 34.0
  addDoorway(34.0, -1.3, false, {
    title: 'CLASSROOM CR - 103',
    sub: 'DSP & VLSI SEMINAR HALL',
  });
  // Segment 3: X = 35.0 to 45.0 (10.0m)
  addTwoToneWall(10.0, 0.22, 40.0, -1.3);
  // Doorway 3: Classroom CR-104 / Circuits Lab entrance at X = 46.0
  addDoorway(46.0, -1.3, false, {
    title: 'CLASSROOM CR - 104',
    sub: 'CIRCUITS & EMBEDDED SYSTEMS LAB',
  });
  // Segment 4: X = 47.0 to 61.6 (14.6m)
  addTwoToneWall(14.6, 0.22, 54.3, -1.3);

  // Left Corridor Wall (Z = +1.3, separating Corridor from Staircase & Classrooms)
  // Segment 1: X = 20.8 to 23.5 (2.7m) - Staircase lobby opening
  addTwoToneWall(2.7, 0.22, 22.15, 1.3);
  // Doorway 1: Classroom CR-101 Front entrance at X = 24.5
  addDoorway(24.5, 1.3, false, {
    title: 'CLASSROOM CR - 101',
    sub: 'B.TECH III YEAR • ECE SECTION A',
  });
  // Segment 2: X = 25.5 to 41.5 (16.0m)
  addTwoToneWall(16.0, 0.22, 33.5, 1.3);
  // Doorway 2: Classroom CR-102 entrance at X = 42.5
  addDoorway(42.5, 1.3, false, {
    title: 'CLASSROOM CR - 102',
    sub: 'B.TECH III YEAR • ECE SECTION B',
  });
  // Segment 3: X = 43.5 to 61.6 (18.1m)
  addTwoToneWall(18.1, 0.22, 52.55, 1.3);

  // Room Partition Cross-Walls:
  // Right Flank:
  // Wall separating HOD Office from Classroom CR-103: X = 31.0, Z = -6.8 to -1.3
  addTwoToneWall(0.22, 5.5, 31.0, -4.05);
  // Wall separating Classroom CR-103 from Classroom CR-104 / Lab: X = 42.0, Z = -6.8 to -1.3
  addTwoToneWall(0.22, 5.5, 42.0, -4.05);

  // Left Flank:
  // Wall separating Staircase Lobby from Classroom CR-101: X = 24.5, Z = 1.3 to 6.8
  addTwoToneWall(0.22, 5.5, 24.5, 4.05);
  // Wall separating Classroom CR-101 from Classroom CR-102: X = 42.5, Z = 1.3 to 6.8
  addTwoToneWall(0.22, 5.5, 42.5, 4.05);

  // End Cap Enclosure Walls:
  addTwoToneWall(0.25, wingWidth, rStart, 0);
  addTwoToneWall(0.25, wingWidth, rEnd, 0);

  // ----------------------------------------------------
  // REPEATING STRUCTURAL COLUMNS & OVERHEAD BEAMS
  // (Direct match to Image 2 - FLoor_40aad44c.jpeg)
  // ----------------------------------------------------
  const columnBaysX = [22.0, 26.5, 31.0, 35.5, 40.0, 44.5, 49.0, 53.5, 58.0];
  columnBaysX.forEach((colX) => {
    // Right Corridor Column with stepped corbel extending towards Z = 0
    addCorridorColumnWithCorbels(colX, -1.3, 1);
    // Left Corridor Column with stepped corbel extending towards Z = 0
    addCorridorColumnWithCorbels(colX, 1.3, -1);

    // Reinforced concrete cross beam spanning across the corridor
    const beamGeo = new THREE.BoxGeometry(0.36, 0.42, 2.8);
    const beamMesh = new THREE.Mesh(beamGeo, concreteMat);
    beamMesh.position.set(colX, wallH - 0.21, 0);
    beamMesh.castShadow = true;
    beamMesh.receiveShadow = true;
    ceilingGroup.add(beamMesh);
  });

  // ----------------------------------------------------
  // ROOM HIT ZONES (Interactive click detection & raycasting)
  // ----------------------------------------------------
  const addHitZone = (
    id: InteriorRoomId,
    name: string,
    w: number,
    d: number,
    x: number,
    z: number
  ) => {
    const hitGeo = new THREE.PlaneGeometry(w, d);
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: 0x459eff });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.rotation.x = -Math.PI / 2;
    hitMesh.position.set(x, 0.135, z);
    hitMesh.name = id;
    hitMesh.userData = { roomId: id, roomName: name };
    interiorGroup.add(hitMesh);
    roomHitMeshes.push(hitMesh);
  };

  addHitZone('floor_plan', 'Ground Floor Overview', totalLength, wingWidth, rStart + totalLength / 2, 0);
  addHitZone('hod_office', 'HOD Office Suite', 10.2, 5.5, 25.9, -4.05);
  addHitZone('classroom_cr103', 'Classroom CR-103 (Seminar)', 11.0, 5.5, 36.5, -4.05);
  addHitZone('electronics_lab', 'CR-104 / Circuits & Embedded Lab', 19.6, 5.5, 51.8, -4.05);
  addHitZone('staircase_lobby', 'Staircase Lobby & Concourse', 3.7, 5.5, 22.65, 4.05);
  addHitZone('classroom_cr101', 'Classroom CR-101 (Lecture A)', 18.0, 5.5, 33.5, 4.05);
  addHitZone('classroom_cr102', 'Classroom CR-102 (Lecture B)', 19.1, 5.5, 52.05, 4.05);
  addHitZone('corridor_main', 'Central Department Corridor', totalLength, 2.6, rStart + totalLength / 2, 0);

  // ----------------------------------------------------
  // 1. STAIRCASE LOBBY & ASCENDING CONCRETE STAIRCASE
  // Location: X = 20.8 to 24.5, Z = 1.3 to 6.8 (matching Image 1 & 2)
  // ----------------------------------------------------
  const staircaseGroup = new THREE.Group();
  staircaseGroup.name = 'room_staircase_lobby';
  interiorGroup.add(staircaseGroup);

  const numSteps = 10;
  const stairWidth = 2.4;
  const treadDepth = 0.28;
  const riserHeight = 0.17;
  const startStairX = 21.2;

  for (let s = 0; s < numSteps; s++) {
    const stepMesh = new THREE.Mesh(
      new THREE.BoxGeometry(treadDepth, riserHeight * (s + 1), stairWidth),
      concreteMat
    );
    stepMesh.position.set(startStairX + s * treadDepth, (riserHeight * (s + 1)) / 2, 4.05);
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    staircaseGroup.add(stepMesh);

    // Tread nosing border
    const nosing = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.02, stairWidth),
      wallTrimMat
    );
    nosing.position.set(startStairX + s * treadDepth + treadDepth / 2 - 0.02, (s + 1) * riserHeight + 0.01, 4.05);
    staircaseGroup.add(nosing);
  }

  // Intermediate Landing
  const landing = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.2, stairWidth),
    concreteMat
  );
  landing.position.set(startStairX + numSteps * treadDepth + 0.6, numSteps * riserHeight - 0.1, 4.05);
  landing.castShadow = true;
  staircaseGroup.add(landing);

  // Stainless Steel Handrails with Balusters
  for (const sideZ of [-stairWidth / 2 + 0.08, stairWidth / 2 - 0.08]) {
    for (let p = 0; p <= 5; p++) {
      const px = startStairX + p * treadDepth * 2;
      const py = (p * 2 + 1) * riserHeight;
      const baluster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.85),
        chromeMat
      );
      baluster.position.set(px, py + 0.425, 4.05 + sideZ);
      staircaseGroup.add(baluster);
    }

    // Sloped Handrail pipe
    const railLength = Math.hypot(numSteps * treadDepth, numSteps * riserHeight);
    const handrail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, railLength),
      chromeMat
    );
    handrail.rotation.z = -Math.atan2(numSteps * riserHeight, numSteps * treadDepth);
    handrail.position.set(
      startStairX + (numSteps * treadDepth) / 2,
      (numSteps * riserHeight) / 2 + 0.85,
      4.05 + sideZ
    );
    staircaseGroup.add(handrail);
  }

  // ----------------------------------------------------
  // 2. HOD EXECUTIVE OFFICE SUITE
  // Location: X = 20.8 to 31.0, Z = -6.8 to -1.3 (matching Image 1 & 2)
  // ----------------------------------------------------
  const hodGroup = new THREE.Group();
  hodGroup.name = 'room_hod_office';
  interiorGroup.add(hodGroup);

  // (A) HOD Executive Mahogany Desk
  const deskX = 26.5;
  const deskZ = -4.5;
  const deskH = 0.78;
  const deskW = 2.4;
  const deskD = 1.1;

  const hodDeskGroup = new THREE.Group();
  hodDeskGroup.position.set(deskX, 0, deskZ);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.06, deskD), woodMahoganyMat);
  deskTop.position.y = deskH;
  deskTop.castShadow = true;
  hodDeskGroup.add(deskTop);

  const deskBlotter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.01, 0.75), glassMat);
  deskBlotter.position.set(0, deskH + 0.035, 0);
  hodDeskGroup.add(deskBlotter);

  const modestyPanel = new THREE.Mesh(new THREE.BoxGeometry(deskW - 0.1, deskH - 0.1, 0.04), woodMahoganyMat);
  modestyPanel.position.set(0, deskH / 2, deskD / 2 - 0.06);
  hodDeskGroup.add(modestyPanel);

  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.5, deskH - 0.06, deskD - 0.1), woodMahoganyMat);
  pedestal.position.set(-deskW / 2 + 0.3, (deskH - 0.06) / 2, 0);
  hodDeskGroup.add(pedestal);

  for (let d = 0; d < 3; d++) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-deskW / 2 + 0.3, 0.2 + d * 0.22, -deskD / 2 + 0.03);
    hodDeskGroup.add(handle);
  }

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, deskH - 0.06, deskD - 0.1), woodMahoganyMat);
  rightLeg.position.set(deskW / 2 - 0.1, (deskH - 0.06) / 2, 0);
  hodDeskGroup.add(rightLeg);

  // Desktop PC Workstation on HOD Desk
  const pcGroup = new THREE.Group();
  pcGroup.position.set(-0.35, deskH + 0.04, 0.1);

  const monitorScreen = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.02), computerScreenMat);
  monitorScreen.position.y = 0.32;
  pcGroup.add(monitorScreen);

  const monitorBezel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.4, 0.03), steelGreyMat);
  monitorBezel.position.y = 0.32;
  monitorBezel.position.z = -0.01;
  pcGroup.add(monitorBezel);

  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), chromeMat);
  monitorStand.position.y = 0.06;
  pcGroup.add(monitorStand);

  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.015, 0.15), steelGreyMat);
  keyboard.position.set(0, 0.01, -0.25);
  pcGroup.add(keyboard);

  const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.1), blackLeatherMat);
  mouse.position.set(0.28, 0.015, -0.25);
  pcGroup.add(mouse);

  const cpuTower = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.45), steelGreyMat);
  cpuTower.position.set(deskW / 2 - 0.25, 0.21, 0);
  hodDeskGroup.add(cpuTower);

  const telephone = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.22), blackLeatherMat);
  telephone.position.set(0.65, deskH + 0.04, 0.15);
  hodDeskGroup.add(telephone);

  const penStand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1), chromeMat);
  penStand.position.set(0.38, deskH + 0.05, 0.25);
  hodDeskGroup.add(penStand);

  const fileColors = [0x16a34a, 0xe11d48, 0x2563eb, 0xd97706];
  fileColors.forEach((color, idx) => {
    const fileFolder = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.025, 0.35),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
    );
    fileFolder.position.set(-0.75, deskH + 0.02 + idx * 0.025, 0.1);
    hodDeskGroup.add(fileFolder);
  });

  hodDeskGroup.add(pcGroup);
  hodGroup.add(hodDeskGroup);

  // (B) HOD Executive High-Back Revolving Chair
  const chairGroup = new THREE.Group();
  chairGroup.position.set(deskX, 0, deskZ - 0.95);

  const starBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 5), chromeMat);
  starBase.position.y = 0.08;
  chairGroup.add(starBase);

  const gasLift = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.35), chromeMat);
  gasLift.position.y = 0.25;
  chairGroup.add(gasLift);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.52), blackLeatherMat);
  seat.position.y = 0.45;
  chairGroup.add(seat);

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.08), blackLeatherMat);
  backrest.position.set(0, 0.85, -0.24);
  backrest.rotation.x = -0.08;
  chairGroup.add(backrest);
  hodGroup.add(chairGroup);

  // (C) Visitor Chairs in front of HOD Desk (3 cantilever maroon chairs)
  for (let c = -1; c <= 1; c++) {
    const visitorChair = new THREE.Group();
    visitorChair.position.set(deskX + c * 0.75, 0, deskZ + 0.9);

    const sled = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.48), chromeMat);
    sled.position.y = 0.04;
    visitorChair.add(sled);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.04), chromeMat);
    legs.position.set(0, 0.22, -0.2);
    visitorChair.add(legs);

    const vSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.45), maroonFabricMat);
    vSeat.position.y = 0.44;
    visitorChair.add(vSeat);

    const vBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.05), maroonFabricMat);
    vBack.position.set(0, 0.68, 0.2);
    visitorChair.add(vBack);

    hodGroup.add(visitorChair);
  }

  // (D) Round Meeting Table with 4 Chairs in HOD Office
  const meetX = 22.8;
  const meetZ = -4.2;
  const meetTable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 0.06, 24),
    woodMahoganyMat
  );
  meetTable.position.set(meetX, 0.75, meetZ);
  meetTable.castShadow = true;
  hodGroup.add(meetTable);

  const meetLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 12), chromeMat);
  meetLeg.position.set(meetX, 0.375, meetZ);
  hodGroup.add(meetLeg);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const chair = new THREE.Group();
    chair.position.set(meetX + Math.cos(angle) * 1.15, 0, meetZ + Math.sin(angle) * 1.15);
    chair.rotation.y = -angle + Math.PI / 2;

    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.42), maroonFabricMat);
    cSeat.position.y = 0.44;
    chair.add(cSeat);

    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.04), maroonFabricMat);
    cBack.position.set(0, 0.65, -0.18);
    chair.add(cBack);

    const cLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44), chromeMat);
    cLegs.position.y = 0.22;
    chair.add(cLegs);

    hodGroup.add(chair);
  }

  // (E) Twin Godrej Steel Almirahs
  for (let a = 0; a < 2; a++) {
    const almirah = new THREE.Group();
    almirah.position.set(29.2 + a * 1.05, 1.1, -6.4);

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.55), steelGreyMat);
    almirah.add(cabinet);

    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.15, 0.01), chromeMat);
    seam.position.z = 0.28;
    almirah.add(seam);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.08, 0.1, 0.29);
    almirah.add(handle);

    hodGroup.add(almirah);
  }

  // (F) Multi-tier Wooden Department Bookshelf with registers
  const bookshelfGroup = new THREE.Group();
  bookshelfGroup.position.set(30.8, 1.25, -3.8);

  const shelfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.3, 1.8), woodMahoganyMat);
  bookshelfGroup.add(shelfFrame);

  for (let row = 0; row < 4; row++) {
    for (let f = 0; f < 8; f++) {
      const bookColor = [0x1e3a8a, 0x991b1b, 0x166534, 0xd97706, 0x475569][(row * 8 + f) % 5];
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.35, 0.065),
        new THREE.MeshStandardMaterial({ color: bookColor, roughness: 0.6 })
      );
      book.position.set(0.04, -0.8 + row * 0.52, -0.7 + f * 0.19);
      bookshelfGroup.add(book);
    }
  }
  hodGroup.add(bookshelfGroup);

  // (G) Corner Ceramic Washbasin & Mirror
  const washbasinGroup = new THREE.Group();
  washbasinGroup.position.set(21.4, 0.82, -6.35);

  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.5), whitePorcelainMat);
  washbasinGroup.add(basin);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22), chromeMat);
  faucet.position.set(0, 0.25, -0.15);
  washbasinGroup.add(faucet);

  const mirror = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.9, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.05 })
  );
  mirror.position.set(21.4, 1.7, -6.65);
  hodGroup.add(mirror);
  hodGroup.add(washbasinGroup);

  // (H) Wall-Mounted Split AC Indoor Unit
  const acGroup = new THREE.Group();
  acGroup.position.set(26.0, 3.2, -6.68);

  const acBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.36, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  );
  acGroup.add(acBody);

  const acDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.5 })
  );
  acDisplay.position.set(0.35, 0, 0.13);
  acGroup.add(acDisplay);
  hodGroup.add(acGroup);

  // (I) Framed Department Vision & Mission Board
  const visionBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), visionBoardMat);
  visionBoard.position.set(26.5, 2.1, -1.45);
  visionBoard.rotation.y = Math.PI;
  hodGroup.add(visionBoard);

  // HOD Ceiling Fans & Tube Lights
  addCeilingFan(23.5, 3.65, -4.2);
  addCeilingFan(27.5, 3.65, -4.2);
  addTubeLight(23.5, 3.65, -3.0);
  addTubeLight(27.5, 3.65, -3.0);
  addTubeLight(25.5, 3.65, -5.5);

  // ----------------------------------------------------
  // 3. CLASSROOM CR-101 (LECTURE HALL A - COMMUNICATIONS)
  // Location: X = 24.5 to 42.5, Z = +1.3 to +6.8 (matching Image 1)
  // ----------------------------------------------------
  const cr101Group = new THREE.Group();
  cr101Group.name = 'room_classroom_cr101';
  interiorGroup.add(cr101Group);

  // (A) Elevated Teacher Dais at Front (X = 25.0 to 27.2)
  const dais101 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 5.0), woodMahoganyMat);
  dais101.position.set(26.1, 0.09, 4.05);
  dais101.receiveShadow = true;
  cr101Group.add(dais101);

  const teacherDesk101 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 0.7), woodMahoganyMat);
  teacherDesk101.position.set(26.1, 0.18 + 0.39, 4.05);
  teacherDesk101.castShadow = true;
  cr101Group.add(teacherDesk101);

  const teacherChair101 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.85, 0.45), woodMahoganyMat);
  teacherChair101.position.set(25.2, 0.18 + 0.425, 4.05);
  cr101Group.add(teacherChair101);

  // (B) 4.2-Meter Wide Whiteboard on Front Wall (X = 24.6)
  const whiteboard101 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), whiteboardMat);
  whiteboard101.rotation.y = Math.PI / 2;
  whiteboard101.position.set(24.65, 2.0, 4.05);
  cr101Group.add(whiteboard101);

  const wbFrame101 = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 1.65, 4.25),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 })
  );
  wbFrame101.position.set(24.63, 2.0, 4.05);
  cr101Group.add(wbFrame101);

  // (C) Ceiling Digital Projector & Motorized Drop Screen
  const projArm101 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8), chromeMat);
  projArm101.position.set(29.5, 3.25, 4.05);
  ceilingGroup.add(projArm101);

  const projBody101 = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.16, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 })
  );
  projBody101.position.set(29.5, 2.8, 4.05);
  ceilingGroup.add(projBody101);

  // (D) 6 Rows of Student Desks & Dual Benches (neat walking aisle at Z = 4.05)
  for (let row = 0; row < 6; row++) {
    const rowX = 28.5 + row * 2.25;

    for (const zCenter of [2.8, 5.3]) {
      const benchGroup = new THREE.Group();
      benchGroup.position.set(rowX, 0, zCenter);

      const deskSurface = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 1.8), studentWoodMat);
      deskSurface.position.set(0, 0.74, 0);
      deskSurface.castShadow = true;
      benchGroup.add(deskSurface);

      const bookTray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 1.7), steelGreyMat);
      bookTray.position.set(0, 0.58, 0);
      benchGroup.add(bookTray);

      const seatSurface = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 1.8), studentWoodMat);
      seatSurface.position.set(0.58, 0.45, 0);
      seatSurface.castShadow = true;
      benchGroup.add(seatSurface);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 1.8), studentWoodMat);
      backrest.position.set(0.74, 0.72, 0);
      benchGroup.add(backrest);

      for (const legZ of [-0.75, 0.75]) {
        const frameLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.04), steelGreyMat);
        frameLeg.position.set(0.35, 0.02, legZ);
        benchGroup.add(frameLeg);

        const vPipes = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 0.04), steelGreyMat);
        vPipes.position.set(0, 0.37, legZ);
        benchGroup.add(vPipes);

        const vSeatPipe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), steelGreyMat);
        vSeatPipe.position.set(0.58, 0.225, legZ);
        benchGroup.add(vSeatPipe);
      }

      cr101Group.add(benchGroup);
    }
  }

  // Technical Wall Posters
  const poster101A = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), posterMat);
  poster101A.position.set(33.0, 2.1, 1.45);
  cr101Group.add(poster101A);

  const poster101B = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), posterMat);
  poster101B.position.set(38.0, 2.1, 1.45);
  cr101Group.add(poster101B);

  // CR-101 Ceiling Fans & Tube Lights
  for (let fx = 28.0; fx <= 39.0; fx += 5.5) {
    addCeilingFan(fx, 3.65, 4.05);
  }
  for (let lx = 27.0; lx <= 40.0; lx += 4.5) {
    addTubeLight(lx, 3.65, 2.8);
    addTubeLight(lx, 3.65, 5.3);
  }

  // ----------------------------------------------------
  // 4. CLASSROOM CR-102 (LECTURE HALL B - VLSI DESIGN)
  // Location: X = 42.5 to 61.6, Z = +1.3 to +6.8 (matching Image 1)
  // ----------------------------------------------------
  const cr102Group = new THREE.Group();
  cr102Group.name = 'room_classroom_cr102';
  interiorGroup.add(cr102Group);

  // Elevated Teacher Dais at Front (X = 43.0 to 45.2)
  const dais102 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 5.0), woodMahoganyMat);
  dais102.position.set(44.1, 0.09, 4.05);
  dais102.receiveShadow = true;
  cr102Group.add(dais102);

  const teacherDesk102 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 0.7), woodMahoganyMat);
  teacherDesk102.position.set(44.1, 0.18 + 0.39, 4.05);
  teacherDesk102.castShadow = true;
  cr102Group.add(teacherDesk102);

  const teacherChair102 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.85, 0.45), woodMahoganyMat);
  teacherChair102.position.set(43.2, 0.18 + 0.425, 4.05);
  cr102Group.add(teacherChair102);

  // Full-Width Traditional Green Chalkboard on Front Wall (X = 42.65)
  const chalkboard102 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), chalkboardMat);
  chalkboard102.rotation.y = Math.PI / 2;
  chalkboard102.position.set(42.65, 2.0, 4.05);
  cr102Group.add(chalkboard102);

  const cbFrame102 = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 1.65, 4.25),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
  );
  cbFrame102.position.set(42.63, 2.0, 4.05);
  cr102Group.add(cbFrame102);

  // 6 Rows of Student Desks & Benches
  for (let row = 0; row < 6; row++) {
    const rowX = 46.5 + row * 2.3;

    for (const zCenter of [2.8, 5.3]) {
      const benchGroup = new THREE.Group();
      benchGroup.position.set(rowX, 0, zCenter);

      const deskSurface = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 1.8), studentWoodMat);
      deskSurface.position.set(0, 0.74, 0);
      deskSurface.castShadow = true;
      benchGroup.add(deskSurface);

      const seatSurface = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.04, 1.8), studentWoodMat);
      seatSurface.position.set(0.58, 0.45, 0);
      seatSurface.castShadow = true;
      benchGroup.add(seatSurface);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 1.8), studentWoodMat);
      backrest.position.set(0.74, 0.72, 0);
      benchGroup.add(backrest);

      for (const legZ of [-0.75, 0.75]) {
        const frameLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.04), steelGreyMat);
        frameLeg.position.set(0.35, 0.02, legZ);
        benchGroup.add(frameLeg);

        const vPipes = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 0.04), steelGreyMat);
        vPipes.position.set(0, 0.37, legZ);
        benchGroup.add(vPipes);

        const vSeatPipe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), steelGreyMat);
        vSeatPipe.position.set(0.58, 0.225, legZ);
        benchGroup.add(vSeatPipe);
      }

      cr102Group.add(benchGroup);
    }
  }

  // Ceiling Projector in CR-102
  const projArm102 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8), chromeMat);
  projArm102.position.set(48.5, 3.25, 4.05);
  ceilingGroup.add(projArm102);

  const projBody102 = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.16, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 })
  );
  projBody102.position.set(48.5, 2.8, 4.05);
  ceilingGroup.add(projBody102);

  // CR-102 Fans & Lights
  for (let fx = 47.0; fx <= 58.0; fx += 5.5) {
    addCeilingFan(fx, 3.65, 4.05);
  }
  for (let lx = 46.0; lx <= 59.0; lx += 4.5) {
    addTubeLight(lx, 3.65, 2.8);
    addTubeLight(lx, 3.65, 5.3);
  }

  // ----------------------------------------------------
  // 5. CLASSROOM CR-103 (DSP SEMINAR & TUTORIAL HALL)
  // Location: X = 31.0 to 42.0, Z = -6.8 to -1.3
  // ----------------------------------------------------
  const cr103Group = new THREE.Group();
  cr103Group.name = 'room_classroom_cr103';
  interiorGroup.add(cr103Group);

  // Front Presentation Dais & Podium
  const dais103 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 4.8), woodMahoganyMat);
  dais103.position.set(32.2, 0.09, -4.05);
  dais103.receiveShadow = true;
  cr103Group.add(dais103);

  const podium = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 0.55), woodMahoganyMat);
  podium.position.set(32.2, 0.575 + 0.18, -4.05);
  cr103Group.add(podium);

  // Wide DSP Whiteboard on Wall (X = 31.15)
  const dspBoardMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.5), dspBoardMat);
  dspBoardMesh.rotation.y = Math.PI / 2;
  dspBoardMesh.position.set(31.15, 1.95, -4.05);
  cr103Group.add(dspBoardMesh);

  // 4 Rows of Student Desks & Chairs
  for (let row = 0; row < 4; row++) {
    const rowX = 34.5 + row * 1.8;

    for (const zCenter of [-2.8, -5.3]) {
      const benchGroup = new THREE.Group();
      benchGroup.position.set(rowX, 0, zCenter);

      const deskSurface = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 1.8), studentWoodMat);
      deskSurface.position.set(0, 0.74, 0);
      deskSurface.castShadow = true;
      benchGroup.add(deskSurface);

      const seatSurface = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 1.8), studentWoodMat);
      seatSurface.position.set(0.55, 0.45, 0);
      seatSurface.castShadow = true;
      benchGroup.add(seatSurface);

      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 1.8), studentWoodMat);
      backrest.position.set(0.70, 0.72, 0);
      benchGroup.add(backrest);

      for (const legZ of [-0.75, 0.75]) {
        const frameLeg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.04), steelGreyMat);
        frameLeg.position.set(0.35, 0.02, legZ);
        benchGroup.add(frameLeg);

        const vPipes = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 0.04), steelGreyMat);
        vPipes.position.set(0, 0.37, legZ);
        benchGroup.add(vPipes);

        const vSeatPipe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), steelGreyMat);
        vSeatPipe.position.set(0.55, 0.225, legZ);
        benchGroup.add(vSeatPipe);
      }

      cr103Group.add(benchGroup);
    }
  }

  // CR-103 Fans & Lights
  addCeilingFan(34.5, 3.65, -4.05);
  addCeilingFan(39.0, 3.65, -4.05);
  addTubeLight(34.5, 3.65, -2.8);
  addTubeLight(34.5, 3.65, -5.3);
  addTubeLight(39.0, 3.65, -2.8);
  addTubeLight(39.0, 3.65, -5.3);

  // ----------------------------------------------------
  // 6. CLASSROOM CR-104 / CIRCUITS & EMBEDDED SYSTEMS LAB
  // Location: X = 42.0 to 61.6, Z = -6.8 to -1.3
  // ----------------------------------------------------
  const labGroup = new THREE.Group();
  labGroup.name = 'room_electronics_lab';
  interiorGroup.add(labGroup);

  // Front instructor dais & whiteboard
  const labDais = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 4.5), woodMahoganyMat);
  labDais.position.set(43.1, 0.09, -4.05);
  labGroup.add(labDais);

  const labWhiteboard = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.4), whiteboardMat);
  labWhiteboard.rotation.y = Math.PI / 2;
  labWhiteboard.position.set(42.15, 1.9, -4.05);
  labGroup.add(labWhiteboard);

  // 4 Dual-Sided Lab Workbenches with Blue Anti-Static ESD Mats
  for (let b = 0; b < 4; b++) {
    const wbX = 46.5 + b * 3.6;
    const wbZ = -4.1;

    const labBench = new THREE.Group();
    labBench.position.set(wbX, 0, wbZ);

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.4), esdBlueMat);
    benchTop.position.y = 0.85;
    benchTop.castShadow = true;
    labBench.add(benchTop);

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.45), woodMahoganyMat);
    shelf.position.set(0, 1.35, 0);
    labBench.add(shelf);

    const bLegs = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.2), steelGreyMat);
    bLegs.position.y = 0.425;
    labBench.add(bLegs);

    // Digital Storage Oscilloscope (DSO)
    const dso = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.22, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3 })
    );
    dso.position.set(-0.65, 1.48, 0);
    labBench.add(dso);

    const dsoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.9 })
    );
    dsoScreen.position.set(-0.65, 1.48, 0.13);
    labBench.add(dsoScreen);

    // DC Power Supply & Breadboard
    const psu = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.22, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    psu.position.set(0, 1.48, 0);
    labBench.add(psu);

    const breadboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.03, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.2 })
    );
    breadboard.position.set(0.55, 0.91, 0.25);
    labBench.add(breadboard);

    // 4 Stools per bench
    for (const sx of [-0.65, 0.65]) {
      for (const sz of [-0.95, 0.95]) {
        const stool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 0.48, 12),
          chromeMat
        );
        stool.position.set(sx, 0.24, sz);
        labBench.add(stool);
      }
    }

    labGroup.add(labBench);
  }

  // Lab Ceiling Fans & Lights
  for (let fx = 46.5; fx <= 58.5; fx += 4.5) {
    addCeilingFan(fx, 3.65, -4.1);
  }
  for (let lx = 45.0; lx <= 59.0; lx += 4.0) {
    addTubeLight(lx, 3.65, -3.0);
    addTubeLight(lx, 3.65, -5.2);
  }

  // ----------------------------------------------------
  // 7. CORRIDOR AMENITIES MATCHING IMAGE 2 (FLoor_40aad44c.jpeg)
  // ----------------------------------------------------
  // (A) Wall-Mounted Red Fire Hose Reel Drum (X = 35.0, Z = -1.18)
  const hoseReelGroup = new THREE.Group();
  hoseReelGroup.position.set(35.0, 1.6, -1.18);

  // Red circular outer rim
  const reelRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.16, 24),
    safetyRedMat
  );
  reelRim.rotation.x = Math.PI / 2;
  hoseReelGroup.add(reelRim);

  // Coiled black rubber hose
  const hoseCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.17, 24),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 })
  );
  hoseCore.rotation.x = Math.PI / 2;
  hoseReelGroup.add(hoseCore);

  // Center hub & brass nozzle
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.19, 16), chromeMat);
  hub.rotation.x = Math.PI / 2;
  hoseReelGroup.add(hub);

  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.03, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.3 })
  );
  nozzle.position.set(0.32, -0.22, 0.09);
  hoseReelGroup.add(nozzle);

  // Water supply pipe extending to ceiling
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.0),
    safetyRedMat
  );
  pipe.position.set(-0.35, 1.0, 0.05);
  hoseReelGroup.add(pipe);

  interiorGroup.add(hoseReelGroup);

  // (B) Glass-Front Red Fire Extinguisher Cabinet (X = 27.5, Z = -1.18)
  const feCabinet = new THREE.Group();
  feCabinet.position.set(27.5, 1.4, -1.18);

  const feBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.85, 0.26), safetyRedMat);
  feCabinet.add(feBox);

  const feGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.68), glassMat);
  feGlass.position.z = 0.135;
  feCabinet.add(feGlass);

  const feCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.52, 16),
    safetyRedMat
  );
  feCylinder.position.z = 0.02;
  feCabinet.add(feCylinder);

  interiorGroup.add(feCabinet);

  // (C) 4-Seater Connected Metal Gang Waiting Chairs (Matching Image 2 right side)
  // Installed at X = 29.5 and X = 38.5 along the corridor wall
  const addGangChairs = (gx: number, gz: number) => {
    const gangGroup = new THREE.Group();
    gangGroup.position.set(gx, 0, gz);

    // Chrome horizontal beam bar
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 0.05), chromeMat);
    beam.position.y = 0.42;
    gangGroup.add(beam);

    // Left and right curved chrome legs & armrests
    for (const legX of [-1.1, 1.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.55), chromeMat);
      leg.position.set(legX, 0.21, 0);
      gangGroup.add(leg);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35), chromeMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(legX, 0.62, 0.05);
      gangGroup.add(arm);
    }

    // 4 Perforated Charcoal Bucket Seats
    for (let s = 0; s < 4; s++) {
      const sx = -0.8 + s * 0.53;
      const seatMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.04, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.3 })
      );
      seatMesh.position.set(sx, 0.45, 0.05);
      gangGroup.add(seatMesh);

      const backMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.42, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.5, metalness: 0.3 })
      );
      backMesh.position.set(sx, 0.68, -0.16);
      backMesh.rotation.x = 0.1;
      gangGroup.add(backMesh);
    }

    interiorGroup.add(gangGroup);
  };

  addGangChairs(29.5, -1.0);
  addGangChairs(38.5, -1.0);

  // (D) Cork Notice Boards on Corridor Wall
  const noticeBoard1 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.4), noticeBoardMat);
  noticeBoard1.position.set(31.5, 2.0, -1.18);
  interiorGroup.add(noticeBoard1);

  const noticeBoard2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.4), noticeBoardMat);
  noticeBoard2.position.set(48.5, 2.0, -1.18);
  interiorGroup.add(noticeBoard2);

  // (E) Stainless Steel Institutional Drinking Water Dispenser
  const waterCooler = new THREE.Group();
  waterCooler.position.set(44.0, 0.65, -1.05);

  const coolerBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.3, 0.45), chromeMat);
  waterCooler.add(coolerBody);

  const basinSink = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.35), whitePorcelainMat);
  basinSink.position.set(0, 0.55, 0.05);
  waterCooler.add(basinSink);
  interiorGroup.add(waterCooler);

  // Corridor Overhead Linear Tube Lights
  for (let cx = 22.0; cx <= 59.0; cx += 4.5) {
    addTubeLight(cx, 3.65, 0.0, 2.2);
  }

  // ----------------------------------------------------
  // CONTROLLER METHODS
  // ----------------------------------------------------
  const update = (delta: number) => {
    const rotSpeed = delta * 7.5;
    fanBladesList.forEach((fan) => {
      fan.rotation.y += rotSpeed;
    });
  };

  const setCutawayMode = (isCutaway: boolean) => {
    // In cutaway mode, remove the ceiling slab over the rooms to reveal the rich interior,
    // but preserve the realistic ceiling cross beams and perimeter slabs!
    ceilingMesh.visible = !isCutaway;
  };

  const setHighlightedRoom = (roomId: InteriorRoomId | null) => {
    const zone = roomHitMeshes.find(mesh => mesh.name === roomId) ?? roomHitMeshes[0];
    for (const mesh of roomHitMeshes) {
      (mesh.material as THREE.MeshBasicMaterial).opacity = mesh === zone && roomId !== 'floor_plan' ? 0.16 : 0;
    }
    // Keep all visible fixtures, limiting pixel lighting to the nearest four.
    const distance = (lamp: THREE.PointLight) => lamp.parent!.position.distanceToSquared(zone.position);
    fixtures.sort((a,b) => distance(a) - distance(b));
    fixtures.forEach((lamp,index) => { lamp.visible = index < 4; });
  };

  const dispose = () => {
    tileTexture.dispose();
    whiteboardTexture.dispose();
    chalkboardTexture.dispose();
    dspBoardTexture.dispose();
    posterTexture.dispose();
    visionBoardTexture.dispose();
    noticeBoardTexture.dispose();
    computerScreenTexture.dispose();
  };

  return {
    interiorGroup,
    ceilingGroup,
    roomHitMeshes,
    fanBladesList,
    update,
    setCutawayMode,
    setHighlightedRoom,
    dispose,
  };
}
