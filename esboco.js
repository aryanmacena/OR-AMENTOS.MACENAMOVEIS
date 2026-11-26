// Área de esboço — Macena Móveis Planejados (v2)
// Desenho à mão (dedo, Apple Pencil, caneta de tablet) que reconhece e endireita as formas:
// linha, linhas quebradas (L, U...), triângulo, quadrado/retângulo, losango, pentágono, hexágono,
// polígonos em geral, círculo/elipse e arco. Guardado como vetor num quadro de 1600 × 1200.

export const LARG = 1600;
export const ALT = 1200;
const SNAP_GRAUS = 9; // linha a até 9° do horizontal/vertical fica reta

// ---------------- geometria ----------------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const comprimento = (p) => p.reduce((s, q, i) => (i ? s + dist(p[i - 1], q) : 0), 0);
function caixa(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function distSegmento(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (!l2) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function rdp(p, eps) {
  if (p.length < 3) return p.slice();
  let maxD = 0, idx = 0;
  const a = p[0], b = p[p.length - 1];
  for (let i = 1; i < p.length - 1; i++) { const d = distSegmento(p[i], a, b); if (d > maxD) { maxD = d; idx = i; } }
  if (maxD > eps) return [...rdp(p.slice(0, idx + 1), eps).slice(0, -1), ...rdp(p.slice(idx), eps)];
  return [a, b];
}
// Reamostra o traço em pontos com a mesma distância (deixa o reconhecimento independente da velocidade)
function reamostrar(p, n = 96) {
  const L = comprimento(p);
  if (L === 0 || p.length < 2) return p.slice();
  const passo = L / (n - 1);
  const out = [p[0].slice()];
  let acum = 0;
  for (let i = 1; i < p.length; i++) {
    let a = p[i - 1];
    const b = p[i];
    let d = dist(a, b);
    while (acum + d >= passo && d > 0) {
      const t = (passo - acum) / d;
      const q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      out.push(q);
      a = q; d = dist(a, b); acum = 0;
    }
    acum += d;
  }
  if (out.length < n) out.push(p[p.length - 1].slice());
  return out;
}
function alinhar(pts, fechado) {
  const p = pts.map((q) => q.slice());
  const lim = Math.sin((SNAP_GRAUS * Math.PI) / 180);
  const n = p.length;
  const passos = fechado ? n : n - 1;
  for (let i = 0; i < passos; i++) {
    const a = p[i], b = p[(i + 1) % n];
    const L = dist(a, b) || 1;
    if (Math.abs(b[1] - a[1]) / L < lim) { const m = (a[1] + b[1]) / 2; a[1] = m; b[1] = m; }
    else if (Math.abs(b[0] - a[0]) / L < lim) { const m = (a[0] + b[0]) / 2; a[0] = m; b[0] = m; }
  }
  return p;
}
function anguloCanto(a, b, c) {
  const v1x = a[0] - b[0], v1y = a[1] - b[1], v2x = c[0] - b[0], v2y = c[1] - b[1];
  const cos = (v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}
// Tira cantos falsos: quase retos (>150°) ou lados minúsculos
function limparCantos(v, fechado, diag) {
  let pts = v.map((q) => q.slice());
  let mudou = true;
  while (mudou && pts.length > (fechado ? 3 : 2)) {
    mudou = false;
    const n = pts.length;
    // lado muito curto → junta os dois cantos
    for (let i = 0; i < (fechado ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if (dist(a, b) < 0.07 * diag) {
        if (!fechado && (i === 0 || i + 1 === n - 1)) { pts.splice(i === 0 ? 1 : i, 1); }
        else { pts[i] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; pts.splice((i + 1) % n, 1); }
        mudou = true; break;
      }
    }
    if (mudou) continue;
    for (let i = fechado ? 0 : 1; i < (fechado ? n : n - 1); i++) {
      if (anguloCanto(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n]) > 150) { pts.splice(i, 1); mudou = true; break; }
    }
  }
  return pts;
}
function erroPoligono(pts, cantos, fechado) {
  const n = cantos.length;
  let s = 0;
  for (const p of pts) {
    let d = Infinity;
    for (let i = 0; i < (fechado ? n : n - 1); i++) { const x = distSegmento(p, cantos[i], cantos[(i + 1) % n]); if (x < d) d = x; }
    s += d;
  }
  return s / pts.length;
}
// Círculo que melhor passa pelos pontos (mínimos quadrados de Kåsa)
function ajusteCirculo(pts) {
  const n = pts.length;
  let sx = 0, sy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; }
  const mx = sx / n, my = sy / n;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const [x, y] of pts) {
    const u = x - mx, v = y - my;
    suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-9) return null;
  const b1 = 0.5 * (suuu + suvv), b2 = 0.5 * (svvv + svuu);
  const uc = (b1 * svv - b2 * suv) / det, vc = (suu * b2 - suv * b1) / det;
  const cx = uc + mx, cy = vc + my;
  const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
  const erro = pts.reduce((s, p) => s + Math.abs(dist(p, [cx, cy]) - r), 0) / n / (r || 1);
  return { cx, cy, r, erro };
}
function erroElipse(pts) {
  const b = caixa(pts);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, rx = b.w / 2 || 1, ry = b.h / 2 || 1;
  const e = pts.reduce((s, [x, y]) => s + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / pts.length;
  return { cx, cy, rx, ry, erro: e };
}
// Encaixa num retângulo (reto ou inclinado). Funciona com cantos arredondados e traço que não fecha.
function tentarRetangulo(pts, angulos) {
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  for (const ang of angulos) {
    const cos = Math.cos(-ang), sin = Math.sin(-ang);
    const rot = pts.map(([x, y]) => [(x - cx) * cos - (y - cy) * sin, (x - cx) * sin + (y - cy) * cos]);
    const b = caixa(rot);
    if (Math.min(b.w, b.h) < 12) continue;
    const tol = Math.max(8, 0.09 * Math.min(b.w, b.h), 0.045 * Math.max(b.w, b.h));
    const lados = [0, 0, 0, 0];
    let perto = 0;
    for (const [x, y] of rot) {
      const d = [Math.abs(x - b.x0), Math.abs(x - b.x1), Math.abs(y - b.y0), Math.abs(y - b.y1)];
      const m = Math.min(d[0], d[1], d[2], d[3]);
      if (m <= tol) { perto++; lados[d.indexOf(m)]++; }
    }
    if (perto / pts.length >= 0.87 && lados.every((l) => l >= pts.length * 0.07)) {
      const c2 = Math.cos(ang), s2 = Math.sin(ang);
      const volta = ([x, y]) => [cx + x * c2 - y * s2, cy + x * s2 + y * c2];
      return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(volta);
    }
  }
  return null;
}
const quaseReto = (ang) => { const g = ((((ang * 180) / Math.PI) % 90) + 90) % 90; return g < 12 || g > 78; };

// Cantos de um contorno fechado
function cantosFechados(pts, diag) {
  let melhor = null;
  for (const f of [0.045, 0.06, 0.08]) {
    let c = rdp([...pts, pts[0]], Math.max(6, f * diag)).slice(0, -1);
    if (c.length > 1 && dist(c[0], c[c.length - 1]) < 0.08 * diag) c.pop();
    c = limparCantos(c, true, diag);
    if (c.length >= 3) {
      const e = erroPoligono(pts, c, true) / diag;
      // prefere menos cantos se o erro continuar pequeno
      const nota = e + c.length * 0.0055;
      if (!melhor || nota < melhor.nota) melhor = { cantos: c, erro: e, nota };
    }
  }
  return melhor;
}

// Decide a forma de um contorno fechado
function formaFechada(pts, base, { permitirCurva = true } = {}) {
  const b = caixa(pts);
  const diag = Math.hypot(b.w, b.h) || 1;
  const poli = cantosFechados(pts, diag);
  const el = erroElipse(pts);
  const ci = ajusteCirculo(pts);

  // Retângulo (testa reto e na inclinação do maior lado)
  let angMaior = 0;
  if (poli) {
    let maior = 0;
    const c = poli.cantos;
    for (let i = 0; i < c.length; i++) { const d = dist(c[i], c[(i + 1) % c.length]); if (d > maior) { maior = d; angMaior = Math.atan2(c[(i + 1) % c.length][1] - c[i][1], c[(i + 1) % c.length][0] - c[i][0]); } }
  }
  if (!poli || poli.cantos.length <= 6) {
    const ret = tentarRetangulo(pts, quaseReto(angMaior) ? [0] : [0, angMaior]);
    if (ret && (!poli || poli.cantos.length >= 4)) return { ...base, t: "poli", fechado: true, p: ret };
  }
  // Polígono com cantos bem marcados (triângulo, losango, pentágono, hexágono...)
  // Compara: o contorno encaixa melhor num polígono ou num círculo?
  const erroCirculo = ci ? (ci.erro * ci.r) / diag : 9;
  const erroCurva = Math.min(erroCirculo, (el.erro * Math.min(el.rx, el.ry)) / diag);
  if (poli && poli.cantos.length <= 8 && poli.erro < 0.028 && (!permitirCurva || poli.cantos.length <= 4 || poli.erro < erroCurva * 0.9)) {
    return { ...base, t: "poli", fechado: true, p: alinhar(poli.cantos, true) };
  }
  // Círculo / elipse
  if (permitirCurva) {
    if (ci && ci.erro < 0.08 && Math.abs(b.w - b.h) / Math.max(b.w, b.h) < 0.2) return { ...base, t: "elipse", cx: ci.cx, cy: ci.cy, rx: ci.r, ry: ci.r };
    if (el.erro < 0.11) {
      const igual = Math.abs(el.rx - el.ry) / Math.max(el.rx, el.ry) < 0.18, r = (el.rx + el.ry) / 2;
      return { ...base, t: "elipse", cx: el.cx, cy: el.cy, rx: igual ? r : el.rx, ry: igual ? r : el.ry };
    }
  }
  if (poli && poli.cantos.length <= 10 && poli.erro < 0.045) return { ...base, t: "poli", fechado: true, p: alinhar(poli.cantos, true) };
  return null;
}

// Reconhece um traço. Devolve a forma limpa ou null (fica à mão livre).
export function reconhecer(ptsOrig, estilo = {}) {
  if (!ptsOrig || ptsOrig.length < 2) return null;
  const L0 = comprimento(ptsOrig);
  if (L0 < 14) return null;
  const pts = reamostrar(ptsOrig, 120);
  const b = caixa(pts);
  const diag = Math.hypot(b.w, b.h) || 1;
  const d0 = dist(pts[0], pts[pts.length - 1]);
  const L = comprimento(pts);
  const base = { c: estilo.c || "#222", w: estilo.w || 4 };

  // Linha reta
  const desvio = pts.reduce((m, p) => Math.max(m, distSegmento(p, pts[0], pts[pts.length - 1])), 0);
  if (d0 / L > 0.9 && desvio < Math.max(10, 0.07 * d0)) return { ...base, t: "linha", p: alinhar([pts[0], pts[pts.length - 1]], false) };

  // Fechado? (pontas perto, ou o traço passa por cima do começo)
  let fechado = d0 < Math.max(30, 0.22 * Math.max(b.w, b.h)) && Math.min(b.w, b.h) > 16;
  if (!fechado && Math.min(b.w, b.h) > 16) {
    const fim = pts[pts.length - 1];
    for (let i = 0; i < pts.length * 0.25; i++) if (dist(pts[i], fim) < Math.max(25, 0.12 * diag)) { fechado = true; break; }
  }
  if (fechado) {
    // corta o pedaço que passou por cima do começo
    let p = pts;
    const ini = pts[0];
    let melhorI = pts.length - 1, melhorD = Infinity;
    for (let i = Math.floor(pts.length * 0.6); i < pts.length; i++) { const d = dist(pts[i], ini); if (d < melhorD) { melhorD = d; melhorI = i; } }
    p = pts.slice(0, melhorI + 1);
    const r = formaFechada(reamostrar(p, 120), base);
    if (r) return r;
  }

  // Arco (ex.: abertura de porta)
  const ci = ajusteCirculo(pts);
  if (ci && ci.erro < 0.045 && ci.r < 4 * diag) {
    const a0 = Math.atan2(pts[0][1] - ci.cy, pts[0][0] - ci.cx);
    let soma = 0;
    for (let i = 1; i < pts.length; i++) {
      let d = Math.atan2(pts[i][1] - ci.cy, pts[i][0] - ci.cx) - Math.atan2(pts[i - 1][1] - ci.cy, pts[i - 1][0] - ci.cx);
      if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      soma += d;
    }
    const graus = Math.abs((soma * 180) / Math.PI);
    const cantos = limparCantos(rdp(pts, Math.max(6, 0.04 * diag)), false, diag);
    const polErro = erroPoligono(pts, cantos, false) / diag;
    if (graus > 35 && graus < 340 && !(cantos.length <= 3 && polErro < 0.012)) {
      return { ...base, t: "arco", cx: ci.cx, cy: ci.cy, r: ci.r, a0, a1: a0 + soma };
    }
  }

  // Linha quebrada (L, U, escada...)
  const cantos = limparCantos(rdp(pts, Math.max(6, 0.04 * diag)), false, diag);
  if (cantos.length <= 9 && erroPoligono(pts, cantos, false) / diag < 0.03) return { ...base, t: "poli", fechado: false, p: alinhar(cantos, false) };
  return null;
}

// Com zoom, reconhece no tamanho que aparece na tela
export function reconhecerComZoom(pts, estilo, z = 1) {
  if (z === 1) return reconhecer(pts, estilo);
  const [ox, oy] = pts[0];
  const r = reconhecer(pts.map(([x, y]) => [(x - ox) * z, (y - oy) * z]), estilo);
  if (!r) return null;
  const v = ([x, y]) => [x / z + ox, y / z + oy];
  if (r.p) r.p = r.p.map(v);
  if (r.t === "elipse") { [r.cx, r.cy] = v([r.cx, r.cy]); r.rx /= z; r.ry /= z; }
  if (r.t === "arco") { [r.cx, r.cy] = v([r.cx, r.cy]); r.r /= z; }
  r.w = estilo.w; r.c = estilo.c;
  return r;
}

// Pontos de uma forma (para juntar, apagar e distância)
function polilinha(f) {
  if (f.t === "livre" || f.t === "linha" || f.t === "cota") return f.p;
  if (f.t === "poli") return f.fechado ? [...f.p, f.p[0]] : f.p;
  if (f.t === "elipse") return Array.from({ length: 97 }, (_, i) => { const a = (i / 96) * Math.PI * 2; return [f.cx + f.rx * Math.cos(a), f.cy + f.ry * Math.sin(a)]; });
  if (f.t === "arco") return Array.from({ length: 49 }, (_, i) => { const a = f.a0 + ((f.a1 - f.a0) * i) / 48; return [f.cx + f.r * Math.cos(a), f.cy + f.r * Math.sin(a)]; });
  return [];
}

// Junta traços separados que fecham uma figura (quadrado em 4 linhas, triângulo em 3, bola em 2 arcos)
export function juntarFechados(formas, idxNova, escala = 1) {
  const reta = (f) => f && (f.t === "linha" || (f.t === "poli" && !f.fechado));
  const aberta = (f) => reta(f) || (f && (f.t === "livre" || f.t === "arco"));
  if (!aberta(formas[idxNova])) return null;
  const cand = [];
  for (let i = Math.max(0, formas.length - 10); i < formas.length; i++) if (aberta(formas[i])) cand.push(i);
  if (cand.length < 2) return null;
  const tam = (p) => { const b = caixa(p); return Math.max(b.w, b.h); };
  let achou = null;
  const buscar = (usados, cadeia) => {
    if (achou || usados.length > 5) return;
    const tol = Math.max(28 / escala, 0.12 * tam(cadeia));
    const fim = cadeia[cadeia.length - 1];
    if (usados.length >= 2 && dist(fim, cadeia[0]) < tol) { achou = { usados: usados.slice(), cadeia: cadeia.slice() }; return; }
    for (const i of cand) {
      if (usados.includes(i)) continue;
      const p = polilinha(formas[i]);
      if (dist(p[0], fim) < tol) buscar([...usados, i], [...cadeia, ...p]);
      else if (dist(p[p.length - 1], fim) < tol) buscar([...usados, i], [...cadeia, ...p.slice().reverse()]);
      if (achou) return;
    }
  };
  const nova = polilinha(formas[idxNova]);
  buscar([idxNova], nova.slice());
  if (!achou) buscar([idxNova], nova.slice().reverse());
  if (!achou) return null;
  const soRetas = achou.usados.every((i) => reta(formas[i]));
  const f0 = formas[idxNova];
  const pts = reamostrar([...achou.cadeia, achou.cadeia[0]], 140);
  const forma = formaFechada(pts, { c: f0.c, w: f0.w }, { permitirCurva: !soRetas });
  if (!forma) return null;
  if (soRetas && forma.t !== "poli") return null;
  return { forma, remover: achou.usados };
}

// ---------------- texto ----------------
let ctxMedida = null;
function medirTexto(f) {
  ctxMedida ||= document.createElement("canvas").getContext("2d");
  const tam = f.tam || 32;
  ctxMedida.font = `600 ${tam}px Inter, Arial, sans-serif`;
  const linhas = String(f.txt || "").split("\n");
  const w = Math.max(...linhas.map((l) => ctxMedida.measureText(l).width), tam * 0.5);
  return { w, h: linhas.length * tam * 1.2, linhas, tam };
}
function centroTexto(f) { const m = medirTexto(f); return [f.x + m.w / 2, f.y + m.h / 2]; }
// ponto no sistema do texto (sem rotação, relativo ao centro)
function localTexto(f, pt) {
  const [cx, cy] = centroTexto(f), a = -(f.rot || 0);
  const dx = pt[0] - cx, dy = pt[1] - cy;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}
function dentroTexto(f, pt, folga = 10) {
  const m = medirTexto(f), [x, y] = localTexto(f, pt);
  return Math.abs(x) <= m.w / 2 + folga && Math.abs(y) <= m.h / 2 + folga;
}
function alcaGiro(f, z) {
  const m = medirTexto(f), [cx, cy] = centroTexto(f), a = f.rot || 0, d = m.h / 2 + 34 / z;
  return [cx + Math.sin(a) * d, cy - Math.cos(a) * d];
}

// ---------------- desenho ----------------
function caminhoLivre(ctx, p) {
  ctx.moveTo(p[0][0], p[0][1]);
  if (p.length < 3) { for (const q of p) ctx.lineTo(q[0], q[1]); return; }
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
}
// z = zoom atual: a espessura do traço fica igual na tela, com ou sem zoom
export function desenharForma(ctx, f, z = 1) {
  ctx.save();
  ctx.strokeStyle = f.c || "#222";
  ctx.fillStyle = f.c || "#222";
  ctx.lineWidth = (f.w || 4) / z;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  if (f.t === "livre") { caminhoLivre(ctx, f.p); ctx.stroke(); }
  else if (f.t === "linha" || f.t === "poli") { f.p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (f.fechado) ctx.closePath(); ctx.stroke(); }
  else if (f.t === "elipse") { ctx.ellipse(f.cx, f.cy, Math.max(f.rx, 1), Math.max(f.ry, 1), 0, 0, Math.PI * 2); ctx.stroke(); }
  else if (f.t === "arco") { ctx.arc(f.cx, f.cy, Math.max(f.r, 1), f.a0, f.a1, f.a1 < f.a0); ctx.stroke(); }
  else if (f.t === "cota") {
    const [a, b] = f.p, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang), t = 12;
    ctx.strokeStyle = ctx.fillStyle = f.c || "#c0521a"; ctx.lineWidth = 2.5 / z;
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.moveTo(a[0] + nx * t, a[1] + ny * t); ctx.lineTo(a[0] - nx * t, a[1] - ny * t);
    ctx.moveTo(b[0] + nx * t, b[1] + ny * t); ctx.lineTo(b[0] - nx * t, b[1] - ny * t);
    ctx.stroke();
    if (f.txt) {
      let rot = ang; if (rot > Math.PI / 2 || rot < -Math.PI / 2) rot += Math.PI;
      ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.rotate(rot);
      ctx.font = "bold 30px Inter, Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText(f.txt, 0, -10);
    }
  } else if (f.t === "texto") {
    const m = medirTexto(f), [cx, cy] = centroTexto(f);
    ctx.translate(cx, cy); ctx.rotate(f.rot || 0);
    ctx.font = `600 ${m.tam}px Inter, Arial, sans-serif`; ctx.textBaseline = "top";
    m.linhas.forEach((l, i) => ctx.fillText(l, -m.w / 2, -m.h / 2 + i * m.tam * 1.2));
  }
  ctx.restore();
}

export function desenharTudo(ctx, formas, { fundo = "#fff", z = 1 } = {}) {
  ctx.save();
  ctx.fillStyle = fundo; ctx.fillRect(0, 0, LARG, ALT);
  for (const f of formas || []) desenharForma(ctx, f, z);
  ctx.restore();
}

export function paraImagem(formas, largura = 1200) {
  const c = document.createElement("canvas");
  c.width = largura; c.height = Math.round((largura * ALT) / LARG);
  const ctx = c.getContext("2d");
  ctx.scale(largura / LARG, largura / LARG);
  desenharTudo(ctx, formas);
  return c.toDataURL("image/jpeg", 0.85);
}

function distForma(pt, f) {
  if (f.t === "texto") return dentroTexto(f, pt, 0) ? 0 : 999;
  const p = polilinha(f);
  if (p.length === 1) return dist(pt, p[0]);
  let d = Infinity;
  for (let i = 1; i < p.length; i++) { const x = distSegmento(pt, p[i - 1], p[i]); if (x < d) d = x; }
  return d;
}

function grudar(forma, formas, raio) {
  if (!forma || (forma.t !== "linha" && forma.t !== "poli") || forma.fechado) return forma;
  const vs = [];
  for (const f of formas) if (f.t === "linha" || f.t === "poli") vs.push(...f.p);
  for (const i of [0, forma.p.length - 1]) {
    let melhor = null, md = raio;
    for (const v of vs) { const d = dist(forma.p[i], v); if (d < md) { md = d; melhor = v; } }
    if (melhor) forma.p[i] = melhor.slice();
  }
  return forma;
}

// Borracha que apaga só o pedaço por onde passa
function apagarPedaco(f, pt, r) {
  if (f.t === "texto" || f.t === "cota") return distForma(pt, f) <= r ? [] : null;
  const p = polilinha(f);
  if (!p.length) return null;
  const b = caixa(p);
  if (pt[0] < b.x0 - r - 20 || pt[0] > b.x1 + r + 20 || pt[1] < b.y0 - r - 20 || pt[1] > b.y1 + r + 20) return null;
  if (distForma(pt, f) > r + (f.w || 4) / 2) return null;
  // densifica para cortar exatamente na borda da borracha
  const passo = Math.max(r / 4, 0.8);
  const dens = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], c = p[i], n = Math.max(1, Math.ceil(dist(a, c) / passo));
    for (let k = 1; k <= n; k++) dens.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
  }
  const pedacos = [];
  let atual = [];
  for (const q of dens) {
    if (dist(q, pt) <= r) { if (atual.length > 1) pedacos.push(atual); atual = []; }
    else atual.push(q);
  }
  if (atual.length > 1) pedacos.push(atual);
  const fechado = f.t === "elipse" || (f.t === "poli" && f.fechado);
  if (fechado && pedacos.length > 1 && dist(pedacos[0][0], dens[0]) < 0.01 && dist(pedacos[pedacos.length - 1].at(-1), dens.at(-1)) < 0.01) {
    pedacos[0] = [...pedacos.pop(), ...pedacos[0]];
  }
  const tipo = f.t === "livre" ? "livre" : "poli";
  return pedacos.map((pd) => ({ t: tipo, fechado: false, p: rdp(pd, 0.35).map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]), c: f.c, w: f.w }));
}

