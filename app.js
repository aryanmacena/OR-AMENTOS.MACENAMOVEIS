// App de Orçamentos — Macena Móveis Planejados
import * as db from "./db.js";
import {
  TIPOS_MOVEL, ESTRUTURAS, ALTURAS_DOBRADICA, MODELOS_DOBRADICA, TIPOS_CORREDICA, ACABAMENTOS, CORES_LED, TIPOS_PISTAO,
  GAVETAS, STATUS, PRECOS_PADRAO, normalizarPrecos, novaPeca, normalizarPeca, levantamentoPeca, descricaoTecnica,
  totalPortas, totalGavetas, dimensoesPortas, moeda, num, nomeItem, nomePistao, nomeCorredica, nomeLed, precoColaKg, precoParafusoCento, PRECO_MEDIO,
} from "./calc.js";
import { Quadro, paraImagem } from "./esboco.js";
import { abrirPdf, abrirWhatsApp, enviarWhatsAppComPdf, condicoesDoOrcamento, calcularDoOrcamento, pagamento } from "./pdf.js";

const root = document.getElementById("root");
const S = { user: null, precos: null, lista: [], filtro: "todos", busca: "", orc: null, peca: null, pecaIdx: -1, ia: null, ed: null, ctx: null, view: null, onChange: null };

// ---------------- utilidades ----------------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 12);
const clone = (o) => JSON.parse(JSON.stringify(o));
const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

function get(o, path) { return path.split(".").reduce((a, k) => (a == null ? a : a[k]), o); }
function set(o, path, v) {
  const ks = path.split(".");
  let a = o;
  ks.slice(0, -1).forEach((k, i) => { if (a[k] == null || typeof a[k] !== "object") a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; });
  a[ks.at(-1)] = v;
}

let toastT;
function toast(msg, erro = false) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast" + (erro ? " erro" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastT);
  toastT = setTimeout(() => t.remove(), erro ? 5000 : 2200);
}

function lerImagem(file, max = 1400, mime = "image/jpeg") {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext("2d");
        if (mime === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL(mime, 0.82));
      };
      img.onerror = () => rej(new Error("Não consegui abrir essa imagem."));
      img.src = fr.result;
    };
    fr.onerror = () => rej(new Error("Não consegui ler o arquivo."));
    fr.readAsDataURL(file);
  });
}

// ---------------- campos de formulário ----------------
function inp(label, path, o = {}) {
  const { type = "number", small = "", cls = "", ph = "" } = o;
  const v = get(S.ctx, path);
  const extra = type === "number" ? 'inputmode="decimal" step="any"' : "";
  return `<label class="f ${cls}"><span>${label}${small ? ` <small>${small}</small>` : ""}</span>
  <input class="in" type="${type}" ${extra} data-b="${path}" value="${esc(v ?? "")}" placeholder="${esc(ph)}"></label>`;
}
function sel(label, path, opts, o = {}) {
  const { rr = false, cls = "" } = o;
  const v = String(get(S.ctx, path) ?? "");
  const lista = Array.isArray(opts) ? opts : Object.entries(opts);
  return `<label class="f ${cls}"><span>${label}</span><select class="in" data-b="${path}" ${rr ? "data-rr" : ""}>
  ${lista.map(([k, l]) => `<option value="${esc(k)}" ${v === String(k) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
}
function chk(label, path, o = {}) {
  return `<label class="chk ${o.cls || ""}"><input type="checkbox" data-b="${path}" ${get(S.ctx, path) ? "checked" : ""} ${o.rr ? "data-rr" : ""}> ${label}</label>`;
}
function area(label, path, o = {}) {
  const v = get(S.ctx, path);
  const linhas = Array.isArray(v);
  return `<label class="f ${o.cls || ""}"><span>${label}${o.small ? ` <small>${o.small}</small>` : ""}</span>
  <textarea class="in" data-b="${path}" ${linhas ? "data-lines" : ""} placeholder="${esc(o.ph || "")}" rows="${o.rows || 3}">${esc(linhas ? v.join("\n") : v ?? "")}</textarea></label>`;
}

// Lê valor no jeito brasileiro: "3.500" = 3500 · "3.500,50" = 3500,5 · "3500.5" = 3500,5
function valorBR(t) {
  t = String(t ?? "").replace(/[^\d,.-]/g, "");
  let v;
  if (t.includes(",")) v = parseFloat(t.replace(/\./g, "").replace(",", "."));
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) v = parseFloat(t.replace(/\./g, ""));
  else v = parseFloat(t);
  return isFinite(v) ? v : 0;
}
function aplicar(el) {
  let v;
  if (el.type === "checkbox") v = el.checked;
  else if (el.type === "number") { v = el.value === "" ? 0 : Number(el.value); if (!Number.isFinite(v)) v = 0; }
  else if (el.dataset.lines !== undefined) v = el.value.split("\n");
  else v = el.value;
  set(S.ctx, el.dataset.b, v);
  S.onChange?.(el.dataset.b);
}
root.addEventListener("input", (e) => { if (e.target.dataset?.b && e.target.tagName !== "SELECT" && e.target.type !== "checkbox") aplicar(e.target); });
root.addEventListener("change", (e) => {
  const el = e.target;
  if (!el.dataset?.b) return;
  if (el.tagName === "SELECT" || el.type === "checkbox") aplicar(el);
  else if (el.dataset.lines !== undefined) set(S.ctx, el.dataset.b, el.value.split("\n").map((x) => x.trim()).filter(Boolean));
  if (el.dataset.rr !== undefined) rerender();
});
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b && ACOES[b.dataset.act]) { if (b.tagName !== "INPUT") e.preventDefault(); ACOES[b.dataset.act](b, e); }
});
root.addEventListener("change", (e) => {
  const el = e.target.closest("[data-file]");
  if (el && ACOES[el.dataset.file]) Promise.resolve(ACOES[el.dataset.file](el)).finally(() => { el.value = ""; });
});

function rerender() { const y = scrollY; S.view?.(); scrollTo(0, y); }

// ---------------- estrutura da página ----------------
function shell(aba, html) {
  const nav = [["orc", "#/", "📋", "Orçamentos"], ["proj", "#/projetos", "🏗️", "Projetos"], ["vis", "#/visitas", "📐", "Visitas"], ["mat", "#/materiais", "🧰", "Tabela de Materiais"], ["cfg", "#/config", "⚙️", "Configurações"]];
  root.innerHTML = `
  <div class="topbar"><div class="brand"><div class="logo"><img src="logo-m.png" alt="M"></div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div><span class="sp"></span><button class="sync" data-act="sincronizar"></button></div>
  <div class="app">
    <aside class="side">
      <div class="brand"><div class="logo"><img src="logo-m.png" alt="M"></div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div>
      <nav class="nav">${nav.map(([k, h, i, l]) => `<a href="${h}" class="${aba === k ? "on" : ""}">${i} ${l}</a>`).join("")}</nav>
      <button class="sync" data-act="sincronizar"></button>
      <div class="foot">${db.DEMO ? "Modo demonstração" : esc(S.user?.email || "")}${db.DEMO ? "" : `<br><button data-act="sair">Sair</button>`}</div>
    </aside>
    <main class="main">${db.DEMO ? `<div class="demo"><b>Modo demonstração:</b> os dados ficam só neste navegador. Para usar de verdade, ligue o Supabase (veja o passo a passo).</div>` : ""}${html}</main>
  </div>
  <nav class="bottomnav">${nav.map(([k, h, i, l]) => `<a href="${h}" class="${aba === k ? "on" : ""}"><span>${i}</span>${l.replace("Tabela de ", "")}</a>`).join("")}</nav>`;
  pintarSync();
}

// ---------------- indicador de sincronização ----------------
function textoSync(s) {
  if (s.demo) return ["", ""];
  if (s.sincronizando) return ["🔄 Enviando alterações...", "env"];
  if (!s.online) return [s.pendentes ? `🟠 Sem internet · ${s.pendentes} para enviar` : "🟠 Sem internet · salvando no aparelho", "off"];
  if (s.erro) return [`⚠️ ${s.erro}`, "err"];
  if (s.pendentes) return [`🔄 ${s.pendentes} para enviar`, "env"];
  return ["🟢 Tudo sincronizado", "ok"];
}
function pintarSync(s = db.statusSync()) {
  const [t, c] = textoSync(s);
  document.querySelectorAll(".sync").forEach((el) => { el.textContent = t; el.className = `sync ${c}`; el.hidden = !t; });
}
db.aoMudarSync((s) => pintarSync(s));

// ---------------- zoom da tela (celular/tablet) ----------------
const VP_NORMAL = "width=device-width, initial-scale=1, viewport-fit=cover";
const VP_TRAVADO = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
function viewport(c) { const m = document.querySelector('meta[name="viewport"]'); if (m && m.content !== c) m.content = c; }
// Volta a tela ao tamanho normal (desfaz zoom que ficou preso) e libera o zoom com os dedos
function zoomNormal() { viewport(VP_TRAVADO); setTimeout(() => { if (!document.body.classList.contains("modo-esboco")) viewport(VP_NORMAL); }, 350); }
window.addEventListener("orientationchange", () => setTimeout(zoomNormal, 300));

// ---------------- roteador ----------------
async function route() {
  S.onChange = null;
  S.selJuntar = new Set();
  if (S.quadro) { S.quadro.destruir(); S.quadro = null; }
  const eraEsboco = document.body.classList.contains("modo-esboco");
  document.body.classList.remove("modo-esboco");
  zoomNormal(); if (eraEsboco) viewport(VP_NORMAL);
  try {
    if (pendenteVis && S.visita) await salvarVisitaAgora();
    if (pendente && S.orc) await salvarAgora();
    if (!S.user) S.user = await db.usuarioAtual();
    if (!S.user) return telaLogin();
    if (!S.precos) { S.precos = normalizarPrecos(await db.carregarConfig()); db.sincronizar(); }
    const p = (location.hash.slice(1) || "/").split("/").filter(Boolean);
    if (!p.length) return await abrirLista();
    if (p[0] === "orcamento" && p[1]) {
      S.projEdit = false;
      if (!S.orc || S.orc.id !== p[1] || !p[2]) {
        const o = await db.obterOrcamento(p[1]);
        if (!o) { toast("Orçamento não encontrado.", true); location.hash = "#/"; return; }
        S.orc = o;
      }
      if (p[2] === "peca") return abrirPeca(p[3]);
      if (p[2] === "ia") return abrirIA();
      return abrirOrcamento();
    }
    if (p[0] === "projetos") return p[1] === "novo" ? abrirImportar() : await abrirProjetos();
    if (p[0] === "projeto" && p[1]) return p[2] === "item" && p[3] ? await abrirItemProjeto(p[1], p[3]) : await abrirProjeto(p[1]);
    if (p[0] === "memoria") return await telaMemoria();
    if (p[0] === "materiais") return abrirMateriais();
    if (p[0] === "visitas") return await abrirVisitas();
    if (p[0] === "visita" && p[1]) {
      if (!S.visita || S.visita.id !== p[1] || !p[2]) {
        const v = await db.obterVisita(p[1]);
        if (!v) { toast("Visita não encontrada.", true); location.hash = "#/visitas"; return; }
        S.visita = v;
      }
      if (p[2] === "esboco" && p[3]) return abrirEsboco(p[3]);
      return telaVisita();
    }
    if (p[0] === "config") return abrirConfig();
    location.hash = "#/";
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="main"><div class="card"><h2 class="sec">Algo deu errado</h2><p>${esc(e.message || e)}</p><a class="btn" href="#/" onclick="location.reload()">Tentar de novo</a></div></div>`;
  }
}
addEventListener("hashchange", route);

// ---------------- login ----------------
function telaLogin() {
  S.view = telaLogin;
  root.innerHTML = `<div class="login"><form class="card" id="flogin">
    <div class="brand" style="padding:0 0 18px"><div class="logo"><img src="logo-m.png" alt="M"></div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div>
    <h2 class="sec">Orçamentos</h2>
    <div class="grid">
      <label class="f"><span>E-mail</span><input class="in" type="email" name="email" autocomplete="username" required></label>
      <label class="f"><span>Senha</span><input class="in" type="password" name="senha" autocomplete="current-password" required></label>
      <button class="btn lg" type="submit">Entrar</button>
      ${navigator.onLine === false ? `<p class="muted" style="margin:0">Sem internet agora. O primeiro login precisa de conexão; depois o app funciona offline.</p>` : ""}
    </div></form></div>`;
  document.getElementById("flogin").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), b = e.target.querySelector("button");
    b.disabled = true; b.textContent = "Entrando...";
    try { await db.entrar(f.get("email").trim(), f.get("senha")); S.user = await db.usuarioAtual(); route(); }
    catch (err) { toast(err.message, true); b.disabled = false; b.textContent = "Entrar"; }
  };
}

// ---------------- lista de orçamentos ----------------
async function abrirLista() {
  S.lista = await db.listarOrcamentos();
  S.novo = false;
  telaLista();
}
function telaLista() {
  S.view = telaLista;
  S.ctx = S;
  const q = S.busca.toLowerCase();
  const itens = S.lista.filter((o) => (S.filtro === "todos" || o.status === S.filtro) &&
    (!q || `${o.titulo} ${o.cliente_nome} ${o.numero}`.toLowerCase().includes(q)));
  const totalAprov = S.lista.filter((o) => o.status === "aprovado").reduce((s, o) => s + (+o.valor_final || 0), 0);
  shell("orc", `
  <div class="head"><div><h1>Orçamentos</h1><p>Gerencie seus projetos e clientes${totalAprov ? ` · aprovados: <b>${moeda(totalAprov)}</b>` : ""}</p></div>
    <button class="btn" data-act="novoForm">＋ Novo Orçamento</button></div>
  ${S.novo ? `<form class="card accent" id="fnovo"><h2 class="sec">Criar novo orçamento</h2>
    <div class="grid g3">
      <label class="f"><span>Nome do projeto *</span><input class="in" name="titulo" required placeholder="Ex: Cozinha Apartamento 302"></label>
      <label class="f"><span>Cliente</span><input class="in" name="cliente" placeholder="Nome do cliente"></label>
      <label class="f"><span>WhatsApp do cliente</span><input class="in" name="tel" inputmode="tel" placeholder="(84) 9...."></label>
    </div>
    <div class="row end mt"><button type="button" class="btn ghost" data-act="cancelNovo">Cancelar</button>
    <button class="btn" type="submit">Criar e detalhar</button></div></form>` : ""}
  <div class="row" style="margin-bottom:14px">
    <input class="in search" data-b="busca" placeholder="🔍  Buscar por projeto, cliente ou número" value="${esc(S.busca)}">
    <div class="chips">${[["todos", "Todos"], ...Object.entries(STATUS)].map(([k, l]) => `<button class="chip ${S.filtro === k ? "on" : ""}" data-act="filtro" data-v="${k}">${l}</button>`).join("")}</div>
  </div>
  <div id="lista">${listaHtml(itens)}</div>`);
  S.onChange = (p) => { if (p === "busca") { const q2 = S.busca.toLowerCase(); document.getElementById("lista").innerHTML = listaHtml(S.lista.filter((o) => (S.filtro === "todos" || o.status === S.filtro) && (!q2 || `${o.titulo} ${o.cliente_nome} ${o.numero}`.toLowerCase().includes(q2)))); } };
  const f = document.getElementById("fnovo");
  if (f) {
    f.querySelector("input").focus();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = new FormData(f);
      const b = f.querySelector("[type=submit]"); b.disabled = true;
      try {
        const pdf = S.precos.pdf;
        const o = await db.criarOrcamento({
          titulo: d.get("titulo").trim(), cliente_nome: d.get("cliente").trim(), cliente_telefone: d.get("tel").trim(),
          margem_percent: (S.precos.multiplicador - 1) * 100,
          custos: { frete: 0, extras: [], maoDeObraDias: 0, maoDeObraValor: 0 },
          condicoes: { multiplicador: S.precos.multiplicador, modoPdf: pdf.modoPdf || "ambiente", entradaModo: "percentual", entradaPercent: pdf.entradaPercent, entradaValor: 0, prazoDias: pdf.prazoDias, prazoTexto: "", validadeDias: pdf.validadeDias, parcelas: pdf.parcelas, observacoes: [...pdf.observacoes], mostrarDetalhes: false, mostrarFotos: false, valorAmbiente: {} },
        });
        S.orc = o;
        location.hash = `#/orcamento/${o.id}`;
      } catch (err) { toast(err.message, true); b.disabled = false; }
    };
  }
}
function listaHtml(itens) {
  if (!itens.length) return `<div class="empty"><div class="ic">📄</div><b>${S.lista.length ? "Nada encontrado" : "Nenhum orçamento"}</b>${S.lista.length ? "Tente outra busca ou filtro." : 'Você ainda não criou nenhum orçamento. Clique em "Novo Orçamento" para começar.'}</div>`;
  return `<div class="olist">${itens.map((o) => `<a class="oitem" href="#/orcamento/${o.id}">
    <div class="num">${o.numero || "—"}</div>
    <div style="flex:1;min-width:0"><div class="t">${esc(o.titulo)}</div>
    <div class="s">${esc(o.cliente_nome || "Sem cliente")} · ${(o.pecas || []).length} peça(s) · ${dataBR(o.atualizado_em)}</div></div>
    <div class="v">${moeda(o.valor_final)}<div style="margin-top:4px"><span class="badge ${o.status}">${STATUS[o.status] || o.status}</span></div></div></a>`).join("")}</div>`;
}

// ---------------- orçamento ----------------
function precosDoOrc(o = S.orc) { return o?.condicoes?.precos ? normalizarPrecos(o.condicoes.precos) : S.precos; }
function calc(o = S.orc) { return calcularDoOrcamento(o, precosDoOrc(o)); }

let salvarT, pendente = false;
function agendarSalvar() {
  pendente = true;
  const st = document.getElementById("salvo");
  if (st) st.textContent = "Salvando...";
  clearTimeout(salvarT);
  salvarT = setTimeout(salvarAgora, 700);
}
async function salvarAgora() {
  clearTimeout(salvarT);
  pendente = false;
  try {
    S.orc.valor_final = Math.round(calc().precoFinal * 100) / 100;
    if (+S.orc.condicoes?.multiplicador > 0) S.orc.margem_percent = Math.round((S.orc.condicoes.multiplicador - 1) * 10000) / 100;
    await db.salvarOrcamento(S.orc);
    const st = document.getElementById("salvo"); if (st) st.textContent = "✓ Salvo";
  } catch (e) { toast("Não salvou: " + e.message, true); }
}

function abrirOrcamento() {
  S.orc.condicoes = S.orc.condicoes || {};
  S.orc.custos = S.orc.custos || {};
  S.orc.pecas = S.orc.pecas || [];
  if (S.orc.condicoes.multiplicador == null) S.orc.condicoes.multiplicador = S.orc.margem_percent != null ? Math.round((1 + S.orc.margem_percent / 100) * 100) / 100 : S.precos.multiplicador;
  if (!Array.isArray(S.orc.custos.extras)) S.orc.custos.extras = [];
  const c = condicoesDoOrcamento(S.orc, S.precos);
  for (const k of Object.keys(c)) if (S.orc.condicoes[k] === undefined) S.orc.condicoes[k] = clone(c[k]);
  telaOrcamento();
}

