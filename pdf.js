// Gera o orçamento para o cliente (abre em nova aba e chama "Imprimir / Salvar como PDF")
import { calcularOrcamento, descricaoTecnica, moeda, normalizarPrecos, TIPOS_MOVEL } from "./calc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const data = (d = new Date()) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export function condicoesDoOrcamento(orc, precos) {
  const p = normalizarPrecos(precos).pdf;
  const c = orc.condicoes || {};
  return {
    entradaPercent: c.entradaPercent ?? p.entradaPercent,
    prazoDias: c.prazoDias ?? p.prazoDias,
    validadeDias: c.validadeDias ?? p.validadeDias,
    parcelas: c.parcelas ?? p.parcelas,
    observacoes: Array.isArray(c.observacoes) ? c.observacoes : p.observacoes,
    mostrarValorItens: c.mostrarValorItens ?? false,
    mostrarFotos: c.mostrarFotos ?? true,
  };
}

export function montarHtmlPdf(orc, precosRaw) {
  const precos = normalizarPrecos(precosRaw);
  const r = calcularOrcamento({ pecas: orc.pecas, custos: orc.custos, margemPercent: orc.margem_percent, desconto: orc.desconto }, precos);
  const cond = condicoesDoOrcamento(orc, precos);
  cond.mostrarFotos = cond.mostrarFotos && r.pecas.some((p) => p.fotos?.length);
  const emp = precos.empresa;
  const entrada = r.precoFinal * (cond.entradaPercent / 100);
  const restante = r.precoFinal - entrada;
  const cor = "#8B3510";

  const linhas = r.pecas.map((p, i) => {
    const titulo = p.nome || [p.ambiente, TIPOS_MOVEL[p.tipo]].filter(Boolean).join(" — ");
    const qtd = Math.max(1, +p.quantidade || 1);
    const foto = cond.mostrarFotos && p.fotos?.[0] ? `<img src="${esc(p.fotos[0])}" style="width:110px;height:82px;object-fit:cover;border-radius:4px;border:1px solid #e5e5e5;">` : "";
    return `<tr style="background:${i % 2 ? "#F9F9F9" : "#fff"};border-bottom:1px solid #eee;page-break-inside:avoid;">
      <td style="padding:10px 8px;vertical-align:top;color:#999;width:28px;">${String(i + 1).padStart(2, "0")}</td>
      ${cond.mostrarFotos ? `<td style="padding:10px 8px;vertical-align:top;width:120px;">${foto}</td>` : ""}
      <td style="padding:10px 8px;vertical-align:top;">
        <div style="font-size:12px;font-weight:bold;color:#222;margin-bottom:3px;">${esc(titulo)}${qtd > 1 ? ` <span style="color:${cor}">(${qtd} un.)</span>` : ""}</div>
        ${p.descricao ? `<div style="font-size:11px;color:#444;margin-bottom:3px;">${esc(p.descricao)}</div>` : ""}
        <div style="font-size:10px;color:#777;">${esc(descricaoTecnica(p, precos))}</div>
      </td>
      ${cond.mostrarValorItens ? `<td style="padding:10px 8px;vertical-align:top;text-align:right;white-space:nowrap;font-weight:bold;">${moeda(r.precoPorPeca[i])}</td>` : ""}
    </tr>`;
  }).join("");

  const logo = emp.logoUrl
    ? `<img src="${esc(emp.logoUrl)}" style="height:56px;width:auto;">`
    : `<div style="font-size:22px;font-weight:800;letter-spacing:2px;color:${cor};">MACENA</div><div style="font-size:9px;letter-spacing:3px;color:#666;">MÓVEIS PLANEJADOS</div>`;

  const obs = [...cond.observacoes.filter((o) => o.trim()), `Proposta válida por ${cond.validadeDias} dias a partir da data de emissão.`]
    .map((o) => `<tr><td style="color:${cor};font-size:14px;padding-right:8px;vertical-align:top;">&#10003;</td><td style="font-size:11px;padding-bottom:6px;line-height:1.5;">${esc(o)}</td></tr>`).join("");

  const caixa = (t, v, s) => `<td style="width:32%;vertical-align:top;border:1px solid #e0e0e0;border-top:3px solid #C0521A;padding:12px;">
    <div style="font-size:10px;color:#888;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">${t}</div>
    <div style="font-size:19px;font-weight:bold;color:#222;margin-bottom:4px;">${v}</div><div style="font-size:10px;color:#666;">${s}</div></td>`;

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Orçamento ${esc(orc.numero ? "Nº " + orc.numero + " — " : "")}${esc(orc.cliente_nome || orc.titulo)}</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#222;padding:32px 38px;max-width:860px;margin:auto}
h2{font-size:13px;color:${cor};text-transform:uppercase;letter-spacing:1px;margin:22px 0 10px}
.bar{position:sticky;top:0;background:#fff;padding:8px 0 14px;text-align:right}
.bar button{background:${cor};color:#fff;border:0;padding:10px 18px;border-radius:6px;font-weight:bold;font-size:13px;cursor:pointer}
@media print{.bar{display:none}body{padding:18px 24px;-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>
<div class="bar"><button onclick="window.print()">Salvar PDF / Imprimir</button></div>
<table width="100%" style="border-collapse:collapse"><tr>
<td style="vertical-align:middle">${logo}</td>
<td style="text-align:right;vertical-align:middle;font-size:11px;color:#333;line-height:1.6">
${orc.numero ? `<strong>Orçamento Nº ${orc.numero}</strong><br>` : ""}<strong>Data:</strong> ${data()}</td></tr></table>
<div style="height:2px;background:${cor};margin:14px 0 16px"></div>
<div style="line-height:1.7"><strong>Cliente:</strong> ${esc(orc.cliente_nome || "—")}${orc.cliente_telefone ? ` &nbsp;·&nbsp; ${esc(orc.cliente_telefone)}` : ""}<br>
${orc.cliente_endereco ? `<strong>Endereço:</strong> ${esc(orc.cliente_endereco)}<br>` : ""}<strong>Projeto:</strong> ${esc(orc.titulo || "—")}</div>
<h2>Itens do projeto</h2>
<table width="100%" style="border-collapse:collapse"><tr style="background:#F2F2F2">
<td style="padding:7px 8px;font-size:9px;font-weight:bold;color:#666;text-transform:uppercase">Nº</td>
${cond.mostrarFotos ? `<td style="padding:7px 8px;font-size:9px;font-weight:bold;color:#666;text-transform:uppercase">Imagem</td>` : ""}
<td style="padding:7px 8px;font-size:9px;font-weight:bold;color:#666;text-transform:uppercase">Descrição</td>
${cond.mostrarValorItens ? `<td style="padding:7px 8px;font-size:9px;font-weight:bold;color:#666;text-transform:uppercase;text-align:right">Valor</td>` : ""}</tr>
${linhas || `<tr><td colspan="4" style="padding:16px;color:#999;text-align:center;font-style:italic">Nenhum item adicionado</td></tr>`}</table>
<h2>Observações</h2><table style="border-collapse:collapse">${obs}</table>
${r.desconto > 0 ? `<table width="100%" style="border-collapse:collapse;margin-top:18px"><tr><td style="padding:6px 16px;color:#666">Valor dos itens</td><td style="padding:6px 16px;text-align:right;color:#666">${moeda(r.precoBruto)}</td></tr><tr><td style="padding:6px 16px;color:#666">Desconto</td><td style="padding:6px 16px;text-align:right;color:#666">− ${moeda(r.desconto)}</td></tr></table>` : ""}
<table width="100%" style="border-collapse:collapse;margin-top:${r.desconto > 0 ? 4 : 22}px"><tr style="background:#7B2F0A">
<td style="padding:14px 16px;color:#fff;font-size:10px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">Valor total do projeto</td>
<td style="padding:14px 16px;color:#fff;font-size:22px;font-weight:bold;text-align:right;white-space:nowrap">${moeda(r.precoFinal)}</td></tr></table>
<h2>Condições de pagamento</h2>
<table width="100%" style="border-collapse:collapse"><tr>
${caixa(`Entrada · ${cond.entradaPercent}%`, moeda(entrada), "Na aprovação do projeto")}<td style="width:2%"></td>
${caixa(`Entrega · ${100 - cond.entradaPercent}%`, moeda(restante), "No ato da entrega")}<td style="width:2%"></td>
${caixa("Parcelamento", `Até ${cond.parcelas}x`, "Com acréscimo da maquineta")}</tr></table>
<h2>Prazo de entrega</h2>
<div style="border:1px solid #ddd;padding:12px 14px;font-size:12px;font-weight:bold">${cond.prazoDias} dias após a confirmação do pagamento da entrada</div>
<div style="margin-top:30px;border-top:1px solid #ddd;padding-top:12px;text-align:center;font-size:10px;color:#888">
${esc(emp.nome)}${emp.email ? " · " + esc(emp.email) : ""}${emp.telefone ? " · " + esc(emp.telefone) : ""}</div>
</body></html>`;
}

export function abrirPdf(orc, precos) {
  const html = montarHtmlPdf(orc, precos);
  const w = window.open("", "_blank");
  if (!w) {
    // Bloqueador de pop-up: abre na mesma aba
    const blob = new Blob([html], { type: "text/html" });
    location.href = URL.createObjectURL(blob);
    return;
  }
  w.document.open(); w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 700);
}

export function linkWhatsApp(orc, precos) {
  const pr = normalizarPrecos(precos);
  const r = calcularOrcamento({ pecas: orc.pecas, custos: orc.custos, margemPercent: orc.margem_percent, desconto: orc.desconto }, pr);
  const cond = condicoesDoOrcamento(orc, pr);
  const itens = r.pecas.map((p) => `• ${p.nome || [p.ambiente, TIPOS_MOVEL[p.tipo]].filter(Boolean).join(" — ")}${(+p.quantidade || 1) > 1 ? ` (${p.quantidade} un.)` : ""}`).join("\n");
  const txt = `Olá${orc.cliente_nome ? ", " + orc.cliente_nome.split(" ")[0] : ""}! Segue o orçamento da ${pr.empresa.nome}:\n\n*${orc.titulo}*\n${itens}\n\n*Valor total: ${moeda(r.precoFinal)}*\nEntrada de ${cond.entradaPercent}% (${moeda(r.precoFinal * cond.entradaPercent / 100)}) e o restante na entrega, ou em até ${cond.parcelas}x no cartão.\nPrazo de entrega: ${cond.prazoDias} dias após a entrada.\nProposta válida por ${cond.validadeDias} dias.\n\nEstou enviando o PDF com os detalhes.`;
  const tel = (orc.cliente_telefone || "").replace(/\D/g, "");
  const numero = tel ? (tel.length <= 11 ? "55" + tel : tel) : "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(txt)}`;
}
