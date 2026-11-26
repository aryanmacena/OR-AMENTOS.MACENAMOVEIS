// Área de esboço — Macena Móveis Planejados
// Desenho à mão (dedo, Apple Pencil, caneta de tablet) que endireita as formas:
// linha torta vira reta, quadrado torto vira retângulo, círculo vira círculo.
// O desenho é guardado como formas (vetor), num quadro virtual de 1600 × 1200.

export const LARG = 1600;
export const ALT = 1200;
const SNAP_GRAUS = 9; // até quantos graus a linha "gruda" no horizontal/vertical

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const comprimento = (p) => p.reduce((s, q, i) => (i ? s + dist(p[i - 1], q) : 0), 0);
function caixa(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function distSegmento(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (!l2) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}
// Simplificação Ramer–Douglas–Peucker: acha os "cantos" do traço
function rdp(p, eps) {
  if (p.length < 3) return p.slice();
  let maxD = 0, idx = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = distSegmento(p[i], p[0], p[p.length - 1]); if (d > maxD) { maxD = d; idx = i; } }
  if (maxD > eps) return [...rdp(p.slice(0, idx + 1), eps).slice(0, -1), ...rdp(p.slice(idx), eps)];
  return [p[0], p[p.length - 1]];
}
// Endireita segmentos quase horizontais/verticais
function alinhar(pts, fechado) {
  const p = pts.map((q) => q.slice());
  const lim = Math.sin((SNAP_GRAUS * Math.PI) / 180);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    const L = dist(a, b) || 1;
    if (Math.abs(b[1] - a[1]) / L < lim) b[1] = a[1];
    else if (Math.abs(b[0] - a[0]) / L < lim) b[0] = a[0];
  }
  if (fechado && p.length > 2) {
    const a = p[p.length - 1], b = p[0];
    const L = dist(a, b) || 1;
    if (Math.abs(b[1] - a[1]) / L < lim) a[1] = b[1];
    else if (Math.abs(b[0] - a[0]) / L < lim) a[0] = b[0];
  }
  return p;
}
function anguloCanto(a, b, c) {
  const v1 = [a[0] - b[0], a[1] - b[1]], v2 = [c[0] - b[0], c[1] - b[1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(...v1) * Math.hypot(...v2)) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}
// Junta cantos quase alinhados (traço com uma "barriga" no meio de um lado)
function limparCantos(v, fechado) {
  let pts = v.slice();
  let mudou = true;
  while (mudou && pts.length > 3) {
    mudou = false;
    const n = pts.length;
    for (let i = fechado ? 0 : 1; i < (fechado ? n : n - 1); i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      if (anguloCanto(a, b, c) > 155) { pts.splice(i, 1); mudou = true; break; }
    }
  }
  return pts;
}

// Reconhece o traço. Devolve uma forma limpa, ou null para manter à mão livre.
export function reconhecer(pts, estilo = {}) {
  if (!pts || pts.length < 2) return null;
  const L = comprimento(pts);
  if (L < 12) return null;
  const bx = caixa(pts);
  const diag = Math.hypot(bx.w, bx.h) || 1;
  const d0 = dist(pts[0], pts[pts.length - 1]);
  const fechado = d0 < Math.max(30, 0.2 * Math.max(bx.w, bx.h)) && L > 2.5 * d0 && Math.min(bx.w, bx.h) > 18;
  const base = { c: estilo.c || "#222", w: estilo.w || 4 };

  // Linha reta
  if (!fechado && d0 / L > 0.92) {
    return { ...base, t: "linha", p: alinhar([pts[0], pts[pts.length - 1]], false) };
  }

  if (fechado) {
    // Círculo / elipse
    const cx = (bx.x0 + bx.x1) / 2, cy = (bx.y0 + bx.y1) / 2, rx = bx.w / 2 || 1, ry = bx.h / 2 || 1;
    const erroElipse = pts.reduce((s, [x, y]) => s + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / pts.length;
    let cantos = rdp([...pts, pts[0]], Math.max(8, 0.07 * diag)).slice(0, -1);
    if (cantos.length > 1 && dist(cantos[0], cantos[cantos.length - 1]) < 0.12 * diag) cantos.pop();
    cantos = limparCantos(cantos, true);

    if (cantos.length === 4) {
      // Retângulo: os quatro lados quase em pé/deitados → retângulo alinhado
      const quaseReto = cantos.every((b, i) => Math.abs(anguloCanto(cantos[(i + 3) % 4], b, cantos[(i + 1) % 4]) - 90) < 28);
      if (quaseReto) {
        const ang = Math.atan2(cantos[1][1] - cantos[0][1], cantos[1][0] - cantos[0][0]);
        const resto = Math.abs(((ang * 180) / Math.PI) % 90);
        if (resto < 12 || resto > 78) {
          const xs = cantos.map((c) => c[0]).sort((a, b) => a - b), ys = cantos.map((c) => c[1]).sort((a, b) => a - b);
          const x0 = (xs[0] + xs[1]) / 2, x1 = (xs[2] + xs[3]) / 2, y0 = (ys[0] + ys[1]) / 2, y1 = (ys[2] + ys[3]) / 2;
          return { ...base, t: "poli", fechado: true, p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] };
        }
        // Retângulo inclinado: faz os ângulos ficarem retos
        const ccx = cantos.reduce((s, c) => s + c[0], 0) / 4, ccy = cantos.reduce((s, c) => s + c[1], 0) / 4;
        const cos = Math.cos(-ang), sin = Math.sin(-ang);
        const rot = cantos.map(([x, y]) => [(x - ccx) * cos - (y - ccy) * sin, (x - ccx) * sin + (y - ccy) * cos]);
        const b2 = caixa(rot);
        const c2 = Math.cos(ang), s2 = Math.sin(ang);
        const volta = ([x, y]) => [ccx + x * c2 - y * s2, ccy + x * s2 + y * c2];
        return { ...base, t: "poli", fechado: true, p: [[b2.x0, b2.y0], [b2.x1, b2.y0], [b2.x1, b2.y1], [b2.x0, b2.y1]].map(volta) };
      }
    }
    if (erroElipse < 0.16 && cantos.length > 4) {
      const igual = Math.abs(rx - ry) / Math.max(rx, ry) < 0.18;
      const r = (rx + ry) / 2;
      return { ...base, t: "elipse", cx, cy, rx: igual ? r : rx, ry: igual ? r : ry };
    }
    if (cantos.length >= 3 && cantos.length <= 8) return { ...base, t: "poli", fechado: true, p: alinhar(cantos, true) };
    if (erroElipse < 0.25) return { ...base, t: "elipse", cx, cy, rx, ry };
    return null;
  }

  // Traço aberto com poucos cantos (ex.: parede em L) → segmentos retos
  const cantos = limparCantos(rdp(pts, Math.max(8, 0.05 * diag)), false);
  if (cantos.length <= 6) return { ...base, t: "poli", fechado: false, p: alinhar(cantos, false) };
  return null;
}

// ---------- desenho ----------
function caminhoLivre(ctx, p) {
  ctx.moveTo(p[0][0], p[0][1]);
  if (p.length < 3) { for (const q of p) ctx.lineTo(q[0], q[1]); return; }
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
  }
  ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
}

