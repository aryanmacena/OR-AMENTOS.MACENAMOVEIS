// App de Orçamentos — Macena Móveis Planejados
import * as db from "./db.js";
import {
  TIPOS_MOVEL, ESTRUTURAS, DOBRADICAS, GAVETAS, STATUS, CUSTOS_ORCAMENTO, PRECOS_PADRAO,
  normalizarPrecos, novaPeca, normalizarPeca, calcularOrcamento, levantamentoPeca, descricaoTecnica,
  totalPortas, totalGavetas, moeda, num, nomeItem,
} from "./calc.js";
import { abrirPdf, abrirWhatsApp, condicoesDoOrcamento, calcularDoOrcamento, pagamento } from "./pdf.js";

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
  const nav = [["orc", "#/", "📋", "Orçamentos"], ["mat", "#/materiais", "🧰", "Tabela de Materiais"], ["cfg", "#/config", "⚙️", "Configurações"]];
  root.innerHTML = `
  <div class="topbar"><div class="brand"><div class="logo">M</div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div></div>
  <div class="app">
    <aside class="side">
      <div class="brand"><div class="logo">M</div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div>
      <nav class="nav">${nav.map(([k, h, i, l]) => `<a href="${h}" class="${aba === k ? "on" : ""}">${i} ${l}</a>`).join("")}</nav>
      <div class="foot">${db.DEMO ? "Modo demonstração" : esc(S.user?.email || "")}${db.DEMO ? "" : `<br><button data-act="sair">Sair</button>`}</div>
    </aside>
    <main class="main">${db.DEMO ? `<div class="demo"><b>Modo demonstração:</b> os dados ficam só neste navegador. Para usar de verdade, ligue o Supabase (veja o passo a passo).</div>` : ""}${html}</main>
  </div>
  <nav class="bottomnav">${nav.map(([k, h, i, l]) => `<a href="${h}" class="${aba === k ? "on" : ""}"><span>${i}</span>${l.replace("Tabela de ", "")}</a>`).join("")}</nav>`;
}

// ---------------- roteador ----------------
async function route() {
  S.onChange = null;
  try {
    if (pendente && S.orc) await salvarAgora();
    if (!S.user) S.user = await db.usuarioAtual();
    if (!S.user) return telaLogin();
    if (!S.precos) S.precos = normalizarPrecos(await db.carregarConfig());
    const p = (location.hash.slice(1) || "/").split("/").filter(Boolean);
    if (!p.length) return await abrirLista();
    if (p[0] === "orcamento" && p[1]) {
      if (!S.orc || S.orc.id !== p[1] || !p[2]) {
        const o = await db.obterOrcamento(p[1]);
        if (!o) { toast("Orçamento não encontrado.", true); location.hash = "#/"; return; }
        S.orc = o;
      }
      if (p[2] === "peca") return abrirPeca(p[3]);
      if (p[2] === "ia") return abrirIA();
      return abrirOrcamento();
    }
    if (p[0] === "materiais") return abrirMateriais();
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
    <div class="brand" style="padding:0 0 18px"><div class="logo">M</div><div><b>MACENA</b><small>MÓVEIS PLANEJADOS</small></div></div>
    <h2 class="sec">Orçamentos</h2>
    <div class="grid">
      <label class="f"><span>E-mail</span><input class="in" type="email" name="email" autocomplete="username" required></label>
      <label class="f"><span>Senha</span><input class="in" type="password" name="senha" autocomplete="current-password" required></label>
      <button class="btn lg" type="submit">Entrar</button>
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
          margem_percent: S.precos.margemPercent,
          condicoes: { modoPdf: pdf.modoPdf || "ambiente", entradaModo: "percentual", entradaPercent: pdf.entradaPercent, entradaValor: 0, prazoDias: pdf.prazoDias, prazoTexto: "", validadeDias: pdf.validadeDias, parcelas: pdf.parcelas, observacoes: [...pdf.observacoes], mostrarDetalhes: false, mostrarFotos: false, valorAmbiente: {} },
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
    await db.salvarOrcamento(S.orc);
    const st = document.getElementById("salvo"); if (st) st.textContent = "✓ Salvo";
  } catch (e) { toast("Não salvou: " + e.message, true); }
}

