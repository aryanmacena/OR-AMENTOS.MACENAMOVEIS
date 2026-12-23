// Gera o orçamento para o cliente no layout Macena (mesmo visual dos PDFs da empresa)
import { calcularOrcamento, descricaoTecnica, moeda, normalizarPrecos, nomeItem } from "./calc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const negrito = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const hoje = () => new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export function condicoesDoOrcamento(orc, precos) {
  const p = normalizarPrecos(precos).pdf;
  const c = orc.condicoes || {};
  return {
    modoPdf: c.modoPdf ?? p.modoPdf ?? "ambiente",
    entradaModo: c.entradaModo ?? "percentual",
    entradaPercent: c.entradaPercent ?? p.entradaPercent,
    entradaValor: c.entradaValor ?? 0,
    prazoDias: c.prazoDias ?? p.prazoDias,
    prazoTexto: c.prazoTexto ?? "",
    validadeDias: c.validadeDias ?? p.validadeDias,
    parcelas: c.parcelas ?? p.parcelas,
    observacoes: Array.isArray(c.observacoes) ? c.observacoes : p.observacoes,
    mostrarDetalhes: c.mostrarDetalhes ?? false,
    mostrarFotos: c.mostrarFotos ?? false,
    valorAmbiente: c.valorAmbiente || {},
  };
}

export function calcularDoOrcamento(orc, precos) {
  const pr = normalizarPrecos(precos);
  const c = orc.condicoes || {};
  const mult = +c.multiplicador > 0 ? +c.multiplicador : orc.margem_percent != null ? 1 + orc.margem_percent / 100 : pr.multiplicador;
  return calcularOrcamento({
    pecas: orc.pecas, custos: orc.custos, multiplicador: mult,
    desconto: orc.desconto, valorAmbiente: c.valorAmbiente,
  }, pr);
}

export function pagamento(orc, precos, total) {
  const cond = condicoesDoOrcamento(orc, precos);
  const fixo = cond.entradaModo === "valor";
  const entrada = fixo ? Math.min(+cond.entradaValor || 0, total) : total * ((+cond.entradaPercent || 0) / 100);
  return {
    entrada, restante: total - entrada, fixo,
    rotEntrada: fixo ? "ENTRADA" : `ENTRADA · ${cond.entradaPercent}%`,
    rotEntrega: fixo ? "ENTREGA" : `ENTREGA · ${100 - cond.entradaPercent}%`,
    prazo: (cond.prazoTexto || "").trim() || `${cond.prazoDias} dias após a confirmação do pagamento da entrada`,
  };
}

// Junta as peças marcadas como "um móvel só" (mesmo juntoId) numa linha só, com o valor somado
export function linhasDoGrupo(r, itens) {
  const out = [], porId = {};
  for (const i of itens) {
    const p = r.pecas[i], id = p.juntoId;
    if (id && porId[id]) { porId[id].indices.push(i); porId[id].preco += r.precoPorPeca[i]; continue; }
    const linha = { indices: [i], preco: r.precoPorPeca[i], nome: (id && p.juntoNome) || nomeItem(p) };
    if (id) porId[id] = linha;
    out.push(linha);
  }
  return out;
}