function telaOrcamento() {
  S.view = telaOrcamento;
  S.ctx = S.orc;
  const o = S.orc;
  const congelado = !!o.condicoes.precos;
  shell("orc", `
  <a class="back" href="#/">← Orçamentos</a>
  <div class="head"><div><h1>${esc(o.titulo)}</h1><p>Orçamento Nº ${o.numero || "—"} · ${esc(o.cliente_nome || "sem cliente")}${o.condicoes.projetoId ? ` · <a href="#/projeto/${o.condicoes.projetoId}">🏗️ ver projeto</a>` : ""} · <span id="salvo" class="status-salvo">✓ Salvo</span></p></div>
    <div style="min-width:170px">${sel("Status", "status", STATUS, { rr: true })}</div></div>
  <div class="cols">
    <div class="esq">
      <div class="card">
        <div class="row" style="margin-bottom:6px"><h2 class="sec" style="margin:0">Peças do projeto</h2><span class="sp"></span>
          <a class="btn sm" href="#/orcamento/${o.id}/ia">📷 Foto + IA</a>
          <a class="btn sec sm" href="#/orcamento/${o.id}/peca/nova">＋ Peça manual</a>
          <a class="btn sec sm" href="#/orcamento/${o.id}/peca/servico">＋ Valor fechado</a></div>
        <div id="pecas">${pecasHtml()}</div>
      </div>

      <div class="card"><h2 class="sec">Mão de obra, frete e extras</h2>
        <div class="grid g3">
          ${inp("Dias de trabalho da equipe", "custos.maoDeObraDias", { small: S.precos.maoDeObraDia ? `× ${moeda(S.precos.maoDeObraDia)}/dia` : "cadastre o custo/dia na tabela" })}
          ${inp("Ou valor da mão de obra (R$)", "custos.maoDeObraValor", { small: "substitui os dias" })}
          ${inp("Frete (R$)", "custos.frete", { small: "terceirizado" })}
        </div>
        <p class="muted mt" style="margin-bottom:8px"><b>Extras deste orçamento</b> — almoço, compra a mais, algo fora do que vocês já usam. Frete e extras entram pelo valor, sem multiplicar.</p>
        <div id="extras">${(o.custos.extras || []).map((e, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
          ${inp("Descrição", `custos.extras.${i}.descricao`, { type: "text", ph: "Ex: Almoço da equipe" })}${inp("Valor (R$)", `custos.extras.${i}.valor`)}
          <button class="btn ghost" data-act="rmExtra" data-i="${i}">🗑️</button></div>`).join("")}</div>
        <button class="btn sec sm" data-act="addExtra">＋ Adicionar extra</button>
      </div>

      ${ambientesHtml()}

      <div class="card"><h2 class="sec">Modelo do PDF</h2>
        <div class="grid g2 stack">
          ${sel("Como mostrar os valores", "condicoes.modoPdf", [["ambiente", "Por ambiente (valor total de cada ambiente)"], ["item", "Por item (valor ao lado de cada móvel)"]], { cls: "full" })}
          ${chk("Mostrar detalhes técnicos (medidas, MDF...)", "condicoes.mostrarDetalhes")}
          ${chk("Mostrar fotos dos móveis", "condicoes.mostrarFotos")}
        </div>
      </div>

      <div class="card"><h2 class="sec">Preço e condições</h2>
        <div class="grid g3">
          <div class="span2"><span class="muted" style="font-size:12.5px;font-weight:600;color:#5d514a">Multiplicador (material + mão de obra)</span>
            <div class="row" style="margin-top:5px"><input class="in" style="max-width:110px" type="number" inputmode="decimal" step="any" data-b="condicoes.multiplicador" value="${esc(o.condicoes.multiplicador)}">
            ${[2, 2.5, 3, 3.5].map((v) => `<button class="chip ${+o.condicoes.multiplicador === v ? "on" : ""}" data-act="setMult" data-v="${v}">×${String(v).replace(".", ",")}</button>`).join("")}</div></div>
          ${inp("Desconto (R$)", "desconto")}
          ${inp("Parcelas no cartão", "condicoes.parcelas")}
          ${sel("Entrada", "condicoes.entradaModo", [["percentual", "Em porcentagem"], ["valor", "Valor fixo (R$)"]], { rr: true })}
          ${o.condicoes.entradaModo === "valor" ? inp("Valor da entrada (R$)", "condicoes.entradaValor") : inp("Entrada (%)", "condicoes.entradaPercent")}
          ${inp("Validade (dias)", "condicoes.validadeDias")}
          ${inp("Prazo de entrega (dias)", "condicoes.prazoDias")}
          ${inp("Ou prazo escrito", "condicoes.prazoTexto", { type: "text", cls: "span2", ph: "Ex: Entrega a combinar", small: "substitui os dias" })}
          ${area("Observações do PDF", "condicoes.observacoes", { cls: "full", small: "uma por linha · use **texto** para negrito · a validade entra sozinha", rows: 4 })}
        </div>
        <p class="muted mt">${congelado
          ? `🔒 Preços dos materiais congelados em ${dataBR(o.condicoes.congeladoEm)} (quando o orçamento foi enviado). <a href="#" data-act="descongelar">Usar tabela atual</a>`
          : "Os preços vêm da Tabela de Materiais atual. Quando o status mudar para Enviado ou Aprovado, os preços ficam congelados neste orçamento."}</p>
      </div>

      <details class="card"><summary>Dados do cliente e do projeto</summary>
        <div class="grid g2 stack">
          ${inp("Nome do projeto", "titulo", { type: "text" })}
          ${inp("Cliente", "cliente_nome", { type: "text" })}
          ${inp("WhatsApp", "cliente_telefone", { type: "tel" })}
          ${inp("Endereço da obra", "cliente_endereco", { type: "text" })}
        </div></details>

      <div class="row"><button class="btn sec sm" data-act="duplicarOrc">⧉ Duplicar orçamento</button><span class="sp"></span>
      <button class="btn danger sm" data-act="excluirOrc">Excluir orçamento</button></div>
    </div>
    <div class="dir"><div id="resumo">${resumoHtml()}</div></div>
  </div>`);
  S.onChange = (p) => {
    if (p === "titulo") document.querySelector(".head h1").textContent = S.orc.titulo;
    atualizarResumo();
    agendarSalvar();
  };
}

function atualizarResumo() {
  document.getElementById("resumo").innerHTML = resumoHtml();
  document.getElementById("pecas").innerHTML = pecasHtml();
}

function pecasHtml() {
  const o = S.orc;
  if (!o.pecas.length) return `<div class="empty" style="padding:28px 16px"><div class="ic">🪵</div><b>Nenhuma peça ainda</b>Mande uma foto com a explicação do móvel e a IA monta as peças, ou adicione manualmente.</div>`;
  const r = calc();
  const pr = precosDoOrc();
  const item = (p, i) => `<div class="pitem ${S.selJuntar?.has(p.id) ? "sel" : ""}">
    <label class="selj" title="Marcar para juntar"><input type="checkbox" data-act="selJuntar" data-id="${p.id}" ${S.selJuntar?.has(p.id) ? "checked" : ""}></label>
    <div class="th">${p.fotos?.[0] ? `<img src="${esc(p.fotos[0])}" alt="">` : String(i + 1).padStart(2, "0")}</div>
    <div class="info"><b>${esc(nomeItem(p))}${(+p.quantidade || 1) > 1 ? ` <span class="badge">${p.quantidade} un.</span>` : ""}${p.estrutura === "valor_fixo" || +p.precoManual > 0 ? ` <span class="badge">valor fechado</span>` : ""}</b>
      <small>${esc(descricaoTecnica(p, pr))}</small></div>
    <div class="pv">${moeda(r.precoPorPeca[i])}${p.estrutura === "valor_fixo" ? "" : `<div class="muted" style="font-weight:500;font-size:11.5px;text-align:right">custo ${moeda(r.custoPorPeca[i])}</div>`}</div>
    <div class="acts">
      <a class="btn ghost sm" href="#/orcamento/${o.id}/peca/${p.id}" title="Editar">✏️</a>
      <button class="btn ghost sm" data-act="duplicarPeca" data-i="${i}" title="Duplicar">⧉</button>
      <button class="btn ghost sm" data-act="excluirPeca" data-i="${i}" title="Excluir">🗑️</button>
    </div></div>`;
  return r.grupos.map((g) => `${g.nome || r.grupos.length > 1 ? `<div class="gcab"><span>${esc(g.nome || "Sem ambiente")}</span><b>${moeda(g.valor)}${g.ajustado ? " ✎" : ""}</b></div>` : ""}
    ${blocosJuntos(g.itens.map((i) => ({ ...r.pecas[i], _i: i }))).map((bl) => bl.length > 1
      ? `<div class="junto"><div class="jcab">🔗 <b>${esc(bl[0].juntoNome || "Um móvel só")}</b> <span class="muted">· um móvel só no PDF · ${moeda(bl.reduce((s, x) => s + r.precoPorPeca[x._i], 0))}</span><span class="sp"></span><button class="btn ghost sm" data-act="renomearJunto" data-j="${bl[0].juntoId}">✏️ Nome</button><button class="btn ghost sm" data-act="separarJunto" data-j="${bl[0].juntoId}">Separar</button></div>${bl.map((x) => item(r.pecas[x._i], x._i)).join("")}</div>`
      : item(r.pecas[bl[0]._i], bl[0]._i)).join("")}`).join("") + barraJuntar();
}

function ambientesHtml() {
  const r = calc();
  const grupos = r.grupos.filter((g) => g.nome);
  if (!grupos.length) return "";
  return `<div class="card"><h2 class="sec">Valor por ambiente</h2>
    <p class="muted" style="margin-top:-6px">Deixe 0 para usar o valor calculado. Se quiser fechar um valor redondo (ex.: R$ 15.350,00), digite aqui.</p>
    <div class="grid g2 stack">${grupos.map((g) => inp(`${esc(g.nome)} <small>calculado ${moeda(g.calculado)}</small>`, `condicoes.valorAmbiente.${g.chave}`)).join("")}</div></div>`;
}

function resumoHtml() {
  const r = calc();
  const q = r.quantidades;
  const tags = [
    ...r.chapas.map((c) => [`${c.qtd}`, c.nome.replace(/^MDF /, "")]),
    q.fita ? [`${num(q.fita, 1)} m`, "fita de borda"] : null,
    q.acabM2 ? [`${num(q.acabM2, 1)} m²`, "pintura/laca"] : null,
    q.dobradicas ? [q.dobradicas, "dobradiças"] : null,
    q.corredicas ? [q.corredicas, "pares de corrediça"] : null,
    q.pistoes ? [q.pistoes, "pistões"] : null,
    q.kits ? [q.kits, "kit correr"] : null,
    q.puxadoresUn ? [q.puxadoresUn, "puxadores"] : null,
    q.puxadorMetros ? [`${num(q.puxadorMetros, 1)} m`, "puxador perfil"] : null,
    ...r.led.map((f) => [`${f.rolos || num(f.metros, 1) + " m"} ${f.rolos ? "rolo(s)" : ""}`, f.nome]),
    q.fontes ? [q.fontes, "fonte(s) LED"] : null,
    q.parafusos ? [q.parafusos, "parafusos"] : null,
    q.colaKg ? [`${num(Math.round(q.colaKg * 100) / 100)} kg`, "cola"] : null,
  ].filter(Boolean);
  const linhas = [
    ...r.chapas.map((c) => [`${c.nome} — ${c.qtd} chapa(s) (${num(c.area)} m²)`, c.custo]),
    ["Acabamentos (fita, pintura, laca)", r.custoAcabamentos],
    ["Ferragens e puxadores", r.custoFerragens],
    ["LED (fitas e fontes)", r.custoLed],
    ["Terceirizados (vidro, espelho, metalon)", r.custoTerceirizados],
    [S.precos.consumiveisModo === "fechado" ? "Parafusos e cola (valor fechado)" : "Parafusos e cola (média)", r.custoConsumiveis || 0],
    ["Outros itens", r.custoOutros],
  ];
  return `<div class="resumo">
    <div class="lbl">Valor para o cliente</div>
    <div class="val">${moeda(r.precoFinal)}</div>
    <div class="vfech">
      <label>Arredondar / fechar o valor para:</label>
      <div class="row" style="gap:6px;flex-wrap:nowrap"><div class="valedit"><span>R$</span><input inputmode="decimal" id="valorFinalInp" placeholder="${moeda(r.valorCalculado).replace(/^R\$\s*/, "")}" value="${r.valorFechado ? moeda(r.precoFinal).replace(/^R\$\s*/, "") : ""}"></div>
      <button class="btn sm" data-act="aplicarValorFinal">OK</button>${r.valorFechado ? `<button class="btn sm ghost" data-act="limparValorFinal" title="Voltar ao valor calculado">↺</button>` : ""}</div>
      <small>${r.valorFechado ? `Calculado: ${moeda(r.valorCalculado)} · diferença de ${moeda(r.precoFinal - r.valorCalculado)} dividida por igual entre os ${r.pecas.length} móveis` : "A diferença é dividida por igual entre os móveis"}</small>
    </div>
    <div class="mini"><div>Custo total<b>${moeda(r.custoTotal)}</b></div><div>Lucro<b>${moeda(r.lucro)}</b></div><div>Multiplicador<b>×${num(r.multiplicador, 2)}</b></div></div>
    <div class="row"><button class="btn" data-act="pdf" style="flex:1">⬇ Gerar PDF</button><button class="btn wa" data-act="whats" style="flex:1">WhatsApp</button></div>
  </div>
  ${r.avisos.length ? `<div class="aviso"><b>⚠ Falta preço:</b><ul>${r.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  ${tags.length ? `<div class="tags">${tags.map(([v, l]) => `<span class="tag"><b>${v}</b> ${esc(l)}</span>`).join("")}</div>` : ""}
  <details class="card"><summary>Detalhamento de custos</summary>
    <table class="t">${linhas.filter((l) => l[1]).map(([l, v]) => `<tr><td>${esc(l)}</td><td class="r">${moeda(v)}</td></tr>`).join("")}
    <tr class="tot"><td>Material</td><td class="r">${moeda(r.custoMaterial)}</td></tr>
    ${r.maoDeObra ? `<tr><td>Mão de obra</td><td class="r">${moeda(r.maoDeObra)}</td></tr>` : ""}
    ${r.frete ? `<tr><td>Frete</td><td class="r">${moeda(r.frete)}</td></tr>` : ""}
    ${r.extrasLista.filter((e) => +e.valor).map((e) => `<tr><td>Extra: ${esc(e.descricao || "sem descrição")}</td><td class="r">${moeda(e.valor)}</td></tr>`).join("")}
    <tr class="tot"><td>Custo total</td><td class="r">${moeda(r.custoTotal)}</td></tr>
    <tr><td>Lucro (×${num(r.multiplicador, 2)}${r.grupos.some((g) => g.ajustado) ? " + ajustes por ambiente" : ""})</td><td class="r">${moeda(r.precoBruto - r.custoTotal)}</td></tr>
    ${r.desconto ? `<tr><td>Desconto</td><td class="r">− ${moeda(r.desconto)}</td></tr>` : ""}
    <tr class="tot"><td>Preço final</td><td class="r">${moeda(r.precoFinal)}</td></tr></table>
  </details>`;
}

// ---------------- editor de peça ----------------
function abrirPeca(pid) {
  const pr = precosDoOrc();
  if (pid === "nova" || pid === "servico") {
    S.peca = novaPeca(uid(), pr); S.pecaIdx = -1;
    if (pid === "servico") Object.assign(S.peca, { estrutura: "valor_fixo", tipo: "outro", quantidade: 1 });
  }
  else {
    const i = S.orc.pecas.findIndex((p) => p.id === pid);
    if (i < 0) { location.hash = `#/orcamento/${S.orc.id}`; return; }
    S.pecaIdx = i; S.peca = normalizarPeca(clone(S.orc.pecas[i]), pr);
  }
  telaPeca();
}

const voltarPeca = () => (S.projEdit ? `#/projeto/${S.proj.id}` : `#/orcamento/${S.orc.id}`);
function telaPeca() {
  S.view = telaPeca;
  S.ctx = S.peca;
  const p = S.peca, pr = precosDoOrc();
  const estr = pr.chapas.filter((c) => c.tipo === "estrutural").map((c) => [c.id, `${c.nome} — ${moeda(c.preco)}`]);
  const fund = pr.chapas.filter((c) => c.tipo === "fundo").map((c) => [c.id, `${c.nome} — ${moeda(c.preco)}`]);
  const caix = p.estrutura === "caixaria";
  const fixo = p.estrutura === "valor_fixo";
  const temMdf = !fixo && p.estrutura !== "so_metalon";
  const tiposCor = [...new Set(pr.corredicas.map((c) => c.tipo))].map((t) => [t, TIPOS_CORREDICA[t] || t]);
  const pux = pr.puxadores.find((x) => x.id === p.puxadorId);
  const dp = dimensoesPortas(p);
  shell("orc", `
  <a class="back" href="${voltarPeca()}">← ${esc(S.projEdit ? S.proj.titulo : S.orc.titulo)}</a>
  <div class="head"><div><h1>${S.projEdit ? (S.pecaIdx < 0 ? "Móvel que a IA não viu" : "Conferir móvel do projeto") : S.pecaIdx < 0 ? "Nova peça" : "Editar peça"}</h1><p>As quantidades são calculadas sozinhas a partir das medidas.</p></div></div>
  ${S.projEdit ? cartaoProjetoNaPeca() : ""}

  <div class="card"><h2 class="sec">Identificação</h2><div class="grid g3">
    ${inp("Ambiente", "ambiente", { type: "text", ph: "Ex: Cozinha, Sala, Itens 01" })}
    ${sel("Tipo", "estrutura", ESTRUTURAS, { rr: true })}
    ${fixo ? "" : sel("Tipo de móvel", "tipo", TIPOS_MOVEL)}
    ${inp(fixo ? "Nome do serviço / item" : "Nome no PDF", "nome", { type: "text", cls: "span2", small: fixo ? "" : "se vazio usa o tipo do móvel", ph: fixo ? "Ex: Reparo de móveis" : "Ex: Armário superior e inferior" })}
    ${inp("Quantidade", "quantidade", { small: fixo ? "" : "módulos iguais" })}
    ${inp(fixo ? "Valor (R$)" : "Valor de venda fechado (R$)", "precoManual", { small: fixo ? "0 = aparece sem valor" : "0 = calcular pelo material" })}
    ${area("Descrição para o cliente", "descricao", { cls: "full", rows: 2, ph: "Ex: Armário aéreo com portas em MDF Concrete e puxador perfil preto." })}
    <div class="full"><span class="muted">Fotos / render</span><div class="fotos mt" id="fotos">${fotosHtml()}</div></div>
  </div></div>

  ${fixo ? "" : `
  <div class="card"><h2 class="sec">Medidas e material</h2><div class="grid g4">
    ${inp("Largura (cm)", "largura")}
    ${inp("Altura (cm)", "altura")}
    ${caix ? inp("Profundidade (cm)", "profundidade") : ""}
    ${temMdf ? inp("Espessura MDF (cm)", "espessura") : ""}
  </div>
  ${temMdf ? `<div class="grid g2 stack mt">
    ${sel("Chapa (MDF estrutural)", "chapaId", estr)}
    ${caix ? sel("Chapa de fundo (6mm)", "chapaFundoId", fund) : p.estrutura === "painel_ripado" && p.ripaEspessuraMm <= 6 ? sel("Chapa das ripas (6mm)", "chapaFundoId", fund) : ""}
    ${caix ? chk("Tem fundo", "temFundo") : ""}
  </div>` : ""}
  ${p.estrutura === "painel_ripado" ? `<div class="grid g3 mt">${inp("Largura da ripa (cm)", "ripaLargura")}${inp("Espaçamento (cm)", "ripaEspaco")}${sel("Espessura da ripa", "ripaEspessuraMm", [["15", "15 mm"], ["18", "18 mm"], ["6", "6 mm"]], { rr: true })}</div>` : ""}
  </div>

  ${caix ? `
  <div class="card"><h2 class="sec">Interno</h2><div class="grid g4">
    ${inp("Prateleiras", "prateleiras")}${inp("Divisórias verticais", "divisorias")}
  </div></div>

  <div class="card"><h2 class="sec">Portas e ferragens</h2><div class="grid g3">
    ${inp("De giro", "portasGiro")}${inp("Basculantes", "portasBasculante")}${inp("De correr", "portasCorrer")}
    ${inp("Dessas, de vidro", "portasVidro")}${inp("Dessas, com espelho", "portasEspelho")}<span></span>
    ${sel("Dobradiça", "dobradicaAltura", ALTURAS_DOBRADICA)}${sel("Modelo da dobradiça", "dobradicaModelo", MODELOS_DOBRADICA)}<span></span>
    ${sel("Pistão (basculante)", "pistaoId", [["", "Escolha..."], ...pr.pistoes.map((x) => [x.id, `${nomePistao(x)} — ${moeda(x.preco)}`])])}
    ${sel("Kit porta de correr", "kitId", [["", "Escolha..."], ...pr.kits.map((x) => [x.id, `${x.nome} — ${moeda(x.preco)}`])])}
  </div></div>

  <div class="card"><h2 class="sec">Gavetas</h2><div class="grid g4">
    ${Object.entries(GAVETAS).map(([k, g]) => inp(g.label, "gavetas." + k)).join("")}
    ${Object.entries(GAVETAS).map(([k, g]) => inp("Altura " + g.label.toLowerCase() + " (cm)", "alturasGaveta." + k)).join("")}
    ${inp("Colunas de gavetas", "colunasGavetas", { small: "lado a lado" })}
    ${inp("Divisórias por gaveta", "divisoriasPorGaveta", { small: "tipo com divisórias" })}
    ${sel("Corrediça", "corredicaTipo", tiposCor.length ? tiposCor : [["", "Cadastre na tabela"]], { cls: "span2" })}
  </div><p class="muted mt">O tamanho da corrediça é escolhido sozinho pela profundidade do móvel.</p></div>

  <div class="card"><h2 class="sec">Puxador</h2><div class="grid g3">
    ${sel("Modelo", "puxadorId", [["", "Sem puxador (cava / toque)"], ...pr.puxadores.map((x) => [x.id, `${x.nome} — ${moeda(x.preco)}${x.modo === "metro" ? "/m" : "/un"}`])], { rr: true, cls: "span2" })}
    ${pux?.modo === "metro" ? sel("Orientação", "puxadorOrientacao", [["horizontal", "Horizontal"], ["vertical", "Vertical"]]) : ""}
  </div></div>` : ""}

  ${temMdf ? `<div class="card"><h2 class="sec">Acabamento</h2><div class="grid g3">
    ${sel("Acabamento", "acabamento", ACABAMENTOS, { rr: true })}
    ${p.acabamento && p.acabamento !== "nenhum" ? inp("Área (m²)", "acabamentoM2", { small: "0 = automático (frentes)" }) : ""}
  </div><p class="muted mt">A fita de borda é calculada sozinha em todas as peças.</p></div>` : ""}

  <div class="card"><h2 class="sec">LED</h2><div class="grid g4">
    ${sel("Fita de LED", "ledFitaId", [["", "Sem LED"], ...pr.ledFitas.map((x) => [x.id, `${nomeLed(x)} — ${moeda(x.precoRolo)}${+x.metrosRolo ? `/rolo ${x.metrosRolo} m` : "/m"}`])], { rr: true, cls: "span2" })}
    ${p.ledFitaId ? inp("Metros de fita", "ledMetros") + sel("Fonte", "ledFonteId", [["", "Escolha..."], ...pr.ledFontes.map((x) => [x.id, `${x.nome} — ${moeda(x.preco)}`])]) + inp("Quantas fontes", "ledFontes") : ""}
  </div></div>

  <div class="card"><h2 class="sec">Vidro e espelho <small class="muted" style="text-transform:none;letter-spacing:0">(terceirizado)</small></h2>
    ${+p.portasVidro || +p.portasEspelho ? `<p class="muted" style="margin-top:-6px">Medida das portas: ${num(dp.largura, 1)} × ${num(dp.altura, 1)} cm${+p.portasVidro ? ` · ${p.portasVidro} de vidro` : ""}${+p.portasEspelho ? ` · ${p.portasEspelho} com espelho` : ""}</p>` : ""}
    ${(p.vidros || []).map((v, i) => `<div class="listrow" style="grid-template-columns:1.1fr .8fr .8fr .6fr 1fr auto">
      ${sel("Tipo", `vidros.${i}.tipo`, [["vidro", "Vidro"], ["espelho", "Espelho"]])}
      ${inp("Larg. (cm)", `vidros.${i}.largura`)}${inp("Alt. (cm)", `vidros.${i}.altura`)}${inp("Qtd", `vidros.${i}.qtd`)}
      ${inp("Valor total (R$)", `vidros.${i}.valor`)}
      <button class="btn ghost" data-act="rmVidro" data-i="${i}">🗑️</button></div>`).join("")}
    <button class="btn sec sm" data-act="addVidro">＋ Adicionar vidro / espelho</button>
  </div>

  <div class="card"><h2 class="sec">Metalon <small class="muted" style="text-transform:none;letter-spacing:0">(terceirizado)</small></h2><div class="grid g3">
    ${inp("Valor do metalon (R$)", "metalonValor", { small: "já pintado" })}
    ${inp("Descrição (opcional)", "metalonDescricao", { type: "text", cls: "span2", ph: "Ex: base e pés em metalon preto" })}
  </div></div>

  <div class="card"><h2 class="sec">Outros itens</h2><p class="muted" style="margin-top:-6px">Tampo de pedra, rodízios, acessórios... com o custo de cada um.</p>
    <div id="outros">${listaOutrosPeca()}</div>
    <button class="btn sec sm mt" data-act="addOutro">＋ Adicionar item</button>
  </div>`}

  <div class="card">${area("Observação interna", "observacaoInterna", { rows: 2, small: "não aparece para o cliente" })}</div>

  ${fixo ? `<div id="prev" hidden></div>` : `<div class="card"><h2 class="sec">Prévia desta peça</h2><div id="prev">${previaHtml()}</div></div>`}

  <div class="savebar"><a class="btn ghost" href="${voltarPeca()}">Cancelar</a><button class="btn lg" data-act="salvarPeca">💾 ${S.projEdit ? "Salvar e atualizar orçamento" : "Salvar peça"}</button></div>`);
  S.onChange = () => { const el = document.getElementById("prev"); if (el && !el.hidden) el.innerHTML = previaHtml(); };
}

