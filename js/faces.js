// I volti sono dipinti: ogni funzione disegna su un canvas trasparente che characters.js stende sulla testa.
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
/** Mescola due colori 0xrrggbb: k = 0 → a, 1 → b. */
const mix = (a, b, k) => css([16, 8, 0].reduce((sum, s) => sum + (Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s), 0));
const LASH = '#2a1f26';

function oval(g, x, y, rx, ry, fill) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

/** Occhio alto con l'iride sfumata e la luce. side = -1 a sinistra di chi guarda, 1 a destra; brows > 0 abbassa la palpebra interna. */
export function paintEye(g, w, h, { side, open, iris = 0x6b4226, brows = 0 }) {
  const cx = w / 2;
  const cy = h * 0.53;
  const rx = w * 0.3;
  const ry = h * 0.36;
  g.lineCap = 'round';
  if (!open) {
    g.strokeStyle = LASH;
    g.lineWidth = w * 0.065;
    g.beginPath();
    g.ellipse(cx, cy - ry * 0.1, rx, ry * 0.45, 0, Math.PI * 0.08, Math.PI * 0.92);
    g.stroke();
    return;
  }
  // palpebra: una linea inclinata verso il naso quando è arrabbiato
  const slant = Math.max(0, brows) * h * 0.13;
  const lid = (x) => cy - ry * 0.98 + (Math.max(0, brows) * ry * 0.18) + slant * (0.5 - (side * (x - cx)) / (rx * 2));
  g.save();
  g.beginPath();
  g.moveTo(0, lid(0));
  g.lineTo(w, lid(w));
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.clip();
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  // iride
  const ix = cx - side * w * 0.035;
  const [irx, iry] = [rx * 0.8, ry * 0.86];
  oval(g, ix, cy, irx, iry, mix(iris, 0x120c14, 0.72));
  const shine = g.createLinearGradient(0, cy - iry, 0, cy + iry);
  shine.addColorStop(0.1, mix(iris, 0x120c14, 0.6));
  shine.addColorStop(0.55, css(iris));
  shine.addColorStop(1, mix(iris, 0xffe2b0, 0.6));
  oval(g, ix, cy, irx * 0.88, iry * 0.9, shine);
  oval(g, ix, cy - iry * 0.04, irx * 0.5, iry * 0.55, '#160f18');
  // ombra delle ciglia
  const shadow = g.createLinearGradient(0, cy - ry, 0, cy - ry * 0.35);
  shadow.addColorStop(0, 'rgba(40,25,45,.5)');
  shadow.addColorStop(1, 'rgba(40,25,45,0)');
  g.fillStyle = shadow;
  g.fillRect(0, 0, w, h);
  oval(g, ix - w * 0.075, cy - ry * 0.4, w * 0.075, h * 0.07, '#ffffff');
  oval(g, ix + w * 0.085, cy + ry * 0.4, w * 0.035, h * 0.032, 'rgba(255,255,255,.85)');
  g.restore();
  g.restore();
  // ciglia: arco spesso sopra (o la palpebra dritta), filo leggero sotto
  g.strokeStyle = LASH;
  g.lineWidth = w * 0.06;
  g.beginPath();
  if (brows > 0.1) {
    g.moveTo(cx - rx * 0.92, lid(cx - rx * 0.92) + ry * 0.22);
    g.quadraticCurveTo(cx, lid(cx) - ry * 0.02, cx + rx * 0.92, lid(cx + rx * 0.92) + ry * 0.22);
  } else g.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  g.strokeStyle = 'rgba(60,35,40,.45)';
  g.lineWidth = w * 0.022;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.2, Math.PI * 0.8);
  g.stroke();
}