export function desenharForma(ctx, f) {
  ctx.save();
  ctx.strokeStyle = f.c || "#222";
  ctx.fillStyle = f.c || "#222";
  ctx.lineWidth = f.w || 4;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  if (f.t === "livre") { caminhoLivre(ctx, f.p); ctx.stroke(); }
  else if (f.t === "linha" || f.t === "poli") {
    f.p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    if (f.fechado) ctx.closePath();
    ctx.stroke();
  } else if (f.t === "elipse") { ctx.ellipse(f.cx, f.cy, Math.max(f.rx, 1), Math.max(f.ry, 1), 0, 0, Math.PI * 2); ctx.stroke(); }
  else if (f.t === "cota") {
    const [a, b] = f.p;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const nx = -Math.sin(ang), ny = Math.cos(ang), t = 12;
    ctx.strokeStyle = f.c || "#c0521a"; ctx.fillStyle = f.c || "#c0521a"; ctx.lineWidth = 2.5;
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.moveTo(a[0] + nx * t, a[1] + ny * t); ctx.lineTo(a[0] - nx * t, a[1] - ny * t);
    ctx.moveTo(b[0] + nx * t, b[1] + ny * t); ctx.lineTo(b[0] - nx * t, b[1] - ny * t);
    ctx.stroke();
    // setas
    for (const [p, dir] of [[a, 1], [b, -1]]) {
      ctx.beginPath();
      const ux = Math.cos(ang) * dir, uy = Math.sin(ang) * dir;
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[0] + ux * 16 + nx * 6, p[1] + uy * 16 + ny * 6);
      ctx.lineTo(p[0] + ux * 16 - nx * 6, p[1] + uy * 16 - ny * 6);
      ctx.closePath(); ctx.fill();
    }
    if (f.txt) {
      let rot = ang;
      if (rot > Math.PI / 2 || rot < -Math.PI / 2) rot += Math.PI;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      ctx.translate(mx, my); ctx.rotate(rot);
      ctx.font = "bold 30px Inter, Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      const tw = ctx.measureText(f.txt).width;
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(-tw / 2 - 6, -44, tw + 12, 36);
      ctx.fillStyle = f.c || "#c0521a"; ctx.fillText(f.txt, 0, -10);
    }
  } else if (f.t === "texto") {
    ctx.font = `600 ${f.tam || 32}px Inter, Arial, sans-serif`;
    ctx.textBaseline = "top";
    String(f.txt || "").split("\n").forEach((l, i) => ctx.fillText(l, f.x, f.y + i * (f.tam || 32) * 1.2));
  }
  ctx.restore();
}