function abrirOrcamento() {
  S.orc.condicoes = S.orc.condicoes || {};
  S.orc.custos = S.orc.custos || {};
  S.orc.pecas = S.orc.pecas || [];
  if (S.orc.margem_percent == null) S.orc.margem_percent = S.precos.margemPercent;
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
  <div class="head"><div><h1>${esc(o.titulo)}</h1><p>Orçamento Nº ${o.numero || "—"} · ${esc(o.cliente_nome || "sem cliente")} · <span id="salvo" class="status-salvo">✓ Salvo</span></p></div>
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

      <div class="card"><h2 class="sec">Custos do orçamento</h2>
        <div class="grid g3">${Object.entries(CUSTOS_ORCAMENTO).map(([k, l]) => inp(l + " (R$)", "custos." + k)).join("")}</div>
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
          ${inp("Margem (%)", "margem_percent", { small: "150% = custo × 2,5" })}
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
  const item = (p, i) => `<div class="pitem">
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
    ${g.itens.map((i) => item(r.pecas[i], i)).join("")}`).join("");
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
    q.dobradicas ? [q.dobradicas, "dobradiças"] : null,
    q.corredicas ? [q.corredicas, "pares de corrediça"] : null,
    q.puxadores ? [q.puxadores, "puxadores"] : null,
    q.varaoMetros ? [`${num(q.varaoMetros, 1)} m`, "varão"] : null,
    q.kitsCorrer ? [q.kitsCorrer, "kit correr"] : null,
    q.pistoes ? [q.pistoes, "pistões"] : null,
    q.vidroM2 ? [`${num(q.vidroM2)} m²`, "vidro"] : null,
    q.espelhoM2 ? [`${num(q.espelhoM2)} m²`, "espelho"] : null,
    ...r.metalon.map((m) => [`${m.barras} barras`, m.nome]),
  ].filter(Boolean);
  const linhas = [
    ...r.chapas.map((c) => [`${c.nome} — ${c.qtd} chapa(s) (${num(c.area)} m² + perda)`, c.custo]),
    ...r.metalon.map((m) => [`${m.nome} — ${m.barras} barra(s) (${num(m.metros, 1)} m + perda)`, m.custo]),
    ["Ferragens, fita, vidro e outros", r.custoFerragens],
    ["Mão de obra", r.maoDeObra],
    ["Custos do orçamento (frete, instalação...)", r.custosExtras],
  ];
  return `<div class="resumo">
    <div class="lbl">Valor para o cliente</div>
    <div class="val">${moeda(r.precoFinal)}</div>
    <div class="mini"><div>Custo total<b>${moeda(r.custoTotal)}</b></div><div>Lucro<b>${moeda(r.lucro)}</b></div><div>× material<b>${num(r.multiplicadorSobreMaterial, 2)}</b></div></div>
    <div class="row"><button class="btn" data-act="pdf" style="flex:1">⬇ Gerar PDF</button><button class="btn wa" data-act="whats" style="flex:1">WhatsApp</button></div>
  </div>
  ${r.avisos.length ? `<div class="aviso"><b>⚠ Confira a tabela de materiais:</b><ul>${r.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
  ${tags.length ? `<div class="tags">${tags.map(([v, l]) => `<span class="tag"><b>${v}</b> ${esc(l)}</span>`).join("")}</div>` : ""}
  <details class="card"><summary>Detalhamento de custos</summary>
    <table class="t">${linhas.filter((l) => l[1]).map(([l, v]) => `<tr><td>${esc(l)}</td><td class="r">${moeda(v)}</td></tr>`).join("")}
    <tr class="tot"><td>Custo total</td><td class="r">${moeda(r.custoTotal)}</td></tr>
    <tr><td>Margem de ${num(r.margemPercent, 1)}%</td><td class="r">${moeda(r.precoBruto - r.custoTotal)}</td></tr>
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

function telaPeca() {
  S.view = telaPeca;
  S.ctx = S.peca;
  const p = S.peca, pr = precosDoOrc();
  const estr = pr.chapas.filter((c) => c.tipo === "estrutural").map((c) => [c.id, `${c.nome} — ${moeda(c.preco)}`]);
  const fund = pr.chapas.filter((c) => c.tipo === "fundo").map((c) => [c.id, `${c.nome} — ${moeda(c.preco)}`]);
  const caix = p.estrutura === "caixaria";
  const fixo = p.estrutura === "valor_fixo";
  shell("orc", `
  <a class="back" href="#/orcamento/${S.orc.id}">← ${esc(S.orc.titulo)}</a>
  <div class="head"><div><h1>${S.pecaIdx < 0 ? "Nova peça" : "Editar peça"}</h1><p>As quantidades são calculadas sozinhas a partir das medidas.</p></div></div>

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

  ${fixo ? "" : `<div class="card"><h2 class="sec">Medidas e material</h2><div class="grid g4">
    ${inp("Largura (cm)", "largura")}
    ${inp("Altura (cm)", "altura")}
    ${p.estrutura === "caixaria" ? inp("Profundidade (cm)", "profundidade") : ""}
    ${p.estrutura !== "so_metalon" ? inp("Espessura MDF (cm)", "espessura") : ""}
  </div>
  ${p.estrutura !== "so_metalon" ? `<div class="grid g2 stack mt">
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

  <div class="card"><h2 class="sec">Portas</h2><div class="grid g3">
    ${inp("De giro", "portasGiro")}${inp("Basculantes", "portasBasculante")}${inp("De correr", "portasCorrer")}
    ${inp("Dessas, de vidro", "portasVidro")}${inp("Dessas, com espelho", "portasEspelho")}<span></span>
    ${sel("Dobradiça", "dobradicaTipo", DOBRADICAS)}${sel("Acabamento", "dobradicaAcabamento", [["normal", "Normal"], ["inox", "Inox"]])}
  </div></div>

  <div class="card"><h2 class="sec">Gavetas</h2><div class="grid g4">
    ${Object.entries(GAVETAS).map(([k, g]) => inp(g.label, "gavetas." + k)).join("")}
    ${Object.entries(GAVETAS).map(([k, g]) => inp("Altura " + g.label.toLowerCase() + " (cm)", "alturasGaveta." + k)).join("")}
    ${inp("Colunas de gavetas", "colunasGavetas", { small: "lado a lado" })}
    ${inp("Divisórias por gaveta", "divisoriasPorGaveta", { small: "tipo com divisórias" })}
  </div></div>

  <div class="card"><h2 class="sec">Puxador</h2><div class="grid g3">
    ${sel("Tipo", "puxadorModo", [["unidade", "Puxador por unidade"], ["varao", "Varão / perfil por metro"], ["nenhum", "Sem puxador (cava / toque)"]], { rr: true })}
    ${p.puxadorModo === "varao" ? sel("Modelo do varão", "varaoId", [["", pr.varoes.length ? "Escolha..." : "Cadastre na Tabela de Materiais"], ...pr.varoes.map((v) => [v.id, `${v.nome} — ${moeda(v.precoMetro)}/m`])]) + sel("Orientação", "varaoOrientacao", [["horizontal", "Horizontal"], ["vertical", "Vertical"]]) : ""}
  </div></div>` : ""}

  <div class="card"><h2 class="sec">Metalon</h2>
    <div id="metalon">${listaMetalonPeca()}</div>
    <div class="row mt"><button class="btn sec sm" data-act="addMetalonPeca">＋ Adicionar perfil</button><span class="sp"></span>${chk("Pintar o metalon", "pintarMetalon")}</div>
  </div>

  <div class="card"><h2 class="sec">Outros itens</h2><p class="muted" style="margin-top:-6px">LED, tampo de pedra, vidro especial, rodízios... com o custo de cada um.</p>
    <div id="outros">${listaOutrosPeca()}</div>
    <button class="btn sec sm mt" data-act="addOutro">＋ Adicionar item</button>
  </div>`}

  <div class="card">${area("Observação interna", "observacaoInterna", { rows: 2, small: "não aparece para o cliente" })}</div>

  ${fixo ? `<div id="prev" hidden></div>` : `<div class="card"><h2 class="sec">Prévia desta peça</h2><div id="prev">${previaHtml()}</div></div>`}

  <div class="savebar"><a class="btn ghost" href="#/orcamento/${S.orc.id}">Cancelar</a><button class="btn lg" data-act="salvarPeca">💾 Salvar peça</button></div>`);
  S.onChange = () => { document.getElementById("prev").innerHTML = previaHtml(); };
}

function fotosHtml() {
  return `${(S.peca.fotos || []).map((f, i) => `<div class="foto"><img src="${esc(f)}" alt=""><button data-act="rmFoto" data-i="${i}">×</button></div>`).join("")}
  <label class="addfoto">＋ Foto<input type="file" accept="image/*" multiple hidden data-file="addFotoPeca"></label>`;
}
function listaMetalonPeca() {
  const pr = precosDoOrc();
  if (!S.peca.metalon.length) return `<p class="muted">Nenhum metalon nesta peça.</p>`;
  return S.peca.metalon.map((m, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
    ${sel("Perfil", `metalon.${i}.perfilId`, [["", "Escolha..."], ...pr.metalon.map((x) => [x.id, x.nome])])}
    ${inp("Metros lineares", `metalon.${i}.metros`)}
    <button class="btn ghost" data-act="rmMetalonPeca" data-i="${i}">🗑️</button></div>`).join("");
}
function listaOutrosPeca() {
  if (!S.peca.outros.length) return "";
  return S.peca.outros.map((m, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
    ${inp("Descrição", `outros.${i}.descricao`, { type: "text" })}
    ${inp("Custo (R$)", `outros.${i}.valor`)}
    <button class="btn ghost" data-act="rmOutro" data-i="${i}">🗑️</button></div>`).join("");
}
function previaHtml() {
  const pr = precosDoOrc();
  const p = S.peca;
  const l = levantamentoPeca(p, pr);
  const q = Math.max(1, +p.quantidade || 1);
  // custo desta peça sozinha (chapas proporcionais, sem arredondar)
  const perda = 1 + pr.perdaPercent / 100;
  let custoChapas = 0;
  for (const [id, a] of Object.entries(l.area)) { const c = pr.chapas.find((x) => x.id === id); if (c) custoChapas += (a * perda) / ((c.largura * c.altura) / 1e4) * c.preco; }
  let custoMet = 0;
  for (const [id, m] of Object.entries(l.metalon)) { const c = pr.metalon.find((x) => x.id === id); if (c && c.comprimento) custoMet += (m * perda) / (c.comprimento / 100) * c.precoBarra; }
  const custo = (custoChapas + custoMet + l.custoDireto) * q;
  const avisos = [];
  if (totalPortas(p) && (+p.portasVidro + +p.portasEspelho) > totalPortas(p)) avisos.push("Vidro + espelho é maior que o total de portas.");
  if (totalPortas(p) && totalGavetas(p) && p.estrutura === "caixaria") avisos.push("Tem portas e gavetas: a altura das portas desconta a altura das gavetas.");
  return `<p style="margin-top:0"><b>${esc(descricaoTecnica(p, pr))}</b></p>
  <p class="muted">Custo aproximado de material${q > 1 ? ` (${q} un.)` : ""}: <b>${moeda(custo)}</b> · o valor final sai no orçamento, com as chapas somadas do projeto todo.</p>
  ${avisos.map((a) => `<div class="aviso">${esc(a)}</div>`).join("")}
  ${l.pecas.length ? `<table class="t"><tr><th>Peça</th><th class="r">Medida (cm)</th><th class="r">Qtd</th></tr>
  ${l.pecas.map((x) => `<tr><td>${esc(x.nome)}${x.material === "fundo" ? " <span class='badge'>6mm</span>" : ""}</td><td class="r">${num(x.largura, 1)} × ${num(x.altura, 1)}</td><td class="r">${x.qtd * q}</td></tr>`).join("")}</table>` : ""}
  <div class="tags mt" style="margin-bottom:0">${[
    [num(l.fita * q, 1) + " m", "fita"], [l.dobradicas * q, "dobradiças"], [l.corredicas * q, "pares corrediça"],
    [l.puxadores * q, "puxadores"], [num(l.varaoMetros * q, 1) + " m", "varão"], [l.pistoes * q, "pistões"], [l.kitsCorrer * q, "kit correr"],
    [num(l.metrosMetalon * q, 1) + " m", "metalon"]].filter(([v]) => parseFloat(String(v).replace(",", ".")) > 0).map(([v, t]) => `<span class="tag"><b>${v}</b> ${t}</span>`).join("")}</div>`;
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

function sanitizarPecaIA(raw, pr, fotos) {
  const base = novaPeca(uid(), pr);
  const p = normalizarPeca({ ...base, ...raw, id: base.id }, pr);
  const nn = (v, d = 0) => (Number.isFinite(+v) && +v >= 0 ? +v : d);
  for (const k of ["largura", "altura", "profundidade", "prateleiras", "divisorias", "portasGiro", "portasBasculante", "portasCorrer", "portasVidro", "portasEspelho", "ripaLargura", "ripaEspaco"]) p[k] = nn(p[k], base[k]);
  p.quantidade = Math.max(1, Math.round(nn(p.quantidade, 1)));
  p.colunasGavetas = Math.max(1, Math.round(nn(p.colunasGavetas, 1)));
  for (const k of Object.keys(GAVETAS)) p.gavetas[k] = Math.round(nn(p.gavetas[k]));
  if (!TIPOS_MOVEL[p.tipo]) p.tipo = "outro";
  if (!ESTRUTURAS[p.estrutura]) p.estrutura = "caixaria";
  if (!pr.chapas.some((c) => c.id === p.chapaId && c.tipo === "estrutural")) p.chapaId = base.chapaId;
  if (!pr.chapas.some((c) => c.id === p.chapaFundoId && c.tipo === "fundo")) p.chapaFundoId = base.chapaFundoId;
  if (!DOBRADICAS[p.dobradicaTipo]) p.dobradicaTipo = base.dobradicaTipo;
  if (!["normal", "inox"].includes(p.dobradicaAcabamento)) p.dobradicaAcabamento = "normal";
  if (!["unidade", "varao", "nenhum"].includes(p.puxadorModo)) p.puxadorModo = "unidade";
  p.metalon = p.metalon.filter((m) => pr.metalon.some((x) => x.id === m.perfilId)).map((m) => ({ perfilId: m.perfilId, metros: nn(m.metros) }));
  p.outros = p.outros.map((o) => ({ descricao: String(o.descricao || ""), valor: nn(o.valor) }));
  if (p.estrutura !== "caixaria") p.profundidade = p.profundidade || 0;
  p.fotos = fotos.slice();
  return p;
}

// ---------------- tabela de materiais ----------------
function abrirMateriais() { S.ed = clone(S.precos); telaMateriais(); }
function telaMateriais() {
  S.view = telaMateriais;
  S.ctx = S.ed;
  const e = S.ed;
  shell("mat", `
  <div class="head"><div><h1>Tabela de Materiais</h1><p>Valores base para os cálculos de marcenaria</p></div>
    <button class="btn sec" data-act="restaurar">↺ Restaurar padrões</button></div>

  <div class="card accent"><h2 class="sec">Chapas de MDF</h2>
    <p class="muted" style="margin-top:-6px">Cadastre todos os padrões que você usa (Branco, Concrete, Freijó, Âmago...). Estrutural = 15/18mm; Fundo = 6mm.</p>
    ${e.chapas.map((c, i) => `<div class="listrow" style="grid-template-columns:2.4fr 1.1fr 1fr .8fr .8fr auto">
      ${inp("Nome / padrão", `chapas.${i}.nome`, { type: "text" })}
      ${sel("Uso", `chapas.${i}.tipo`, [["estrutural", "Estrutural"], ["fundo", "Fundo 6mm"]])}
      ${inp("Preço chapa (R$)", `chapas.${i}.preco`)}
      ${inp("Larg. (cm)", `chapas.${i}.largura`)}
      ${inp("Alt. (cm)", `chapas.${i}.altura`)}
      <button class="btn ghost" data-act="rmItem" data-lista="chapas" data-i="${i}">🗑️</button></div>`).join("")}
    <button class="btn sec sm" data-act="addChapa">＋ Adicionar chapa</button>
  </div>

  <div class="card"><h2 class="sec">Ferragens e acabamentos</h2><div class="grid g4">
    ${inp("Fita de borda (R$/m)", "fitaPorMetro")}
    ${inp("Corrediça telescópica (R$/par)", "corredicaPar")}
    ${inp("Kit porta de correr (R$/kit)", "kitCorrer")}
    ${inp("Pistão basculante (R$/un)", "pistao")}
    ${inp("Puxador por unidade (R$)", "puxadorUnidade")}
    ${inp("Vidro (R$/m²)", "vidroM2")}
    ${inp("Espelho (R$/m²)", "espelhoM2")}
  </div></div>

  <div class="card"><h2 class="sec">Dobradiças</h2><div class="grid g2 stack">
    <div><p class="muted" style="margin-top:0"><b>Normal</b> (R$/un)</p><div class="grid g2">${Object.entries(DOBRADICAS).map(([k, l]) => inp(l, `dobradicas.normal.${k}`)).join("")}</div></div>
    <div><p class="muted" style="margin-top:0"><b>Inox</b> (R$/un)</p><div class="grid g2">${Object.entries(DOBRADICAS).map(([k, l]) => inp(l, `dobradicas.inox.${k}`)).join("")}</div></div>
  </div></div>

  <div class="card"><h2 class="sec">Puxador varão — modelos por metro</h2>
    ${e.varoes.length ? "" : `<p class="muted">Nenhum modelo cadastrado ainda.</p>`}
    ${e.varoes.map((v, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr auto">
      ${inp("Modelo / cor", `varoes.${i}.nome`, { type: "text" })}${inp("R$ por metro", `varoes.${i}.precoMetro`)}
      <button class="btn ghost" data-act="rmItem" data-lista="varoes" data-i="${i}">🗑️</button></div>`).join("")}
    <button class="btn sec sm" data-act="addVarao">＋ Adicionar modelo</button>
  </div>

  <div class="card"><h2 class="sec">Metalon</h2>
    ${e.metalon.map((m, i) => `<div class="listrow" style="grid-template-columns:2fr 1fr 1fr auto">
      ${inp("Perfil", `metalon.${i}.nome`, { type: "text" })}${inp("Preço da barra (R$)", `metalon.${i}.precoBarra`)}${inp("Barra (cm)", `metalon.${i}.comprimento`)}
      <button class="btn ghost" data-act="rmItem" data-lista="metalon" data-i="${i}">🗑️</button></div>`).join("")}
    <button class="btn sec sm" data-act="addMetalon">＋ Adicionar perfil</button>
    <div class="grid g3 mt">${inp("Pintura do metalon (R$/metro)", "pinturaMetalonPorMetro")}</div>
  </div>

  <div class="card"><h2 class="sec">Perda, mão de obra e margem</h2><div class="grid g4">
    ${inp("Perda nas chapas e metalon (%)", "perdaPercent", { cls: "span2" })}
    ${inp("Margem padrão (%)", "margemPercent", { cls: "span2", small: "150% = custo × 2,5" })}
    ${sel("Mão de obra", "maoDeObra.modo", [["nenhum", "Já está dentro da margem"], ["por_chapa", "Valor por chapa estrutural"], ["percentual", "% sobre o material"]], { rr: true, cls: "span2" })}
    ${e.maoDeObra.modo !== "nenhum" ? inp(e.maoDeObra.modo === "por_chapa" ? "R$ por chapa" : "% sobre material", "maoDeObra.valor", { cls: "span2" }) : ""}
  </div>
  <p class="muted mt">Margem padrão vale para orçamentos novos. Cada orçamento pode ter a sua margem.</p></div>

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

// ---------------- ações ----------------
const ACOES = {
  async sair() { await db.sair(); S.user = null; S.precos = null; location.hash = "#/"; route(); },
  novoForm() { S.novo = true; telaLista(); },
  cancelNovo() { S.novo = false; telaLista(); },
  filtro(b) { S.filtro = b.dataset.v; telaLista(); },

  pdf() { salvarAgora(); abrirPdf(S.orc, precosDoOrc()); },
  whats() {
    salvarAgora();
    abrirWhatsApp(S.orc, precosDoOrc(), S.precos.whatsappModo || "web");
    toast(S.orc.cliente_telefone ? "Abrindo a conversa no WhatsApp (mensagem também copiada)" : "Sem WhatsApp do cliente: escolha o contato. A mensagem foi copiada.");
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
  addMetalonPeca() { S.peca.metalon.push({ perfilId: precosDoOrc().metalon[0]?.id || "", metros: 0 }); rerender(); },
  rmMetalonPeca(b) { S.peca.metalon.splice(+b.dataset.i, 1); rerender(); },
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
      const r = await db.analisarMovel({
        descricao: ia.descricao, imagens: ia.fotos,
        chapas: pr.chapas.map(({ id, nome, tipo }) => ({ id, nome, tipo })),
        perfis: pr.metalon.map(({ id, nome }) => ({ id, nome })),
        varoes: pr.varoes.map(({ id, nome }) => ({ id, nome })),
      });
      ia.resultado = { ...r, pecas: (r.pecas || []).map((p) => sanitizarPecaIA(p, pr, [])) };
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

  addChapa() { S.ed.chapas.push({ id: "ch_" + uid(), nome: "MDF ", tipo: "estrutural", preco: 0, largura: 275, altura: 183 }); rerender(); },
  addVarao() { S.ed.varoes.push({ id: "var_" + uid(), nome: "", precoMetro: 0 }); rerender(); },
  addMetalon() { S.ed.metalon.push({ id: "met_" + uid(), nome: "Metalon ", precoBarra: 0, comprimento: 600 }); rerender(); },
  rmItem(b) {
    const l = b.dataset.lista;
    if (l === "chapas" && S.ed.chapas.length <= 1) return toast("Precisa ter pelo menos uma chapa.", true);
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

route();