export function montarHtmlPdf(orc, precosRaw, opts = {}) {
  const { autoPrint = true, barra = true } = opts;
  const precos = normalizarPrecos(precosRaw);
  const r = calcularDoOrcamento(orc, precos);
  const cond = condicoesDoOrcamento(orc, precos);
  const pg = pagamento(orc, precos, r.precoFinal);
  const emp = precos.empresa;
  const porItem = cond.modoPdf === "item";
  const logo = emp.logoUrl || new URL("logo-macena.png", document.baseURI).href;

  const linhaItem = (l) => {
    const ps = l.indices.map((i) => r.pecas[i]), p = ps[0];
    const q = ps.length === 1 ? Math.max(1, +p.quantidade || 1) : 1;
    const det = cond.mostrarDetalhes ? ps.map((x) => [x.estrutura !== "valor_fixo" ? x.descricao : "", descricaoTecnica(x, precos)].filter(Boolean).join(" · ")).filter(Boolean).join(" + ") : "";
    const fp = ps.find((x) => x.fotos?.[0]);
    const foto = cond.mostrarFotos && fp ? `<img class="foto" src="${esc(fp.fotos[0])}" alt="">` : "";
    return `<div class="item">${foto}<div class="nome">${esc(l.nome)}${q > 1 ? ` (${q} un.)` : ""}${det ? `<div class="det">${esc(det)}</div>` : ""}</div>
      ${porItem && l.preco >= 0.005 ? `<div class="preco">${moeda(l.preco)}</div>` : ""}</div>`;
  };

  const blocos = r.grupos.map((g) => {
    const cab = g.nome ? `<div class="grupo">${esc(g.nome.toUpperCase())}</div>` : "";
    const itens = linhasDoGrupo(r, g.itens).map(linhaItem).join("");
    const sub = !porItem ? `<div class="subtotal"><span>VALOR TOTAL ${g.nome ? artigo(g.nome) + esc(g.nome.toUpperCase()) : "DOS ITENS"}</span><b>${moeda(g.valor)}</b></div>` : "";
    return `<div class="bloco">${cab}${itens}${sub}</div>`;
  }).join("") || `<div class="item"><div class="nome" style="color:#999">Nenhum item adicionado</div></div>`;

  const obs = [...cond.observacoes.map((o) => String(o).trim()).filter((o) => o && !/proposta v[aá]lida/i.test(o)),
    `Proposta válida por ${cond.validadeDias} dias a partir da data de emissão`]
    .map((o) => `<div class="obs"><span class="ck">✔️</span>${negrito(o)}</div>`).join("");

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Orçamento — ${esc(orc.cliente_nome || orc.titulo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=IBM+Plex+Sans+Condensed:wght@400;700&family=Barlow:wght@400;600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html{background:#e9e6e2}
body{font-family:Inter,Arial,sans-serif;color:#2d2d2d;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pagina{width:930px;min-height:1315px;margin:20px auto;background:#fff;padding:36px 60px 30px 58px;box-shadow:0 4px 24px rgba(0,0,0,.12)}
.topo{display:flex;justify-content:space-between;align-items:flex-end;padding:0 0 12px 8px;border-bottom:1.5px solid #8b4513}
.topo img{height:100px;width:auto;display:block}
.data{font-size:17px;padding-right:10px}
.data b,.cliente b{font-weight:700}
.cliente{font-size:17px;margin:${porItem ? 26 : 8}px 0 0 6px}
.titulo{font-family:"Barlow","DIN Next LT Pro",Arial,sans-serif;font-size:25px;color:#8b4513;letter-spacing:.2px;margin:${porItem ? 22 : 30}px 0 14px 2px;text-transform:uppercase}
.grupo{background:#f7f7f5;font-size:13px;font-weight:700;color:#6b6b6b;padding:7px 37px;margin-top:4px}
.item{display:flex;align-items:center;gap:14px;border-bottom:.75px solid #e8e8e8;padding:8px 14px 8px 33px;min-height:34px;page-break-inside:avoid;break-inside:avoid}
.item .nome{flex:1;font-size:15px}
.item .det{font-size:12px;color:#8a8a8a;margin-top:3px}
.item .preco{font-size:15px;white-space:nowrap}
.item .foto{width:96px;height:68px;object-fit:cover;border-radius:4px;border:1px solid #e8e8e8}
.subtotal{display:flex;justify-content:space-between;align-items:center;background:#e79256;color:#fff;border-radius:6px;margin:0 0 9px;padding:0 10px 0 22px;height:52px;box-shadow:0 2px 4px rgba(0,0,0,.12);font-family:"IBM Plex Sans Condensed",Arial,sans-serif;page-break-inside:avoid;break-inside:avoid}
.subtotal span{font-size:21px;letter-spacing:.3px}
.subtotal b{font-size:34px;font-weight:700}
.bloco{page-break-inside:auto}
.obs{font-size:15px;color:#6b6b6b;margin:0 0 6px 0;line-height:21px}
.obs .ck{margin-right:4px}
.obs b{font-weight:700}
.desc{display:flex;justify-content:space-between;font-size:15px;color:#6b6b6b;padding:4px 20px}
.total{display:flex;justify-content:space-between;align-items:center;background:#8b4513;color:#fff;border-radius:8px;height:75px;padding:0 20px 0 21px;margin-top:28px;font-family:"Barlow","DIN Next LT Pro",Arial,sans-serif;page-break-inside:avoid;break-inside:avoid}
.total span{font-size:21px}
.total b{font-size:36px;font-weight:600}
.cards{display:flex;gap:15px;page-break-inside:avoid;break-inside:avoid}
.card{flex:1;background:#f7f7f5;border:1.5px solid #e8e8e8;border-top:4px solid #8b4513;border-radius:0 0 8px 8px;height:112px;padding:10px 14px}
.card .r{font-size:14px;color:#6b6b6b}
.card .v{font-family:"Barlow","DIN Next LT Pro",Arial,sans-serif;font-size:22px;font-weight:600;margin:10px 0 6px}
.card .s{font-size:14px;color:#6b6b6b}
.prazo-r{font-size:16px;color:#6b6b6b;margin:-4px 0 6px 4px}
.prazo{border:1.5px solid #e8e8e8;border-radius:6px;font-size:17px;font-weight:700;padding:11px 10px;min-height:46px}
.rodape{margin-top:34px;text-align:center;font-size:12px;color:#9a9a9a}
.barra{position:sticky;top:0;z-index:2;text-align:center;padding:10px;background:#e9e6e2}
.barra button{background:#8b4513;color:#fff;border:0;padding:11px 22px;border-radius:7px;font:700 14px Inter,Arial;cursor:pointer}
@page{size:A4;margin:0}
@media print{html{background:#fff}.barra{display:none}.pagina{margin:0;box-shadow:none;zoom:.8538;min-height:0}}
html,body{overflow-x:hidden}
</style></head><body>
${barra ? `<div class="barra"><button onclick="window.print()">⬇ Salvar PDF / Imprimir</button></div>` : ""}
<div class="pagina">
  <div class="topo"><img src="${esc(logo)}" alt="${esc(emp.nome)}"><div class="data"><b>Data:</b>&nbsp; ${hoje()}</div></div>
  <div class="cliente"><b>Cliente:</b> ${esc(orc.cliente_nome || "—")}</div>
  <div class="titulo">Itens do projeto</div>
  ${blocos}
  <div class="titulo" style="margin-top:${porItem ? 28 : 12}px">Observações</div>
  ${obs}
  ${r.desconto > 0 ? `<div style="margin-top:18px"><div class="desc"><span>Valor dos itens</span><span>${moeda(r.precoBruto)}</span></div><div class="desc"><span>Desconto</span><span>− ${moeda(r.desconto)}</span></div></div>` : ""}
  <div class="total" ${r.desconto > 0 ? 'style="margin-top:8px"' : ""}><span>VALOR TOTAL DO PROJETO</span><b>${moeda(r.precoFinal)}</b></div>
  <div class="titulo">Condições de pagamento</div>
  <div class="cards">
    <div class="card"><div class="r">${pg.rotEntrada}</div><div class="v">${moeda(pg.entrada)}</div><div class="s">Na aprovação do projeto</div></div>
    <div class="card"><div class="r">${pg.rotEntrega}</div><div class="v">${moeda(pg.restante)}</div><div class="s">No ato da entrega</div></div>
    <div class="card"><div class="r">PARCELAMENTO</div><div class="v">Até ${esc(cond.parcelas)}x</div><div class="s">Com acréscimo da maquineta</div></div>
  </div>
  <div class="titulo">Prazos</div>
  <div class="prazo-r">PRAZO DE ENTREGA</div>
  <div class="prazo">${esc(pg.prazo)}</div>
</div>
<script>
  // Na tela pequena (celular), encolhe a folha para caber na largura
  function caber() { var pg = document.querySelector(".pagina"); if (!pg) return; var w = document.documentElement.clientWidth; pg.style.zoom = w < 960 ? (w / 960) : ""; }
  caber(); window.addEventListener("resize", caber);
  window.addEventListener("beforeprint", function () { var pg = document.querySelector(".pagina"); if (pg) pg.style.zoom = ""; });
  window.addEventListener("afterprint", caber);
  ${autoPrint ? `// Espera fontes e imagens carregarem antes de abrir a impressão
  window.addEventListener("load", function () { (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { window.print(); }, 300); }); });` : ""}
</script>
</body></html>`;
}

// "DA SALA", "DO QUARTO", "DOS QUARTOS"...
function artigo(nome) {
  const n = nome.trim().toLowerCase().split(/\s+/)[0] || "";
  if (/^(quartos|banheiros|closets|escritórios)$/.test(n)) return "DOS ";
  if (/^(salas|cozinhas|varandas|lavanderias|suítes|suites)$/.test(n)) return "DAS ";
  if (/(a|ã|ade|agem|ção|são|ite|ite)$/.test(n) && !/^(sofá|clima|sistema)$/.test(n)) return "DA ";
  if (/^(itens|intes)$/.test(n)) return "DOS ";
  return "DO ";
}

// Mostra o PDF dentro do app, com botão para voltar ao orçamento
export function abrirPdf(orc, precos) {
  const html = montarHtmlPdf(orc, precos, { autoPrint: false, barra: false });
  document.getElementById("visorpdf")?.remove();
  const v = document.createElement("div");
  v.id = "visorpdf";
  v.innerHTML = `<div class="vpbar"><button class="btn sec" data-v="voltar">← Voltar ao orçamento</button><span class="sp"></span>
    <button class="btn" data-v="imprimir">⬇ Salvar PDF / Imprimir</button></div><iframe title="PDF do orçamento"></iframe>`;
  document.body.appendChild(v);
  document.body.classList.add("com-visor");
  const fr = v.querySelector("iframe");
  fr.srcdoc = html;
  const fechar = () => { v.remove(); document.body.classList.remove("com-visor"); window.removeEventListener("popstate", aoVoltar); };
  const aoVoltar = () => fechar();
  history.pushState({ visorPdf: true }, "", location.href);
  window.addEventListener("popstate", aoVoltar);
  v.addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    if (b.dataset.v === "voltar") { if (history.state?.visorPdf) history.back(); else fechar(); }
    if (b.dataset.v === "imprimir") {
      try { fr.contentWindow.focus(); fr.contentWindow.print(); }
      catch { const w = window.open(URL.createObjectURL(new Blob([montarHtmlPdf(orc, precos)], { type: "text/html" })), "_blank"); if (!w) location.href = URL.createObjectURL(new Blob([montarHtmlPdf(orc, precos)], { type: "text/html" })); }
    }
  });
}

export function mensagemWhatsApp(orc, precos) {
  const pr = normalizarPrecos(precos);
  const r = calcularDoOrcamento(orc, pr);
  const cond = condicoesDoOrcamento(orc, pr);
  const pg = pagamento(orc, pr, r.precoFinal);
  const porItem = cond.modoPdf === "item";
  const linhas = r.grupos.map((g) => {
    const itens = linhasDoGrupo(r, g.itens).map((l) => `• ${l.nome}${porItem && l.preco >= 0.005 ? ` — ${moeda(l.preco)}` : ""}`).join("\n");
    return `${g.nome ? `*${g.nome}*\n` : ""}${itens}${!porItem ? `\n_Total ${g.nome || "dos itens"}: ${moeda(g.valor)}_` : ""}`;
  }).join("\n\n");
  return `Olá${orc.cliente_nome ? ", " + orc.cliente_nome.split(" ")[0] : ""}! Segue o orçamento da ${pr.empresa.nome}:\n\n${linhas}\n\n*Valor total: ${moeda(r.precoFinal)}*\nEntrada de ${moeda(pg.entrada)} na aprovação e ${moeda(pg.restante)} na entrega, ou em até ${cond.parcelas}x no cartão.\nPrazo de entrega: ${pg.prazo}.\nProposta válida por ${cond.validadeDias} dias.\n\nEstou enviando o PDF com os detalhes.`;
}

// Abre a conversa do cliente já com a mensagem.
// Computador: WhatsApp Web direto na conversa, sempre na MESMA aba (reaproveita a aba aberta pelo app),
// ou o programa WhatsApp do computador. Celular: app do WhatsApp.
export function abrirWhatsApp(orc, precos, modo = "web") {
  const texto = mensagemWhatsApp(orc, precos);
  const tel = (orc.cliente_telefone || "").replace(/\D/g, "");
  const numero = tel ? (tel.length <= 11 ? "55" + tel : tel) : "";
  const celular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const q = `${numero ? `phone=${numero}&` : ""}text=${encodeURIComponent(texto)}`;
  try { navigator.clipboard?.writeText(texto); } catch {}
  if (celular) { location.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`; return; }
  if (modo === "app") { location.href = `whatsapp://send?${q}`; return; }
  const w = window.open(`https://web.whatsapp.com/send?${q}`, "whatsapp_macena");
  try { w?.focus(); } catch {}
}