function desenharGrade(ctx) {
  ctx.save();
  ctx.strokeStyle = "#eef0f2"; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= LARG; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, ALT); }
  for (let y = 0; y <= ALT; y += 40) { ctx.moveTo(0, y); ctx.lineTo(LARG, y); }
  ctx.stroke();
  ctx.restore();
}

export function desenharTudo(ctx, formas, { grade = true, fundo = "#fff" } = {}) {
  ctx.save();
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, LARG, ALT);
  if (grade) desenharGrade(ctx);
  for (const f of formas || []) desenharForma(ctx, f);
  ctx.restore();
}

// Imagem do esboço (para miniatura, foto da visita ou para mandar à IA)
export function paraImagem(formas, largura = 1200) {
  const c = document.createElement("canvas");
  c.width = largura; c.height = Math.round((largura * ALT) / LARG);
  const ctx = c.getContext("2d");
  ctx.scale(largura / LARG, largura / LARG);
  desenharTudo(ctx, formas, { grade: false });
  return c.toDataURL("image/jpeg", 0.85);
}

// Distância de um ponto até uma forma (para a borracha)
function distForma(pt, f) {
  if (f.t === "livre" || f.t === "linha" || f.t === "poli" || f.t === "cota") {
    const p = f.fechado ? [...f.p, f.p[0]] : f.p;
    if (p.length === 1) return dist(pt, p[0]);
    let d = Infinity;
    for (let i = 1; i < p.length; i++) d = Math.min(d, distSegmento(pt, p[i - 1], p[i]));
    if (f.t === "cota" && f.txt) d = Math.min(d, dist(pt, [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]) - 20);
    return d;
  }
  if (f.t === "elipse") {
    const a = Math.atan2((pt[1] - f.cy) / (f.ry || 1), (pt[0] - f.cx) / (f.rx || 1));
    return dist(pt, [f.cx + f.rx * Math.cos(a), f.cy + f.ry * Math.sin(a)]);
  }
  if (f.t === "texto") {
    const linhas = String(f.txt || "").split("\n");
    const w = Math.max(...linhas.map((l) => l.length)) * (f.tam || 32) * 0.6, h = linhas.length * (f.tam || 32) * 1.2;
    const dx = Math.max(f.x - pt[0], 0, pt[0] - (f.x + w)), dy = Math.max(f.y - pt[1], 0, pt[1] - (f.y + h));
    return Math.hypot(dx, dy);
  }
  return Infinity;
}

