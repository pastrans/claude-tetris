'use strict';

// Script clásico cargado antes de game.js. Cada skin define:
//   label:      texto del botón del selector
//   colors:     paleta por tipo de pieza; índice 0 null y 1-7 alineados con PIECES
//   drawBlock:  (context, px, py, size, color) pinta una celda con su esquina en px, py
//   ghostAlpha: opacidad de la pieza fantasma (opcional, 0.2 por defecto)
//   forcesDark: true si ignora el tema claro/oscuro (opcional)
// Los colores de la página de cada skin están al final de style.css.

// Pinta cada combinación de color y tamaño una sola vez en un canvas auxiliar y
// después la copia: el tablero se redibuja entero en cada frame y shadowBlur es caro.
// margin es el espacio extra alrededor de la celda, como fracción de su tamaño.
function cachedBlock(margin, paint) {
  const sprites = new Map();
  return (context, px, py, size, color) => {
    const pad = Math.ceil(size * margin);
    const key = `${color}|${size}`;
    let sprite = sprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = size + pad * 2;
      const spriteCtx = sprite.getContext('2d');
      spriteCtx.translate(pad, pad);
      paint(spriteCtx, size, color);
      sprites.set(key, sprite);
    }
    context.drawImage(sprite, px - pad, py - pad);
  };
}

function drawRetroBlock(context, px, py, size, color) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function paintNeonBlock(context, size, color) {
  // relleno tenue
  context.globalAlpha = 0.35;
  context.fillStyle = color;
  context.fillRect(3, 3, size - 6, size - 6);
  context.globalAlpha = 1;
  // tubo con brillo
  context.shadowColor = color;
  context.shadowBlur = size * 0.4;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.strokeRect(4, 4, size - 8, size - 8);
}

function roundedPath(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function paintPastelBlock(context, size, color) {
  roundedPath(context, 1.5, 1.5, size - 3, size - 3, size * 0.27);
  context.fillStyle = color;
  context.fill();
  // borde que separa el bloque del fondo en el tema claro
  context.strokeStyle = 'rgba(70,50,90,0.22)';
  context.lineWidth = 1;
  context.stroke();
  // reflejo
  roundedPath(context, size * 0.2, size * 0.15, size * 0.6, size * 0.17, size * 0.08);
  context.fillStyle = 'rgba(255,255,255,0.45)';
  context.fill();
}

// Textura de 10 × 10 píxeles: cada carácter es un tono sobre el color base
const PIXEL_TEXTURE = [
  'kkkkkkkkkk',
  'kwwwwwwwdk',
  'kww.....dk',
  'kw...d..dk',
  'kw.l....dk',
  'kw.....ldk',
  'kw..d...dk',
  'kw....d.dk',
  'kdddddddDk',
  'kkkkkkkkkk',
];

const PIXEL_SHADES = {
  k: 'rgba(0,0,0,0.55)',
  D: 'rgba(0,0,0,0.4)',
  d: 'rgba(0,0,0,0.25)',
  l: 'rgba(255,255,255,0.25)',
  w: 'rgba(255,255,255,0.45)',
};

function paintPixelBlock(context, size, color) {
  const px = size / PIXEL_TEXTURE.length;
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  PIXEL_TEXTURE.forEach((row, r) => {
    [...row].forEach((shade, c) => {
      if (!PIXEL_SHADES[shade]) return;
      context.fillStyle = PIXEL_SHADES[shade];
      context.fillRect(c * px, r * px, px, px);
    });
  });
}

const DEFAULT_SKIN = 'retro';

const SKINS = {
  retro: {
    label: 'Retro',
    colors: [
      null,
      '#4dd0e1', // I - cyan
      '#ffd54f', // O - yellow
      '#ba68c8', // T - purple
      '#81c784', // S - green
      '#e57373', // Z - red
      '#90caf9', // J - pale blue
      '#ffb74d', // L - orange
    ],
    drawBlock: drawRetroBlock,
  },
  neon: {
    label: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#c44dff', '#39ff14', '#ff3131', '#4d7cff', '#ff9100'],
    drawBlock: cachedBlock(0.5, paintNeonBlock),
    ghostAlpha: 0.35,
    forcesDark: true,
  },
  pastel: {
    label: 'Pastel',
    colors: [null, '#8fdadd', '#f7dc8c', '#cdb0ea', '#a9dfae', '#f7a8a8', '#a3bff5', '#fbc49a'],
    drawBlock: cachedBlock(0, paintPastelBlock),
    ghostAlpha: 0.45,
  },
  pixel: {
    label: 'Pixel art',
    colors: [null, '#3cc8f0', '#f8c020', '#a850e0', '#40b840', '#e03c28', '#4068e8', '#f08020'],
    drawBlock: cachedBlock(0, paintPixelBlock),
  },
};
