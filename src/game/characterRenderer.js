// Precision anchor-based modular character renderer for "دكان العجايب" (Wonder Shop)
// Assembles Kenney Modular Characters with zero gaps, thick navy cartoon outlines,
// 4 expressions (happy, waiting, annoyed, angry), blinking, and breathing.

const NAVY = '#162040';
const ASSET_BASE = './assets/customers/';

// Canonical assembly canvas: 380 x 400, waist-up centered at cx = 190
export const CHAR_W = 380;
export const CHAR_H = 400;

const ANCHORS = {
  cx: 190,
  torsoTopY: 224,       // Shirt top (height 174 -> reaches y=398, waist-up!)
  neckScoopY: 222,      // Kenney neck crescent fits right inside shirt scoop neckline
  shoulderOffsetX: 54,  // Left/right shoulder socket offset from cx
  shoulderY: 250,       // Shoulder pivot Y on torso
  armPivotX: 18,        // Local shoulder socket X inside tint*_arm.png (170x136)
  armPivotY: 24,        // Local shoulder socket Y inside tint*_arm.png
  wristLocalX: 142,     // Local wrist X inside arm
  wristLocalY: 112,     // Local wrist Y inside arm
  headTopY: 66,         // Head top (173x168 -> bottom chin at y=234, overlaps neck seamlessly)
  headCenterY: 150,     // 66 + 84
  eyeDX: 28,
  eyeDY: -4,
  browDX: 28,
  browDY: -26,
  noseDY: 12,
  mouthDY: 36,
};

const MOUTH_BY_EXPR = {
  happy: 'Face/Mouth/mouth_happy.png',
  waiting: 'Face/Mouth/mouth_straight.png',
  annoyed: 'Face/Mouth/mouth_straight.png',
  angry: 'Face/Mouth/mouth_sad.png',
};

const imageCache = new Map();
const tintedCache = new Map();

function loadImg(relPath) {
  if (imageCache.has(relPath)) return imageCache.get(relPath);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('Failed to load ' + relPath));
    img.src = ASSET_BASE + relPath;
  });
  imageCache.set(relPath, p);
  return p;
}

function getTintedImage(img, key, tint) {
  if (!tint) return img;
  const cacheKey = `${key}_${tint.r}_${tint.g}_${tint.b}`;
  if (tintedCache.has(cacheKey)) return tintedCache.get(cacheKey);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  // Base Tint 1 skin is ~(253, 221, 179); remap luminance ratio onto target tint
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 230;
    d[i] = Math.min(255, Math.round(tint.r * lum));
    d[i + 1] = Math.min(255, Math.round(tint.g * lum));
    d[i + 2] = Math.min(255, Math.round(tint.b * lum));
  }
  ctx.putImageData(data, 0, 0);
  tintedCache.set(cacheKey, c);
  return c;
}

export async function preloadCharacter(char) {
  const paths = [
    `Skin/${char.skin}/${char.skinCode}_head.png`,
    `Skin/${char.skin}/${char.skinCode}_neck.png`,
    `Skin/${char.skin}/${char.skinCode}_arm.png`,
    `Skin/${char.skin}/${char.skinCode}_hand.png`,
    char.shirt,
    char.sleeve,
    char.hair,
    char.eye,
    char.brow,
    char.nose,
    ...Object.values(MOUTH_BY_EXPR),
  ];
  await Promise.all([...new Set(paths)].map(loadImg));
}

export async function preloadAllCharacters(chars) {
  await Promise.all(chars.map(preloadCharacter));
}