// Pontas e cantos das formas, para "grudar" linhas novas nelas
function vertices(formas) {
  const v = [];
  for (const f of formas) if (f.t === "linha" || f.t === "poli") v.push(...f.p);
  return v;
}
function grudar(forma, formas, raio = 22) {
  if (!forma || (forma.t !== "linha" && forma.t !== "poli") || forma.fechado) return forma;
  const vs = vertices(formas);
  for (const i of [0, forma.p.length - 1]) {
    let melhor = null, md = raio;
    for (const v of vs) { const d = dist(forma.p[i], v); if (d < md) { md = d; melhor = v; } }
    if (melhor) forma.p[i] = melhor.slice();
  }
  return forma;
}

// ---------- quadro interativo ----------
export class Quadro {
  constructor(canvas, formas, { aoMudar, pedirTexto } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.formas = (formas || []).map((f) => JSON.parse(JSON.stringify(f)));
    this.aoMudar = aoMudar || (() => {});
    this.pedirTexto = pedirTexto || (async (t, v) => window.prompt(t, v || ""));
    this.ferramenta = "lapis";
    this.cor = "#222222";
    this.espessura = 4;
    this.endireitar = true;
    this.historico = [];
    this.refazerPilha = [];
    this.atual = null;
    this.viuCaneta = false;
    this.ponteiro = null;
    this.escala = 1;
    this._ev = [];
    this._ligar();
    this.ajustar();
  }

  ajustar() {
    const pai = this.canvas.parentElement;
    const larguraDisp = pai.clientWidth;
    const alturaDisp = Math.max(window.innerHeight - this.canvas.getBoundingClientRect().top - 12, 260);
    const w = Math.min(larguraDisp, (alturaDisp * LARG) / ALT);
    const h = (w * ALT) / LARG;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.escala = (w * dpr) / LARG;
    this.redesenhar();
  }

  redesenhar() {
    const { ctx } = this;
    ctx.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    desenharTudo(ctx, this.formas);
    if (this.atual) desenharForma(ctx, this.atual);
  }