/** Bocca: open da 0 (linea) a 1 (spalancata); mood > 0 sorride, < 0 ha il broncio. */
export function paintMouth(g, w, h, { open, mood = 0.5 }) {
  const cx = w / 2;
  const top = h * 0.36;
  const half = w * (open ? 0.27 : 0.23);
  const bend = Math.max(-1, Math.min(1, mood)) * h * 0.16;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#5a2430';
  g.lineWidth = w * 0.032;
  const lips = new Path2D();
  lips.moveTo(cx - half, top - bend * 0.4);
  lips.quadraticCurveTo(cx, top + bend * (open ? 0.7 : 1.5), cx + half, top - bend * 0.4);
  if (!open) {
    g.stroke(lips);
    return;
  }
  const deep = top + h * 0.72 * open;
  lips.bezierCurveTo(cx + half * 0.9, deep, cx - half * 0.9, deep, cx - half, top - bend * 0.4);
  g.fillStyle = '#7c2433';
  g.fill(lips);
  g.save();
  g.clip(lips);
  oval(g, cx, top + h * 0.56 * open, half * 0.68, h * 0.2 * open, '#ea7f86');
  g.fillStyle = '#ffffff';
  g.fillRect(cx - half * 0.72, top - h * 0.2, half * 1.44, h * 0.2 + bend * 0.45 + h * 0.07);
  g.restore();
  g.stroke(lips);
}

/** Tutto quello che sta fermo sul viso: guance, sopracciglia, barba di un giorno, pizzetto, brufoli, rughe. */
export function paintSkin(g, w, h, { skin, hair, browColor = hair, brows = 0, stubble = 0, goatee, spots, wrinkles }) {
  const X = (phi) => w / 2 + (phi / 2.7) * w;
  const Y = (elev) => h / 2 - ((elev + 0.1) / 2) * h;
  const U = w / 2.7; // un radiante, in pixel
  const blob = (phi, elev, r, color, squash = 0.7) => {
    g.save();
    g.translate(X(phi), Y(elev));
    g.scale(1, squash);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r * U);
    grad.addColorStop(0, color);
    grad.addColorStop(1, `${color.slice(0, 7)}00`);
    g.fillStyle = grad;
    g.fillRect(-r * U, -r * U, r * U * 2, r * U * 2);
    g.restore();
  };
  if (stubble) for (const [phi, elev, r] of [[0, -0.72, 0.5], [-0.45, -0.62, 0.45], [0.45, -0.62, 0.45], [-0.85, -0.42, 0.35], [0.85, -0.42, 0.35]])
    blob(phi, elev, r, `${mix(skin, hair, 0.55)}${Math.round(stubble * 255).toString(16).padStart(2, '0')}`, 0.8);
  for (const s of [-1, 1]) blob(s * 0.72, -0.42, 0.22, `${mix(skin, 0xff5a50, 0.42)}b0`);

  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const inner = [X(s * 0.17), Y(0.36 - brows * 0.13)];
    const outer = [X(s * 0.6), Y(0.34 + brows * 0.1)];
    const mid = [X(s * 0.4), Y(0.46)];
    g.fillStyle = css(browColor);
    g.beginPath(); // piena all'interno, a punta fuori
    g.moveTo(inner[0], inner[1] - U * 0.045);
    g.quadraticCurveTo(mid[0], mid[1] - U * 0.05, ...outer);
    g.quadraticCurveTo(mid[0], mid[1] + U * 0.05, inner[0], inner[1] + U * 0.045);
    g.quadraticCurveTo(inner[0] - s * U * 0.035, inner[1], inner[0], inner[1] - U * 0.045);
    g.fill();
    if (wrinkles) {
      g.strokeStyle = `${mix(skin, 0x6a2f1c, 0.4)}b0`;
      g.lineWidth = U * 0.018;
      g.beginPath();
      g.moveTo(X(s * 0.2), Y(-0.24));
      g.quadraticCurveTo(X(s * 0.4), Y(-0.38), X(s * 0.4), Y(-0.56));
      g.stroke();
    }
  }
  if (goatee) {
    g.fillStyle = css(goatee);
    g.beginPath();
    g.moveTo(X(-0.07), Y(-0.7));
    g.quadraticCurveTo(X(0), Y(-0.67), X(0.07), Y(-0.7));
    g.quadraticCurveTo(X(0.09), Y(-0.86), X(0), Y(-0.94));
    g.quadraticCurveTo(X(-0.09), Y(-0.86), X(-0.07), Y(-0.7));
    g.fill();
  }
  if (spots) for (const [phi, elev] of [[-0.62, -0.42], [0.55, -0.5], [0.72, -0.3], [-0.08, 0.5], [0.1, 0.44], [-0.5, -0.56]]) {
    oval(g, X(phi), Y(elev), U * 0.026, U * 0.026, '#e0716a');
    oval(g, X(phi) - U * 0.007, Y(elev) - U * 0.008, U * 0.009, U * 0.009, '#ffd0c4');
  }
}