function fotosHtml() {
  return `${(S.peca.fotos || []).map((f, i) => `<div class="foto"><img src="${esc(f)}" alt=""><button data-act="rmFoto" data-i="${i}">×</button></div>`).join("")}
  <label class="addfoto">＋ Foto<input type="file" accept="image/*" multiple hidden data-file="addFotoPeca"></label>`;
}
function listaOutrosPeca() {
  return (S.peca.outros || []).map((m, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
    ${inp("Descrição", `outros.${i}.descricao`, { type: "text" })}
    ${inp("Custo (R$)", `outros.${i}.valor`)}
    <button class="btn ghost" data-act="rmOutro" data-i="${i}">🗑️</button></div>`).join("");
}
function previaHtml() {
  const pr = precosDoOrc();
  const p = S.peca;
  const l = levantamentoPeca(p, pr);
  const q = Math.max(1, +p.quantidade || 1);
  let custoChapas = 0;
  for (const [id, a] of Object.entries(l.area)) { const c = pr.chapas.find((x) => x.id === id); if (c) custoChapas += a / ((c.largura * c.altura) / 1e4) * c.preco; }
  let custoLed = 0;
  for (const [id, m] of Object.entries(l.led)) { const f = pr.ledFitas.find((x) => x.id === id); if (f) custoLed += +f.metrosRolo ? (m / f.metrosRolo) * f.precoRolo : m * f.precoRolo; }
  const custo = (custoChapas + custoLed + l.custoDireto) * q;
  const avisos = [];
  if (totalPortas(p) && (+p.portasVidro + +p.portasEspelho) > totalPortas(p)) avisos.push("Vidro + espelho é maior que o total de portas.");
  if (totalPortas(p) && totalGavetas(p) && p.estrutura === "caixaria") avisos.push("Tem portas e gavetas: a altura das portas desconta a altura das gavetas.");
  if ((+p.portasVidro || +p.portasEspelho) && !(p.vidros || []).length) avisos.push("Tem porta de vidro/espelho: coloque o valor do terceirizado no quadro Vidro e espelho.");
  const tag = (v, t) => `<span class="tag"><b>${v}</b> ${esc(t)}</span>`;
  const tags = [
    l.fita ? tag(num(l.fita * q, 1) + " m", "fita de borda") : "",
    l.acabM2 ? tag(num(l.acabM2 * q, 1) + " m²", ACABAMENTOS[p.acabamento].toLowerCase()) : "",
    l.dobradicas ? tag(l.dobradicas * q, `dobradiças ${ALTURAS_DOBRADICA[p.dobradicaAltura].toLowerCase()} ${MODELOS_DOBRADICA[p.dobradicaModelo].toLowerCase()}`) : "",
    l.corredicas ? tag(l.corredicas * q, `pares ${nomeCorredica(l.corredica).toLowerCase()}`) : "",
    l.pistoes ? tag(l.pistoes * q, l.pistao ? nomePistao(l.pistao).toLowerCase() : "pistões") : "",
    l.kits ? tag(l.kits * q, "kit porta de correr") : "",
    l.puxadoresUn ? tag(l.puxadoresUn * q, "puxadores") : "",
    l.puxadorMetros ? tag(num(l.puxadorMetros * q, 1) + " m", l.pux.nome.toLowerCase()) : "",
    Object.values(l.led)[0] ? tag(num(Object.values(l.led)[0] * q, 1) + " m", "LED") : "",
    l.fontes ? tag(l.fontes * q, "fonte(s)") : "",
    l.custos.vidros ? tag(moeda(l.custos.vidros * q), "vidro/espelho") : "",
    l.custos.metalon ? tag(moeda(l.custos.metalon * q), "metalon") : "",
  ].join("");
  return `<p style="margin-top:0"><b>${esc(descricaoTecnica(p, pr))}</b></p>
  <p class="muted">Custo aproximado de material${q > 1 ? ` (${q} un.)` : ""}: <b>${moeda(custo)}</b> · o valor final sai no orçamento, com as chapas somadas do projeto todo.</p>
  ${avisos.map((a) => `<div class="aviso">${esc(a)}</div>`).join("")}
  ${l.pecas.length ? `<table class="t"><tr><th>Peça</th><th class="r">Medida (cm)</th><th class="r">Qtd</th></tr>
  ${l.pecas.map((x) => `<tr><td>${esc(x.nome)}${x.material === "fundo" ? " <span class='badge'>6mm</span>" : ""}</td><td class="r">${num(x.largura, 1)} × ${num(x.altura, 1)}</td><td class="r">${x.qtd * q}</td></tr>`).join("")}</table>` : ""}
  ${tags ? `<div class="tags mt" style="margin-bottom:0">${tags}</div>` : ""}`;
}

// ---------------- foto + IA ----------------
function abrirIA() {
  if (!S.ia || S.ia.orcId !== S.orc.id) S.ia = { orcId: S.orc.id, fotos: [], descricao: "", resultado: null, sel: [], carregando: false };
  telaIA();
}
function telaIA() {
  S.view = telaIA;
  S.ctx = S.ia;
  const ia = S.ia, pr = precosDoOrc();
  const res = ia.resultado;
  shell("orc", `
  <a class="back" href="#/orcamento/${S.orc.id}">← ${esc(S.orc.titulo)}</a>
  <div class="head"><div><h1>Foto + IA</h1><p>Mande a foto, render ou desenho e explique o móvel. A IA monta as peças; o preço sai da sua tabela.</p></div></div>
  <div class="card ia-box">
    <div class="fotos" id="fotosia">${ia.fotos.map((f, i) => `<div class="foto"><img src="${f}" alt=""><button data-act="rmFotoIA" data-i="${i}">×</button></div>`).join("")}
      <label class="addfoto">📷 Adicionar<br>foto<input type="file" accept="image/*" multiple hidden data-file="addFotoIA"></label></div>
    <div class="mt">${area("Explique o móvel", "descricao", { rows: 5, ph: "Ex: Cozinha em L. Parede da pia 2,40 m: 4 armários superiores de 60 × 70 × 35 com portas de giro em MDF Concrete, puxador varão preto horizontal. Embaixo balcão de 2,40 × 80 × 55 com 3 gavetas e 4 portas. Torre quente de 60 × 220 × 60 para forno e micro-ondas." })}</div>
    <p class="dica mt">Dica: diga as medidas (largura × altura × profundidade), o padrão do MDF, quantas portas e gavetas, tipo de puxador e se tem metalon. No celular dá para ditar pelo microfone do teclado.</p>
    <div class="row end mt"><button class="btn lg" data-act="analisar" ${ia.carregando ? "disabled" : ""}>${ia.carregando ? '<span class="spin"></span> Analisando...' : "✨ Analisar com IA"}</button></div>
  </div>
  ${res ? `<div class="card accent"><h2 class="sec">O que a IA entendeu</h2>
    <p style="margin-top:0">${esc(res.resumo || "")}</p>
    ${res.duvidas?.length ? `<div class="aviso"><b>Confira:</b><ul>${res.duvidas.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>` : ""}
    ${(res.pecas || []).map((p, i) => `<label class="proposta"><input type="checkbox" data-act="toggleSel" data-i="${i}" ${ia.sel[i] ? "checked" : ""}>
      <div><b>${esc(p.nome || [p.ambiente, TIPOS_MOVEL[p.tipo]].filter(Boolean).join(" — "))}${p.quantidade > 1 ? ` (${p.quantidade} un.)` : ""}</b>
      <div class="muted">${esc(descricaoTecnica(p, pr))}</div>${p.descricao ? `<div style="font-size:13px;margin-top:3px">${esc(p.descricao)}</div>` : ""}</div></label>`).join("")}
    <div class="row end mt"><button class="btn lg" data-act="adicionarIA">Adicionar ${ia.sel.filter(Boolean).length} peça(s) ao orçamento</button></div>
    <p class="muted">Depois de adicionar, você pode abrir cada peça e ajustar qualquer detalhe.</p></div>` : ""}`);
  S.onChange = null;
}

// Peças que a IA marcou com o mesmo "conjunto" (no mesmo ambiente) viram um móvel só no PDF
function aplicarConjuntos(pecas) {
  const g = {};
  pecas.forEach((p) => { const c = String(p.conjunto || "").trim(); if (c) (g[`${String(p.ambiente || "").trim().toLowerCase()}|${c.toLowerCase()}`] ||= []).push(p); });
  for (const l of Object.values(g)) if (l.length > 1) { const id = "j_" + uid(); l.forEach((p) => { p.juntoId = id; p.juntoNome = String(l[0].conjunto).trim(); }); }
  return pecas;
}
function sanitizarPecaIA(raw, pr, fotos) {
  const base = novaPeca(uid(), pr);
  const p = normalizarPeca({ ...base, ...raw, id: base.id }, pr);
  const nn = (v, d = 0) => (Number.isFinite(+v) && +v >= 0 ? +v : d);
  for (const k of ["largura", "altura", "profundidade", "prateleiras", "divisorias", "portasGiro", "portasBasculante", "portasCorrer", "portasVidro", "portasEspelho", "ripaLargura", "ripaEspaco", "ledMetros", "ledFontes"]) p[k] = nn(p[k], base[k]);
  p.quantidade = Math.max(1, Math.round(nn(p.quantidade, 1)));
  p.colunasGavetas = Math.max(1, Math.round(nn(p.colunasGavetas, 1)));
  for (const k of Object.keys(GAVETAS)) p.gavetas[k] = Math.round(nn(p.gavetas[k]));
  if (!TIPOS_MOVEL[p.tipo]) p.tipo = "outro";
  if (!ESTRUTURAS[p.estrutura] || p.estrutura === "valor_fixo") p.estrutura = "caixaria";
  if (!pr.chapas.some((c) => c.id === p.chapaId && c.tipo === "estrutural")) p.chapaId = base.chapaId;
  if (!pr.chapas.some((c) => c.id === p.chapaFundoId && c.tipo === "fundo")) p.chapaFundoId = base.chapaFundoId;
  if (p.puxadorId && !pr.puxadores.some((x) => x.id === p.puxadorId)) p.puxadorId = base.puxadorId;
  if (!pr.pistoes.some((x) => x.id === p.pistaoId)) p.pistaoId = base.pistaoId;
  if (!pr.kits.some((x) => x.id === p.kitId)) p.kitId = base.kitId;
  if (!pr.corredicas.some((x) => x.tipo === p.corredicaTipo)) p.corredicaTipo = base.corredicaTipo;
  if (p.ledFitaId && !pr.ledFitas.some((x) => x.id === p.ledFitaId)) p.ledFitaId = "";
  if (!ACABAMENTOS[p.acabamento]) p.acabamento = "nenhum";
  p.metalonValor = 0; p.precoManual = 0;
  p.vidros = []; p.outros = p.outros.map((o) => ({ descricao: String(o.descricao || ""), valor: nn(o.valor) }));
  if (raw.temMetalon && !p.metalonDescricao) p.metalonDescricao = "estrutura em metalon";
  p.fotos = fotos.slice();
  return p;
}

// ---------------- tabela de materiais ----------------
function abrirMateriais() { S.ed = clone(S.precos); S.ed.outrosMateriais = S.ed.outrosMateriais || []; telaMateriais(); }
function telaMateriais() {
  S.view = telaMateriais;
  S.ctx = S.ed;
  const e = S.ed;
  const lista = (chave, filtro, cols, campos, addLabel, addTipo) => {
    const linhas = e[chave].map((x, i) => [x, i]).filter(([x]) => !filtro || filtro(x));
    return `${linhas.length ? "" : `<p class="muted">Nenhum cadastrado.</p>`}
    ${linhas.map(([x, i]) => `<div class="listrow" style="grid-template-columns:${cols} auto">${campos(i, x)}
      <button class="btn ghost" data-act="rmItem" data-lista="${chave}" data-i="${i}">🗑️</button></div>`).join("")}
    <button class="btn sec sm" data-act="addItem" data-lista="${addTipo || chave}">＋ ${addLabel}</button>`;
  };
  const chapaCampos = (i) => `${inp("Nome / padrão", `chapas.${i}.nome`, { type: "text" })}${inp("Preço da chapa (R$)", `chapas.${i}.preco`)}${inp("Largura (cm)", `chapas.${i}.largura`)}${inp("Altura (cm)", `chapas.${i}.altura`)}`;
  const cel = (path) => `<input class="in" type="number" inputmode="decimal" step="any" data-b="${path}" value="${esc(get(e, path) ?? "")}">`;
  shell("mat", `
  <div class="head"><div><h1>Tabela de Materiais</h1><p>Valores base para os cálculos de marcenaria</p></div>
    <div class="row"><button class="btn" data-act="importarNota">📄 Importar nota / orçamento do fornecedor</button><button class="btn sec" data-act="restaurar">↺ Restaurar padrões</button></div></div>

  <div class="card accent"><h2 class="sec">Chapas de MDF</h2>
    ${lista("chapas", (c) => c.tipo !== "fundo", "2.4fr 1fr .8fr .8fr", chapaCampos, "Adicionar chapa", "chapa_estrutural")}
  </div>

  <div class="card"><h2 class="sec">Chapas 6mm — fundo e outros usos</h2>
    ${lista("chapas", (c) => c.tipo === "fundo", "2.4fr 1fr .8fr .8fr", chapaCampos, "Adicionar chapa 6mm", "chapa_fundo")}
  </div>

  <div class="card"><h2 class="sec">Acabamentos</h2><div class="grid g3">
    ${inp("Fita de borda (R$/metro)", "fitaPorMetro", { small: "usada em todos os móveis" })}
    ${inp("Pintura (R$/m²)", "tintaM2")}
    ${inp("Laqueamento (R$/m²)", "lacaM2")}
  </div></div>

  <div class="card"><h2 class="sec">Parafusos e cola</h2>
    ${sel("Como calcular", "consumiveisModo", [["media", "Média automática — o app estima sozinho (recomendado)"], ["fechado", "Valor fechado que eu digito"]], { rr: true })}
    ${S.ed.consumiveisModo === "fechado" ? `<div class="grid g2 mt">${inp("Valor fechado de parafusos e cola (R$ por orçamento)", "consumiveisValorFechado", { small: "dividido entre os móveis pelo tamanho de cada um" })}</div>
    <p class="muted" style="margin:10px 0 0">Os campos abaixo ficam guardados para quando quiser voltar à média.</p>` : `<p class="muted" style="margin:8px 0">Você não precisa contar nada: o app estima sozinho quantos parafusos e quanto de cola o orçamento vai gastar, olhando as peças e ferragens de cada móvel, e soma tudo. Se não tiver o preço, ele usa um preço médio. O resultado aparece no orçamento em “Parafusos e cola (média)”.</p>`}
    <div class="grid g3 mt">
      ${inp("Caixa de parafuso: preço que paguei (R$)", "parafusoCaixa")}
      ${inp("Quantos parafusos vêm na caixa", "parafusoCaixaQtd")}
      ${inp("Ou parafusos por 100 un. (R$)", "parafusoCento", { small: `se tudo vazio = média R$ ${PRECO_MEDIO.parafusoCento}` })}
      ${inp("Cola: preço do latão (R$)", "colaLatao")}
      ${inp("Cola: quantos kg tem o latão", "colaLataoKg")}
      ${inp("Ou cola por kg (R$)", "colaKg", { small: `se tudo vazio = média R$ ${PRECO_MEDIO.colaKg}/kg` })}
      ${inp("Cola por m² de chapa (gramas)", "consumoColaM2")}
    </div>
    <p class="muted" style="margin:12px 0 6px"><b>Parafusos por móvel</b> (média)</p>
    <div class="grid g3">
      ${inp("Por peça de MDF (lateral, base, prateleira...)", "consumoParafusoPainel")}
      ${inp("Por dobradiça", "consumoParafusoDobradica")}
      ${inp("Por par de corrediça", "consumoParafusoCorredica")}
      ${inp("Por puxador", "consumoParafusoPuxador")}
      ${inp("Por kit de correr", "consumoParafusoKit")}
      ${inp("Por pistão", "consumoParafusoPistao")}
    </div></div>

  <div class="card"><h2 class="sec">Ferragens</h2>
    <p class="muted" style="margin:0 0 8px"><b>Dobradiças</b> (R$ por unidade)</p>
    <div style="overflow-x:auto"><table class="t"><tr><th></th>${Object.values(MODELOS_DOBRADICA).map((m) => `<th>${m}</th>`).join("")}</tr>
    ${Object.entries(ALTURAS_DOBRADICA).map(([a, al]) => `<tr><td><b>${al}</b></td>${Object.keys(MODELOS_DOBRADICA).map((m) => `<td>${cel(`dobradicas.${m}.${a}`)}</td>`).join("")}</tr>`).join("")}</table></div>

    <p class="muted" style="margin:18px 0 8px"><b>Corrediças</b> (R$ por par) — cadastre cada tipo e tamanho</p>
    ${lista("corredicas", null, "1.6fr .8fr 1fr", (i) => `${sel("Tipo", `corredicas.${i}.tipo`, TIPOS_CORREDICA)}${inp("Tamanho (cm)", `corredicas.${i}.tamanho`)}${inp("Preço do par (R$)", `corredicas.${i}.preco`)}`, "Adicionar corrediça")}

    <p class="muted" style="margin:18px 0 8px"><b>Pistões</b> (porta basculante)</p>
    ${lista("pistoes", null, "1.2fr .8fr 1fr", (i) => `${sel("Tipo", `pistoes.${i}.tipo`, TIPOS_PISTAO)}${inp("Força (N)", `pistoes.${i}.forca`)}${inp("Preço (R$)", `pistoes.${i}.preco`)}`, "Adicionar pistão")}

    <p class="muted" style="margin:18px 0 8px"><b>Kits de porta de correr</b></p>
    ${lista("kits", null, "2fr 1fr", (i) => `${inp("Nome do kit", `kits.${i}.nome`, { type: "text" })}${inp("Preço (R$)", `kits.${i}.preco`)}`, "Adicionar kit")}
  </div>

  <div class="card"><h2 class="sec">Puxadores</h2>
    ${lista("puxadores", null, "2fr 1.1fr 1fr", (i) => `${inp("Modelo", `puxadores.${i}.nome`, { type: "text" })}${sel("Cobrança", `puxadores.${i}.modo`, [["metro", "Por metro"], ["unidade", "Por unidade"]])}${inp("Preço (R$)", `puxadores.${i}.preco`)}`, "Adicionar puxador")}
  </div>

  <div class="card"><h2 class="sec">LED</h2>
    <p class="muted" style="margin:0 0 8px"><b>Fitas</b> — o app soma os metros do projeto e arredonda em rolos</p>
    ${lista("ledFitas", null, "1.6fr 1.2fr .8fr 1fr", (i) => `${inp("Fita", `ledFitas.${i}.nome`, { type: "text" })}${sel("Cor", `ledFitas.${i}.cor`, CORES_LED)}${inp("Metros/rolo", `ledFitas.${i}.metrosRolo`)}${inp("Preço do rolo (R$)", `ledFitas.${i}.precoRolo`)}`, "Adicionar fita")}
    <p class="muted" style="margin:18px 0 8px"><b>Fontes</b></p>
    ${lista("ledFontes", null, "2fr 1fr", (i) => `${inp("Fonte", `ledFontes.${i}.nome`, { type: "text" })}${inp("Preço (R$)", `ledFontes.${i}.preco`)}`, "Adicionar fonte")}
    <h3 class="sub mt">Outros materiais <span class="muted" style="font-weight:400">(vindos das notas: cola, parafuso, rodízio...)</span></h3>
    ${lista("outrosMateriais", null, "2fr 1fr 1fr", (i) => `${inp("Material", `outrosMateriais.${i}.nome`, { type: "text" })}${inp("Unidade", `outrosMateriais.${i}.unidade`, { type: "text" })}${inp("Preço (R$)", `outrosMateriais.${i}.preco`)}`, "Adicionar material")}
  </div>

  <div class="card"><h2 class="sec">Mão de obra e lucro</h2><div class="grid g3">
    ${inp("Custo da equipe por dia (R$)", "maoDeObraDia", { small: "salários + encargos ÷ dias" })}
    ${inp("Multiplicador padrão", "multiplicador", { small: "ex.: 2 · 2,5 · 3" })}
    <span></span>
    ${chk("Multiplicar também vidro, espelho e metalon", "multiplicarTerceirizados", { cls: "full" })}
  </div>
  <p class="muted mt">Preço = (material + mão de obra) × multiplicador + frete + extras. Vidro, espelho, metalon, frete e extras não têm preço fixo: você coloca o valor do terceirizado em cada orçamento.</p></div>

  <div class="savebar"><span class="status-salvo" id="salvo"></span><button class="btn lg" data-act="salvarMateriais">💾 Salvar tabela</button></div>`);
  S.onChange = () => { const s = document.getElementById("salvo"); if (s) s.textContent = "Alterações não salvas"; };
}

// ---------------- configurações ----------------
function abrirConfig() { S.ed = clone(S.precos); telaConfig(); }
function telaConfig() {
  S.view = telaConfig;
  S.ctx = S.ed;
  const e = S.ed;
  shell("cfg", `
  <div class="head"><div><h1>Configurações</h1><p>Dados da empresa e padrão do PDF</p></div></div>
  <div class="card"><h2 class="sec">Empresa</h2><div class="grid g3">
    ${inp("Nome", "empresa.nome", { type: "text" })}${inp("E-mail", "empresa.email", { type: "email" })}${inp("Telefone", "empresa.telefone", { type: "tel" })}
  </div>
  <div class="row mt">${e.empresa.logoUrl ? `<img src="${esc(e.empresa.logoUrl)}" style="height:56px;border:1px solid var(--line);border-radius:8px;padding:4px;background:#fff">` : `<span class="muted">Sem logo — o PDF usa o nome MACENA.</span>`}
    <label class="btn sec sm">Enviar logo<input type="file" accept="image/*" hidden data-file="addLogo"></label>
    ${e.empresa.logoUrl ? `<button class="btn ghost sm" data-act="rmLogo">Remover</button>` : ""}</div></div>

  <div class="card"><h2 class="sec">WhatsApp</h2><div class="grid g2 stack">
    ${sel("No computador, abrir a conversa no", "whatsappModo", [["web", "WhatsApp Web (sempre na mesma aba do navegador)"], ["app", "Programa WhatsApp instalado no computador"]])}
  </div><p class="muted mt">No celular abre sempre o app do WhatsApp. A mensagem também é copiada, caso precise colar.</p></div>

  <div class="card"><h2 class="sec">Padrão para orçamentos novos</h2><div class="grid g4">
    ${sel("Modelo do PDF", "pdf.modoPdf", [["ambiente", "Por ambiente"], ["item", "Por item"]], { cls: "span2" })}<span></span><span></span>
    ${inp("Entrada (%)", "pdf.entradaPercent")}${inp("Prazo (dias)", "pdf.prazoDias")}${inp("Validade (dias)", "pdf.validadeDias")}${inp("Parcelas", "pdf.parcelas")}
    ${area("Observações", "pdf.observacoes", { cls: "full", small: "uma por linha", rows: 4 })}
  </div></div>

  <div class="savebar"><span class="status-salvo" id="salvo"></span><button class="btn lg" data-act="salvarMateriais">💾 Salvar</button></div>
  ${db.DEMO ? "" : `<div class="card mt"><div class="row"><span>Conectado como <b>${esc(S.user?.email)}</b></span><span class="sp"></span><button class="btn sec sm" data-act="sair">Sair</button></div></div>`}`);
  S.onChange = () => { const s = document.getElementById("salvo"); if (s) s.textContent = "Alterações não salvas"; };
}


// ---------------- visitas ----------------
const STATUS_VISITA = { agendada: "Agendada", realizada: "Realizada", cancelada: "Cancelada" };
const dataCurta = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

function pedirTexto(titulo, valor = "") {
  return new Promise((ok) => {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<form class="card"><label class="f"><span>${esc(titulo)}</span><input class="in" value="${esc(valor)}" autocomplete="off"></label>
      <div class="row end mt"><button type="button" class="btn ghost">Cancelar</button><button class="btn">OK</button></div></form>`;
    document.body.appendChild(m);
    const input = m.querySelector("input");
    setTimeout(() => input.focus(), 30);
    const fim = (v) => { m.remove(); ok(v); };
    m.querySelector("form").onsubmit = (e) => { e.preventDefault(); fim(input.value); };
    m.querySelector(".btn.ghost").onclick = () => fim(null);
  });
}

let salvarVisT, pendenteVis = false;
function agendarSalvarVisita(ms = 800) {
  pendenteVis = true;
  const st = document.getElementById("salvo"); if (st) st.textContent = "Salvando...";
  clearTimeout(salvarVisT);
  salvarVisT = setTimeout(salvarVisitaAgora, ms);
}
async function salvarVisitaAgora() {
  clearTimeout(salvarVisT); pendenteVis = false;
  try {
    await db.salvarVisita(S.visita);
    const st = document.getElementById("salvo"); if (st) st.textContent = "✓ Salvo";
  } catch (e) { toast("Não salvou a visita: " + e.message, true); }
}

async function abrirVisitas() {
  S.visitas = await db.listarVisitas();
  S.novaVis = false;
  S.filtroVis = S.filtroVis || "todas";
  S.buscaVis = S.buscaVis || "";
  telaVisitas();
}
function miniaturaVisita(v) {
  const e = (v.esbocos || []).find((x) => (x.formas || []).length);
  if (e) return paraImagem(e.formas, 240);
  return v.fotos?.[0] || "";
}
function listaVisitasHtml() {
  const q = (S.buscaVis || "").toLowerCase();
  const itens = S.visitas.filter((v) => (S.filtroVis === "todas" || v.status === S.filtroVis) && (!q || `${v.cliente_nome} ${v.titulo} ${v.endereco}`.toLowerCase().includes(q)));
  if (!itens.length) return `<div class="empty"><div class="ic">📐</div><b>${S.visitas.length ? "Nada encontrado" : "Nenhuma visita"}</b>${S.visitas.length ? "Tente outra busca ou filtro." : 'Clique em "Nova visita" para registrar a primeira.'}</div>`;
  return `<div class="olist">${itens.map((v) => { const mini = miniaturaVisita(v); return `<a class="oitem" href="#/visita/${v.id}">
    <div class="num vis">${mini ? `<img src="${esc(mini)}" alt="">` : "📐"}</div>
    <div style="flex:1;min-width:0"><div class="t">${esc(v.cliente_nome || "Sem nome")}</div>
    <div class="s">${esc(v.titulo || "Visita")} · ${(v.esbocos || []).length} esboço(s) · ${(v.fotos || []).length} foto(s)</div></div>
    <div class="v" style="font-weight:700">${dataCurta(v.data_visita)}<div style="margin-top:4px"><span class="badge v-${v.status}">${STATUS_VISITA[v.status] || v.status}</span></div></div></a>`; }).join("")}</div>`;
}
function telaVisitas() {
  S.view = telaVisitas;
  S.ctx = S;
  shell("vis", `
  <div class="head"><div><h1>Visitas</h1><p>Medidas, fotos e esboços feitos na casa do cliente</p></div>
    <button class="btn" data-act="novaVisForm">＋ Nova visita</button></div>
  ${S.novaVis ? `<form class="card accent" id="fnovavis"><h2 class="sec">Nova visita</h2>
    <div class="grid g4">
      <label class="f span2"><span>Cliente *</span><input class="in" name="cliente" required placeholder="Nome do cliente"></label>
      <label class="f"><span>WhatsApp</span><input class="in" name="tel" inputmode="tel" placeholder="(84) 9...."></label>
      <label class="f"><span>Data</span><input class="in" type="date" name="data" value="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="f full"><span>O que o cliente quer</span><input class="in" name="titulo" placeholder="Ex: Armário de cozinha, parte de baixo"></label>
    </div>
    <div class="row end mt"><button type="button" class="btn ghost" data-act="cancelNovaVis">Cancelar</button><button class="btn" type="submit">Criar visita</button></div></form>` : ""}
  <div class="row" style="margin-bottom:14px">
    <input class="in search" data-b="buscaVis" placeholder="🔍  Buscar por cliente, endereço..." value="${esc(S.buscaVis)}">
    <div class="chips">${[["todas", "Todas"], ...Object.entries(STATUS_VISITA)].map(([k, l]) => `<button class="chip ${S.filtroVis === k ? "on" : ""}" data-act="filtroVis" data-v="${k}">${l}</button>`).join("")}</div>
  </div>
  <div id="listavis">${listaVisitasHtml()}</div>`);
  S.onChange = (p) => { if (p === "buscaVis") document.getElementById("listavis").innerHTML = listaVisitasHtml(); };
  const f = document.getElementById("fnovavis");
  if (f) {
    f.querySelector("input").focus();
    f.onsubmit = async (e) => {
      e.preventDefault();
      const d = new FormData(f); const b = f.querySelector("[type=submit]"); b.disabled = true;
      try {
        const v = await db.criarVisita({ cliente_nome: d.get("cliente").trim(), cliente_telefone: d.get("tel").trim(), data_visita: d.get("data") || null, titulo: d.get("titulo").trim() });
        S.visita = v; location.hash = `#/visita/${v.id}`;
      } catch (err) { toast(err.message, true); b.disabled = false; }
    };
  }
}

function telaVisita() {
  S.view = telaVisita;
  const v = S.visita;
  v.medidas = Array.isArray(v.medidas) ? v.medidas : [];
  v.fotos = Array.isArray(v.fotos) ? v.fotos : [];
  v.esbocos = Array.isArray(v.esbocos) ? v.esbocos : [];
  S.ctx = v;
  const mapa = v.endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.endereco)}` : "";
  const tel = (v.cliente_telefone || "").replace(/\D/g, "");
  shell("vis", `
  <a class="back" href="#/visitas">← Visitas</a>
  <div class="head"><div><h1>${esc(v.cliente_nome || "Visita")}</h1><p>${esc(v.titulo || "Visita")} · <span id="salvo" class="status-salvo">✓ Salvo</span></p></div>
    <div style="min-width:160px">${sel("Status", "status", STATUS_VISITA)}</div></div>

  <div class="card"><h2 class="sec">Esboços</h2>
    <div class="esbocos">${v.esbocos.map((e) => `<a class="esb" href="#/visita/${v.id}/esboco/${e.id}">
      <img src="${paraImagem(e.formas || [], 360)}" alt=""><span>${esc(e.nome || "Esboço")}</span><button class="x" data-act="rmEsboco" data-id="${e.id}" title="Excluir esboço">×</button></a>`).join("")}
      <a class="esb novo" href="#/visita/${v.id}/esboco/novo"><b>＋</b><span>Novo esboço</span></a></div>
  </div>

  <div class="card"><h2 class="sec">Fotos do local</h2>
    <div class="row" style="margin-bottom:12px">
      <label class="btn sm">📷 Tirar foto<input type="file" accept="image/*" capture="environment" hidden data-file="addFotoVis"></label>
      <label class="btn sec sm">🖼️ Galeria<input type="file" accept="image/*" multiple hidden data-file="addFotoVis"></label>
    </div>
    <div class="fotos" id="fotosvis">${fotosVisHtml()}</div>
  </div>

  <div class="card"><h2 class="sec">Medidas</h2>
    <div id="medidas">${v.medidas.map((m, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
      ${inp("Onde", `medidas.${i}.descricao`, { type: "text", ph: "Ex: Parede da pia" })}${inp("Medida", `medidas.${i}.valor`, { type: "text", ph: "Ex: 2,40 m" })}
      <button class="btn ghost" data-act="rmMedida" data-i="${i}">🗑️</button></div>`).join("")}</div>
    <button class="btn sec sm" data-act="addMedida">＋ Adicionar medida</button>
  </div>

  <div class="card"><h2 class="sec">Cliente e observações</h2><div class="grid g3">
    ${inp("Cliente", "cliente_nome", { type: "text" })}
    ${inp("WhatsApp", "cliente_telefone", { type: "tel" })}
    ${inp("Data da visita", "data_visita", { type: "date" })}
    ${inp("Endereço", "endereco", { type: "text", cls: "span2" })}
    ${inp("O que o cliente quer", "titulo", { type: "text" })}
    ${area("Observações", "observacoes", { cls: "full", rows: 4, ph: "Ex: Cliente quer puxador cava, cor Concrete. Tomada no meio da parede. Cano de água a 50 cm do chão." })}
  </div>
  <div class="row mt">${mapa ? `<a class="btn sec sm" href="${mapa}" target="_blank" rel="noopener">📍 Abrir no mapa</a>` : ""}
    ${tel ? `<a class="btn sec sm" href="https://wa.me/${tel.length <= 11 ? "55" + tel : tel}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}</div></div>

  <div class="row"><span class="sp"></span><button class="btn danger sm" data-act="excluirVisita">Excluir visita</button></div>`);
  S.onChange = (p) => {
    if (p === "cliente_nome") document.querySelector(".head h1").textContent = v.cliente_nome || "Visita";
    agendarSalvarVisita();
  };
}
function fotosVisHtml() {
  const f = S.visita.fotos || [];
  if (!f.length) return `<p class="muted" style="margin:0">Nenhuma foto ainda.</p>`;
  return f.map((u, i) => `<div class="foto grande"><a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt=""></a><button data-act="rmFotoVis" data-i="${i}">×</button></div>`).join("");
}

function abrirEsboco(eid) {
  const v = S.visita;
  v.esbocos = Array.isArray(v.esbocos) ? v.esbocos : [];
  if (eid === "novo") {
    const e = { id: uid(), nome: `Esboço ${v.esbocos.length + 1}`, formas: [] };
    v.esbocos.push(e);
    salvarVisitaAgora();
    history.replaceState(null, "", `#/visita/${v.id}/esboco/${e.id}`);
    eid = e.id;
  }
  const e = v.esbocos.find((x) => x.id === eid);
  if (!e) { location.hash = `#/visita/${v.id}`; return; }
  S.esboco = e;
  telaEsboco();
}
const ICONE = {
  voltar: '<path d="m15 18-6-6 6-6"/>',
  caneta: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  borracha: '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l9.6-9.6a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  texto: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  desfazer: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  refazer: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  zoomMais: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
  zoomMenos: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>',
  ajustar: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  regua: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  exportar: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  limpar: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="m9.5 9.5 5 5"/><path d="m14.5 9.5-5 5"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE[n]}</svg>`;

function telaEsboco() {
  S.view = null;
  S.ctx = S.esboco;
  const e = S.esboco;
  document.body.classList.add("modo-esboco");
  viewport(VP_TRAVADO); // no esboço os dedos desenham e dão zoom no papel, não na página
  const ferr = [["lapis", "caneta", "Caneta"], ["borracha", "borracha", "Borracha"], ["texto", "texto", "Texto"]];
  const cores = [["#222222", "Preto"], ["#8b4513", "Marrom"], ["#1f5fbf", "Azul"], ["#c0392b", "Vermelho"]];
  const traços = [[2, "Fino"], [4, "Médio"], [8, "Grosso"]];
  const btn = (act, icone, rotulo, extra = "") => `<button class="ib" data-act="${act}" title="${rotulo}" ${extra}>${ico(icone)}<small>${rotulo}</small></button>`;
  root.innerHTML = `<div class="esboco">
    <header class="ebar">
      <button class="ib voltar" data-act="concluirEsboco" title="Voltar para a visita">${ico("voltar")}<small>Visita</small></button>
      <input class="nome" data-b="nome" value="${esc(e.nome || "")}" aria-label="Nome do esboço">
      <div class="sep"></div>
      ${btn("desfazer", "desfazer", "Desfazer")}${btn("refazer", "refazer", "Refazer")}
      <div class="sep"></div>
      ${btn("zoomMenos", "zoomMenos", "Afastar")}
      <button class="ib zoomv" data-act="zoomAjustar" title="Ver o desenho inteiro"><b id="zoomtxt">100%</b><small>Ajustar</small></button>
      ${btn("zoomMais", "zoomMais", "Aproximar")}
      <div class="sep"></div>
      <button class="ib liga on" data-act="toggleEndireitar" id="btnEnd" title="Formas retas: endireita linhas, quadrados e círculos sozinho">${ico("regua")}<small>Formas retas</small></button>
      <span class="sp"></span>
      <span class="status-salvo" id="salvo">Salvo</span>
      <button class="sync" data-act="sincronizar"></button>
      ${btn("baixarEsboco", "exportar", "Exportar")}${btn("limparEsboco", "limpar", "Limpar")}
    </header>
    <div class="ecorpo">
      <nav class="erail" aria-label="Ferramentas">
        ${ferr.map(([k, i, l]) => `<button class="ib ${k === "lapis" ? "on" : ""}" data-act="ferramenta" data-v="${k}" title="${l}">${ico(i)}<small>${l}</small></button>`).join("")}
        <div class="sep h"></div>
        ${cores.map(([c, l], i) => `<button class="cor ${i === 0 ? "on" : ""}" data-act="corEsboco" data-v="${c}" style="--c:${c}" title="${l}"></button>`).join("")}
        <div class="sep h"></div>
        <div class="grp" id="grpTraco">${traços.map(([w, l]) => `<button class="traco ${w === 4 ? "on" : ""}" data-act="espessura" data-v="${w}" title="Traço ${l.toLowerCase()}"><i style="height:${w === 2 ? 2 : w === 4 ? 4 : 7}px"></i></button>`).join("")}</div>
        <div class="grp" id="grpBorracha" hidden>${[[7, "Pequena"], [14, "Média"], [30, "Grande"]].map(([r, l]) => `<button class="tamb ${r === 14 ? "on" : ""}" data-act="tamBorracha" data-v="${r}" title="Borracha ${l.toLowerCase()}"><i style="width:${r === 7 ? 8 : r === 14 ? 15 : 26}px;height:${r === 7 ? 8 : r === 14 ? 15 : 26}px"></i><small>${l}</small></button>`).join("")}</div>
      </nav>
      <div class="ecanvas"><canvas id="quadro"></canvas></div>
    </div>
  </div>`;
  pintarSync();
  S.onChange = () => agendarSalvarVisita();
  S.quadro = new Quadro(document.getElementById("quadro"), e.formas || [], {
    aoMudar: (formas) => { e.formas = formas; agendarSalvarVisita(2500); },
    pedirTexto,
  });
  S.quadro.aoZoom = (z) => { const el = document.getElementById("zoomtxt"); if (el) el.textContent = `${Math.round(z * 100)}%`; };
  S.quadro.redesenhar();
}

// ---------------- projetos (IA lê o projeto do arquiteto) ----------------
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/";
let pdfjsLib = null;
async function carregarPdfJs() {
  if (pdfjsLib) return pdfjsLib;
  pdfjsLib = await import(PDFJS + "pdf.min.mjs");
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  return pdfjsLib;
}
const LADO_IA = 2200, LADO_MINI = 360;
function canvasParaImagens(c) {
  const mini = document.createElement("canvas");
  const k = Math.min(1, LADO_MINI / Math.max(c.width, c.height));
  mini.width = Math.round(c.width * k); mini.height = Math.round(c.height * k);
  mini.getContext("2d").drawImage(c, 0, 0, mini.width, mini.height);
  return { img: c.toDataURL("image/jpeg", 0.82), mini: mini.toDataURL("image/jpeg", 0.75) };
}
async function lerArquivosProjeto(files, aoAvancar) {
  const paginas = [];
  for (const f of files) {
    if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
      const lib = await carregarPdfJs();
      const tarefa = lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) });
      const pdf = await tarefa.promise;
      for (let i = 1; i <= pdf.numPages; i++) {
        aoAvancar?.(`Lendo ${f.name}: página ${i} de ${pdf.numPages}`);
        const pg = await pdf.getPage(i);
        const v1 = pg.getViewport({ scale: 1 });
        const vp = pg.getViewport({ scale: LADO_IA / Math.max(v1.width, v1.height) });
        const c = document.createElement("canvas");
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: ctx, viewport: vp }).promise;
        paginas.push({ ...canvasParaImagens(c), origem: `${f.name} p.${i}` });
        pg.cleanup();
      }
      try { await (tarefa.destroy ? tarefa.destroy() : pdf.destroy?.()); } catch {}
    } else if (f.type.startsWith("image/")) {
      aoAvancar?.(`Lendo ${f.name}`);
      const img = await lerImagem(f, LADO_IA);
      const el = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = img; });
      const c = document.createElement("canvas"); c.width = el.width; c.height = el.height;
      c.getContext("2d").drawImage(el, 0, 0);
      paginas.push({ img, mini: canvasParaImagens(c).mini, origem: f.name });
    }
  }
  return paginas.map((p, i) => ({ ...p, n: i + 1, sel: true }));
}
async function paraDataUrl(src) {
  if (String(src).startsWith("data:")) return src;
  const blob = await (await fetch(src)).blob();
  return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
}

const CONF = { alta: "Alta", media: "Média", baixa: "Baixa" };
const FONTE = { detalhamento: "detalhamento", planta: "planta baixa", vista: "vista", corte: "corte", perspectiva: "perspectiva/render", memorial: "memorial" };

function listasParaIA(pr) {
  return {
    chapas: pr.chapas.map(({ id, nome, tipo }) => ({ id, nome, tipo })),
    puxadores: pr.puxadores.map(({ id, nome, modo }) => ({ id, nome: `${nome} (${modo === "metro" ? "por metro" : "por unidade"})` })),
    corredicas: [...new Set(pr.corredicas.map((c) => c.tipo))].map((t) => ({ id: t, nome: TIPOS_CORREDICA[t] || t })),
    pistoes: pr.pistoes.map((x) => ({ id: x.id, nome: nomePistao(x) })),
    kits: pr.kits.map(({ id, nome }) => ({ id, nome })),
    ledFitas: pr.ledFitas.map((x) => ({ id: x.id, nome: nomeLed(x) })),
  };
}
async function licoesAtivas() {
  try { return (await db.listarLicoes()).filter((l) => l.ativo !== false && String(l.texto || "").trim()).slice(0, 60).map((l) => l.texto.trim()); }
  catch { return []; }
}

// Lê o projeto em partes (2 páginas por vez, 2 ao mesmo tempo) e junta o que se repete
async function analisarProjeto(info, paginas, aoAvancar) {
  const pr = S.precos, listas = listasParaIA(pr), licoes = await licoesAtivas();
  const sel = paginas.filter((p) => p.sel !== false);
  if (!sel.length) throw new Error("Marque pelo menos uma página.");
  const grupos = [];
  for (let i = 0; i < sel.length; i += 2) grupos.push(sel.slice(i, i + 2));
  const itens = [], fora = [], notas = [], falhas = [];
  let ia = "", feitos = 0, prox = 0;
  aoAvancar(`Analisando páginas... 0 de ${grupos.length} partes`);
  const trabalhar = async () => {
    while (prox < grupos.length) {
      const g = grupos[prox++];
      const nums = g.map((p) => p.n);
      let ok = false;
      for (let t = 0; t < 2 && !ok; t++) {
        try {
          const imagens = [];
          for (const p of g) imagens.push(await paraDataUrl(p.img));
          const r = await db.ia({
            modo: "extrair", imagens, numerosPaginas: nums, paginaInicial: nums[0], paginaFinal: nums.at(-1), totalPaginas: paginas.length,
            titulo: info.titulo, arquiteto: info.arquiteto, observacao: info.observacao, licoes, ...listas,
          });
          ia = r.ia || ia;
          (r.itens || []).forEach((x) => itens.push({ ...x, _tmp: uid(), paginas: (x.paginas || []).filter((n) => nums.includes(n)).length ? x.paginas : nums }));
          (r.foraMarcenaria || []).forEach((x) => fora.push({ ...x, pagina: x.pagina || nums[0] }));
          if (r.observacoes) notas.push(`Pág. ${nums.join(", ")}: ${r.observacoes}`);
          ok = true;
        } catch (e) { if (t === 1) falhas.push(`pág. ${nums.join(", ")} (${e.message})`); }
      }
      feitos++;
      aoAvancar(`Analisando páginas... ${feitos} de ${grupos.length} partes · ${itens.length} móveis achados`);
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);
  if (!itens.length && falhas.length === grupos.length) throw new Error("A IA não conseguiu ler o projeto: " + falhas[0]);

  let resumo = notas.join("\n"), duvidas = [];
  if (grupos.length > 1 && itens.length > 1) {
    aoAvancar("Juntando o que aparece em mais de uma página...");
    try {
      const curto = itens.map((x) => ({ id: x._tmp, ambiente: x.ambiente, nome: x.nome, tipo: x.tipo, largura: x.largura, altura: x.altura, profundidade: x.profundidade, quantidade: x.quantidade,
        portasGiro: x.portasGiro, portasBasculante: x.portasBasculante, portasCorrer: x.portasCorrer, gavetas: x.gavetas, paginas: x.paginas, fonte: x.fonte, confianca: x.confianca }));
      const r = await db.ia({ modo: "consolidar", itens: curto, titulo: info.titulo, arquiteto: info.arquiteto, licoes });
      const porId = Object.fromEntries(itens.map((x) => [x._tmp, x]));
      const ordemConf = { alta: 3, media: 2, baixa: 1 };
      const sair = new Set();
      for (const g of r.grupos || []) {
        const k = porId[g.manter]; if (!k) continue;
        for (const id of g.juntar || []) {
          const o = porId[id]; if (!o || id === g.manter) continue;
          k.paginas = [...new Set([...(k.paginas || []), ...(o.paginas || [])])].sort((a, b) => a - b);
          if ((ordemConf[o.confianca] || 0) > (ordemConf[k.confianca] || 0)) k.confianca = o.confianca;
          sair.add(id);
        }
      }
      for (const x of r.remover || []) { const o = porId[x.id]; if (o) { fora.push({ descricao: `${o.nome} (${o.ambiente})`, motivo: x.motivo || "IA tirou da lista", pagina: (o.paginas || [])[0] }); sair.add(x.id); } }
      for (let i = itens.length - 1; i >= 0; i--) if (sair.has(itens[i]._tmp)) itens.splice(i, 1);
      if (r.resumo) resumo = r.resumo;
      duvidas = r.duvidas || [];
    } catch (e) { console.warn("consolidar", e); }
  }
  if (!duvidas.length) duvidas = itens.filter((x) => x.confianca === "baixa" && x.observacao).map((x) => `${x.nome}: ${x.observacao}`);
  if (falhas.length) duvidas.unshift("Não consegui ler: " + falhas.join("; ") + ". Use “Analisar de novo” ou adicione os móveis à mão.");
  const pecas = itens.map((x) => {
    const p = sanitizarPecaIA(x, pr, []);
    delete p._tmp;
    return { ...p, paginas: x.paginas || [], fonte: x.fonte || "", confianca: x.confianca || "media", observacao: x.observacao || "", materialProjeto: x.materialProjeto || "", origem: "ia", doProjeto: true };
  });
  return { itens: aplicarConjuntos(pecas), fora, resumo, duvidas, ia };
}

// ---------- correções → memória da IA ----------
const CAMPOS_DIF = [
  ["ambiente", "ambiente"], ["nome", "nome"], ["tipo", "tipo", (v) => TIPOS_MOVEL[v] || v], ["estrutura", "tipo de estrutura", (v) => ESTRUTURAS[v] || v],
  ["quantidade", "quantidade"], ["largura", "largura (cm)"], ["altura", "altura (cm)"], ["profundidade", "profundidade (cm)"],
  ["chapaId", "chapa", (v, pr) => pr.chapas.find((c) => c.id === v)?.nome || v], ["temFundo", "fundo", (v) => (v ? "sim" : "não")],
  ["prateleiras", "prateleiras"], ["divisorias", "divisórias"], ["portasGiro", "portas de giro"], ["portasBasculante", "portas basculantes"],
  ["portasCorrer", "portas de correr"], ["portasVidro", "portas de vidro"], ["portasEspelho", "portas com espelho"],
  ["dobradicaAltura", "dobradiça", (v) => ALTURAS_DOBRADICA[v] || v], ["dobradicaModelo", "modelo da dobradiça", (v) => MODELOS_DOBRADICA[v] || v],
  ["gavetas.normal", "gavetas"], ["gavetas.gavetao", "gavetões"], ["gavetas.sapateira", "gavetas sapateira"], ["gavetas.com_divisorias", "gavetas com divisórias"],
  ["corredicaTipo", "corrediça", (v) => TIPOS_CORREDICA[v] || v], ["puxadorId", "puxador", (v, pr) => (v ? pr.puxadores.find((x) => x.id === v)?.nome || v : "sem puxador")],
  ["puxadorOrientacao", "orientação do puxador"], ["acabamento", "acabamento", (v) => ACABAMENTOS[v] || v],
  ["ledFitaId", "LED", (v, pr) => (v ? nomeLed(pr.ledFitas.find((x) => x.id === v) || { nome: v }) : "sem LED")], ["ledMetros", "metros de LED"],
  ["metalonDescricao", "metalon"],
];
function difItem(a, b, pr = S.precos) {
  const m = [];
  for (const [k, rot, f] of CAMPOS_DIF) {
    const va = get(a, k) ?? "", vb = get(b, k) ?? "";
    if (String(va) === String(vb)) continue;
    m.push({ campo: rot, antes: f ? f(va, pr) : va, depois: f ? f(vb, pr) : vb });
  }
  return m;
}
const resumoItem = (x) => ({ ambiente: x.ambiente, nome: x.nome || TIPOS_MOVEL[x.tipo], tipo: TIPOS_MOVEL[x.tipo] || x.tipo, medidas: `${num(x.largura)} × ${num(x.altura)} × ${num(x.profundidade)} cm`, fonte: x.fonte, confianca: x.confianca, paginas: x.paginas });
function registrarCorrecao(proj, tipo, item, extra = {}) {
  proj.correcoes = proj.correcoes || [];
  const i = proj.correcoes.findIndex((c) => !c.aprendido && c.itemId === item.id && (c.tipo === tipo || (tipo === "alterado" && c.tipo === "adicionado")));
  if (tipo === "alterado") {
    const orig = (proj.original || []).find((o) => o.id === item.id);
    if (!orig) { // item que você adicionou: atualiza o registro de "faltou"
      if (i >= 0) proj.correcoes[i] = { ...proj.correcoes[i], item: resumoItem(item), motivo: item.motivoIA || proj.correcoes[i].motivo, em: new Date().toISOString() };
      return;
    }
    const mud = difItem(orig, item);
    if (!mud.length) { if (i >= 0) proj.correcoes.splice(i, 1); return; }
    const c = { tipo, itemId: item.id, item: resumoItem(orig), mudancas: mud, motivo: item.motivoIA || "", em: new Date().toISOString(), aprendido: false };
    if (i >= 0) proj.correcoes[i] = c; else proj.correcoes.push(c);
    return;
  }
  const c = { tipo, itemId: item.id, item: resumoItem(item), motivo: extra.motivo || item.motivoIA || "", em: new Date().toISOString(), aprendido: false };
  if (i >= 0) proj.correcoes[i] = c; else proj.correcoes.push(c);
}
function textoCorrecao(c) {
  const it = c.item || {};
  const nome = `${it.nome || "móvel"}${it.ambiente ? ` (${it.ambiente})` : ""}`;
  const mot = c.motivo ? ` Motivo: ${c.motivo}.` : "";
  if (c.tipo === "removido") return `Não orçar "${nome}" que a IA leu como marcenaria (${it.tipo}, ${it.medidas}).${mot}`;
  if (c.tipo === "adicionado") return `A IA deixou passar "${nome}" (${it.tipo}, ${it.medidas}) — procurar sempre esse tipo de móvel.${mot}`;
  if (c.tipo === "juntado") return `Partes que a IA separou e são UM móvel só: ${(c.partes || []).join(" + ")} → "${c.nome}" (${it.ambiente || ""}). Registrar como o mesmo conjunto.`;
  if (c.tipo === "alterado") return `Em "${nome}" a leitura foi corrigida: ${(c.mudancas || []).map((m) => `${m.campo} ${m.antes} → ${m.depois}`).join("; ")}.${mot}`;
  return "";
}
const pendentesAprender = (proj) => (proj?.correcoes || []).filter((c) => !c.aprendido);
let ensinarT = null;
function agendarEnsinar() {
  clearTimeout(ensinarT);
  ensinarT = setTimeout(() => ensinarIA(true), 25000);
}
async function ensinarIA(silencioso = false) {
  clearTimeout(ensinarT);
  const proj = S.proj;
  const pend = pendentesAprender(proj);
  if (!proj || !pend.length) return 0;
  let textos = [];
  if (!db.DEMO && db.online()) {
    try {
      const r = await db.ia({ modo: "aprender", correcoes: pend.map(({ tipo, item, mudancas, motivo }) => ({ tipo, item, mudancas, motivo })), licoes: await licoesAtivas(), titulo: proj.titulo, arquiteto: proj.arquiteto });
      textos = (r.licoes || []).map((t) => String(t).trim()).filter(Boolean);
    } catch (e) { console.warn("aprender", e); }
  }
  if (!textos.length) textos = pend.map(textoCorrecao).filter(Boolean);
  for (const t of textos) await db.criarLicao({ texto: t, origem: "correcao", projeto_id: proj.id });
  pend.forEach((c) => { c.aprendido = true; });
  await db.salvarProjeto(proj);
  const n = textos.length;
  if (S.proj === proj && S.view === telaProjeto) rerender();
  toast(n ? `🧠 A IA guardou ${n} lição(ões) na memória` : "Nada novo para aprender");
  return n;
}

// ---------- ligação projeto ↔ orçamento ----------
function itemParaPeca(x) { const p = clone(x); p.doProjeto = true; return p; }
async function orcDoProjeto(proj) {
  if (!proj.orcamento_id) return null;
  if (S.projOrc?.id === proj.orcamento_id) return S.projOrc;
  S.projOrc = await db.obterOrcamento(proj.orcamento_id);
  return S.projOrc;
}
function novoOrcCampos(proj) {
  const pdf = S.precos.pdf;
  return {
    titulo: proj.titulo, cliente_nome: proj.cliente_nome || "", cliente_telefone: proj.cliente_telefone || "",
    margem_percent: (S.precos.multiplicador - 1) * 100,
    custos: { frete: 0, extras: [], maoDeObraDias: 0, maoDeObraValor: 0 },
    condicoes: { multiplicador: S.precos.multiplicador, modoPdf: pdf.modoPdf || "ambiente", entradaModo: "percentual", entradaPercent: pdf.entradaPercent, entradaValor: 0, prazoDias: pdf.prazoDias, prazoTexto: "", validadeDias: pdf.validadeDias, parcelas: pdf.parcelas, observacoes: [...pdf.observacoes], mostrarDetalhes: false, mostrarFotos: false, valorAmbiente: {}, projetoId: proj.id },
  };
}
// Toda mudança no que a IA viu vai direto para o orçamento
async function atualizarOrcDoProjeto(proj) {
  let o = await orcDoProjeto(proj);
  if (!o) {
    o = await db.criarOrcamento(novoOrcCampos(proj));
    proj.orcamento_id = o.id; S.projOrc = o;
  }
  o.pecas = [...proj.itens.filter((x) => !x.excluido).map(itemParaPeca), ...(o.pecas || []).filter((p) => !p.doProjeto)];
  o.condicoes = o.condicoes || {}; o.condicoes.projetoId = proj.id;
  const r = calcularDoOrcamento(o, precosDoOrc(o));
  o.valor_final = Math.round(r.precoFinal * 100) / 100;
  await db.salvarOrcamento(o);
  await db.salvarProjeto(proj);
  return o;
}
// O que foi mudado direto no orçamento volta para o projeto
function puxarDoOrc(proj, o) {
  if (!o) return false;
  let mudou = false;
  const porId = Object.fromEntries((o.pecas || []).filter((p) => p.doProjeto).map((p) => [p.id, p]));
  for (const it of proj.itens) {
    if (it.excluido) continue;
    const p = porId[it.id];
    if (!p) { it.excluido = true; registrarCorrecao(proj, "removido", it, { motivo: "tirado no orçamento" }); mudou = true; continue; }
    const meta = { paginas: it.paginas, fonte: it.fonte, confianca: it.confianca, observacao: it.observacao, materialProjeto: it.materialProjeto, origem: it.origem, motivoIA: it.motivoIA };
    if (difItem(it, p).length) { Object.assign(it, clone(p), meta); registrarCorrecao(proj, "alterado", it); mudou = true; }
  }
  return mudou;
}

// ---------- telas ----------
async function abrirProjetos() {
  S.projs = await db.listarProjetos();
  telaProjetos();
}
function telaProjetos() {
  S.view = telaProjetos; S.ctx = S;
  const lista = S.projs || [];
  shell("proj", `
  <div class="head"><div><h1>Projetos</h1><p>Importe o projeto do arquiteto: a IA acha a marcenaria e monta o pré-orçamento</p></div>
    <div class="row"><a class="btn sec" href="#/memoria">🧠 Memória da IA</a><a class="btn" href="#/projetos/novo">＋ Importar projeto</a></div></div>
  ${navigator.onLine === false ? `<div class="aviso">Sem internet: dá para ver os projetos já analisados, mas importar e analisar precisa de conexão. Os orçamentos continuam funcionando offline.</div>` : ""}
  ${lista.length ? `<div class="olist">${lista.map((p) => { const ativos = (p.itens || []).filter((x) => !x.excluido); const mini = (p.paginas || [])[0]?.mini; return `<a class="oitem" href="#/projeto/${p.id}">
    <div class="num vis">${mini ? `<img src="${esc(mini)}" alt="">` : "🏗️"}</div>
    <div style="flex:1;min-width:0"><div class="t">${esc(p.titulo || "Projeto")}</div>
    <div class="s">${esc(p.cliente_nome || "Sem cliente")}${p.arquiteto ? ` · arq. ${esc(p.arquiteto)}` : ""} · ${(p.paginas || []).length} pág. · ${ativos.length} móvel(is) · ${dataBR(p.atualizado_em)}</div></div>
    <div class="v">${pendentesAprender(p).length ? `<span class="badge enviado">${pendentesAprender(p).length} correção(ões)</span>` : `<span class="badge aprovado">${p.status === "conferido" ? "Conferido" : "Analisado"}</span>`}</div></a>`; }).join("")}</div>`
    : `<div class="empty"><div class="ic">🏗️</div><b>Nenhum projeto</b>Clique em “Importar projeto” e mande o PDF ou as imagens do projeto do arquiteto.</div>`}`);
  S.onChange = null;
}

function abrirImportar() {
  if (!S.imp) S.imp = { titulo: "", cliente_nome: "", cliente_telefone: "", arquiteto: "", observacao: "", paginas: [], lendo: "", analisando: "" };
  telaImportar();
}
function telaImportar() {
  S.view = telaImportar; S.ctx = S.imp;
  const im = S.imp, ocupado = !!(im.lendo || im.analisando);
  const nsel = im.paginas.filter((p) => p.sel).length;
  shell("proj", `
  <a class="back" href="#/projetos">← Projetos</a>
  <div class="head"><div><h1>Importar projeto</h1><p>PDF ou imagens. Com ou sem detalhamento de marcenaria.</p></div></div>
  <div class="card accent"><div class="grid g4">
    ${inp("Nome do projeto *", "titulo", { type: "text", cls: "span2", ph: "Ex: Apartamento 1202 — Ponta Negra" })}
    ${inp("Cliente", "cliente_nome", { type: "text" })}${inp("WhatsApp do cliente", "cliente_telefone", { type: "tel" })}
    ${inp("Arquiteto(a)", "arquiteto", { type: "text", cls: "span2" })}
    ${inp("Recado para a IA (opcional)", "observacao", { type: "text", cls: "span2", ph: "Ex: só orçar cozinha e suítes; MDF branco TX" })}
  </div>
  <div class="row mt"><label class="btn sec ${ocupado ? "dis" : ""}">📄 Escolher PDF ou imagens<input type="file" accept="application/pdf,image/*" multiple hidden data-file="lerProjeto" ${ocupado ? "disabled" : ""}></label>
    ${im.paginas.length ? `<span class="muted">${im.paginas.length} página(s) · ${nsel} marcada(s) para a IA ler</span><span class="sp"></span>
    <button class="btn ghost sm" data-act="selPaginas" data-v="1">Marcar todas</button><button class="btn ghost sm" data-act="selPaginas" data-v="0">Desmarcar todas</button>` : ""}</div>
  ${im.lendo ? `<p class="mt"><span class="spin"></span> ${esc(im.lendo)}</p>` : ""}
  </div>
  ${im.paginas.length ? `<div class="card passo"><h2 class="sec">Passo 2 · Quais páginas a IA vai analisar?</h2><p style="margin-top:0"><b>Desmarque</b> as páginas de apresentação: capa, dados do arquiteto e do cliente, fachadas e fotos sem móveis. <b>Deixe</b> as plantas baixas (têm medidas que ajudam) e todo o detalhamento de marcenaria.</p>
    <div class="pgrid">${im.paginas.map((p, i) => `<label class="pg ${p.sel ? "on" : ""}"><input type="checkbox" data-act="selPagina" data-i="${i}" ${p.sel ? "checked" : ""}><img src="${p.mini}" alt=""><span>Pág. ${p.n}</span></label>`).join("")}</div></div>` : ""}
  <div class="savebar">${im.analisando ? `<span><span class="spin"></span> ${esc(im.analisando)}</span>` : `<span class="muted">${navigator.onLine === false ? "Sem internet: a análise precisa de conexão." : "A IA lê 2 páginas por vez. Projetos grandes levam alguns minutos."}</span>`}
    <button class="btn lg" data-act="analisarProjeto" ${ocupado || !nsel ? "disabled" : ""}>✨ Analisar com IA</button></div>`);
  S.onChange = null;
}

async function abrirProjeto(id, aba) {
  if (!S.proj || S.proj.id !== id) {
    const p = await db.obterProjeto(id);
    if (!p) { toast("Projeto não encontrado.", true); location.hash = "#/projetos"; return; }
    S.proj = p; S.projAba = "visto";
  }
  S.projOrc = null;
  if (aba) S.projAba = aba;
  const o = await orcDoProjeto(S.proj);
  if (puxarDoOrc(S.proj, o)) { await db.salvarProjeto(S.proj); agendarEnsinar(); }
  telaProjeto();
}
function calcDoProjeto() {
  const o = S.projOrc || { pecas: S.proj.itens.filter((x) => !x.excluido), custos: {}, condicoes: { multiplicador: S.precos.multiplicador } };
  return { o, r: calcularDoOrcamento(o, precosDoOrc(o)) };
}
function linhaFicha(x, pr) {
  const t = [];
  const L = num(x.largura), A = num(x.altura), P = num(x.profundidade);
  t.push(`<b>${L} × ${A}${x.estrutura === "caixaria" ? ` × ${P}` : ""} cm</b>${x.quantidade > 1 ? ` · ${x.quantidade} un.` : ""}`);
  const ch = pr.chapas.find((c) => c.id === x.chapaId); if (ch && x.estrutura !== "so_metalon") t.push(esc(ch.nome));
  if (x.materialProjeto) t.push(`no projeto: ${esc(x.materialProjeto)}`);
  if (x.estrutura === "caixaria") {
    const portas = [];
    if (+x.portasGiro) portas.push(`${x.portasGiro} de giro`);
    if (+x.portasBasculante) portas.push(`${x.portasBasculante} basculante`);
    if (+x.portasCorrer) portas.push(`${x.portasCorrer} de correr`);
    if (portas.length) t.push(`Portas: ${portas.join(", ")}${+x.portasVidro ? ` (${x.portasVidro} vidro)` : ""}${+x.portasEspelho ? ` (${x.portasEspelho} espelho)` : ""}`);
    const g = totalGavetas(x); if (g) t.push(`${g} gaveta(s)`);
    t.push(`${+x.prateleiras || 0} prateleira(s)`); if (+x.divisorias) t.push(`${x.divisorias} divisória(s)`);
    if (+x.portasGiro || +x.portasBasculante) t.push(`Dobradiça ${(ALTURAS_DOBRADICA[x.dobradicaAltura] || "").toLowerCase()} ${(MODELOS_DOBRADICA[x.dobradicaModelo] || "").toLowerCase()}`);
    if (g) t.push(`Corrediça ${(TIPOS_CORREDICA[x.corredicaTipo] || "").toLowerCase()}`);
    const pux = pr.puxadores.find((p) => p.id === x.puxadorId);
    if (totalPortas(x) + g) t.push(pux ? `${/^puxador/i.test(pux.nome) ? "" : "Puxador "}${esc(/^puxador/i.test(pux.nome) ? pux.nome : pux.nome.toLowerCase())}${pux.modo === "metro" ? ` ${x.puxadorOrientacao}` : ""}` : "Sem puxador");
  }
  if (x.ledFitaId && +x.ledMetros) t.push(`LED ${num(x.ledMetros)} m`);
  if (x.temMetalon || x.metalonDescricao) t.push(`Metalon${x.metalonDescricao ? ": " + esc(x.metalonDescricao) : ""}`);
  if (x.acabamento && x.acabamento !== "nenhum") t.push(ACABAMENTOS[x.acabamento]);
  return t.join(" · ");
}
// Agrupa itens marcados como "um móvel só" (mesmo juntoId), mantendo a ordem
function blocosJuntos(lista) {
  const out = [], porId = {};
  for (const x of lista) {
    if (x.juntoId && porId[x.juntoId]) { porId[x.juntoId].push(x); continue; }
    const b = [x]; if (x.juntoId) porId[x.juntoId] = b; out.push(b);
  }
  return out;
}
function barraJuntar() {
  const n = S.selJuntar?.size || 0;
  if (n < 1) return `<p class="muted" style="font-size:13px;margin:-4px 0 14px">Dica: a IA separou partes de um mesmo móvel (ex.: armário e tampo)? Marque a caixinha de cada parte e junte como um móvel só. No PDF ele sai com um nome e um valor.</p>`;
  return `<div class="barjunta"><span><b>${n}</b> marcado(s)</span><span class="sp"></span><button class="btn ghost sm" data-act="limparJuntar">Limpar</button><button class="btn sm" data-act="juntarSel" ${n < 2 ? "disabled" : ""}>🔗 Juntar como um móvel só</button></div>`;
}
function porAmbiente(lista) {
  const g = new Map();
  lista.forEach((x) => { const k = String(x.ambiente || "Sem ambiente").trim(); if (!g.has(k)) g.set(k, []); g.get(k).push(x); });
  return [...g.entries()];
}
function telaProjeto() {
  S.view = telaProjeto; S.ctx = S.proj;
  const proj = S.proj, pr = S.precos, aba = S.projAba || "visto";
  const ativos = proj.itens.filter((x) => !x.excluido), tirados = proj.itens.filter((x) => x.excluido);
  const { o, r } = calcDoProjeto();
  const precoDe = Object.fromEntries((r.pecas || []).map((p, i) => [p.id, r.precoPorPeca[i]]));
  const pend = pendentesAprender(proj);
  const chips = (x) => (x.paginas || []).map((n) => `<button class="chip pgchip" data-act="verPagina" data-n="${n}">pág. ${n}</button>`).join("");

  const abaVisto = `
  ${proj.resumo ? `<div class="card"><h2 class="sec">O que a IA viu no projeto</h2><p style="margin:0;white-space:pre-line">${esc(proj.resumo)}</p>${proj.ia ? `<p class="muted" style="margin:8px 0 0">Lido por ${esc(proj.ia)}</p>` : ""}</div>` : ""}
  ${(proj.duvidas || []).length ? `<div class="aviso"><b>Confira:</b><ul>${proj.duvidas.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>` : ""}
  ${pend.length ? `<div class="card aprender"><div class="row"><span>🧠 <b>${pend.length} correção(ões)</b> ainda não ensinada(s) à IA. Ela guarda sozinha em alguns segundos, ou:</span><span class="sp"></span><button class="btn sm" data-act="ensinarIA">Ensinar agora</button></div></div>` : ""}
  <div class="row" style="margin:4px 0 12px"><h2 class="sec" style="margin:0">Móveis de marcenaria (${ativos.length})</h2><span class="sp"></span>
    <a class="btn sec sm" href="#/projeto/${proj.id}/item/novo">＋ Móvel que a IA não viu</a></div>
  ${ativos.length ? porAmbiente(ativos).map(([amb, lista]) => `<div class="card ambcard"><h3 class="amb">${esc(amb)}</h3>
    ${blocosJuntos(lista).map((bl) => { const card = (x) => `<div class="proji ${S.selJuntar?.has(x.id) ? "sel" : ""}">
      <label class="selj" title="Marcar para juntar"><input type="checkbox" data-act="selJuntar" data-id="${x.id}" ${S.selJuntar?.has(x.id) ? "checked" : ""}></label>
      <div class="pinfo"><div class="row" style="gap:8px;flex-wrap:wrap"><b>${esc(x.nome || TIPOS_MOVEL[x.tipo] || "Móvel")}</b>
        <span class="conf ${x.confianca || "media"}">${x.origem === "manual" ? "Você adicionou" : "Confiança " + (CONF[x.confianca] || "média").toLowerCase()}</span>
        ${x.fonte ? `<span class="muted" style="font-size:12px">de ${FONTE[x.fonte] || x.fonte}</span>` : ""}${chips(x)}</div>
        <div class="ficha">${linhaFicha(x, pr)}</div>
        ${x.observacao ? `<div class="obsia">IA: ${esc(x.observacao)}</div>` : ""}</div>
      <div class="pacoes"><div class="preco">${moeda(precoDe[x.id] || 0)}</div>
        <a class="btn sec sm" href="#/projeto/${proj.id}/item/${x.id}">Editar</a><button class="btn ghost sm" data-act="tirarItem" data-id="${x.id}" title="Não é marcenaria / não orçar">Tirar</button></div>
    </div>`; return bl.length > 1 ? `<div class="junto"><div class="jcab">🔗 <b>${esc(bl[0].juntoNome || "Um móvel só")}</b> <span class="muted">· um móvel só no PDF · ${moeda(bl.reduce((s, x) => s + (precoDe[x.id] || 0), 0))}</span><span class="sp"></span><button class="btn ghost sm" data-act="renomearJunto" data-j="${bl[0].juntoId}">✏️ Nome</button><button class="btn ghost sm" data-act="separarJunto" data-j="${bl[0].juntoId}">Separar</button></div>${bl.map(card).join("")}</div>` : card(bl[0]); }).join("")}</div>`).join("") + barraJuntar() : `<div class="empty"><div class="ic">🪵</div><b>Nenhum móvel na lista</b>Adicione os móveis que a IA não viu.</div>`}
  ${tirados.length ? `<details class="card"><summary><b>Tirados do orçamento (${tirados.length})</b></summary>
    ${tirados.map((x) => `<div class="proji off"><div class="pinfo"><b>${esc(x.nome)}</b> <span class="muted">${esc(x.ambiente || "")}</span><div class="ficha">${linhaFicha(x, pr)}</div></div>
      <div class="pacoes"><button class="btn sec sm" data-act="voltarItem" data-id="${x.id}">Voltar para o orçamento</button></div></div>`).join("")}</details>` : ""}`;

  const lev = r.quantidades || {};
  const abaOrc = `
  <div class="card accent"><div class="row"><div><h2 class="sec" style="margin:0">Pré-orçamento</h2><p class="muted" style="margin:4px 0 0">Muda sozinho quando você corrige a aba “O que a IA viu”. Preços da sua Tabela de Materiais.</p></div><span class="sp"></span>
    <div class="total">${moeda(r.precoFinal)}</div></div>
    <div class="chips mt">${[2, 2.5, 3, 3.5].map((m) => `<button class="chip ${+(o.condicoes?.multiplicador) === m ? "on" : ""}" data-act="multProjeto" data-v="${m}">×${String(m).replace(".", ",")}</button>`).join("")}<span class="muted" style="align-self:center">multiplicador</span></div>
  </div>
  ${r.avisos?.length ? `<div class="aviso"><b>Preços faltando na tabela:</b><ul>${r.avisos.slice(0, 8).map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  <div class="row" style="margin:4px 0 12px"><span class="muted">Toque no valor de um móvel para mudar só ele. Apague o valor para voltar ao cálculo.</span><span class="sp"></span><a class="btn sec sm" href="#/projeto/${proj.id}/item/novo">＋ Adicionar móvel</a></div>
  ${(r.grupos || []).map((g) => `<div class="card"><div class="row"><h3 class="amb" style="margin:0">${esc(g.nome || "Sem ambiente")}</h3><span class="sp"></span><b>${moeda(g.valor)}</b></div>
    <table class="t mt"><tr><th>Móvel</th><th>Medidas</th><th class="r">Valor</th></tr>
    ${g.itens.map((i) => { const p = r.pecas[i]; return `<tr><td>${esc(nomeItem(p))}${p.doProjeto ? "" : ' <span class="muted">(do orçamento)</span>'}<div class="muted" style="font-size:12px">${esc(descricaoTecnica(p, precosDoOrc(o)))}</div></td><td>${num(p.largura)} × ${num(p.altura)}${p.estrutura === "caixaria" ? ` × ${num(p.profundidade)}` : ""}</td><td class="r">${p.doProjeto ? `<div class="valedit${+p.precoManual > 0 ? " manual" : ""}"><span>R$</span><input inputmode="decimal" data-valor-item="${p.id}" value="${moeda(r.precoPorPeca[i]).replace(/^R\$\s*/, "")}"></div>${+p.precoManual > 0 ? `<button class="lnk" data-act="valorAuto" data-id="${p.id}">↺ voltar ao cálculo</button>` : ""}` : moeda(r.precoPorPeca[i])}</td></tr>`; }).join("")}</table></div>`).join("")}
  <div class="card"><h2 class="sec">Material e ferragens de todo o projeto</h2>
    <table class="t">
    ${(r.chapas || []).map((c) => `<tr><td>${esc(c.nome)}</td><td class="r">${c.qtd} chapa(s)</td><td class="r">${moeda(c.custo)}</td></tr>`).join("")}
    ${lev.fita ? `<tr><td>Fita de borda</td><td class="r">${num(Math.round(lev.fita))} m</td><td></td></tr>` : ""}
    ${lev.dobradicas ? `<tr><td>Dobradiças</td><td class="r">${lev.dobradicas} un.</td><td></td></tr>` : ""}
    ${lev.corredicas ? `<tr><td>Corrediças</td><td class="r">${lev.corredicas} par(es)</td><td></td></tr>` : ""}
    ${lev.pistoes ? `<tr><td>Pistões</td><td class="r">${lev.pistoes} un.</td><td></td></tr>` : ""}
    ${lev.kits ? `<tr><td>Kits de porta de correr</td><td class="r">${lev.kits}</td><td></td></tr>` : ""}
    ${lev.puxadoresUn ? `<tr><td>Puxadores (unidade)</td><td class="r">${lev.puxadoresUn} un.</td><td></td></tr>` : ""}
    ${lev.puxadorMetros ? `<tr><td>Puxador perfil</td><td class="r">${num(Math.round(lev.puxadorMetros * 10) / 10)} m</td><td></td></tr>` : ""}
    ${(r.led || []).map((f) => `<tr><td>${esc(f.nome)}</td><td class="r">${num(f.metros)} m · ${f.rolos} rolo(s)</td><td class="r">${moeda(f.custo)}</td></tr>`).join("")}
    ${lev.fontes ? `<tr><td>Fontes de LED</td><td class="r">${lev.fontes} un.</td><td></td></tr>` : ""}
    ${lev.parafusos ? `<tr><td>Parafusos (média)</td><td class="r">${lev.parafusos} un.</td><td class="r">${S.precos.consumiveisModo === "fechado" ? "" : moeda((lev.parafusos / 100) * precoParafusoCento(S.precos))}</td></tr>` : ""}
    ${lev.colaKg ? `<tr><td>Cola (média)</td><td class="r">${num(Math.round(lev.colaKg * 100) / 100)} kg</td><td class="r">${moeda(lev.colaKg * precoColaKg(S.precos))}</td></tr>` : ""}
    ${S.precos.consumiveisModo === "fechado" ? `<tr><td>Parafusos e cola (valor fechado)</td><td></td><td class="r">${moeda(r.custoConsumiveis || 0)}</td></tr>` : ""}
    <tr class="tot"><td>Custo de material</td><td></td><td class="r">${moeda(r.custoMaterial)}</td></tr>
    <tr class="tot"><td>Preço final</td><td></td><td class="r">${moeda(r.precoFinal)}</td></tr></table>
    <p class="muted">Mão de obra, frete, extras, desconto, PDF e WhatsApp ficam no orçamento completo.</p></div>`;

  const abaPag = `<div class="card"><h2 class="sec">Páginas do projeto</h2><p class="muted" style="margin-top:0">Desmarque as páginas que a IA não deve ler (capa, apresentação, dados do arquiteto e do cliente). Deixe as plantas baixas: elas têm medidas que ajudam o detalhamento. Vale na próxima vez que usar “Analisar de novo”.</p>
    <div class="pgrid">${(proj.paginas || []).map((p) => `<div class="pg ${p.lida !== false ? "on" : ""}"><input type="checkbox" data-act="paginaLida" data-n="${p.n}" ${p.lida !== false ? "checked" : ""} title="Analisar esta página"><img src="${esc(p.mini || p.img)}" alt="" data-act="verPagina" data-n="${p.n}"><span class="row" style="gap:4px">Pág. ${p.n}${p.lida === false ? ' <small class="muted">não analisar</small>' : ""}<span class="sp"></span><button class="lnk" data-act="excluirPagina" data-n="${p.n}" title="Retirar página do projeto">🗑️</button></span></div>`).join("")}</div></div>`;

  shell("proj", `
  <a class="back" href="#/projetos">← Projetos</a>
  <div class="head"><div><h1>${esc(proj.titulo || "Projeto")}</h1><p>${esc(proj.cliente_nome || "Sem cliente")}${proj.arquiteto ? ` · arq. ${esc(proj.arquiteto)}` : ""} · <span id="salvo" class="status-salvo">✓ Salvo</span></p></div>
    <div class="row">${proj.orcamento_id ? `<button class="btn" data-act="abrirOrcProjeto">📋 Abrir no Orçamentos</button>` : ""}
    <button class="btn sec sm" data-act="reanalisarProjeto">↻ Analisar de novo</button><button class="btn ghost sm" data-act="excluirProjeto">🗑️</button></div></div>
  <div class="tabs">
    <button class="${aba === "visto" ? "on" : ""}" data-act="abaProjeto" data-v="visto">1. O que a IA viu <small>${ativos.length}</small></button>
    <button class="${aba === "orc" ? "on" : ""}" data-act="abaProjeto" data-v="orc">2. Orçamento <small>${moeda(r.precoFinal)}</small></button>
    <button class="${aba === "pag" ? "on" : ""}" data-act="abaProjeto" data-v="pag">Páginas <small>${(proj.paginas || []).length}</small></button>
  </div>
  ${aba === "orc" ? abaOrc : aba === "pag" ? abaPag : abaVisto}`);
  S.onChange = null;
}

function verPagina(n) {
  const pg = (S.proj?.paginas || []).find((p) => p.n === +n);
  if (!pg) return;
  const m = document.createElement("div");
  m.className = "modal visor";
  let z = 1;
  m.innerHTML = `<div class="vbar"><b>Página ${pg.n}</b><span class="sp"></span><button class="btn sec sm" data-z="-1">－</button><button class="btn sec sm" data-z="1">＋</button><button class="btn sm" data-x>Fechar</button></div>
    <div class="vscroll"><img src="${esc(pg.img || pg.mini)}" alt=""></div>`;
  document.body.appendChild(m);
  const img = m.querySelector("img");
  m.addEventListener("click", (e) => {
    if (e.target.closest("[data-x]") || e.target === m) m.remove();
    const b = e.target.closest("[data-z]");
    if (b) { z = Math.min(5, Math.max(1, z + (+b.dataset.z) * 0.75)); img.style.width = z * 100 + "%"; }
  });
}

// Editor de um móvel do projeto (usa o mesmo editor de peça do orçamento)
async function abrirItemProjeto(id, iid) {
  if (!S.proj || S.proj.id !== id) { await abrirProjeto(id); if (!S.proj) return; }
  const o = await orcDoProjeto(S.proj);
  S.orc = o || { id: null, titulo: S.proj.titulo, condicoes: {}, pecas: [] };
  S.projEdit = true;
  const pr = precosDoOrc();
  if (iid === "novo") {
    const f = S.novoDeFora; S.novoDeFora = null;
    S.peca = { ...novaPeca(uid(), pr), origem: "manual", doProjeto: true, paginas: f?.pagina ? [f.pagina] : [], confianca: "alta", motivoIA: f ? `A IA achou que "${f.descricao}" não era marcenaria${f.motivo ? ` (${f.motivo})` : ""}, mas é.` : "" };
    if (f) S.peca.nome = String(f.descricao || "").slice(0, 60);
    S.pecaIdx = -1;
  } else {
    const i = S.proj.itens.findIndex((x) => x.id === iid);
    if (i < 0) { location.hash = `#/projeto/${id}`; return; }
    S.pecaIdx = i; S.peca = normalizarPeca(clone(S.proj.itens[i]), pr);
  }
  telaPeca();
}
function cartaoProjetoNaPeca() {
  const p = S.peca;
  return `<div class="card aprender"><h2 class="sec">Do projeto</h2>
    ${p.origem === "manual" ? `<p style="margin-top:0">Móvel que a IA não viu. Conte para ela onde estava, para ela aprender a procurar.</p>` : `<p style="margin-top:0">Lido de ${FONTE[p.fonte] || "projeto"} · confiança ${(CONF[p.confianca] || "média").toLowerCase()}${p.materialProjeto ? ` · material no projeto: <b>${esc(p.materialProjeto)}</b>` : ""}</p>${p.observacao ? `<div class="obsia">IA: ${esc(p.observacao)}</div>` : ""}`}
    ${(p.paginas || []).length ? `<div class="pgrid mt">${p.paginas.map((n) => { const pg = S.proj.paginas.find((x) => x.n === n); return pg ? `<button class="pg on" data-act="verPagina" data-n="${n}"><img src="${esc(pg.mini || pg.img)}" alt=""><span>Pág. ${n}</span></button>` : ""; }).join("")}</div>` : ""}
    <div class="mt">${area("O que a IA deve aprender com este móvel (opcional)", "motivoIA", { rows: 2, ph: p.origem === "manual" ? "Ex: armário da geladeira fica em cima e ao lado da geladeira na planta da cozinha" : "Ex: aéreo da cozinha sempre tem 35 de profundidade; basculante leva pistão" })}</div></div>`;
}

async function telaMemoria() {
  S.view = telaMemoria;
  S.licoes = await db.listarLicoes();
  S.ctx = S;
  const l = S.licoes;
  shell("proj", `
  <a class="back" href="#/projetos">← Projetos</a>
  <div class="head"><div><h1>🧠 Memória da IA</h1><p>O que a IA aprendeu com as suas correções nos projetos e nas notas de compra. Todas as partes do app com IA usam essa memória.</p></div></div>
  <form class="card accent" id="fensinar"><h2 class="sec">Ensinar algo à IA</h2>
    <div class="row"><input class="in" name="t" style="flex:1" placeholder="Ex: Na cozinha sempre procurar o armário da geladeira e o nicho do micro-ondas"><button class="btn">Guardar</button></div></form>
  ${l.length ? `<div class="card">${l.map((x) => `<div class="licao ${x.ativo === false ? "off" : ""}">
      <label class="chk"><input type="checkbox" data-act="ativarLicao" data-id="${x.id}" ${x.ativo !== false ? "checked" : ""}></label>
      <div style="flex:1;min-width:0"><div>${esc(x.texto)}</div><div class="muted" style="font-size:12px">${x.origem === "manual" ? "Você ensinou" : x.origem === "nota" ? "Aprendido nas notas de compra" : "Aprendido nos projetos"} · ${dataBR(x.criado_em)}</div></div>
      <button class="btn ghost sm" data-act="editarLicao" data-id="${x.id}">✏️</button><button class="btn ghost sm" data-act="apagarLicao" data-id="${x.id}">🗑️</button></div>`).join("")}</div>`
    : `<div class="empty"><div class="ic">🧠</div><b>Memória vazia</b>Quando você corrigir um projeto (tirar, adicionar ou mudar um móvel), a IA guarda a lição aqui.</div>`}`);
  document.getElementById("fensinar").onsubmit = async (e) => {
    e.preventDefault();
    const t = new FormData(e.target).get("t").trim(); if (!t) return;
    await db.criarLicao({ texto: t, origem: "manual" }); toast("Guardado na memória"); telaMemoria();
  };
}

// Lista de peças da tela atual (projeto ou orçamento) para juntar/separar
function pecasDaTela() { return S.view === telaProjeto && S.proj ? S.proj.itens : S.orc?.pecas || []; }
async function salvarTelaJunto() {
  if (S.view === telaProjeto && S.proj) { await atualizarOrcDoProjeto(S.proj); agendarEnsinar(); telaProjeto(); }
  else { await salvarAgora(); rerender(); }
}
const ACOES_PROJ = {
  selJuntar(b) { S.selJuntar = S.selJuntar || new Set(); b.checked ? S.selJuntar.add(b.dataset.id) : S.selJuntar.delete(b.dataset.id); rerender(); },
  limparJuntar() { S.selJuntar = new Set(); rerender(); },
  async juntarSel() {
    const lista = pecasDaTela().filter((x) => S.selJuntar?.has(x.id));
    if (lista.length < 2) return;
    const amb = new Set(lista.map((x) => String(x.ambiente || "").trim().toLowerCase()));
    if (amb.size > 1 && !confirm("As partes marcadas estão em ambientes diferentes. Juntar mesmo assim? (vão para o ambiente da primeira)")) return;
    const nome = await pedirTexto("Nome do móvel para o cliente (como vai sair no PDF)", lista[0].juntoNome || lista[0].nome || "");
    if (nome === null) return;
    const id = lista.find((x) => x.juntoId)?.juntoId || "j_" + uid();
    for (const x of lista) { x.juntoId = id; x.juntoNome = nome.trim() || lista[0].nome || "Móvel"; x.ambiente = lista[0].ambiente; }
    if (S.view === telaProjeto && S.proj) {
      S.proj.correcoes = S.proj.correcoes || [];
      S.proj.correcoes.push({ tipo: "juntado", itemId: id, item: resumoItem(lista[0]), partes: lista.map((x) => x.nome || TIPOS_MOVEL[x.tipo]), nome: lista[0].juntoNome, em: new Date().toISOString(), aprendido: false });
    }
    S.selJuntar = new Set();
    await salvarTelaJunto(); toast("Juntado: no PDF sai como um móvel só");
  },
  async separarJunto(b) {
    pecasDaTela().forEach((x) => { if (x.juntoId === b.dataset.j) { delete x.juntoId; delete x.juntoNome; } });
    if (S.proj?.correcoes) S.proj.correcoes = S.proj.correcoes.filter((c) => !(c.tipo === "juntado" && c.itemId === b.dataset.j && !c.aprendido));
    await salvarTelaJunto();
  },
  async renomearJunto(b) {
    const l = pecasDaTela().filter((x) => x.juntoId === b.dataset.j); if (!l.length) return;
    const nome = await pedirTexto("Nome do móvel para o cliente", l[0].juntoNome || "");
    if (nome === null || !nome.trim()) return;
    l.forEach((x) => { x.juntoNome = nome.trim(); });
    await salvarTelaJunto();
  },
  async lerProjeto(el) {
    const files = [...el.files]; if (!files.length) return;
    const im = S.imp;
    if (!im.titulo) im.titulo = files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    im.lendo = "Abrindo arquivo..."; telaImportar();
    try {
      const novas = await lerArquivosProjeto(files, (t) => { im.lendo = t; const el2 = document.querySelector(".spin")?.parentElement; if (el2) el2.innerHTML = `<span class="spin"></span> ${esc(t)}`; });
      novas.forEach((p) => { p.n = im.paginas.length + 1; im.paginas.push(p); });
      if (im.paginas.length > 40) toast("Projeto grande: desmarque as páginas sem marcenaria para ficar mais rápido.");
    } catch (e) { console.error(e); toast("Não consegui abrir: " + (e.message || e), true); }
    im.lendo = ""; telaImportar();
  },
  selPagina(b) { S.imp.paginas[+b.dataset.i].sel = b.checked; b.closest(".pg").classList.toggle("on", b.checked); const n = S.imp.paginas.filter((p) => p.sel).length; const bt = document.querySelector('[data-act="analisarProjeto"]'); if (bt) bt.disabled = !n; },
  selPaginas(b) { S.imp.paginas.forEach((p) => { p.sel = b.dataset.v === "1"; }); telaImportar(); },
  async analisarProjeto() {
    const im = S.imp;
    if (!im.titulo.trim()) return toast("Coloque o nome do projeto.", true);
    if (navigator.onLine === false) return toast("Sem internet: a análise por IA precisa de conexão.", true);
    const nsel = im.paginas.filter((p) => p.sel).length;
    if (!confirm(`A IA vai analisar ${nsel} de ${im.paginas.length} página(s).\n\nJá tirou as páginas de apresentação (capa, dados do arquiteto e do cliente)? As plantas baixas podem ficar.\n\nOK = analisar agora · Cancelar = voltar e escolher as páginas`)) return;
    im.analisando = "Preparando..."; telaImportar();
    const status = (t) => { im.analisando = t; const s = document.querySelector(".savebar > span"); if (s) s.innerHTML = `<span class="spin"></span> ${esc(t)}`; };
    try {
      const res = await analisarProjeto(im, im.paginas, status);
      status("Salvando o projeto...");
      const proj = await db.criarProjeto({
        titulo: im.titulo.trim(), cliente_nome: im.cliente_nome.trim(), cliente_telefone: im.cliente_telefone.trim(), arquiteto: im.arquiteto.trim(), observacao: im.observacao.trim(),
        status: "analisado", paginas: im.paginas.map(({ n, img, mini, origem, sel }) => ({ n, img, mini, origem, lida: sel !== false })),
        itens: res.itens, original: clone(res.itens), fora: res.fora, resumo: res.resumo, duvidas: res.duvidas, ia: res.ia, correcoes: [],
      });
      S.proj = proj; S.projOrc = null; S.projAba = "visto";
      await atualizarOrcDoProjeto(proj);
      S.imp = null;
      toast(`${res.itens.length} móvel(is) encontrado(s)`);
      location.hash = `#/projeto/${proj.id}`;
    } catch (e) { console.error(e); im.analisando = ""; telaImportar(); toast(e.message || String(e), true); }
  },
  abaProjeto(b) { S.projAba = b.dataset.v; telaProjeto(); scrollTo(0, 0); },
  verPagina(b) { verPagina(b.dataset.n); },
  async tirarItem(b) {
    const it = S.proj.itens.find((x) => x.id === b.dataset.id); if (!it) return;
    const motivo = await pedirTexto(`Tirar "${it.nome || "móvel"}" do orçamento. Por quê? (opcional — a IA aprende com isso)`, "");
    if (motivo === null) return;
    it.excluido = true;
    if (it.origem !== "manual") registrarCorrecao(S.proj, "removido", it, { motivo });
    else S.proj.correcoes = (S.proj.correcoes || []).filter((c) => !(c.itemId === it.id && !c.aprendido));
    await atualizarOrcDoProjeto(S.proj); agendarEnsinar(); telaProjeto();
  },
  async voltarItem(b) {
    const it = S.proj.itens.find((x) => x.id === b.dataset.id); if (!it) return;
    it.excluido = false;
    S.proj.correcoes = (S.proj.correcoes || []).filter((c) => !(c.itemId === it.id && c.tipo === "removido" && !c.aprendido));
    await atualizarOrcDoProjeto(S.proj); telaProjeto();
  },
  async foraParaItem(b) {
    const f = S.proj.fora[+b.dataset.i];
    S.proj.fora.splice(+b.dataset.i, 1);
    await db.salvarProjeto(S.proj);
    S.novoDeFora = f;
    location.hash = `#/projeto/${S.proj.id}/item/novo`;
  },
  async ensinarIA(b) { if (b) b.disabled = true; await ensinarIA(); },
  async multProjeto(b) {
    const o = await orcDoProjeto(S.proj); if (!o) return;
    o.condicoes.multiplicador = +b.dataset.v;
    o.margem_percent = Math.round((o.condicoes.multiplicador - 1) * 10000) / 100;
    await atualizarOrcDoProjeto(S.proj); telaProjeto();
  },
  async abrirOrcProjeto() {
    if (pendentesAprender(S.proj).length) ensinarIA(true);
    await atualizarOrcDoProjeto(S.proj);
    S.orc = S.projOrc; location.hash = `#/orcamento/${S.projOrc.id}`;
  },
  async reanalisarProjeto() {
    if (navigator.onLine === false) return toast("Sem internet: a análise por IA precisa de conexão.", true);
    if (!confirm("Ler o projeto de novo com a IA (já com o que ela aprendeu)? Os móveis que você adicionou ficam; os outros são trocados pela nova leitura.")) return;
    const proj = S.proj;
    const bar = document.querySelector(".head p");
    const status = (t) => { if (bar) bar.innerHTML = `<span class="spin"></span> ${esc(t)}`; };
    try {
      if (pendentesAprender(proj).length) { status("Guardando as correções na memória..."); await ensinarIA(true); }
      const paginas = proj.paginas.map((p) => ({ ...p, sel: p.lida !== false }));
      const res = await analisarProjeto(proj, paginas, status);
      const manuais = proj.itens.filter((x) => x.origem === "manual" && !x.excluido);
      proj.itens = [...res.itens, ...manuais]; proj.original = clone(res.itens);
      proj.fora = res.fora; proj.resumo = res.resumo; proj.duvidas = res.duvidas; proj.ia = res.ia;
      await atualizarOrcDoProjeto(proj);
      toast(`Nova leitura: ${res.itens.length} móvel(is)`); telaProjeto();
    } catch (e) { toast(e.message, true); telaProjeto(); }
  },
  async valorAuto(b) { const it = S.proj.itens.find((x) => x.id === b.dataset.id); if (!it) return; it.precoManual = 0; await atualizarOrcDoProjeto(S.proj); rerender(); },
  async paginaLida(b) { const pg = S.proj.paginas.find((p) => p.n === +b.dataset.n); if (!pg) return; pg.lida = b.checked; await db.salvarProjeto(S.proj); rerender(); },
  async excluirPagina(b) {
    const n = +b.dataset.n;
    if (!confirm(`Retirar a página ${n} do projeto? Ela não será mais mostrada nem analisada.`)) return;
    S.proj.paginas = S.proj.paginas.filter((p) => p.n !== n);
    await db.salvarProjeto(S.proj); rerender();
  },
  async excluirProjeto() {
    if (!confirm(`Excluir o projeto "${S.proj.titulo}"? O orçamento que ele gerou continua em Orçamentos.`)) return;
    await db.excluirProjeto(S.proj.id); S.proj = null; location.hash = "#/projetos"; toast("Projeto excluído");
  },
  async ativarLicao(b) { const l = S.licoes.find((x) => x.id === b.dataset.id); if (!l) return; l.ativo = b.checked; await db.salvarLicao(l); b.closest(".licao").classList.toggle("off", !b.checked); },
  async editarLicao(b) { const l = S.licoes.find((x) => x.id === b.dataset.id); if (!l) return; const t = await pedirTexto("Editar lição", l.texto); if (t === null || !t.trim()) return; l.texto = t.trim(); await db.salvarLicao(l); telaMemoria(); },
  async apagarLicao(b) { if (!confirm("Apagar esta lição da memória da IA?")) return; await db.excluirLicao(b.dataset.id); telaMemoria(); },
};

async function salvarItemProjeto(b) {
  const p = S.peca, proj = S.proj;
  if (!(+p.largura > 0) || !(+p.altura > 0)) return toast("Coloque largura e altura.", true);
  b.disabled = true;
  const item = clone(p);
  if (S.pecaIdx >= 0) { proj.itens[S.pecaIdx] = item; registrarCorrecao(proj, "alterado", item); }
  else { proj.itens.push(item); registrarCorrecao(proj, "adicionado", item); }
  await atualizarOrcDoProjeto(proj);
  agendarEnsinar();
  S.projEdit = false;
  location.hash = `#/projeto/${proj.id}`;
}

// ---------------- importar nota / orçamento de fornecedor para a Tabela de Materiais ----------------
function vagasDaTabela(e) {
  const v = [];
  const nomeAlt = { reta: "reta", alta: "alta (curva)", super_alta: "super alta (super curva)" };
  e.chapas.forEach((c) => v.push({ chave: `chapas.${c.id}.preco`, nome: `${c.nome} (${c.tipo === "fundo" ? "fundo" : "estrutural"}, ${c.largura}×${c.altura})`, unidade: "chapa", atual: +c.preco || 0 }));
  v.push({ chave: "fitaPorMetro", nome: "Fita de borda", unidade: "metro", atual: +e.fitaPorMetro || 0 });
  v.push({ chave: "tintaM2", nome: "Pintura", unidade: "m²", atual: +e.tintaM2 || 0 });
  v.push({ chave: "parafusoCento", nome: "Parafusos para montagem (preço por 100 unidades)", unidade: "cento (100 un.)", atual: +e.parafusoCento || 0 });
  v.push({ chave: "parafusoCaixa", nome: "Caixa de parafusos para montagem (preço da caixa)", unidade: "caixa", atual: +e.parafusoCaixa || 0 });
  v.push({ chave: "colaLatao", nome: "Cola para montagem (PVA/branca) — preço do latão", unidade: "latão", atual: +e.colaLatao || 0 });
  v.push({ chave: "colaKg", nome: "Cola para montagem (PVA/branca) — por kg", unidade: "kg", atual: +e.colaKg || 0 });
  v.push({ chave: "lacaM2", nome: "Laca", unidade: "m²", atual: +e.lacaM2 || 0 });
  for (const [mod, alts] of Object.entries(e.dobradicas || {})) for (const alt of Object.keys(alts))
    v.push({ chave: `dobradicas.${mod}.${alt}`, nome: `Dobradiça ${nomeAlt[alt] || alt} ${(MODELOS_DOBRADICA[mod] || mod).toLowerCase()}`, unidade: "unidade", atual: +alts[alt] || 0 });
  e.corredicas.forEach((c) => v.push({ chave: `corredicas.${c.id}.preco`, nome: nomeCorredica(c), unidade: "par", atual: +c.preco || 0 }));
  e.pistoes.forEach((p) => v.push({ chave: `pistoes.${p.id}.preco`, nome: nomePistao(p), unidade: "unidade", atual: +p.preco || 0 }));
  e.kits.forEach((k) => v.push({ chave: `kits.${k.id}.preco`, nome: k.nome, unidade: "kit", atual: +k.preco || 0 }));
  e.puxadores.forEach((p) => v.push({ chave: `puxadores.${p.id}.preco`, nome: p.nome, unidade: p.modo === "metro" ? "metro" : "unidade", atual: +p.preco || 0 }));
  e.ledFitas.forEach((f) => v.push({ chave: `ledFitas.${f.id}.precoRolo`, nome: `${nomeLed(f)} (rolo de ${f.metrosRolo} m)`, unidade: "rolo", atual: +f.precoRolo || 0 }));
  e.ledFontes.forEach((f) => v.push({ chave: `ledFontes.${f.id}.preco`, nome: f.nome, unidade: "unidade", atual: +f.preco || 0 }));
  (e.outrosMateriais || []).forEach((m) => v.push({ chave: `outrosMateriais.${m.id}.preco`, nome: m.nome, unidade: m.unidade || "unidade", atual: +m.preco || 0 }));
  return v;
}
// caminho "chapas.ID.preco" → caminho com índice "chapas.3.preco"
function caminhoReal(e, chave) {
  const [l, id, campo] = chave.split(".");
  if (Array.isArray(e[l])) { const i = e[l].findIndex((x) => x.id === id); return i < 0 ? null : `${l}.${i}.${campo}`; }
  return chave;
}
const numBR = (t) => valorBR(t);
const fmtBR = (v) => (Math.round((+v || 0) * 100) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CATS_NOVO = { outro: "Outro material", chapa_estrutural: "Chapa estrutural", chapa_fundo: "Chapa de fundo 6mm", corredica: "Corrediça", pistao: "Pistão", kit: "Kit porta de correr", puxador_unidade: "Puxador por unidade", puxador_metro: "Puxador por metro (perfil)", led_fita: "Fita de LED (rolo)", led_fonte: "Fonte de LED" };
function abrirImportarNota() {
  S.nota = { paginas: [], lendo: "", analisando: "", res: null };
  telaImportarNota();
}
function telaImportarNota() {
  S.view = telaImportarNota; S.ctx = S;
  const n = S.nota, e = S.ed, vagas = vagasDaTabela(e);
  const ocupado = !!(n.lendo || n.analisando);
  const opcoes = (sel) => `<option value="">— Não atualizar —</option><option value="novo" ${sel === "novo" ? "selected" : ""}>＋ Cadastrar como item novo</option>` +
    vagas.map((v) => `<option value="${v.chave}" ${v.chave === sel ? "selected" : ""}>${esc(v.nome)} · R$ ${fmtBR(v.atual)}/${v.unidade}</option>`).join("");
  const linhas = n.res?.itens || [];
  const marcados = linhas.filter((x) => x.usar && x.destino && (x.destino !== "novo" || x.novo?.categoria)).length;
  const iguais = linhas.filter((x) => x.igual).length, novosN = linhas.filter((x) => x.usar && x.destino === "novo").length;
  shell("mat", `
  <button class="back" data-act="voltarMateriais">← Tabela de Materiais</button>
  <div class="head"><div><h1>Importar nota ou orçamento</h1><p>A IA lê os preços do fornecedor e coloca no lugar certo da sua tabela</p></div></div>
  <div class="card accent"><div class="row"><label class="btn ${ocupado ? "dis" : ""}">📄 Escolher foto ou PDF<input type="file" accept="application/pdf,image/*" multiple hidden data-file="lerNota" ${ocupado ? "disabled" : ""}></label>
    ${n.paginas.length ? `<span class="muted">${n.paginas.length} página(s)</span>` : `<span class="muted">Nota fiscal, orçamento ou pedido da loja (foto do celular serve).</span>`}</div>
    ${n.lendo ? `<p class="mt"><span class="spin"></span> ${esc(n.lendo)}</p>` : ""}
    ${n.paginas.length ? `<div class="pgrid mt">${n.paginas.map((p) => `<div class="pg on"><img src="${p.mini}" alt=""><span>Pág. ${p.n}</span></div>`).join("")}</div>` : ""}
    ${n.analisando ? `<p class="mt"><span class="spin"></span> ${esc(n.analisando)}</p>` : n.paginas.length && !n.res ? `<div class="row mt"><button class="btn lg" data-act="analisarNota">✨ Ler preços com IA</button></div>` : ""}
  </div>
  ${n.res ? `<div class="card"><div class="row"><h2 class="sec" style="margin:0">Confira antes de aplicar</h2><span class="sp"></span><span class="muted">${esc(n.res.fornecedor || "")}${n.res.data ? " · " + esc(n.res.data) : ""}</span></div>
    <p class="muted">Preço igual ao da tabela fica como está (desmarcado). Preço que subiu ou baixou já vem marcado. Produto que não existe na tabela é cadastrado com o mesmo nome e o preço. ${iguais ? `<b>${iguais} com o mesmo preço</b> · ` : ""}${novosN ? `<b>${novosN} produto(s) novo(s)</b>` : ""}</p>
    ${linhas.length ? linhas.map((x, i) => { const v = vagas.find((y) => y.chave === x.destino); const dif = v ? x.valorNovo - v.atual : 0; return `<div class="notal ${x.usar && x.destino ? "" : "off"}">
      <label class="chk"><input type="checkbox" data-act="notaUsar" data-i="${i}" ${x.usar ? "checked" : ""}></label>
      <div class="notadoc"><b>${esc(x.descricao)}</b><div class="muted" style="font-size:12px">${x.quantidade ? `${num(x.quantidade)} ${esc(x.unidadeDoc || "")} · ` : ""}R$ ${fmtBR(x.valorUnitario)} cada${+x.valorTotal ? ` (total R$ ${fmtBR(x.valorTotal)})` : ""}${x.conta ? ` · ${esc(x.conta)}` : ""}</div>
        ${x.observacao ? `<div class="obsia">IA: ${esc(x.observacao)}</div>` : ""}</div>
      <div class="notadest"><select class="in" data-nota-dest="${i}">${opcoes(x.destino)}</select>
        ${x.destino === "novo" ? `<select class="in mt" data-nota-cat="${i}"><option value="">Que tipo de item?</option>${Object.entries(CATS_NOVO).map(([k, t]) => `<option value="${k}" ${x.novo?.categoria === k ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}</div>
      <div class="notaval"><span class="conf ${x.confianca}">${CONF[x.confianca] || ""}</span>
        ${v ? `<div class="muted" style="font-size:12px">hoje R$ ${fmtBR(v.atual)}</div>` : ""}
        <div class="valedit"><span>R$</span><input inputmode="decimal" data-nota-val="${i}" value="${fmtBR(x.valorNovo)}"></div>
        ${v && v.atual ? `<div class="${dif > 0 ? "sobe" : dif < 0 ? "desce" : "muted"}" style="font-size:12px">${dif > 0 ? "▲" : dif < 0 ? "▼" : "="} ${Math.abs(dif) >= 0.005 ? `${fmtBR(Math.abs(dif))} (${Math.round((dif / v.atual) * 100)}%)` : "mesmo preço, mantém"}</div>` : ""}</div>
    </div>`; }).join("") : `<p>A IA não achou itens nesse documento.</p>`}
  </div>
  <div class="savebar"><span class="muted">${marcados} item(ns) para atualizar · os orçamentos já enviados ou aprovados mantêm os preços antigos</span>
    <button class="btn lg" data-act="aplicarNota" ${marcados ? "" : "disabled"}>✓ Aplicar na tabela</button></div>` : ""}`);
  S.onChange = null;
}

const ACOES_NOTA = {
  importarNota() { abrirImportarNota(); },
  voltarMateriais() { telaMateriais(); scrollTo(0, 0); },
  async lerNota(el) {
    const files = [...el.files]; if (!files.length) return;
    const n = S.nota; n.res = null; n.lendo = "Abrindo..."; telaImportarNota();
    try {
      const pgs = await lerArquivosProjeto(files, (t) => { n.lendo = t; });
      n.paginas = pgs.slice(0, 12).map((p, i) => ({ ...p, n: i + 1 }));
      if (pgs.length > 12) toast("Só as 12 primeiras páginas serão lidas.");
    } catch (e) { toast("Não consegui abrir: " + (e.message || e), true); }
    n.lendo = ""; telaImportarNota();
  },
  async analisarNota() {
    if (navigator.onLine === false) return toast("Sem internet: a leitura por IA precisa de conexão.", true);
    const n = S.nota, vagas = vagasDaTabela(S.ed);
    n.analisando = "Lendo os preços..."; telaImportarNota();
    try {
      const itens = []; let fornecedor = "", data = "";
      for (let i = 0; i < n.paginas.length; i += 3) {
        const g = n.paginas.slice(i, i + 3);
        n.analisando = `Lendo páginas ${g[0].n} a ${g.at(-1).n} de ${n.paginas.length}...`;
        const s = document.querySelector(".card.accent p.mt:last-child"); if (s) s.innerHTML = `<span class="spin"></span> ${esc(n.analisando)}`;
        const r = await db.ia({ modo: "precos", imagens: g.map((p) => p.img), vagas, licoes: await licoesAtivas() });
        fornecedor = fornecedor || r.fornecedor || ""; data = data || r.data || "";
        (r.itens || []).forEach((x) => itens.push(x));
      }
      // mesmo item da tabela em mais de uma linha: fica a última e as outras desmarcadas
      const visto = new Set();
      n.res = { fornecedor, data, itens: itens.reverse().map((x) => {
        if (!(+x.valorUnitario) && +x.valorTotal && +x.quantidade) x.valorUnitario = x.valorTotal / x.quantidade;
        const destino = x.chave && vagas.some((v) => v.chave === x.chave) ? x.chave : x.novo?.categoria ? "novo" : "";
        const repetido = destino && destino !== "novo" && visto.has(destino); if (destino) visto.add(destino);
        const valorNovo = Math.round((+x.valorTabela || +x.valorUnitario || 0) * 100) / 100;
        const atual = vagas.find((v) => v.chave === destino)?.atual;
        const igual = atual != null && Math.abs(atual - valorNovo) < 0.005;
        return { ...x, destino, valorNovo, igual, usar: !!destino && !repetido && !igual && x.confianca !== "baixa" };
      }).reverse() };
    } catch (e) { toast(e.message || String(e), true); }
    n.analisando = ""; telaImportarNota();
  },
  notaUsar(b) { S.nota.res.itens[+b.dataset.i].usar = b.checked; telaImportarNota(); },
  async aplicarNota(b) {
    const e = S.ed, itens = S.nota.res.itens.filter((x) => x.usar && x.destino && x.valorNovo > 0);
    let atualizados = 0, novos = 0;
    for (const x of itens) {
      if (x.destino === "novo") {
        const nv = x.novo || {}, id = uid(), nome = nv.nome || x.descricao;
        const c = nv.categoria;
        if (c === "chapa_estrutural" || c === "chapa_fundo") e.chapas.push({ id: "ch_" + id, nome, tipo: c === "chapa_fundo" ? "fundo" : "estrutural", preco: x.valorNovo, largura: 275, altura: 183 });
        else if (c === "corredica") e.corredicas.push({ id: "cor_" + id, tipo: TIPOS_CORREDICA[nv.tipoCorredica] ? nv.tipoCorredica : "telescopica", tamanho: +nv.tamanho || 45, preco: x.valorNovo });
        else if (c === "pistao") e.pistoes.push({ id: "pis_" + id, tipo: nv.tipoPistao === "inverso" ? "inverso" : "normal", forca: +nv.forca || 80, preco: x.valorNovo });
        else if (c === "kit") e.kits.push({ id: "kit_" + id, nome, preco: x.valorNovo });
        else if (c === "puxador_unidade" || c === "puxador_metro") e.puxadores.push({ id: "pux_" + id, nome, modo: c === "puxador_metro" ? "metro" : "unidade", preco: x.valorNovo });
        else if (c === "led_fita") e.ledFitas.push({ id: "led_" + id, nome, cor: CORES_LED[nv.cor] ? nv.cor : "quente", metrosRolo: +nv.metrosRolo || 5, precoRolo: x.valorNovo });
        else if (c === "led_fonte") e.ledFontes.push({ id: "fonte_" + id, nome, preco: x.valorNovo });
        else if (c === "outro") (e.outrosMateriais = e.outrosMateriais || []).push({ id: "mat_" + id, nome, unidade: nv.unidade || x.unidadeDoc || "unidade", preco: x.valorNovo });
        else continue;
        novos++;
      } else {
        const cam = caminhoReal(e, x.destino); if (!cam) continue;
        set(e, cam, Math.round(x.valorNovo * 100) / 100); atualizados++;
      }
    }
    // aprende com o que você corrigiu na leitura da nota
    const vagasAntes = vagasDaTabela(S.precos), forn = S.nota.res.fornecedor ? ` (fornecedor ${S.nota.res.fornecedor})` : "";
    const licoes = [];
    for (const x of S.nota.res.itens) {
      if (!x.usar || !x.destino) continue;
      if (x.destino !== "novo" && x.destino !== (x.chave || "")) {
        const v = vagasAntes.find((y) => y.chave === x.destino);
        if (v) licoes.push(`Nas notas de compra${forn}, o produto "${x.descricao}" corresponde ao item da tabela "${v.nome}".`);
      }
      const sugerido = Math.round((+x.valorTabela || +x.valorUnitario || 0) * 100) / 100;
      if (Math.abs(sugerido - x.valorNovo) >= 0.01) licoes.push(`Nas notas de compra${forn}, "${x.descricao}" a R$ ${fmtBR(x.valorUnitario)} no documento vira R$ ${fmtBR(x.valorNovo)} na tabela (a IA tinha calculado R$ ${fmtBR(sugerido)}): conferir a quantidade por caixa/barra/rolo.`);
    }
    for (const t of licoes.slice(0, 10)) { try { await db.criarLicao({ texto: t, origem: "nota" }); } catch {} }
    b.disabled = true;
    try {
      await db.salvarConfig(e); S.precos = normalizarPrecos(clone(e)); S.ed = clone(S.precos);
      toast(`Tabela atualizada: ${atualizados} preço(s)${novos ? ` e ${novos} item(ns) novo(s)` : ""}${licoes.length ? ` · 🧠 ${Math.min(10, licoes.length)} lição(ões) aprendida(s)` : ""}`);
      S.nota = null; telaMateriais(); scrollTo(0, 0);
    } catch (err) { b.disabled = false; toast(err.message, true); }
  },
};
root.addEventListener("change", (ev) => {
  const t = ev.target; if (!S.nota?.res) return;
  if (t.dataset.notaDest !== undefined) { const x = S.nota.res.itens[+t.dataset.notaDest]; x.destino = t.value; if (t.value) x.usar = true; if (t.value === "novo" && !x.novo) x.novo = { categoria: "", nome: x.descricao }; telaImportarNota(); }
  if (t.dataset.notaCat !== undefined) { const x = S.nota.res.itens[+t.dataset.notaCat]; x.novo = { ...(x.novo || { nome: x.descricao }), categoria: t.value }; telaImportarNota(); }
  if (t.dataset.notaVal !== undefined) { S.nota.res.itens[+t.dataset.notaVal].valorNovo = numBR(t.value); telaImportarNota(); }
});

// ---------------- ações ----------------
const ACOES = {
  async sair() { if ((await db.sair()) === false) return; S.user = null; S.precos = null; location.hash = "#/"; route(); },
  sincronizar() { if (!db.online()) return toast("Sem internet agora. As alterações estão guardadas no aparelho e vão ser enviadas sozinhas quando a conexão voltar."); db.sincronizar(); },
  novoForm() { S.novo = true; telaLista(); },
  cancelNovo() { S.novo = false; telaLista(); },
  filtro(b) { S.filtro = b.dataset.v; telaLista(); },

  pdf() { salvarAgora(); abrirPdf(S.orc, precosDoOrc()); },
  async aplicarValorFinal() {
    const el = document.getElementById("valorFinalInp"); if (!el) return;
    const v = valorBR(el.value);
    S.orc.condicoes.valorFinal = v > 0 ? Math.round(v * 100) / 100 : 0;
    await salvarAgora(); rerender();
    toast(S.orc.condicoes.valorFinal ? `Valor fechado em ${moeda(S.orc.condicoes.valorFinal)}` : "Voltou ao valor calculado");
  },
  async limparValorFinal() { S.orc.condicoes.valorFinal = 0; await salvarAgora(); rerender(); toast("Voltou ao valor calculado"); },
  async whats(b) {
    salvarAgora();
    if (b) b.disabled = true;
    try { await enviarWhatsAppComPdf(S.orc, precosDoOrc(), S.precos.whatsappModo || "web", (t) => toast(t)); }
    catch (e) {
      // sem internet para gerar o PDF: manda só a mensagem
      toast((e.message || "Não consegui gerar o PDF.") + " Abrindo só a mensagem.", true);
      abrirWhatsApp(S.orc, precosDoOrc(), S.precos.whatsappModo || "web");
    } finally { if (b) b.disabled = false; }
  },
  descongelar() {
    if (!confirm("Recalcular este orçamento com os preços atuais da Tabela de Materiais?")) return;
    delete S.orc.condicoes.precos; delete S.orc.condicoes.congeladoEm;
    salvarAgora(); telaOrcamento();
  },
  excluirPeca(b) {
    const i = +b.dataset.i;
    if (!confirm("Excluir esta peça?")) return;
    S.orc.pecas.splice(i, 1); salvarAgora(); atualizarResumo();
  },
  duplicarPeca(b) {
    const i = +b.dataset.i;
    const c = clone(S.orc.pecas[i]); c.id = uid();
    S.orc.pecas.splice(i + 1, 0, c); salvarAgora(); atualizarResumo(); toast("Peça duplicada");
  },
  async duplicarOrc() {
    const o = S.orc;
    const n = await db.criarOrcamento({ titulo: o.titulo + " (cópia)", cliente_nome: o.cliente_nome, cliente_telefone: o.cliente_telefone, cliente_endereco: o.cliente_endereco,
      pecas: clone(o.pecas), custos: clone(o.custos), condicoes: (({ precos, congeladoEm, ...r }) => clone(r))(o.condicoes), margem_percent: o.margem_percent, desconto: o.desconto, valor_final: o.valor_final });
    S.orc = n; location.hash = `#/orcamento/${n.id}`; toast("Orçamento duplicado");
  },
  async excluirOrc() {
    if (!confirm(`Excluir o orçamento "${S.orc.titulo}"? Isso não pode ser desfeito.`)) return;
    await db.excluirOrcamento(S.orc.id); S.orc = null; location.hash = "#/"; toast("Orçamento excluído");
  },

  async salvarPeca(b) {
    if (S.projEdit) return await salvarItemProjeto(b);
    const p = S.peca;
    if (p.estrutura === "valor_fixo") { if (!String(p.nome || "").trim()) return toast("Coloque o nome do serviço / item.", true); }
    else if (!(+p.largura > 0) || !(+p.altura > 0)) return toast("Coloque largura e altura.", true);
    b.disabled = true;
    if (S.pecaIdx >= 0) S.orc.pecas[S.pecaIdx] = clone(p); else S.orc.pecas.push(clone(p));
    await salvarAgora();
    location.hash = `#/orcamento/${S.orc.id}`;
  },
  rmFoto(b) { S.peca.fotos.splice(+b.dataset.i, 1); document.getElementById("fotos").innerHTML = fotosHtml(); },
  async addFotoPeca(el) {
    const files = [...el.files]; if (!files.length) return;
    toast("Enviando foto...");
    try {
      for (const f of files) S.peca.fotos.push(await db.enviarFoto(await lerImagem(f, 1400)));
      document.getElementById("fotos").innerHTML = fotosHtml(); toast("Foto adicionada");
    } catch (e) { toast(e.message, true); }
  },
  addVidro() { (S.peca.vidros ||= []).push({ tipo: +S.peca.portasEspelho && !+S.peca.portasVidro ? "espelho" : "vidro", largura: 0, altura: 0, qtd: 1, valor: 0 }); rerender(); },
  rmVidro(b) { S.peca.vidros.splice(+b.dataset.i, 1); rerender(); },
  addExtra() { (S.orc.custos.extras ||= []).push({ descricao: "", valor: 0 }); telaOrcamento(); },
  rmExtra(b) { S.orc.custos.extras.splice(+b.dataset.i, 1); salvarAgora(); telaOrcamento(); },
  setMult(b) { S.orc.condicoes.multiplicador = +b.dataset.v; salvarAgora(); rerender(); },
  addOutro() { S.peca.outros.push({ descricao: "", valor: 0 }); rerender(); },
  rmOutro(b) { S.peca.outros.splice(+b.dataset.i, 1); rerender(); },

  async addFotoIA(el) {
    try { for (const f of [...el.files].slice(0, 5)) S.ia.fotos.push(await lerImagem(f, 1280)); S.ia.fotos = S.ia.fotos.slice(0, 5); telaIA(); }
    catch (e) { toast(e.message, true); }
  },
  rmFotoIA(b) { S.ia.fotos.splice(+b.dataset.i, 1); telaIA(); },
  toggleSel(b) { S.ia.sel[+b.dataset.i] = b.checked; const btn = document.querySelector('[data-act="adicionarIA"]'); if (btn) btn.textContent = `Adicionar ${S.ia.sel.filter(Boolean).length} peça(s) ao orçamento`; },
  async analisar() {
    const ia = S.ia, pr = precosDoOrc();
    if (!ia.fotos.length && !ia.descricao.trim()) return toast("Mande uma foto ou escreva a explicação.", true);
    ia.carregando = true; telaIA();
    try {
      const r = await db.analisarMovel({ licoes: await licoesAtivas(),
        descricao: ia.descricao, imagens: ia.fotos,
        chapas: pr.chapas.map(({ id, nome, tipo }) => ({ id, nome, tipo })),
        puxadores: pr.puxadores.map(({ id, nome, modo }) => ({ id, nome: `${nome} (${modo === "metro" ? "por metro" : "por unidade"})` })),
        corredicas: [...new Set(pr.corredicas.map((c) => c.tipo))].map((t) => ({ id: t, nome: TIPOS_CORREDICA[t] || t })),
        pistoes: pr.pistoes.map((x) => ({ id: x.id, nome: nomePistao(x) })),
        kits: pr.kits.map(({ id, nome }) => ({ id, nome })),
        ledFitas: pr.ledFitas.map((x) => ({ id: x.id, nome: nomeLed(x) })),
      });
      ia.resultado = { ...r, pecas: aplicarConjuntos((r.pecas || []).map((p) => sanitizarPecaIA(p, pr, []))) };
      ia.sel = ia.resultado.pecas.map(() => true);
      if (!ia.resultado.pecas.length) toast("A IA não encontrou peças. Explique com mais detalhes.", true);
    } catch (e) { toast(e.message, true); }
    ia.carregando = false; telaIA();
  },
  async adicionarIA(b) {
    const ia = S.ia;
    const escolhidas = ia.resultado.pecas.filter((_, i) => ia.sel[i]);
    if (!escolhidas.length) return toast("Marque pelo menos uma peça.", true);
    b.disabled = true; b.textContent = "Adicionando...";
    try {
      const urls = [];
      for (const f of ia.fotos) urls.push(await db.enviarFoto(f, "ia"));
      const obs = ia.resultado.duvidas?.length ? "Conferir: " + ia.resultado.duvidas.join(" | ") : "";
      for (const p of escolhidas) S.orc.pecas.push({ ...clone(p), id: uid(), fotos: urls.slice(0, 1), observacaoInterna: obs });
      await salvarAgora();
      S.ia = null;
      toast(`${escolhidas.length} peça(s) adicionada(s)`);
      location.hash = `#/orcamento/${S.orc.id}`;
    } catch (e) { toast(e.message, true); b.disabled = false; }
  },

  addItem(b) {
    const id = uid();
    const modelos = {
      chapa_estrutural: ["chapas", { id: "ch_" + id, nome: "MDF ", tipo: "estrutural", preco: 0, largura: 275, altura: 183 }],
      chapa_fundo: ["chapas", { id: "ch_" + id, nome: "MDF 6mm ", tipo: "fundo", preco: 0, largura: 275, altura: 183 }],
      corredicas: ["corredicas", { id: "cor_" + id, tipo: "telescopica", tamanho: 45, preco: 0 }],
      pistoes: ["pistoes", { id: "pis_" + id, tipo: "normal", forca: 80, preco: 0 }],
      kits: ["kits", { id: "kit_" + id, nome: "Kit ", preco: 0 }],
      puxadores: ["puxadores", { id: "pux_" + id, nome: "Puxador ", modo: "metro", preco: 0 }],
      ledFitas: ["ledFitas", { id: "led_" + id, nome: "Fita LED 12V", cor: "quente", metrosRolo: 5, precoRolo: 0 }],
      ledFontes: ["ledFontes", { id: "fonte_" + id, nome: "Fonte 12V ", preco: 0 }],
      outrosMateriais: ["outrosMateriais", { id: "mat_" + id, nome: "", unidade: "unidade", preco: 0 }],
    };
    const [lista, item] = modelos[b.dataset.lista];
    S.ed[lista].push(item); rerender();
    const s = document.getElementById("salvo"); if (s) s.textContent = "Alterações não salvas";
  },
  rmItem(b) {
    const l = b.dataset.lista;
    const item = S.ed[l][+b.dataset.i];
    if (l === "chapas" && S.ed.chapas.filter((c) => c.tipo === item.tipo).length <= 1) return toast("Precisa ter pelo menos uma chapa deste tipo.", true);
    if (!confirm("Remover este item da tabela?")) return;
    S.ed[l].splice(+b.dataset.i, 1); rerender();
  },
  restaurar() {
    if (!confirm("Voltar todos os preços de materiais para o padrão? (Empresa e PDF não mudam)")) return;
    const { empresa, pdf } = S.ed;
    S.ed = { ...clone(PRECOS_PADRAO), empresa, pdf }; rerender();
    const s = document.getElementById("salvo"); if (s) s.textContent = "Alterações não salvas";
  },
  async salvarMateriais(b) {
    if (!S.ed.chapas.some((c) => c.tipo === "estrutural") || !S.ed.chapas.some((c) => c.tipo === "fundo")) return toast("Precisa ter pelo menos uma chapa estrutural e uma de fundo.", true);
    b.disabled = true;
    try {
      S.ed.pdf.observacoes = (S.ed.pdf.observacoes || []).map((x) => x.trim()).filter(Boolean);
      await db.salvarConfig(S.ed); S.precos = normalizarPrecos(clone(S.ed));
      const s = document.getElementById("salvo"); if (s) s.textContent = "✓ Salvo"; toast("Salvo");
    } catch (e) { toast(e.message, true); }
    b.disabled = false;
  },

  // visitas
  novaVisForm() { S.novaVis = true; telaVisitas(); },
  cancelNovaVis() { S.novaVis = false; telaVisitas(); },
  filtroVis(b) { S.filtroVis = b.dataset.v; telaVisitas(); },
  addMedida() { S.visita.medidas.push({ descricao: "", valor: "" }); agendarSalvarVisita(); rerender(); },
  rmMedida(b) { S.visita.medidas.splice(+b.dataset.i, 1); agendarSalvarVisita(); rerender(); },
  async addFotoVis(el) {
    const files = [...el.files]; if (!files.length) return;
    toast(files.length > 1 ? `Enviando ${files.length} fotos...` : "Enviando foto...");
    try {
      for (const f of files) S.visita.fotos.push(await db.enviarFoto(await lerImagem(f, 1600), "visitas"));
      await salvarVisitaAgora();
      document.getElementById("fotosvis").innerHTML = fotosVisHtml(); toast("Foto adicionada");
    } catch (e) { toast(e.message, true); }
  },
  rmEsboco(b) {
    const e = S.visita.esbocos.find((x) => x.id === b.dataset.id);
    if (!e || !confirm(`Excluir o ${e.nome || "esboço"}?`)) return;
    S.visita.esbocos = S.visita.esbocos.filter((x) => x !== e); salvarVisitaAgora(); telaVisita();
  },
  rmFotoVis(b) {
    if (!confirm("Remover esta foto da visita?")) return;
    S.visita.fotos.splice(+b.dataset.i, 1); agendarSalvarVisita();
    document.getElementById("fotosvis").innerHTML = fotosVisHtml();
  },
  async excluirVisita() {
    if (!confirm(`Excluir a visita de ${S.visita.cliente_nome || "sem nome"}? Isso não pode ser desfeito.`)) return;
    await db.excluirVisita(S.visita.id); S.visita = null; location.hash = "#/visitas"; toast("Visita excluída");
  },
  ferramenta(b) {
    S.quadro.setFerramenta(b.dataset.v);
    document.querySelectorAll('.erail [data-act="ferramenta"]').forEach((x) => x.classList.toggle("on", x === b));
    const borr = b.dataset.v === "borracha";
    document.getElementById("grpTraco").hidden = borr;
    document.getElementById("grpBorracha").hidden = !borr;
    if (b.dataset.v === "texto") toast("Toque para escrever. Toque num texto para arrastar, use a bolinha para girar e dois toques para editar.");
  },
  tamBorracha(b) {
    S.quadro.raioBorracha = +b.dataset.v;
    document.querySelectorAll(".erail .tamb").forEach((x) => x.classList.toggle("on", x === b));
  },
  corEsboco(b) {
    S.quadro.cor = b.dataset.v;
    document.querySelectorAll(".erail .cor").forEach((x) => x.classList.toggle("on", x === b));
    if (S.quadro.ferramenta === "borracha") ACOES.ferramenta(document.querySelector('.erail [data-v="lapis"]'));
  },
  espessura(b) {
    S.quadro.espessura = +b.dataset.v;
    document.querySelectorAll(".erail .traco").forEach((x) => x.classList.toggle("on", x === b));
    if (S.quadro.ferramenta !== "lapis") ACOES.ferramenta(document.querySelector('.erail [data-v="lapis"]'));
  },
  toggleEndireitar(b) { S.quadro.endireitar = !S.quadro.endireitar; b.classList.toggle("on", S.quadro.endireitar); toast(S.quadro.endireitar ? "Formas retas: ligado" : "Formas retas: desligado (desenho livre)"); },
  endireitarTudo() { const n = S.quadro.endireitarTudo(); toast(n ? `${n} forma(s) endireitada(s)` : "Nada para endireitar"); },
  desfazer() { S.quadro.desfazer(); },
  zoomMais() { S.quadro.aproximar(); },
  zoomMenos() { S.quadro.afastar(); },
  zoomAjustar() { S.quadro.ajustarVista(); },
  refazer() { S.quadro.refazer(); },
  limparEsboco() { if (confirm("Apagar todo o desenho deste esboço?")) S.quadro.limpar(); },
  baixarEsboco() {
    const a = document.createElement("a");
    a.href = paraImagem(S.esboco.formas || [], 1600);
    a.download = `${(S.visita.cliente_nome || "visita").replace(/[^\w\-]+/g, "_")}_${(S.esboco.nome || "esboco").replace(/[^\w\-]+/g, "_")}.jpg`;
    document.body.appendChild(a); a.click(); a.remove();
  },
  async concluirEsboco() { await salvarVisitaAgora(); location.hash = `#/visita/${S.visita.id}`; },
  async addLogo(el) {
    const f = el.files[0]; if (!f) return;
    try { S.ed.empresa.logoUrl = await db.enviarFoto(await lerImagem(f, 700, "image/png"), "logo"); rerender(); toast("Logo enviado — clique em Salvar"); }
    catch (e) { toast(e.message, true); }
  },
  rmLogo() { S.ed.empresa.logoUrl = ""; rerender(); },
};

// Status: ao enviar/aprovar, congela os preços no orçamento
root.addEventListener("change", (e) => {
  if (e.target.dataset?.b === "status" && S.orc && ["enviado", "aprovado"].includes(S.orc.status) && !S.orc.condicoes.precos) {
    S.orc.condicoes.precos = clone(S.precos);
    S.orc.condicoes.congeladoEm = new Date().toISOString();
    salvarAgora(); telaOrcamento();
  }
});

Object.assign(ACOES, ACOES_PROJ, ACOES_NOTA);
root.addEventListener("change", async (e) => {
  const id = e.target.dataset?.valorItem; if (!id || !S.proj) return;
  const it = S.proj.itens.find((x) => x.id === id); if (!it) return;
  const v = valorBR(e.target.value);
  it.precoManual = v > 0 ? Math.round(v * 100) / 100 : 0;
  await atualizarOrcDoProjeto(S.proj); rerender();
  toast(it.precoManual ? `Valor de "${it.nome || "móvel"}" ajustado` : "Voltou ao valor calculado");
});
root.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset?.valorItem) e.target.blur();
  if (e.key === "Enter" && e.target.id === "valorFinalInp") { e.preventDefault(); ACOES.aplicarValorFinal(); }
});
route();