  _ponto(e) {
    const r = this.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * LARG, ((e.clientY - r.top) / r.height) * ALT];
  }

  _guardar() {
    this.historico.push(JSON.stringify(this.formas));
    if (this.historico.length > 60) this.historico.shift();
    this.refazerPilha = [];
  }
  _mudou() { this.redesenhar(); this.aoMudar(this.formas); }

  desfazer() {
    if (!this.historico.length) return;
    this.refazerPilha.push(JSON.stringify(this.formas));
    this.formas = JSON.parse(this.historico.pop());
    this._mudou();
  }
  refazer() {
    if (!this.refazerPilha.length) return;
    this.historico.push(JSON.stringify(this.formas));
    this.formas = JSON.parse(this.refazerPilha.pop());
    this._mudou();
  }
  limpar() {
    if (!this.formas.length) return;
    this._guardar(); this.formas = []; this._mudou();
  }
  endireitarTudo() {
    let n = 0;
    const novas = this.formas.map((f) => {
      if (f.t !== "livre") return f;
      const r = reconhecer(f.p, f);
      if (r) { n++; return r; }
      return f;
    });
    if (n) { this._guardar(); this.formas = novas; this._mudou(); }
    return n;
  }

  _ligar() {
    const c = this.canvas;
    const on = (alvo, ev, fn, op) => { alvo.addEventListener(ev, fn, op); this._ev.push([alvo, ev, fn, op]); };
    c.style.touchAction = "none";
    on(c, "pointerdown", (e) => this._inicio(e));
    on(c, "pointermove", (e) => this._mover(e));
    on(c, "pointerup", (e) => this._fim(e));
    on(c, "pointercancel", (e) => this._cancelar(e));
    on(c, "touchmove", (e) => e.preventDefault(), { passive: false });
    on(window, "resize", () => this.ajustar());
  }
  destruir() { for (const [a, ev, fn, op] of this._ev) a.removeEventListener(ev, fn, op); this._ev = []; }

  _inicio(e) {
    if (e.pointerType === "pen") this.viuCaneta = true;
    // Se está usando caneta, ignora a palma da mão encostando na tela
    if (e.pointerType === "touch" && this.viuCaneta) return;
    if (this.ponteiro !== null) return;
    e.preventDefault();
    this.ponteiro = e.pointerId;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const pt = this._ponto(e);
    if (this.ferramenta === "lapis") this.atual = { t: "livre", p: [pt], c: this.cor, w: this.espessura };
    else if (this.ferramenta === "medida") this.atual = { t: "cota", p: [pt, pt], c: "#c0521a" };
    else if (this.ferramenta === "borracha") { this._apagados = false; this._apagar(pt); }
    else if (this.ferramenta === "texto") this._inicioTexto = pt;
  }

  _mover(e) {
    if (e.pointerId !== this.ponteiro) return;
    e.preventDefault();
    const eventos = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of eventos.length ? eventos : [e]) {
      const pt = this._ponto(ev);
      if (this.ferramenta === "lapis" && this.atual) {
        const ult = this.atual.p[this.atual.p.length - 1];
        if (dist(ult, pt) > 1.5) this.atual.p.push(pt);
      } else if (this.ferramenta === "medida" && this.atual) {
        this.atual.p[1] = alinhar([this.atual.p[0], pt], false)[1];
      } else if (this.ferramenta === "borracha") this._apagar(pt);
    }
    this.redesenhar();
  }

  async _fim(e) {
    if (e.pointerId !== this.ponteiro) return;
    this.ponteiro = null;
    const f = this.atual;
    this.atual = null;
    if (this.ferramenta === "lapis" && f) {
      if (f.p.length === 1) f.p.push([f.p[0][0] + 0.5, f.p[0][1] + 0.5]);
      const r = this.endireitar ? reconhecer(f.p, f) : null;
      this._guardar();
      this.formas.push(r ? grudar(r, this.formas) : f);
      this._mudou();
    } else if (this.ferramenta === "medida" && f) {
      if (dist(f.p[0], f.p[1]) < 15) { this.redesenhar(); return; }
      this.redesenhar();
      desenharForma(this.ctx, f);
      const txt = await this.pedirTexto("Medida (ex.: 240 cm ou 2,40 m)", "");
      if (txt === null || txt === undefined) { this.redesenhar(); return; }
      f.txt = String(txt).trim();
      this._guardar(); this.formas.push(f); this._mudou();
    } else if (this.ferramenta === "borracha") {
      if (this._apagados) this.aoMudar(this.formas);
    } else if (this.ferramenta === "texto" && this._inicioTexto) {
      const pt = this._inicioTexto; this._inicioTexto = null;
      const txt = await this.pedirTexto("Texto", "");
      if (!txt || !String(txt).trim()) return;
      this._guardar();
      this.formas.push({ t: "texto", x: pt[0], y: pt[1] - 16, txt: String(txt).trim(), c: this.cor, tam: 34 });
      this._mudou();
    }
  }

  _cancelar(e) {
    if (e.pointerId !== this.ponteiro) return;
    this.ponteiro = null; this.atual = null; this.redesenhar();
  }

  _apagar(pt) {
    const raio = 16;
    const idx = this.formas.findIndex((f) => distForma(pt, f) < raio + (f.w || 3) / 2);
    if (idx >= 0) {
      if (!this._apagados) { this._guardar(); this._apagados = true; }
      this.formas.splice(idx, 1);
      this.redesenhar();
    }
  }
}