// Helper: draw a single arm + sleeve + hand locked in local arm space, then rotated around shoulder pivot
function drawArmUnit(ctx, armImg, sleeveImg, handImg, side, shoulderX, shoulderY, angleDeg) {
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  if (side === 'left') {
    ctx.scale(-1, 1);
  }
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.translate(-ANCHORS.armPivotX, -ANCHORS.armPivotY);

  // Hand locked at wrist behind/under sleeve cuff
  ctx.drawImage(
    handImg,
    ANCHORS.wristLocalX - handImg.width * 0.48,
    ANCHORS.wristLocalY - handImg.height * 0.45
  );
  // Base arm
  ctx.drawImage(armImg, 0, 0);
  // Sleeve aligned at exact (0,0) shoulder origin
  ctx.drawImage(sleeveImg, 0, 0);

  ctx.restore();
}

// Draw clean cartoon accessories anchored to head (hx, hy) and torso (cx, torsoY)
function drawAccessory(ctx, acc, { cx, hx, hy, torsoY, headTopY, char, time }) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (acc) {
    case 'grandma_glasses': {
      const ey = hy + ANCHORS.eyeDY;
      ctx.strokeStyle = '#d4a017';
      ctx.lineWidth = 4.5;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(hx + s * ANCHORS.eyeDX, ey, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(hx - 8, ey);
      ctx.quadraticCurveTo(hx, ey - 5, hx + 8, ey);
      ctx.stroke();
      // Subtle navy outline on bridge/rims
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 1.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(hx + s * ANCHORS.eyeDX, ey, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'shawl': {
      ctx.fillStyle = '#9c3d54';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - 72, torsoY + 12);
      ctx.quadraticCurveTo(cx, torsoY + 76, cx + 72, torsoY + 12);
      ctx.lineTo(cx + 80, torsoY + 46);
      ctx.quadraticCurveTo(cx, torsoY + 104, cx - 80, torsoY + 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold trim dot pattern
      ctx.fillStyle = '#f5c75d';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * 20, torsoY + 66 - Math.abs(i) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'shmagh': {
      // Classic Saudi red-and-white patterned shmagh draped over head + black iqal
      ctx.save();
      ctx.fillStyle = '#fff9f2';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      // Back drape behind ears down to shoulders
      ctx.beginPath();
      ctx.moveTo(hx - 78, headTopY + 40);
      ctx.quadraticCurveTo(hx - 98, headTopY + 150, hx - 84, torsoY + 64);
      ctx.lineTo(hx - 54, torsoY + 56);
      ctx.lineTo(hx - 68, headTopY + 80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(hx + 78, headTopY + 40);
      ctx.quadraticCurveTo(hx + 98, headTopY + 150, hx + 84, torsoY + 64);
      ctx.lineTo(hx + 54, torsoY + 56);
      ctx.lineTo(hx + 68, headTopY + 80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Top head cloth
      ctx.beginPath();
      ctx.moveTo(hx - 82, headTopY + 46);
      ctx.quadraticCurveTo(hx - 78, headTopY - 18, hx, headTopY - 22);
      ctx.quadraticCurveTo(hx + 78, headTopY - 18, hx + 82, headTopY + 46);
      ctx.quadraticCurveTo(hx, headTopY + 22, hx - 82, headTopY + 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Red check accents on top cloth & side drapes
      ctx.fillStyle = '#d13438';
      for (let i = -3; i <= 3; i++) {
        ctx.fillRect(hx + i * 18 - 4, headTopY + 4 + Math.abs(i) * 2, 8, 8);
      }
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          ctx.fillRect(hx + s * 74 - 4, headTopY + 115 + k * 24, 7, 7);
        }
      }
      // Black Iqal (double ring)
      ctx.strokeStyle = '#1b2030';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(hx - 66, headTopY + 4);
      ctx.quadraticCurveTo(hx, headTopY - 12, hx + 66, headTopY + 4);
      ctx.stroke();
      ctx.strokeStyle = '#3c4660';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(hx - 60, headTopY + 2);
      ctx.quadraticCurveTo(hx, headTopY - 13, hx + 60, headTopY + 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'mustache_thick': {
      const my = hy + ANCHORS.noseDY + 13;
      ctx.fillStyle = '#25222c';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx, my - 3);
      ctx.quadraticCurveTo(hx - 18, my - 9, hx - 30, my + 4);
      ctx.quadraticCurveTo(hx - 14, my + 9, hx, my + 3);
      ctx.quadraticCurveTo(hx + 14, my + 9, hx + 30, my + 4);
      ctx.quadraticCurveTo(hx + 18, my - 9, hx, my - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'mustache_grey': {
      const my = hy + ANCHORS.noseDY + 13;
      ctx.fillStyle = '#d2d7df';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx, my - 4);
      ctx.quadraticCurveTo(hx - 20, my - 10, hx - 34, my + 6);
      ctx.quadraticCurveTo(hx - 14, my + 12, hx, my + 4);
      ctx.quadraticCurveTo(hx + 14, my + 12, hx + 34, my + 6);
      ctx.quadraticCurveTo(hx + 20, my - 10, hx, my - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'mustache_curled': {
      const my = hy + ANCHORS.noseDY + 12;
      ctx.strokeStyle = '#3b2820';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(hx, my);
      ctx.bezierCurveTo(hx - 14, my - 4, hx - 28, my + 10, hx - 34, my - 2);
      ctx.moveTo(hx, my);
      ctx.bezierCurveTo(hx + 14, my - 4, hx + 28, my + 10, hx + 34, my - 2);
      ctx.stroke();
      break;
    }

    case 'djinn_turban_gem': {
      // Golden forehead band + glowing ruby gem
      ctx.fillStyle = '#f6c23e';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hx - 74, headTopY + 34);
      ctx.quadraticCurveTo(hx, headTopY + 18, hx + 74, headTopY + 34);
      ctx.lineTo(hx + 72, headTopY + 50);
      ctx.quadraticCurveTo(hx, headTopY + 34, hx - 72, headTopY + 50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ruby diamond in center
      ctx.fillStyle = '#e63956';
      ctx.beginPath();
      ctx.moveTo(hx, headTopY + 12);
      ctx.lineTo(hx + 13, headTopY + 32);
      ctx.lineTo(hx, headTopY + 50);
      ctx.lineTo(hx - 13, headTopY + 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gem highlight
      ctx.fillStyle = '#ff9eb0';
      ctx.beginPath();
      ctx.arc(hx - 3, headTopY + 26, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'gold_earrings': {
      ctx.strokeStyle = '#f6c23e';
      ctx.lineWidth = 5;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(hx + s * 84, hy + 20, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'djinn_vest_trim': {
      ctx.strokeStyle = '#f6c23e';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx - 28, torsoY + 12);
      ctx.lineTo(cx - 18, torsoY + 168);
      ctx.moveTo(cx + 28, torsoY + 12);
      ctx.lineTo(cx + 18, torsoY + 168);
      ctx.stroke();
      break;
    }

    case 'djinn_goatee': {
      ctx.fillStyle = '#1b2030';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 12, hy + 58);
      ctx.lineTo(hx + 12, hy + 58);
      ctx.quadraticCurveTo(hx + 8, hy + 84, hx, hy + 90);
      ctx.quadraticCurveTo(hx - 8, hy + 84, hx - 12, hy + 58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sparkles': {
      const pts = [
        [hx - 104, headTopY + 16, 10],
        [hx + 106, headTopY + 28, 12],
        [hx + 94, torsoY + 20, 8],
      ];
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2.5;
      pts.forEach(([sx, sy, r], idx) => {
        const pulse = 0.85 + 0.25 * Math.sin(time * 3.5 + idx * 2.1);
        const rr = r * pulse;
        ctx.beginPath();
        ctx.moveTo(sx, sy - rr);
        ctx.quadraticCurveTo(sx + rr * 0.2, sy - rr * 0.2, sx + rr, sy);
        ctx.quadraticCurveTo(sx + rr * 0.2, sy + rr * 0.2, sx, sy + rr);
        ctx.quadraticCurveTo(sx - rr * 0.2, sy + rr * 0.2, sx - rr, sy);
        ctx.quadraticCurveTo(sx - rr * 0.2, sy - rr * 0.2, sx, sy - rr);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'student_glasses': {
      const ey = hy + ANCHORS.eyeDY;
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 5;
      ctx.fillStyle = 'rgba(220,242,255,0.28)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(hx + s * ANCHORS.eyeDX - 22, ey - 16, 44, 32, 9);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(hx - 6, ey - 2);
      ctx.lineTo(hx + 6, ey - 2);
      ctx.stroke();
      break;
    }

    case 'backpack_straps': {
      ctx.fillStyle = '#f28c28';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(cx + s * 52 - 11, torsoY + 2, 22, 166, 8);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'monocle': {
      const ex = hx + ANCHORS.eyeDX;
      const ey = hy + ANCHORS.eyeDY;
      ctx.strokeStyle = '#e6b83a';
      ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(255,250,230,0.32)';
      ctx.beginPath();
      ctx.arc(ex, ey, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hanging gold chain
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ex + 20, ey + 6);
      ctx.quadraticCurveTo(ex + 34, ey + 64, ex + 14, torsoY + 22);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'bowtie': {
      const by = torsoY + 42;
      ctx.fillStyle = '#c82838';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx - 26, by - 14);
      ctx.lineTo(cx - 26, by + 14);
      ctx.closePath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx + 26, by - 14);
      ctx.lineTo(cx + 26, by + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'taqiyah': {
      ctx.fillStyle = '#fff9ee';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(hx - 64, headTopY + 34);
      ctx.quadraticCurveTo(hx - 62, headTopY - 14, hx, headTopY - 16);
      ctx.quadraticCurveTo(hx + 62, headTopY - 14, hx + 64, headTopY + 34);
      ctx.quadraticCurveTo(hx, headTopY + 24, hx - 64, headTopY + 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Subtle gold embroidery band
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - 58, headTopY + 22);
      ctx.quadraticCurveTo(hx, headTopY + 13, hx + 58, headTopY + 22);
      ctx.stroke();
      break;
    }

    case 'rosy_cheeks': {
      ctx.fillStyle = 'rgba(235, 110, 100, 0.32)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(hx + s * 46, hy + 18, 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'kid_cap': {
      ctx.fillStyle = '#f6c23e';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      // Cap dome
      ctx.beginPath();
      ctx.arc(hx, headTopY + 28, 66, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sideways visor
      ctx.fillStyle = '#2b59c3';
      ctx.beginPath();
      ctx.ellipse(hx + 52, headTopY + 24, 38, 12, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'freckles': {
      ctx.fillStyle = '#b97248';
      for (const s of [-1, 1]) {
        for (const [dx, dy] of [[38, 14], [48, 18], [42, 23]]) {
          ctx.beginPath();
          ctx.arc(hx + s * dx, hy + dy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'thief_beanie': {
      ctx.fillStyle = '#2c334a';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(hx - 74, headTopY + 34);
      ctx.quadraticCurveTo(hx - 68, headTopY - 26, hx, headTopY - 30);
      ctx.quadraticCurveTo(hx + 68, headTopY - 26, hx + 74, headTopY + 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ribbed cuff
      ctx.fillStyle = '#1f2538';
      ctx.beginPath();
      ctx.roundRect(hx - 76, headTopY + 20, 152, 20, 10);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bandit_mask': {
      const ey = hy + ANCHORS.eyeDY;
      ctx.fillStyle = '#1b2033';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(hx - 64, ey - 18, 128, 36, 16);
      ctx.fill();
      ctx.stroke();
      // Cutout eye openings
      ctx.fillStyle = char.skinFill;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(hx + s * ANCHORS.eyeDX, ey, 16, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'thief_stripes': {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let y = torsoY + 38; y < torsoY + 158; y += 26) {
        ctx.fillRect(cx - 66, y, 132, 10);
      }
      break;
    }

    case 'sun_hat': {
      ctx.fillStyle = '#f3d285';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      // Wide brim
      ctx.beginPath();
      ctx.ellipse(hx, headTopY + 26, 108, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Dome
      ctx.beginPath();
      ctx.moveTo(hx - 62, headTopY + 22);
      ctx.quadraticCurveTo(hx - 54, headTopY - 26, hx, headTopY - 26);
      ctx.quadraticCurveTo(hx + 54, headTopY - 26, hx + 62, headTopY + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Teal ribbon band
      ctx.fillStyle = '#249ea0';
      ctx.fillRect(hx - 58, headTopY + 10, 116, 12);
      ctx.strokeRect(hx - 58, headTopY + 10, 116, 12);
      break;
    }

    case 'camera_strap': {
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 38, torsoY + 8);
      ctx.lineTo(cx - 18, torsoY + 92);
      ctx.moveTo(cx + 38, torsoY + 8);
      ctx.lineTo(cx + 18, torsoY + 92);
      ctx.stroke();
      // Compact cartoon camera
      ctx.fillStyle = '#3c485e';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(cx - 30, torsoY + 84, 60, 42, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#89d4ff';
      ctx.beginPath();
      ctx.arc(cx, torsoY + 105, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'vip_crown': {
      ctx.fillStyle = '#f8c537';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      const cy = headTopY + 18;
      ctx.beginPath();
      ctx.moveTo(hx - 56, cy);
      ctx.lineTo(hx - 62, cy - 42);
      ctx.lineTo(hx - 26, cy - 18);
      ctx.lineTo(hx, cy - 52);
      ctx.lineTo(hx + 26, cy - 18);
      ctx.lineTo(hx + 62, cy - 42);
      ctx.lineTo(hx + 56, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Emerald center gem
      ctx.fillStyle = '#20bf6b';
      ctx.beginPath();
      ctx.arc(hx, cy - 14, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'vip_bisht_trim': {
      ctx.strokeStyle = '#f8c537';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 36, torsoY + 6);
      ctx.lineTo(cx - 26, torsoY + 170);
      ctx.moveTo(cx + 36, torsoY + 6);
      ctx.lineTo(cx + 26, torsoY + 170);
      ctx.stroke();
      // Gold clasp
      ctx.fillStyle = '#f8c537';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, torsoY + 34, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'vip_beard': {
      ctx.fillStyle = '#1f222e';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(hx - 54, hy + 26);
      ctx.quadraticCurveTo(hx - 48, hy + 78, hx, hy + 88);
      ctx.quadraticCurveTo(hx + 48, hy + 78, hx + 54, hy + 26);
      ctx.quadraticCurveTo(hx + 34, hy + 56, hx, hy + 58);
      ctx.quadraticCurveTo(hx - 34, hy + 56, hx - 54, hy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'chef_hat': {
      const cy = headTopY + 18;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      // Puffy chef toque crown
      ctx.beginPath();
      ctx.arc(hx - 36, cy - 32, 26, Math.PI * 0.5, Math.PI * 1.9);
      ctx.arc(hx, cy - 48, 32, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(hx + 36, cy - 32, 26, Math.PI * 1.1, Math.PI * 0.5);
      ctx.lineTo(hx + 56, cy + 4);
      ctx.lineTo(hx - 56, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hat band
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.roundRect(hx - 58, cy - 10, 116, 20, 7);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'chef_apron': {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 4.5;
      // Apron bib & straps
      ctx.beginPath();
      ctx.roundRect(cx - 52, torsoY + 34, 104, 142, 12);
      ctx.fill();
      ctx.stroke();
      // Neck strap
      ctx.strokeStyle = '#e8ecf2';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 34, torsoY + 36);
      ctx.lineTo(cx - 26, torsoY + 6);
      ctx.moveTo(cx + 34, torsoY + 36);
      ctx.lineTo(cx + 26, torsoY + 6);
      ctx.stroke();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - 28, torsoY + 96, 56, 36);
      break;
    }
  }
  ctx.restore();
}

// Reusable scratch canvases for crisp outer navy outline rendering
let scratchBody = null;
let scratchOutline = null;

function ensureScratch() {
  if (!scratchBody) {
    scratchBody = document.createElement('canvas');
    scratchBody.width = CHAR_W;
    scratchBody.height = CHAR_H;
    scratchOutline = document.createElement('canvas');
    scratchOutline.width = CHAR_W;
    scratchOutline.height = CHAR_H;
  }
}

/**
 * Renders an assembled character onto `targetCtx` inside a canonical CHAR_W x CHAR_H box
 * centered horizontally at `x` and resting its waist at `bottomY`.
 */
export function drawCharacter(targetCtx, char, opts = {}) {
  const {
    x = 0,
    bottomY = 0,
    scale = 1,
    expression = 'happy',
    blink = false,
    time = 0,
    outlineWidth = 5,
  } = opts;

  ensureScratch();
  const ctx = scratchBody.getContext('2d');
  ctx.clearRect(0, 0, CHAR_W, CHAR_H);

  // Subtle breathing motion (head + shoulders breathe together so anchors NEVER detach!)
  const breath = Math.sin(time * 2.6) * 2.5;
  const cx = ANCHORS.cx;
  const torsoY = ANCHORS.torsoTopY + breath * 0.6;
  const headTopY = ANCHORS.headTopY + breath;
  const hx = cx;
  const hy = headTopY + 84;

  // Fetch preloaded images synchronously from cache
  const getSync = (rel) => {
    const p = imageCache.get(rel);
    return p && p._img ? p._img : null;
  };

  // Resolve cached HTMLImageElement via helper stored on cache
  const headRaw = _syncCache.get(`Skin/${char.skin}/${char.skinCode}_head.png`);
  const neckRaw = _syncCache.get(`Skin/${char.skin}/${char.skinCode}_neck.png`);
  const armRaw = _syncCache.get(`Skin/${char.skin}/${char.skinCode}_arm.png`);
  const handRaw = _syncCache.get(`Skin/${char.skin}/${char.skinCode}_hand.png`);
  const shirtImg = _syncCache.get(char.shirt);
  const sleeveImg = _syncCache.get(char.sleeve);
  const hairImg = _syncCache.get(char.hair);
  const eyeImg = _syncCache.get(char.eye);
  const browImg = _syncCache.get(char.brow);
  const noseRaw = _syncCache.get(char.nose);
  const mouthImg = _syncCache.get(MOUTH_BY_EXPR[expression] || MOUTH_BY_EXPR.happy);

  if (!headRaw || !shirtImg || !armRaw || !handRaw) return;

  const headImg = getTintedImage(headRaw, char.id + '_head', char.skinTint);
  const neckImg = getTintedImage(neckRaw, char.id + '_neck', char.skinTint);
  const armImg = getTintedImage(armRaw, char.id + '_arm', char.skinTint);
  const handImg = getTintedImage(handRaw, char.id + '_hand', char.skinTint);
  const noseImg = getTintedImage(noseRaw, char.id + '_nose', char.skinTint);

  const armBreathAngle = (char.armAngle || 26) + Math.sin(time * 2.6) * 1.4;

  // 1. ARMS + SLEEVES + HANDS (behind torso shoulders so shoulder joint has zero seam)
  drawArmUnit(ctx, armImg, sleeveImg, handImg, 'left', cx - ANCHORS.shoulderOffsetX, ANCHORS.shoulderY + breath * 0.6, armBreathAngle);
  drawArmUnit(ctx, armImg, sleeveImg, handImg, 'right', cx + ANCHORS.shoulderOffsetX, ANCHORS.shoulderY + breath * 0.6, armBreathAngle);

  // 2. TORSO (SHIRT)
  ctx.drawImage(shirtImg, cx - shirtImg.width / 2, torsoY);

  // Torso accessories behind neck (stripes, straps, shawl, bisht trim, camera)
  const accList = char.accessories || [];
  const torsoAccs = ['thief_stripes', 'backpack_straps', 'djinn_vest_trim', 'vip_bisht_trim', 'shawl', 'camera_strap', 'bowtie', 'chef_apron'];
  for (const a of torsoAccs) {
    if (accList.includes(a)) {
      drawAccessory(ctx, a, { cx, hx, hy, torsoY, headTopY, char, time });
    }
  }

  // 3. NECK SCOOP + SOLID SKIN NECK BRIDGE (guarantees ZERO gap between head and shirt!)
  ctx.drawImage(neckImg, cx - neckImg.width / 2, ANCHORS.neckScoopY + breath * 0.6);
  ctx.fillStyle = char.skinFill;
  ctx.fillRect(cx - 24, headTopY + 136, 48, 44);
  // Soft warm chin shadow on neck
  ctx.fillStyle = 'rgba(22, 32, 64, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, headTopY + 162, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. HEAD
  ctx.drawImage(headImg, hx - headImg.width / 2, headTopY);

  // Subtle cartoon chin/jawline definition stroke so head pops cleanly over neck
  ctx.save();
  ctx.strokeStyle = 'rgba(22, 32, 64, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hx, headTopY + 86, 76, 0.28 * Math.PI, 0.72 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // 5. HAIR (anchored to head top-center)
  if (hairImg) {
    ctx.drawImage(hairImg, hx - hairImg.width / 2, headTopY + (char.hairOffsetY || 0));
  }

  // Pre-eye face accessories (bandit mask, rosy cheeks, freckles, beards, mustaches)
  const preEyeAccs = ['bandit_mask', 'rosy_cheeks', 'freckles', 'vip_beard', 'djinn_goatee'];
  for (const a of preEyeAccs) {
    if (accList.includes(a)) {
      drawAccessory(ctx, a, { cx, hx, hy, torsoY, headTopY, char, time });
    }
  }

  // 6. EYES (with blinking support)
  const eyeY = hy + ANCHORS.eyeDY;
  if (blink) {
    ctx.save();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + s * ANCHORS.eyeDX, eyeY + 2, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  } else if (eyeImg) {
    // Crisp white sclera glow behind Kenney iris for expressive readability
    ctx.fillStyle = '#ffffff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + s * ANCHORS.eyeDX, eyeY, eyeImg.width * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(eyeImg, hx + s * ANCHORS.eyeDX - eyeImg.width / 2, eyeY - eyeImg.height / 2);
      // Tiny lively specular catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx + s * ANCHORS.eyeDX - 3, eyeY - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. EYEBROWS (expression-driven tilt & height!)
  if (browImg) {
    let leftDy = 0, rightDy = 0, leftRot = 0, rightRot = 0;
    if (expression === 'happy') {
      leftDy = -4; rightDy = -4; leftRot = -6; rightRot = 6;
    } else if (expression === 'annoyed') {
      leftDy = 3; rightDy = -3; leftRot = 11; rightRot = -4;
    } else if (expression === 'angry') {
      leftDy = 7; rightDy = 7; leftRot = 20; rightRot = -20;
    }
    // Left brow
    ctx.save();
    ctx.translate(hx - ANCHORS.browDX, hy + ANCHORS.browDY + leftDy);
    ctx.rotate((leftRot * Math.PI) / 180);
    ctx.drawImage(browImg, -browImg.width / 2, -browImg.height / 2);
    ctx.restore();

    // Right brow (horizontally mirrored)
    ctx.save();
    ctx.translate(hx + ANCHORS.browDX, hy + ANCHORS.browDY + rightDy);
    ctx.scale(-1, 1);
    ctx.rotate((-rightRot * Math.PI) / 180);
    ctx.drawImage(browImg, -browImg.width / 2, -browImg.height / 2);
    ctx.restore();
  }

  // 8. NOSE
  if (noseImg) {
    ctx.drawImage(noseImg, hx - noseImg.width / 2, hy + ANCHORS.noseDY - noseImg.height / 2);
  }

  // 9. MOUTH (expression-driven)
  if (mouthImg) {
    ctx.save();
    ctx.translate(hx, hy + ANCHORS.mouthDY);
    if (expression === 'annoyed') ctx.rotate(-0.12);
    ctx.drawImage(mouthImg, -mouthImg.width / 2, -mouthImg.height / 2);
    ctx.restore();
  }

  // 10. TOP ACCESSORIES (mustaches, glasses, hats, shmagh, crown)
  const topAccs = [
    'mustache_thick', 'mustache_grey', 'mustache_curled',
    'grandma_glasses', 'student_glasses', 'monocle', 'gold_earrings',
    'shmagh', 'djinn_turban_gem', 'taqiyah', 'kid_cap', 'thief_beanie',
    'sun_hat', 'vip_crown', 'chef_hat',
  ];
  for (const a of topAccs) {
    if (accList.includes(a)) {
      drawAccessory(ctx, a, { cx, hx, hy, torsoY, headTopY, char, time });
    }
  }

  // 11. THICK NAVY SILHOUETTE OUTLINE around entire assembled character!
  const octx = scratchOutline.getContext('2d');
  octx.clearRect(0, 0, CHAR_W, CHAR_H);
  // Build solid navy silhouette mask from scratchBody
  octx.globalCompositeOperation = 'source-over';
  octx.drawImage(scratchBody, 0, 0);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = NAVY;
  octx.fillRect(0, 0, CHAR_W, CHAR_H);
  octx.globalCompositeOperation = 'source-over';

  const finalScale = scale * (char.scale || 1);
  const drawW = CHAR_W * finalScale;
  const drawH = CHAR_H * finalScale;
  const drawX = x - drawW / 2;
  const drawY = bottomY - drawH;

  // Stamp outline at 12 angles around perimeter for smooth crisp thick navy border
  const r = outlineWidth * finalScale;
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    targetCtx.drawImage(
      scratchOutline,
      drawX + Math.cos(ang) * r,
      drawY + Math.sin(ang) * r,
      drawW,
      drawH
    );
  }
  // Draw assembled character cleanly on top of navy outline
  targetCtx.drawImage(scratchBody, drawX, drawY, drawW, drawH);

  // 12. FLOATING EFFECTS (sparkles) drawn crisp over the finished character
  if (accList.includes('sparkles')) {
    targetCtx.save();
    targetCtx.translate(drawX, drawY);
    targetCtx.scale(finalScale, finalScale);
    drawAccessory(targetCtx, 'sparkles', { cx, hx, hy, torsoY, headTopY, char, time });
    targetCtx.restore();
  }
}

// Synchronous image lookup populated by preloadCharacter
const _syncCache = new Map();
const origLoadImg = loadImg;

// Patch preloadCharacter to populate _syncCache
export async function initCharacterAssets(chars) {
  const paths = new Set();
  for (const char of chars) {
    paths.add(`Skin/${char.skin}/${char.skinCode}_head.png`);
    paths.add(`Skin/${char.skin}/${char.skinCode}_neck.png`);
    paths.add(`Skin/${char.skin}/${char.skinCode}_arm.png`);
    paths.add(`Skin/${char.skin}/${char.skinCode}_hand.png`);
    paths.add(char.shirt);
    paths.add(char.sleeve);
    paths.add(char.hair);
    paths.add(char.eye);
    paths.add(char.brow);
    paths.add(char.nose);
  }
  Object.values(MOUTH_BY_EXPR).forEach((p) => paths.add(p));

  await Promise.all(
    [...paths].map(async (rel) => {
      const img = await origLoadImg(rel);
      _syncCache.set(rel, img);
    })
  );
}
