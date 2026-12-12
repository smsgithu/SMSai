import {
  CARD_HEIGHT,
  CARD_SCALE,
  CARD_WIDTH,
  cardAnswerBlocks,
  cardQuestionText,
  ellipsizeLines,
  wrapText,
} from '../../shared/shareOnX.js';

const NIGHT = '#0B0B0B';
const WHITE = '#FFFFFF';
const FINE = '#8C8C8C';
const GREEN = '#14F195';
const PURPLE = '#9945FF';
const QUESTION = '#F4F4F5';

const PAD = 64;
const BODY_TOP = 108;
const BODY_BOTTOM = 576;
const QUESTION_SIZE = 23;
const QUESTION_LINE = 31;
const ANSWER_SIZES = [32, 28, 25, 22, 20, 18];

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
    document.fonts.load('700 34px "Space Grotesk"'),
    document.fonts.load('600 23px "Space Grotesk"'),
    document.fonts.load('600 22px "Space Grotesk"'),
    document.fonts.load('500 32px Inter'),
    document.fonts.load('500 22px Inter'),
    document.fonts.load('500 18px Inter'),
    document.fonts.ready,
  ]);
}

function layoutAnswerLines(ctx, blocks, size, maxWidth) {
  ctx.font = `500 ${size}px Inter, "Space Grotesk", sans-serif`;
  const measure = (value) => ctx.measureText(value).width;
  const lineHeight = Math.round(size * 1.34);
  const lines = [];
  blocks.forEach((block, index) => {
    const match = block.type === 'bullet' ? /^(•\s+|\d+\.\s+)/.exec(block.text) : null;
    const marker = match ? match[1] : '';
    const body = marker ? block.text.slice(marker.length) : block.text;
    const markerWidth = marker ? measure(marker) : 0;
    const wrapWidth = Math.max(48, maxWidth - markerWidth);
    const wrapped = wrapText(body, marker ? wrapWidth : maxWidth, measure);
    if (!wrapped.length) return;
    const gap = index === 0
      ? 0
      : (block.type === 'bullet' && blocks[index - 1].type === 'bullet'
        ? Math.round(size * 0.24)
        : Math.round(size * 0.5));
    wrapped.forEach((part, partIndex) => {
      lines.push({
        text: partIndex === 0 && marker ? `${marker}${part}` : part,
        xOffset: partIndex === 0 ? 0 : markerWidth,
        gapBefore: partIndex === 0 ? gap : 0,
        maxTextWidth: partIndex === 0 ? maxWidth : wrapWidth,
      });
    });
  });
  const height = lines.reduce((sum, line) => sum + line.gapBefore + lineHeight, 0);
  return { lines, lineHeight, height, measure };
}

function fitLines(layout, maxHeight) {
  const { lines, lineHeight, measure } = layout;
  let used = 0;
  const kept = [];
  for (const line of lines) {
    const next = used + line.gapBefore + lineHeight;
    if (next > maxHeight + 0.5) break;
    kept.push(line);
    used = next;
  }
  const clipped = kept.length < lines.length;
  if (clipped && kept.length) {
    const last = kept[kept.length - 1];
    let text = last.text.replace(/\.{3,}$/u, '').replace(/[\s.,;:]+$/u, '');
    while (text && measure(`${text}...`) > last.maxTextWidth) {
      text = [...text].slice(0, -1).join('');
    }
    kept[kept.length - 1] = { ...last, text: `${text}...` };
  }
  const height = kept.reduce((sum, line) => sum + line.gapBefore + lineHeight, 0);
  return { lines: kept, lineHeight, height, clipped };
}

function chooseAnswerLayout(ctx, blocks, maxWidth, maxHeight) {
  const empty = { lines: [], lineHeight: 24, height: 0, size: 22, clipped: false };
  if (!blocks.length || maxHeight < 24) return empty;
  let fallback = empty;
  for (const size of ANSWER_SIZES) {
    const fit = fitLines(layoutAnswerLines(ctx, blocks, size, maxWidth), maxHeight);
    fallback = { ...fit, size };
    if (!fit.clipped) return fallback;
  }
  return fallback;
}

function drawQuestion(ctx, questionText, maxWidth) {
  ctx.font = `600 ${QUESTION_SIZE}px "Space Grotesk", Inter, sans-serif`;
  ctx.fillStyle = QUESTION;
  const measure = (value) => ctx.measureText(value).width;
  const lines = ellipsizeLines(wrapText(questionText, maxWidth, measure), 2, maxWidth, measure);
  let cursor = BODY_TOP;
  for (const line of lines) {
    ctx.fillText(line, PAD, cursor);
    cursor += QUESTION_LINE;
  }
  cursor += 8;
  const accent = ctx.createLinearGradient(PAD, cursor, PAD + 120, cursor);
  accent.addColorStop(0, PURPLE);
  accent.addColorStop(1, GREEN);
  ctx.fillStyle = accent;
  ctx.fillRect(PAD, cursor, 120, 3);
  return cursor + 18;
}

export async function renderShareCard(answer, question = '') {
  await ensureFonts();
  const wordmark = await loadWordmark();
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH * CARD_SCALE;
  canvas.height = CARD_HEIGHT * CARD_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(CARD_SCALE, CARD_SCALE);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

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

  const maxWidth = CARD_WIDTH - PAD * 2;
  let headerX = PAD;
  if (wordmark && wordmark.naturalWidth) {
    const markHeight = 48;
    const markWidth = Math.min(210, (wordmark.naturalWidth / wordmark.naturalHeight) * markHeight);
    ctx.drawImage(wordmark, PAD, 22, markWidth, markHeight);
    headerX = PAD + markWidth + 24;
  }

  ctx.fillStyle = WHITE;
  ctx.font = '700 34px "Space Grotesk", Inter, sans-serif';
  ctx.fillText('SMSai', headerX, 24);
  ctx.fillStyle = FINE;
  ctx.font = '500 16px Inter, sans-serif';
  ctx.fillText('Your AI guide to Solana', headerX, 62);

  const questionText = cardQuestionText(question);
  const answerTop = questionText ? drawQuestion(ctx, questionText, maxWidth) : BODY_TOP;
  const blocks = cardAnswerBlocks(answer);
  const chosen = chooseAnswerLayout(ctx, blocks, maxWidth, BODY_BOTTOM - answerTop);
  const slack = BODY_BOTTOM - answerTop - chosen.height;
  let y = answerTop + (questionText ? 0 : Math.max(0, slack / 2));

  ctx.font = `500 ${chosen.size}px Inter, "Space Grotesk", sans-serif`;
  ctx.fillStyle = WHITE;
  for (const line of chosen.lines) {
    y += line.gapBefore;
    ctx.fillText(line.text, PAD + line.xOffset, y);
    y += chosen.lineHeight;
  }

  paintGradientBar(ctx, 588, 3);
  ctx.font = '600 22px "Space Grotesk", Inter, sans-serif';
  ctx.fillStyle = GREEN;
  ctx.fillText('smsai.fun', PAD, 618);
  const home = 'solanamadesimple.com';
  ctx.fillStyle = FINE;
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText(home, CARD_WIDTH - PAD - ctx.measureText(home).width, 618);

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
