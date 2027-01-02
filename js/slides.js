import { canvasTexture, roundRect } from './toon.js';
import { heading } from './studio.js';

// Le slide dei consulenti: le stesse sullo schermo della terrazza e nella schermata. Ogni slide: { tipo, titolo, fonte, ... }; i dati stanno in "studio", alla voce "vetta".
const [W, H] = [1280, 720];
const INK = '#1f2733';
const SOFT = '#68727f';
const ACCENT = '#e4572e';
const PALE = '#dfe4ea';

const text = (g, s, x, y, px, { color = INK, align = 'left', max = W - 160 } = {}) => {
  g.font = heading(px);
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(s, x, y, max);
};
/** Testo a capo; ritorna la y della riga dopo. */
function wrap(g, s, x, y, px, width, options) {
  g.font = heading(px);
  let line = '';
  for (const word of s.split(' ')) {
    if (line && g.measureText(`${line} ${word}`).width > width) {
      text(g, line, x, y, px, options);
      [line, y] = ['', y + px * 1.2];
    }
    line = line ? `${line} ${word}` : word;
  }
  text(g, line, x, y, px, options);
  return y + px * 1.2;
}

const KINDS = {
  /** { numero, testo } */
  numero(g, { numero, testo }) {
    text(g, numero, W / 2, 430, 250, { color: ACCENT, align: 'center' });
    wrap(g, testo, W / 2, 530, 42, 960, { align: 'center' });
  },
  /** La matrice: dove sono davvero le squadre, per punti (in su) e fantapunti (a destra). { quadranti: [4 nomi, da in alto a sinistra] } */
  matrice(g, { quadranti }, { panorama = [] }) {
    const [x, y, w, h] = [150, 170, 980, 440];
    quadranti.forEach((name, i) => {
      const [cx, cy] = [x + (i % 2) * (w / 2), y + Math.floor(i / 2) * (h / 2)];
      g.fillStyle = i === 1 ? '#fbe3da' : '#f1f3f6';
      roundRect(g, cx + 4, cy + 4, w / 2 - 8, h / 2 - 8, 14);
      g.fill();
      if (i < 2) text(g, name, cx + 26, cy + 48, 30, { color: i === 1 ? ACCENT : SOFT });
      else text(g, name, cx + w / 2 - 26, cy + h / 2 - 22, 30, { color: SOFT, align: 'right' }); // in basso nell'angolo: in mezzo ci stanno i pallini
    });
    const scale = (key, a, b) => {
      const all = panorama.map((p) => p[key]);
      const [lo, hi] = [Math.min(...all), Math.max(...all)];
      return (p) => a + ((p[key] - lo) / (hi - lo || 1)) * (b - a);
    };
    const [px, py] = [scale('fantapunti', x + 70, x + w - 130), scale('punti', y + h - 50, y + 100)];
    let last = { x: -999, y: -999 }; // le scritte vicine si scansano
    for (const p of [...panorama].sort((a, b) => py(a) - py(b))) {
      g.fillStyle = p.io ? ACCENT : INK;
      g.beginPath(); g.arc(px(p), py(p), p.io ? 20 : 13, 0, 7); g.fill();
      const left = panorama.some((o) => o !== p && Math.abs(py(o) - py(p)) < 36 && px(o) > px(p) && px(o) - px(p) < 130);
      last = { x: px(p), y: Math.max(py(p) + 11, Math.abs(px(p) - last.x) < 130 ? last.y + 27 : 0) };
      text(g, p.chi, px(p) + (left ? -24 : 24), last.y, 30, { color: p.io ? ACCENT : INK, align: left ? 'right' : 'left' });
    }
    text(g, 'Fantapunti →', x + w, y + h + 42, 28, { color: SOFT, align: 'right' });
    text(g, '↑ Punti', x, y - 14, 28, { color: SOFT });
  },
  /** { voci: [[nome, quanto]] } */
  torta(g, { voci }) {
    const total = voci.reduce((s, [, n]) => s + n, 0);
    const colors = [ACCENT, INK, '#8d99a8', '#f0b429', PALE];
    let a = -Math.PI / 2;
    voci.forEach(([name, n], i) => {
      const b = a + (n / total) * Math.PI * 2;
      g.fillStyle = colors[i];
      g.beginPath(); g.moveTo(330, 400); g.arc(330, 400, 215, a, b); g.fill();
      a = b;
      const y = 250 + i * 84;
      roundRect(g, 640, y - 32, 40, 40, 8); g.fill();
      text(g, `${name}: ${n}%`, 704, y, 38, { max: 510 });
    });
  },
  /** { righe: [[nome, da, a]], mesi: [...] }: da e a in mesi; a oltre l'ultimo = non finisce */
  gantt(g, { righe, mesi }) {
    const [x, y, w] = [470, 220, 720];
    mesi.forEach((m, i) => {
      text(g, m, x + ((i + 0.5) * w) / mesi.length, y - 20, 28, { color: SOFT, align: 'center' });
      g.fillStyle = PALE;
      g.fillRect(x + (i * w) / mesi.length, y, 2, 400);
    });
    righe.forEach(([name, from, to], i) => {
      const cy = y + 34 + i * 76;
      text(g, name, 80, cy + 32, 34, { max: 370 });
      g.fillStyle = i === righe.length - 1 ? ACCENT : '#8d99a8';
      roundRect(g, x + (from * w) / mesi.length, cy, ((Math.min(to, mesi.length + 1) - from) * w) / mesi.length, 46, 12);
      g.fill();
    });
  },
  /** { livelli: [dalla punta alla base] } */
  piramide(g, { livelli }) {
    const [top, h] = [170, 460];
    livelli.forEach((name, i) => {
      const [a, b] = [i / livelli.length, (i + 1) / livelli.length];
      g.fillStyle = [ACCENT, '#f08a5d', '#8d99a8', '#68727f', INK][i % 5];
      g.beginPath();
      for (const [k, s] of [[a, -1], [a, 1], [b, 1], [b, -1]]) g.lineTo(400 + s * k * 310, top + k * h + (k === b ? -6 : 0));
      g.fill();
      text(g, name, 400 + b * 310 + 30, top + ((a + b) / 2) * h + 14, 36, { max: W - 60 - (430 + b * 310) });
    });
  },
  /** { voci: [testo] } */
  passi(g, { voci }) {
    voci.reduce((y, s, i) => {
      g.fillStyle = i === voci.length - 1 ? ACCENT : INK;
      g.beginPath(); g.arc(112, y - 13, 30, 0, 7); g.fill();
      text(g, String(i + 1), 112, y, 36, { color: '#fff', align: 'center' });
      return wrap(g, s, 172, y, 42, 1000) + 42;
    }, 250);
  },
};

function paint(g, slide, data, page, pages) {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = ACCENT;
  g.fillRect(0, 0, 14, H);
  text(g, slide.titolo, 70, 96, 54, { max: W - 140 });
  KINDS[slide.tipo](g, slide, data);
  text(g, slide.fonte ?? '', 70, H - 28, 24, { color: SOFT, max: 1000 });
  text(g, `${page} / ${pages}`, W - 50, H - 28, 24, { color: SOFT, align: 'right' });
}

/** Le slide come texture, per lo schermo. */
export const slideTextures = (data) => data.slide.map((s, i) => canvasTexture(W, H, (g) => paint(g, s, data, i + 1, data.slide.length)));

/** Una slide da mettere in pagina. */
export function slideCanvas(data, i) {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H, className: 'slide' });
  const s = data.slide[i];
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', [s.titolo, s.numero, s.testo, ...(s.voci ?? s.livelli ?? s.righe ?? []).map((v) => (Array.isArray(v) ? v[0] : v))].filter(Boolean).join('. '));
  paint(c.getContext('2d'), s, data, i + 1, data.slide.length);
  return c;
}