// ---------------- quadro interativo ----------------
export class Quadro {
  constructor(canvas, formas, { aoMudar, pedirTexto } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.camada = document.createElement("canvas");
    this.formas = (formas || []).map((f) => JSON.parse(JSON.stringify(f)));
    this.aoMudar = aoMudar || (() => {});
    this.pedirTexto = pedirTexto || (async (t, v) => window.prompt(t, v || ""));
    this.ferramenta = "lapis";
    this.cor = "#222222";
    this.espessura = 4;
    this.raioBorracha = 14;
    this.endireitar = true;
    this.historico = [];
    this.refazerPilha = [];
    this.atual = null;
    this.viuCaneta = false;
    this.ponteiro = null;
    this.toques = new Map();
    this.gesto = null;
    this.z = 1; this.vx = 0; this.vy = 0;
    this.sel = null; // texto selecionado
    this.cursor = null; // posição da borracha
    this.escala = 1;
    this._ev = [];
    this._ligar();
    this.ajustar();
  }

  // ---- tamanho e vista ----
  ajustar() {
    const pai = this.canvas.parentElement;
    const cs = getComputedStyle(pai), px = (v) => parseFloat(v) || 0;
    const larguraDisp = pai.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    let alturaDisp = pai.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
    if (alturaDisp < 120) alturaDisp = Math.max(window.innerHeight - this.canvas.getBoundingClientRect().top - 12, 260);
    const w = Math.max(100, Math.min(larguraDisp, (alturaDisp * LARG) / ALT));
    const h = (w * ALT) / LARG;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.style.width = w + "px"; this.canvas.style.height = h + "px";
    this.canvas.width = this.camada.width = Math.round(w * dpr);
    this.canvas.height = this.camada.height = Math.round(h * dpr);
    this.escala = (w * dpr) / LARG;
    this.base();
  }
  _k() { return this.escala * this.z; }
  // desenha as formas prontas numa camada guardada (rápido: enquanto desenha, só o traço novo é redesenhado)
  base() {
    const c = this.camada.getContext("2d"), k = this._k();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#fff"; c.fillRect(0, 0, this.camada.width, this.camada.height);
    c.setTransform(k, 0, 0, k, -this.vx * k, -this.vy * k);
    for (let i = 0; i < this.formas.length; i++) desenharForma(c, this.formas[i], this.z);
    this.redesenhar();
  }
  redesenhar() {
    const { ctx } = this, k = this._k();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.camada, 0, 0);
    ctx.setTransform(k, 0, 0, k, -this.vx * k, -this.vy * k);
    if (this.atual) desenharForma(ctx, this.atual, this.z);
    if (this.cursor && this.ferramenta === "borracha") {
      ctx.save(); ctx.lineWidth = 1.5 / this.z; ctx.strokeStyle = "#c0521a"; ctx.fillStyle = "rgba(192,82,26,.08)";
      ctx.beginPath(); ctx.arc(this.cursor[0], this.cursor[1], this.raioBorracha / this.z, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    const s = this.sel != null ? this.formas[this.sel] : null;
    if (s && s.t === "texto" && this.ferramenta === "texto") {
      const m = medirTexto(s), [cx, cy] = centroTexto(s), g = alcaGiro(s, this.z), z = this.z;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(s.rot || 0);
      ctx.setLineDash([6 / z, 5 / z]); ctx.lineWidth = 1.5 / z; ctx.strokeStyle = "#c0521a";
      ctx.strokeRect(-m.w / 2 - 8 / z, -m.h / 2 - 6 / z, m.w + 16 / z, m.h + 12 / z);
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(0, -m.h / 2 - 6 / z); ctx.lineTo(0, -m.h / 2 - 34 / z + 9 / z); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.fillStyle = "#fff"; ctx.strokeStyle = "#c0521a"; ctx.lineWidth = 2 / z;
      ctx.beginPath(); ctx.arc(g[0], g[1], 9 / z, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(g[0], g[1], 4 / z, -Math.PI * 0.9, Math.PI * 0.5); ctx.stroke(); ctx.restore();
    }
    this.aoZoom?.(this.z);
  }
  _pedir() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = null; this.redesenhar(); }); }

  _ponto(e) {
    const r = this.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * (LARG / this.z) + this.vx, ((e.clientY - r.top) / r.height) * (ALT / this.z) + this.vy];
  }
  _rel(e) { const r = this.canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  _limitar() {
    this.z = Math.min(Math.max(this.z, 1), 8);
    this.vx = Math.min(Math.max(this.vx, 0), LARG - LARG / this.z);
    this.vy = Math.min(Math.max(this.vy, 0), ALT - ALT / this.z);
  }
  zoomEm(novoZ, sx = 0.5, sy = 0.5) {
    const bx = this.vx + (sx * LARG) / this.z, by = this.vy + (sy * ALT) / this.z;
    this.z = Math.min(Math.max(novoZ, 1), 8);
    this.vx = bx - (sx * LARG) / this.z; this.vy = by - (sy * ALT) / this.z;
    this._limitar(); this.base();
  }
  aproximar() { this.zoomEm(this.z * 1.5); }
  afastar() { this.zoomEm(this.z / 1.5); }
  ajustarVista() { this.z = 1; this.vx = 0; this.vy = 0; this.base(); }

  // ---- histórico ----
  _guardar() {
    this.historico.push(JSON.stringify(this.formas));
    if (this.historico.length > 80) this.historico.shift();
    this.refazerPilha = [];
  }
  _mudou() { this.base(); this.aoMudar(this.formas); }
  desfazer() { if (!this.historico.length) return; this.refazerPilha.push(JSON.stringify(this.formas)); this.formas = JSON.parse(this.historico.pop()); this.sel = null; this._mudou(); }
  refazer() { if (!this.refazerPilha.length) return; this.historico.push(JSON.stringify(this.formas)); this.formas = JSON.parse(this.refazerPilha.pop()); this.sel = null; this._mudou(); }
  limpar() { if (!this.formas.length) return; this._guardar(); this.formas = []; this.sel = null; this._mudou(); }
  setFerramenta(f) { this.ferramenta = f; if (f !== "texto") this.sel = null; this.cursor = null; this.redesenhar(); }

  // ---- eventos ----
  _ligar() {
    const c = this.canvas;
    const on = (alvo, ev, fn, op) => { alvo.addEventListener(ev, fn, op); this._ev.push([alvo, ev, fn, op]); };
    c.style.touchAction = "none";
    on(c, "pointerdown", (e) => this._inicio(e));
    on(c, "pointermove", (e) => this._mover(e));
    on(c, "pointerup", (e) => this._fim(e));
    on(c, "pointercancel", (e) => this._cancelar(e));
    on(c, "pointerleave", () => { if (this.ponteiro === null && this.cursor) { this.cursor = null; this._pedir(); } });
    on(c, "touchmove", (e) => e.preventDefault(), { passive: false });
    for (const ev of ["gesturestart", "gesturechange", "gestureend"]) on(c, ev, (e) => e.preventDefault(), { passive: false });
    on(c, "wheel", (e) => { e.preventDefault(); const [sx, sy] = this._rel(e); this.zoomEm(this.z * Math.exp(-e.deltaY * 0.0025), sx, sy); }, { passive: false });
    on(window, "resize", () => this.ajustar());
  }
  destruir() { for (const [a, ev, fn, op] of this._ev) a.removeEventListener(ev, fn, op); this._ev = []; }

  _iniciarGesto() {
    const [a, b] = [...this.toques.values()];
    const meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    this.gesto = { d0: Math.hypot((a[0] - b[0]) * LARG, (a[1] - b[1]) * ALT) || 1, z0: this.z, ancora: [this.vx + (meio[0] * LARG) / this.z, this.vy + (meio[1] * ALT) / this.z] };
  }
  _moverGesto() {
    const g = this.gesto;
    if (g.arrastar) {
      const [p] = [...this.toques.values()];
      if (!p) return;
      this.vx = g.vx - ((p[0] - g.ini[0]) * LARG) / this.z;
      this.vy = g.vy - ((p[1] - g.ini[1]) * ALT) / this.z;
    } else {
      if (this.toques.size < 2) return;
      const [a, b] = [...this.toques.values()];
      const d = Math.hypot((a[0] - b[0]) * LARG, (a[1] - b[1]) * ALT);
      const meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // o ponto que estava entre os dedos continua entre os dedos
      this.z = Math.min(Math.max((g.z0 * d) / g.d0, 1), 8);
      this.vx = g.ancora[0] - (meio[0] * LARG) / this.z;
      this.vy = g.ancora[1] - (meio[1] * ALT) / this.z;
    }
    this._limitar(); this.base();
  }
  _soltarToque(e) {
    if (e.pointerType !== "touch") return false;
    this.toques.delete(e.pointerId);
    if (this.gesto) { if (this.toques.size === 0) this.gesto = null; return true; }
    return false;
  }

  _inicio(e) {
    if (e.pointerType === "pen") this.viuCaneta = true;
    if (e.pointerType === "touch") {
      this.toques.set(e.pointerId, this._rel(e));
      if (this.toques.size === 2) {
        // dois dedos = zoom; se o primeiro dedo já tinha começado um traço, descarta
        if (this.ponteiro !== null && this.ponteiroTipo === "touch") { this.ponteiro = null; this.atual = null; this.cursor = null; if (this._antesBorracha) { this.formas = JSON.parse(this._antesBorracha); this._antesBorracha = null; this.historico.pop(); this.base(); } }
        this._iniciarGesto();
        return;
      }
      if (this.gesto) return;
      if (this.viuCaneta) { this.gesto = { arrastar: true, ini: this._rel(e), vx: this.vx, vy: this.vy }; return; }
    }
    if (this.ponteiro !== null) return;
    e.preventDefault();
    this.ponteiro = e.pointerId;
    this.ponteiroTipo = e.pointerType;
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const pt = this._ponto(e);
    if (this.ferramenta === "lapis") this.atual = { t: "livre", p: [pt], c: this.cor, w: this.espessura };
    else if (this.ferramenta === "borracha") { this._antesBorracha = JSON.stringify(this.formas); this._apagou = false; this.cursor = pt; this._apagar(pt); }
    else if (this.ferramenta === "texto") this._inicioTexto(pt);
  }

  _mover(e) {
    if (e.pointerType === "touch" && this.toques.has(e.pointerId)) {
      this.toques.set(e.pointerId, this._rel(e));
      if (this.gesto) { e.preventDefault(); this._moverGesto(); return; }
    }
    if (this.ferramenta === "borracha" && this.ponteiro === null && e.pointerType !== "touch") { this.cursor = this._ponto(e); this._pedir(); }
    if (e.pointerId !== this.ponteiro) return;
    e.preventDefault();
    const eventos = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const ev of eventos.length ? eventos : [e]) {
      const pt = this._ponto(ev);
      if (this.ferramenta === "lapis" && this.atual) {
        if (dist(this.atual.p[this.atual.p.length - 1], pt) > 1.2 / this.z) this.atual.p.push(pt);
      } else if (this.ferramenta === "borracha") {
        // passa a borracha por todo o caminho, mesmo com o dedo rápido
        const ant = this.cursor || pt, passo = Math.max(this.raioBorracha / this.z / 2, 0.5);
        const n = Math.max(1, Math.ceil(dist(ant, pt) / passo));
        for (let k = 1; k <= n; k++) this._apagar([ant[0] + ((pt[0] - ant[0]) * k) / n, ant[1] + ((pt[1] - ant[1]) * k) / n]);
        this.cursor = pt;
      } else if (this.ferramenta === "texto" && this.arrasto) this._moverTexto(pt);
    }
    this._pedir();
  }

  async _fim(e) {
    if (this._soltarToque(e)) return;
    if (e.pointerId !== this.ponteiro) return;
    this.ponteiro = null;
    if (this.ferramenta === "lapis" && this.atual) {
      const f = this.atual;
      this.atual = null;
      if (f.p.length === 1) f.p.push([f.p[0][0] + 0.5, f.p[0][1] + 0.5]);
      const r = this.endireitar ? reconhecerComZoom(f.p, f, this.z) : null;
      this._guardar();
      this.formas.push(r ? grudar(r, this.formas, 22 / this.z) : f);
      if (this.endireitar) {
        const j = juntarFechados(this.formas, this.formas.length - 1, this.z);
        if (j) { this.formas = this.formas.filter((_, i) => !j.remover.includes(i)); this.formas.push(j.forma); }
      }
      this._mudou();
    } else if (this.ferramenta === "borracha") {
      if (e.pointerType === "touch") this.cursor = null;
      if (this._apagou) { this.historico.push(this._antesBorracha); this.refazerPilha = []; this.aoMudar(this.formas); }
      this._antesBorracha = null;
      this.redesenhar();
    } else if (this.ferramenta === "texto") await this._fimTexto();
  }

  _cancelar(e) {
    if (this._soltarToque(e)) return;
    if (e.pointerId !== this.ponteiro) return;
    this.ponteiro = null; this.atual = null; this.arrasto = null;
    if (this._antesBorracha && this._apagou) { this.formas = JSON.parse(this._antesBorracha); this.base(); }
    this._antesBorracha = null;
    this.redesenhar();
  }

  // ---- borracha ----
  _apagar(pt) {
    const r = this.raioBorracha / this.z;
    let mudou = false;
    const novas = [];
    for (let i = 0; i < this.formas.length; i++) {
      const f = this.formas[i];
      const res = apagarPedaco(f, pt, r);
      if (res === null) { novas.push(f); continue; }
      mudou = true;
      novas.push(...res);
    }
    if (mudou) { this.formas = novas; this._apagou = true; this.sel = null; this.base(); }
  }

  // ---- texto: tocar para escrever; tocar num texto para arrastar; bolinha de cima para girar; dois toques para editar ----
  _inicioTexto(pt) {
    const s = this.sel != null ? this.formas[this.sel] : null;
    if (s && s.t === "texto" && dist(pt, alcaGiro(s, this.z)) < 22 / this.z) {
      this.arrasto = { modo: "girar", antes: JSON.stringify(this.formas) };
      return;
    }
    for (let i = this.formas.length - 1; i >= 0; i--) {
      const f = this.formas[i];
      if (f.t === "texto" && dentroTexto(f, pt, 12 / this.z)) {
        const agora = Date.now();
        const duplo = this._ultimoToque && this._ultimoToque.i === i && agora - this._ultimoToque.t < 400;
        this._ultimoToque = { i, t: agora };
        this.sel = i;
        this.arrasto = { modo: duplo ? "editar" : "mover", ini: pt, x: f.x, y: f.y, antes: JSON.stringify(this.formas), moveu: false };
        this.redesenhar();
        return;
      }
    }
    if (this.sel != null) { this.sel = null; this.arrasto = { modo: "nada" }; this.redesenhar(); return; }
    this.arrasto = { modo: "novo", pt };
  }
  _moverTexto(pt) {
    const a = this.arrasto, f = this.formas[this.sel];
    if (!f) return;
    if (a.modo === "mover") {
      f.x = a.x + pt[0] - a.ini[0]; f.y = a.y + pt[1] - a.ini[1];
      a.moveu = true; this.base();
    } else if (a.modo === "girar") {
      const [cx, cy] = centroTexto(f);
      let ang = Math.atan2(pt[1] - cy, pt[0] - cx) + Math.PI / 2;
      const passo = Math.PI / 2, perto = Math.round(ang / passo) * passo;
      if (Math.abs(ang - perto) < (7 * Math.PI) / 180) ang = perto; // gruda em 0°, 90°, 180°, 270°
      f.rot = ang; a.moveu = true; this.base();
    }
  }
  async _fimTexto() {
    const a = this.arrasto;
    this.arrasto = null;
    if (!a) return;
    if ((a.modo === "mover" || a.modo === "girar") && a.moveu) {
      this.historico.push(a.antes); this.refazerPilha = []; this.aoMudar(this.formas); return;
    }
    if (a.modo === "editar") {
      const f = this.formas[this.sel];
      const txt = await this.pedirTexto("Editar texto (deixe vazio para apagar)", f.txt);
      if (txt === null || txt === undefined) return;
      this._guardar();
      if (!String(txt).trim()) { this.formas.splice(this.sel, 1); this.sel = null; }
      else f.txt = String(txt).trim();
      this._mudou(); return;
    }
    if (a.modo === "novo") {
      const txt = await this.pedirTexto("Texto ou medida", "");
      if (!txt || !String(txt).trim()) return;
      const f = { t: "texto", x: 0, y: 0, rot: 0, txt: String(txt).trim(), c: this.cor, tam: Math.max(34 / this.z, 6) };
      const m = medirTexto(f);
      f.x = a.pt[0] - m.w / 2; f.y = a.pt[1] - m.h / 2; // centraliza onde tocou
      this._guardar(); this.formas.push(f); this.sel = this.formas.length - 1; this._mudou();
    }
  }
}
