import {
  CARD_HEIGHT,
  CARD_SCALE,
  CARD_WIDTH,
  cardAnswerText,
  ellipsizeLines,
  wrapText,
} from '../../shared/shareOnX.js';

const NIGHT = '#0B0B0B';
const WHITE = '#FFFFFF';
const FINE = '#8C8C8C';
const GREEN = '#14F195';
const PURPLE = '#9945FF';

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function paintGradientBar(ctx, y, height) {
  const bar = ctx.createLinearGradient(0, y, CARD_WIDTH, y);
  bar.addColorStop(0, PURPLE);
  bar.addColorStop(1, GREEN);
  ctx.fillStyle = bar;
  ctx.fillRect(0, y, CARD_WIDTH, height);
}

function loadWordmark() {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = '/brand/logo-wordmark-white.png';
  });
}

async function ensureFonts() {
  if (!document.fonts?.load) return;
  await Promise.all([
    document.fonts.load('700 48px "Space Grotesk"'),
    document.fonts.load('500 40px Inter'),
    document.fonts.ready,
  ]);
}

function fontSizeFor(text) {
  if (text.length <= 90) return 48;
  if (text.length <= 180) return 36;
  return 30;
}

export async function renderShareCard(answer) {
  await ensureFonts();
  const wordmark = await loadWordmark();
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH * CARD_SCALE;
  canvas.height = CARD_HEIGHT * CARD_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(CARD_SCALE, CARD_SCALE);
  ctx.textBaseline = 'top';

  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const purpleGlow = ctx.createRadialGradient(160, 40, 10, 200, 80, 460);
  purpleGlow.addColorStop(0, 'rgba(153, 69, 255, 0.38)');
  purpleGlow.addColorStop(1, 'rgba(153, 69, 255, 0)');
  ctx.fillStyle = purpleGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const greenGlow = ctx.createRadialGradient(1080, 620, 10, 1040, 600, 420);
  greenGlow.addColorStop(0, 'rgba(20, 241, 149, 0.2)');
  greenGlow.addColorStop(1, 'rgba(20, 241, 149, 0)');
  ctx.fillStyle = greenGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  paintGradientBar(ctx, 0, 8);

  const pad = 64;
  let headerX = pad;
  if (wordmark && wordmark.naturalWidth) {
    const markHeight = 58;
    const markWidth = Math.min(240, (wordmark.naturalWidth / wordmark.naturalHeight) * markHeight);
    ctx.drawImage(wordmark, pad, 36, markWidth, markHeight);
    headerX = pad + markWidth + 28;
  }

  ctx.fillStyle = WHITE;
  ctx.font = '700 36px "Space Grotesk", Inter, sans-serif';
  ctx.fillText('SMSai', headerX, 40);
  ctx.fillStyle = FINE;
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText('Your AI guide to Solana', headerX, 82);

  const text = cardAnswerText(answer);
  const size = fontSizeFor(text);
  const lineHeight = Math.round(size * 1.35);
  const maxWidth = CARD_WIDTH - pad * 2;
  const textTop = 150;
  const textBottom = 560;
  const maxLines = Math.max(1, Math.floor((textBottom - textTop) / lineHeight));
  ctx.font = `500 ${size}px Inter, "Space Grotesk", sans-serif`;
  const measure = (value) => ctx.measureText(value).width;
  const lines = ellipsizeLines(wrapText(text, maxWidth, measure), maxLines, maxWidth, measure);
  const blockHeight = lines.length * lineHeight;
  let y = textTop + Math.max(0, (textBottom - textTop - blockHeight) / 2);
  ctx.fillStyle = WHITE;
  for (const line of lines) {
    ctx.fillText(line, pad, y);
    y += lineHeight;
  }

  paintGradientBar(ctx, 588, 3);
  ctx.font = '600 22px "Space Grotesk", Inter, sans-serif';
  ctx.fillStyle = GREEN;
  ctx.fillText('smsai.fun', pad, 618);
  const home = 'solanamadesimple.com';
  ctx.fillStyle = FINE;
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText(home, CARD_WIDTH - pad - ctx.measureText(home).width, 618);

  roundedRect(ctx, 18, 18, CARD_WIDTH - 36, CARD_HEIGHT - 36, 28);
  ctx.lineWidth = 2;
  const stroke = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  stroke.addColorStop(0, 'rgba(153, 69, 255, 0.85)');
  stroke.addColorStop(1, 'rgba(20, 241, 149, 0.85)');
  ctx.strokeStyle = stroke;
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error('Could not draw the share card.'));
      else resolve(blob);
    }, 'image/png');
  });
}
