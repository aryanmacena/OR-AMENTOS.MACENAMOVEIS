// Motor de cálculo — Macena Móveis Planejados
// Medidas em centímetros. Áreas em m². Valores em R$.

export const TIPOS_MOVEL = {
  armario_superior: "Armário Superior",
  armario_inferior: "Armário Inferior",
  torre: "Torre",
  gaveteiro: "Gaveteiro",
  balcao: "Balcão",
  nicho: "Nicho",
  painel: "Painel",
  closet: "Closet",
  guarda_roupa: "Guarda-roupa",
  rack_tv: "Rack / TV",
  cristaleira: "Cristaleira",
  sapateira: "Sapateira",
  estante: "Estante",
  mesa: "Mesa / Bancada",
  peca_avulsa: "Peça Avulsa",
  outro: "Outro",
};

export const ESTRUTURAS = {
  caixaria: "Móvel padrão (caixaria)",
  painel_liso: "Painel decorativo liso",
  painel_ripado: "Painel decorativo ripado",
  so_metalon: "Só metalon / sem MDF",
  valor_fixo: "Serviço / valor fechado (sem cálculo)",
};

export const ALTURAS_DOBRADICA = { reta: "Reta", alta: "Alta", super_alta: "Super alta" };
export const MODELOS_DOBRADICA = { sem_pistao: "Sem pistão", com_pistao: "Com pistão", inox: "Com pistão inox" };
export const TIPOS_CORREDICA = { telescopica: "Telescópica comum", amortecimento: "Com amortecimento", toque: "De toque (push)", oculta: "Oculta" };
export const ACABAMENTOS = { nenhum: "Sem pintura", pintura: "Pintura", laca: "Laqueamento" };
export const CORES_LED = { quente: "Branco quente", frio: "Branco frio", natural: "Branco natural", rgb: "RGB / colorida" };
export const TIPOS_PISTAO = { normal: "Normal", inverso: "Inverso" };

export const GAVETAS = {
  normal: { label: "Gaveta normal", alturaPadrao: 15 },
  gavetao: { label: "Gavetão", alturaPadrao: 25 },
  sapateira: { label: "Sapateira", alturaPadrao: 15 },
  com_divisorias: { label: "Com divisórias", alturaPadrao: 15 },
};

export const STATUS = { rascunho: "Rascunho", enviado: "Enviado", aprovado: "Aprovado", perdido: "Perdido" };

export const PRECOS_PADRAO = {
  chapas: [
    { id: "branco_normal", nome: "MDF Branco Normal 15mm", tipo: "estrutural", preco: 280, largura: 275, altura: 183 },
    { id: "branco_ultra", nome: "MDF Branco Ultra 15mm", tipo: "estrutural", preco: 340, largura: 275, altura: 183 },
    { id: "fundo_branco", nome: "MDF Branco 6mm", tipo: "fundo", preco: 130, largura: 275, altura: 183 },
  ],
  // Acabamentos
  fitaPorMetro: 1.5,
  // Parafusos e cola: preço e consumo médio por móvel
  parafusoCento: 0, parafusoCaixa: 0, parafusoCaixaQtd: 0, colaKg: 0, colaLatao: 0, colaLataoKg: 0,
  consumiveisModo: "media", consumiveisValorFechado: 0, // "media" = pela média de cada móvel · "fechado" = valor fechado por orçamento
  consumoParafusoPainel: 6, consumoParafusoDobradica: 4, consumoParafusoCorredica: 12, consumoParafusoPuxador: 2, consumoParafusoKit: 12, consumoParafusoPistao: 4,
  consumoColaM2: 40,
  tintaM2: 0,
  lacaM2: 0,
  // Ferragens
  dobradicas: {
    sem_pistao: { reta: 8, alta: 9, super_alta: 12 },
    com_pistao: { reta: 20, alta: 22, super_alta: 26 },
    inox: { reta: 35, alta: 38, super_alta: 45 },
  },
  corredicas: [
    { id: "cor_tel_45", tipo: "telescopica", tamanho: 45, preco: 28 },
  ],
  pistoes: [
    { id: "pis_n60", tipo: "normal", forca: 60, preco: 0 },
    { id: "pis_n80", tipo: "normal", forca: 80, preco: 0 },
    { id: "pis_n100", tipo: "normal", forca: 100, preco: 0 },
    { id: "pis_i60", tipo: "inverso", forca: 60, preco: 0 },
    { id: "pis_i80", tipo: "inverso", forca: 80, preco: 0 },
    { id: "pis_i100", tipo: "inverso", forca: 100, preco: 0 },
  ],
  kits: [{ id: "kit_padrao", nome: "Kit porta de correr", preco: 120 }],
  // Puxadores
  puxadores: [
    { id: "pux_unidade", nome: "Puxador por unidade", modo: "unidade", preco: 14 },
    { id: "pux_facetado", nome: "Puxador facetado", modo: "metro", preco: 0 },
    { id: "pux_calha", nome: "Puxador calha", modo: "metro", preco: 0 },
    { id: "pux_45", nome: "Puxador 45 graus", modo: "metro", preco: 0 },
  ],
  // LED
  ledFitas: [
    { id: "led_quente", nome: "Fita LED 12V", cor: "quente", metrosRolo: 5, precoRolo: 0 },
    { id: "led_frio", nome: "Fita LED 12V", cor: "frio", metrosRolo: 5, precoRolo: 0 },
    { id: "led_natural", nome: "Fita LED 12V", cor: "natural", metrosRolo: 5, precoRolo: 0 },
  ],
  ledFontes: [{ id: "fonte_12v_5a", nome: "Fonte 12V 5A (60W)", preco: 0 }],
  // Mão de obra e preço
  maoDeObraDia: 0, // custo da equipe por dia de trabalho
  multiplicador: 2.5,
  multiplicarTerceirizados: true, // vidro, espelho e metalon entram no multiplicador
  whatsappModo: "web",
  empresa: {
    nome: "Macena Móveis Planejados",
    email: "macenamoveisplanejados@gmail.com",
    telefone: "(84) 99830-6386",
    logoUrl: "",
  },
  pdf: {
    entradaPercent: 50,
    prazoDias: 60,
    validadeDias: 15,
    parcelas: 12,
    modoPdf: "ambiente",
    observacoes: [
      "Produção 100% sob medida, conforme projeto aprovado junto ao cliente.",
      "Orçamento já contendo espelho e iluminação em led. **( Se constar no projeto inicial )**",
      "Ferragens de excelente qualidade, selecionadas para durabilidade e perfeito funcionamento",
      "Transporte e instalação inclusos no valor apresentado",
    ],
  },
};

const n = (v) => (Number.isFinite(+v) ? +v : 0);
const clone = (o) => JSON.parse(JSON.stringify(o));
const arr = (v) => (Array.isArray(v) ? v : null);

export function nomePistao(p) { return p ? `Pistão ${TIPOS_PISTAO[p.tipo]?.toLowerCase() || ""} ${n(p.forca) ? p.forca + "N" : ""}`.replace(/\s+/g, " ").trim() : ""; }
export function nomeCorredica(c) { return c ? `${TIPOS_CORREDICA[c.tipo] || "Corrediça"} ${n(c.tamanho) ? c.tamanho + " cm" : ""}`.trim() : ""; }
export function nomeLed(f) { return f ? `${f.nome} ${CORES_LED[f.cor]?.toLowerCase() || ""}`.trim() : ""; }

// Junta o que foi salvo com o padrão e converte tabelas da versão anterior
export function normalizarPrecos(raw = {}) {
  const p = clone(PRECOS_PADRAO);
  raw = raw || {};
  const r = { ...p, ...raw };
  r.empresa = { ...p.empresa, ...(raw.empresa || {}) };
  r.pdf = { ...p.pdf, ...(raw.pdf || {}) };
  r.chapas = arr(raw.chapas)?.length ? raw.chapas.map((c) => ({ ...c, tipo: c.tipo === "fundo" ? "fundo" : "estrutural" })) : p.chapas;

  // Dobradiças: versão antiga era { normal: {reta, reta_com_pistao...}, inox: {...} }
  const d = raw.dobradicas || {};
  if (d.sem_pistao || d.com_pistao) {
    r.dobradicas = { sem_pistao: { ...p.dobradicas.sem_pistao, ...(d.sem_pistao || {}) }, com_pistao: { ...p.dobradicas.com_pistao, ...(d.com_pistao || {}) }, inox: { ...p.dobradicas.inox, ...(d.inox || {}) } };
  } else if (d.normal) {
    const pick = (o, k, def) => (o && o[k] != null ? +o[k] : def);
    r.dobradicas = {
      sem_pistao: { reta: pick(d.normal, "reta", 8), alta: pick(d.normal, "alta", 9), super_alta: pick(d.normal, "super_alta", 12) },
      com_pistao: { reta: pick(d.normal, "reta_com_pistao", 20), alta: pick(d.normal, "alta_com_pistao", 22), super_alta: pick(d.normal, "super_alta_com_pistao", 26) },
      inox: { reta: pick(d.inox, "reta_com_pistao", 35), alta: pick(d.inox, "alta_com_pistao", 38), super_alta: pick(d.inox, "super_alta_com_pistao", 45) },
    };
  } else r.dobradicas = p.dobradicas;

  r.corredicas = arr(raw.corredicas) || (raw.corredicaPar != null ? [{ id: "cor_tel_45", tipo: "telescopica", tamanho: 45, preco: +raw.corredicaPar }] : p.corredicas);
  r.pistoes = arr(raw.pistoes) || (raw.pistao ? p.pistoes.map((x) => ({ ...x, preco: x.id === "pis_n80" ? +raw.pistao : 0 })) : p.pistoes);
  r.kits = arr(raw.kits) || (raw.kitCorrer != null ? [{ id: "kit_padrao", nome: "Kit porta de correr", preco: +raw.kitCorrer }] : p.kits);
  if (arr(raw.puxadores)) r.puxadores = raw.puxadores;
  else {
    const px = clone(p.puxadores);
    if (raw.puxadorUnidade != null) px[0].preco = +raw.puxadorUnidade;
    for (const v of arr(raw.varoes) || []) px.push({ id: v.id, nome: v.nome || "Puxador varão", modo: "metro", preco: +v.precoMetro || 0 });
    r.puxadores = px;
  }
  r.ledFitas = arr(raw.ledFitas) || p.ledFitas;
  r.ledFontes = arr(raw.ledFontes) || p.ledFontes;
  if (raw.multiplicador == null && raw.margemPercent != null) r.multiplicador = 1 + n(raw.margemPercent) / 100;
  r.maoDeObraDia = n(r.maoDeObraDia);
  for (const k of ["varoes", "metalon", "pinturaMetalonPorMetro", "perdaPercent", "maoDeObra", "margemPercent", "corredicaPar", "pistao", "kitCorrer", "puxadorUnidade", "vidroM2", "espelhoM2"]) delete r[k];
  return r;
}

export function novaPeca(id, precos = PRECOS_PADRAO) {
  const estrutural = precos.chapas.find((c) => c.tipo === "estrutural");
  const fundo = precos.chapas.find((c) => c.tipo === "fundo");
  const pux = precos.puxadores?.[0];
  return {
    id, ambiente: "", tipo: "armario_superior", nome: "", descricao: "", fotos: [],
    estrutura: "caixaria", largura: 100, altura: 70, profundidade: 35, espessura: 1.5, quantidade: 1,
    chapaId: estrutural?.id || "", chapaFundoId: fundo?.id || "", temFundo: true,
    prateleiras: 1, divisorias: 0,
    portasGiro: 0, portasBasculante: 0, portasCorrer: 0, portasVidro: 0, portasEspelho: 0,
    dobradicaAltura: "alta", dobradicaModelo: "sem_pistao",
    pistaoId: precos.pistoes?.find((x) => x.id === "pis_n80")?.id || precos.pistoes?.[0]?.id || "",
    kitId: precos.kits?.[0]?.id || "",
    gavetas: { normal: 0, gavetao: 0, sapateira: 0, com_divisorias: 0 },
    alturasGaveta: { normal: 15, gavetao: 25, sapateira: 15, com_divisorias: 15 },
    colunasGavetas: 1, divisoriasPorGaveta: 0, corredicaTipo: precos.corredicas?.[0]?.tipo || "telescopica",
    puxadorId: pux?.id || "", puxadorOrientacao: "horizontal",
    acabamento: "nenhum", acabamentoM2: 0,
    ledFitaId: "", ledMetros: 0, ledFonteId: precos.ledFontes?.[0]?.id || "", ledFontes: 0,
    vidros: [], // [{ tipo: vidro|espelho, descricao, largura, altura, qtd, valor }]
    metalonValor: 0, metalonDescricao: "",
    ripaLargura: 5, ripaEspaco: 3, ripaEspessuraMm: 15,
    outros: [], observacaoInterna: "", precoManual: 0,
  };
}

// Converte peças salvas na versão anterior
export function normalizarPeca(raw, precos) {
  const base = novaPeca(raw?.id || "", precos);
  const p = { ...base, ...(raw || {}) };
  p.gavetas = { ...base.gavetas, ...(raw?.gavetas || {}) };
  p.alturasGaveta = { ...base.alturasGaveta, ...(raw?.alturasGaveta || {}) };
  p.outros = arr(raw?.outros) || [];
  p.fotos = arr(raw?.fotos) || [];
  p.vidros = arr(raw?.vidros) || [];
  if (raw && raw.dobradicaTipo && !raw.dobradicaAltura) {
    const t = String(raw.dobradicaTipo);
    p.dobradicaAltura = t.replace("_com_pistao", "") || "alta";
    p.dobradicaModelo = t.includes("pistao") ? (raw.dobradicaAcabamento === "inox" ? "inox" : "com_pistao") : "sem_pistao";
  }
  if (!ALTURAS_DOBRADICA[p.dobradicaAltura]) p.dobradicaAltura = "alta";
  if (!MODELOS_DOBRADICA[p.dobradicaModelo]) p.dobradicaModelo = "sem_pistao";
  if (raw && raw.puxadorModo && raw.puxadorId === undefined) {
    p.puxadorId = raw.puxadorModo === "nenhum" ? "" : raw.puxadorModo === "varao" ? raw.varaoId || "" : precos.puxadores.find((x) => x.modo === "unidade")?.id || "";
    if (raw.varaoOrientacao) p.puxadorOrientacao = raw.varaoOrientacao;
  }
  if (arr(raw?.metalon) && raw.metalonValor === undefined) p.metalonValor = 0;
  delete p.metalon; delete p.puxadorModo; delete p.varaoId; delete p.varaoOrientacao; delete p.dobradicaTipo; delete p.dobradicaAcabamento; delete p.pintarMetalon;
  return p;
}

export function totalPortas(m) { return n(m.portasGiro) + n(m.portasBasculante) + n(m.portasCorrer); }
export function totalGavetas(m) { return Object.values(m.gavetas || {}).reduce((s, v) => s + n(v), 0); }
export function contarRipas(m) {
  const l = n(m.ripaLargura), e = n(m.ripaEspaco);
  if (l <= 0 || e < 0) return 0;
  return Math.floor((n(m.largura) + e) / (l + e));
}
function alturaPilhaGavetas(m) {
  const cols = Math.max(1, n(m.colunasGavetas) || 1);
  let h = 0;
  for (const k of Object.keys(GAVETAS)) h += n(m.gavetas?.[k]) * n(m.alturasGaveta?.[k]);
  return h / cols;
}
export function dimensoesPortas(m) {
  const tp = totalPortas(m);
  if (!tp) return { largura: 0, altura: 0 };
  const altura = totalGavetas(m) > 0 ? Math.max(n(m.altura) - alturaPilhaGavetas(m), 0) : n(m.altura);
  return { largura: n(m.largura) / tp, altura };
}
function larguraFrenteGaveta(m) { return n(m.largura) / Math.max(1, n(m.colunasGavetas) || 1); }

// Lista de peças de MDF de UMA unidade do móvel
export function listarPecas(m) {
  const pecas = [];
  const add = (nome, largura, altura, qtd, material, frente = false) => {
    if (qtd > 0 && largura > 0 && altura > 0) pecas.push({ nome, largura, altura, qtd, material, frente });
  };
  const L = n(m.largura), A = n(m.altura), P = n(m.profundidade), t = n(m.espessura) || 1.5;
  if (m.estrutura === "so_metalon" || m.estrutura === "valor_fixo") return pecas;
  if (m.estrutura === "painel_liso" || m.estrutura === "painel_ripado") {
    add("Painel (base)", L, A, 1, "estrutural", true);
    if (m.estrutura === "painel_ripado") add(`Ripa ${n(m.ripaEspessuraMm)}mm`, n(m.ripaLargura), A, contarRipas(m), n(m.ripaEspessuraMm) <= 6 ? "fundo" : "estrutural", true);
    return pecas;
  }
  const interna = Math.max(L - 2 * t, 0);
  add("Lateral", P, A, 2, "estrutural");
  add("Base/Tampo", interna, P, 2, "estrutural");
  add("Prateleira", interna, P - 2, n(m.prateleiras), "estrutural");
  add("Divisória vertical", P - 2, A - 2 * t, n(m.divisorias), "estrutural");
  const dp = dimensoesPortas(m);
  const portasMdf = Math.max(totalPortas(m) - n(m.portasVidro) - n(m.portasEspelho), 0);
  add("Porta", dp.largura, dp.altura, portasMdf, "estrutural", true);
  const fw = larguraFrenteGaveta(m);
  const profG = Math.max(P - 5, 0);
  const internaG = Math.max(fw - 2 * t - 2.6, 0);
  for (const [k, info] of Object.entries(GAVETAS)) {
    const q = n(m.gavetas?.[k]);
    if (!q) continue;
    const h = n(m.alturasGaveta?.[k]);
    const hc = Math.max(h - 4, 0);
    add(`Frente gaveta (${info.label})`, fw, h, q, "estrutural", true);
    add(`Lateral gaveta (${info.label})`, profG, hc, q * 2, "estrutural");
    add(`Traseira gaveta (${info.label})`, internaG, hc, q, "estrutural");
    add(`Fundo gaveta (${info.label})`, internaG, profG, q, "fundo");
  }
  if (n(m.gavetas?.com_divisorias) > 0 && n(m.divisoriasPorGaveta) > 0) {
    add("Divisória de gaveta", profG, Math.max(n(m.alturasGaveta.com_divisorias) - 4, 0), n(m.divisoriasPorGaveta) * n(m.gavetas.com_divisorias), "fundo");
  }
  if (m.temFundo) add("Fundo", L, A, 1, "fundo");
  return pecas;
}

export function metrosFita(m) {
  const L = n(m.largura), A = n(m.altura), t = n(m.espessura) || 1.5;
  if (m.estrutura === "so_metalon" || m.estrutura === "valor_fixo") return 0;
  if (m.estrutura !== "caixaria") {
    let cm = 2 * (L + A);
    if (m.estrutura === "painel_ripado") cm += 2 * (A + n(m.ripaLargura)) * contarRipas(m);
    return cm / 100;
  }
  const interna = Math.max(L - 2 * t, 0);
  let cm = A * 2 + interna * 2 + interna * n(m.prateleiras) + A * n(m.divisorias);
  const dp = dimensoesPortas(m);
  const portasMdf = Math.max(totalPortas(m) - n(m.portasVidro) - n(m.portasEspelho), 0);
  cm += 2 * (dp.largura + dp.altura) * portasMdf;
  const fw = larguraFrenteGaveta(m);
  for (const k of Object.keys(GAVETAS)) cm += 2 * (fw + n(m.alturasGaveta?.[k])) * n(m.gavetas?.[k]);
  return cm / 100;
}

// Escolhe a corrediça do tipo pedido no maior tamanho que cabe na profundidade da gaveta
export function escolherCorredica(m, precos) {
  const lista = precos.corredicas || [];
  const doTipo = lista.filter((c) => c.tipo === m.corredicaTipo);
  const opcoes = doTipo.length ? doTipo : lista;
  if (!opcoes.length) return null;
  const prof = Math.max(n(m.profundidade) - 5, 0);
  const cabem = opcoes.filter((c) => n(c.tamanho) <= prof).sort((a, b) => n(b.tamanho) - n(a.tamanho));
  return cabem[0] || [...opcoes].sort((a, b) => n(a.tamanho) - n(b.tamanho))[0];
}

export function areaAcabamento(m) {
  if (n(m.acabamentoM2) > 0) return n(m.acabamentoM2);
  return listarPecas(m).filter((p) => p.frente).reduce((s, p) => s + (p.largura * p.altura * p.qtd) / 1e4, 0);
}

export function metrosPuxador(m) {
  const dp = dimensoesPortas(m);
  if (m.puxadorOrientacao === "vertical") {
    return (dp.altura * totalPortas(m) + Object.keys(GAVETAS).reduce((s, k) => s + n(m.alturasGaveta?.[k]) * n(m.gavetas?.[k]), 0)) / 100;
  }
  return (dp.largura * totalPortas(m) + larguraFrenteGaveta(m) * totalGavetas(m)) / 100;
}

// Quantidades e custos de UMA unidade (chapas e rolos de LED são somados no projeto)
// Quando o preço não foi preenchido, usa uma média estimada (troque pelo seu preço na tabela)
export const PRECO_MEDIO = { parafusoCento: 12, colaKg: 18 };
// Preço do cento de parafusos: usa a caixa (preço ÷ quantidade × 100) se preenchida
export function precoParafusoCento(p) { return n(p.parafusoCaixa) > 0 && n(p.parafusoCaixaQtd) > 0 ? (n(p.parafusoCaixa) / n(p.parafusoCaixaQtd)) * 100 : n(p.parafusoCento) || PRECO_MEDIO.parafusoCento; }
// Preço da cola por kg: usa o latão (preço ÷ kg) se preenchido
export function precoColaKg(p) { return n(p.colaLatao) > 0 && n(p.colaLataoKg) > 0 ? n(p.colaLatao) / n(p.colaLataoKg) : n(p.colaKg) || PRECO_MEDIO.colaKg; }

export function levantamentoPeca(m, precos) {
  const pecas = listarPecas(m);
  const caix = m.estrutura === "caixaria";
  const area = {};
  for (const p of pecas) {
    const id = p.material === "fundo" ? m.chapaFundoId : m.chapaId;
    area[id] = (area[id] || 0) + (p.largura * p.altura * p.qtd) / 1e4;
  }
  const dp = dimensoesPortas(m);
  const porPorta = dp.altura > 180 ? 3 : 2;
  const dobradicas = caix ? porPorta * n(m.portasGiro) + 2 * n(m.portasBasculante) : 0;
  const precoDob = n(precos.dobradicas?.[m.dobradicaModelo]?.[m.dobradicaAltura]);
  const pistoes = caix ? n(m.portasBasculante) : 0;
  const pistao = precos.pistoes.find((x) => x.id === m.pistaoId);
  const kits = caix ? Math.ceil(n(m.portasCorrer) / 2) : 0;
  const kit = precos.kits.find((x) => x.id === m.kitId);
  const corredicas = caix ? totalGavetas(m) : 0;
  const corredica = corredicas ? escolherCorredica(m, precos) : null;
  const pux = caix ? precos.puxadores.find((x) => x.id === m.puxadorId) : null;
  const frentes = totalPortas(m) + totalGavetas(m);
  const puxadoresUn = pux?.modo === "unidade" ? frentes : 0;
  const puxadorMetros = pux?.modo === "metro" ? metrosPuxador(m) : 0;
  const fita = metrosFita(m);
  const acabM2 = m.acabamento && m.acabamento !== "nenhum" ? areaAcabamento(m) : 0;
  const precoAcab = m.acabamento === "laca" ? n(precos.lacaM2) : m.acabamento === "pintura" ? n(precos.tintaM2) : 0;
  const led = {};
  if (m.ledFitaId && n(m.ledMetros) > 0) led[m.ledFitaId] = n(m.ledMetros);
  const fonte = precos.ledFontes.find((x) => x.id === m.ledFonteId);
  const fontes = n(m.ledFontes);
  const vidros = (m.vidros || []).reduce((s, v) => s + n(v.valor), 0);
  const metalon = n(m.metalonValor);
  const outros = (m.outros || []).reduce((s, o) => s + n(o.valor), 0);
  // Média de parafusos e cola (valores de consumo editáveis na Tabela de Materiais)
  const paineis = pecas.filter((p) => p.material !== "fundo").reduce((s, p) => s + n(p.qtd), 0);
  const areaEstrutural = pecas.filter((p) => p.material !== "fundo").reduce((s, p) => s + (p.largura * p.altura * p.qtd) / 1e4, 0);
  const parafusos = m.estrutura === "so_metalon" || m.estrutura === "valor_fixo" ? 0 : Math.ceil(
    paineis * n(precos.consumoParafusoPainel) + dobradicas * n(precos.consumoParafusoDobradica) + corredicas * n(precos.consumoParafusoCorredica) +
    (puxadoresUn + (puxadorMetros > 0 ? frentes : 0)) * n(precos.consumoParafusoPuxador) + kits * n(precos.consumoParafusoKit) + pistoes * n(precos.consumoParafusoPistao));
  const colaKg = m.estrutura === "so_metalon" || m.estrutura === "valor_fixo" ? 0 : (areaEstrutural * n(precos.consumoColaM2)) / 1000;
  const custos = {
    fita: fita * n(precos.fitaPorMetro),
    acabamento: acabM2 * precoAcab,
    dobradicas: dobradicas * precoDob,
    pistoes: pistoes * n(pistao?.preco),
    kits: kits * n(kit?.preco),
    corredicas: corredicas * n(corredica?.preco),
    puxadores: puxadoresUn * n(pux?.preco) + puxadorMetros * n(pux?.preco),
    fontes: fontes * n(fonte?.preco),
    parafusos: precos.consumiveisModo === "fechado" ? 0 : (parafusos / 100) * precoParafusoCento(precos),
    cola: precos.consumiveisModo === "fechado" ? 0 : colaKg * precoColaKg(precos),
    vidros,
    metalon,
    outros,
  };
  const custoDireto = Object.values(custos).reduce((s, v) => s + v, 0);
  return { pecas, area, fita, acabM2, dobradicas, pistoes, pistao, kits, kit, corredicas, corredica, pux, puxadoresUn, puxadorMetros, led, fontes, parafusos, colaKg, custos, custoDireto, terceirizados: vidros + metalon };
}

function multiplicar(l, q) {
  const r = { ...l, area: {}, led: {}, custos: {} };
  for (const k of ["fita", "acabM2", "dobradicas", "pistoes", "kits", "corredicas", "puxadoresUn", "puxadorMetros", "fontes", "parafusos", "colaKg", "custoDireto", "terceirizados"]) r[k] = l[k] * q;
  for (const [k, v] of Object.entries(l.area)) r.area[k] = v * q;
  for (const [k, v] of Object.entries(l.led)) r.led[k] = v * q;
  for (const [k, v] of Object.entries(l.custos)) r.custos[k] = v * q;
  return r;
}

export function chaveAmbiente(nome) { return String(nome || "").trim().toLowerCase().replace(/\./g, ""); }

const LEGADO_EXTRAS = { instalacao: "Instalação", parafusos: "Parafusos", cola: "Cola", consumiveis: "Consumíveis", servicos: "Serviços adicionais" };

// orc: { pecas, custos: { frete, extras:[{descricao, valor}], maoDeObraDias, maoDeObraValor }, multiplicador, desconto, valorAmbiente }
export function calcularOrcamento(orc, precosRaw) {
  const precos = normalizarPrecos(precosRaw);
  const pecas = (orc.pecas || []).map((p) => normalizarPeca(p, precos));
  const levs = pecas.map((p) => multiplicar(levantamentoPeca(p, precos), Math.max(1, n(p.quantidade) || 1)));

  // Chapas: soma a área do projeto inteiro por padrão e arredonda em chapas inteiras
  const areaTotal = {};
  levs.forEach((l) => { for (const [id, a] of Object.entries(l.area)) areaTotal[id] = (areaTotal[id] || 0) + a; });
  const chapas = Object.entries(areaTotal).map(([id, area]) => {
    const c = precos.chapas.find((x) => x.id === id);
    const areaChapa = c ? (n(c.largura) * n(c.altura)) / 1e4 : 0;
    const qtd = areaChapa > 0 ? Math.ceil(area / areaChapa - 1e-9) : 0;
    return { id, nome: c?.nome || "Chapa não cadastrada", tipo: c?.tipo || "", area, qtd, preco: n(c?.preco), custo: qtd * n(c?.preco), faltando: !c };
  });

  // LED: soma os metros do projeto por fita e arredonda em rolos
  const ledTotal = {};
  levs.forEach((l) => { for (const [id, m] of Object.entries(l.led)) ledTotal[id] = (ledTotal[id] || 0) + m; });
  const led = Object.entries(ledTotal).map(([id, metros]) => {
    const f = precos.ledFitas.find((x) => x.id === id);
    const porRolo = n(f?.metrosRolo);
    const rolos = porRolo > 0 ? Math.ceil(metros / porRolo - 1e-9) : 0;
    const custo = porRolo > 0 ? rolos * n(f?.precoRolo) : metros * n(f?.precoRolo);
    return { id, nome: f ? nomeLed(f) : "Fita não cadastrada", metros, rolos, porRolo, preco: n(f?.precoRolo), custo };
  });

  // Custo de cada peça
  const custoPorPeca = levs.map((l) => {
    let c = l.custoDireto;
    for (const [id, a] of Object.entries(l.area)) { const ch = chapas.find((x) => x.id === id); if (ch && ch.area > 0) c += (a / ch.area) * ch.custo; }
    for (const [id, m] of Object.entries(l.led)) { const f = led.find((x) => x.id === id); if (f && f.metros > 0) c += (m / f.metros) * f.custo; }
    return c;
  });
  // Parafusos e cola com valor fechado por orçamento: divide entre os móveis pelo custo de cada um
  const fechadoConsumiveis = precos.consumiveisModo === "fechado" && pecas.length ? n(precos.consumiveisValorFechado) : 0;
  if (fechadoConsumiveis > 0) {
    const tot = custoPorPeca.reduce((s, v) => s + v, 0);
    custoPorPeca.forEach((v, i) => { const parte = tot > 0 ? (v / tot) * fechadoConsumiveis : fechadoConsumiveis / pecas.length; custoPorPeca[i] += parte; levs[i].custos.consumiveisFechado = parte; });
  }

  const custoChapas = chapas.reduce((s, c) => s + c.custo, 0);
  const custoLed = led.reduce((s, c) => s + c.custo, 0) + levs.reduce((s, l) => s + l.custos.fontes, 0);
  const soma = (k) => levs.reduce((s, l) => s + l[k], 0);
  const somaC = (k) => levs.reduce((s, l) => s + l.custos[k], 0);
  const custoTerceirizados = soma("terceirizados");
  const custoMaterial = custoPorPeca.reduce((s, v) => s + v, 0);

  const cu = orc.custos || {};
  const maoDeObra = n(cu.maoDeObraValor) > 0 ? n(cu.maoDeObraValor) : n(cu.maoDeObraDias) * n(precos.maoDeObraDia);
  const frete = n(cu.frete);
  const extrasLista = [...(arr(cu.extras) || []), ...Object.entries(LEGADO_EXTRAS).filter(([k]) => n(cu[k]) > 0).map(([k, l]) => ({ descricao: l, valor: n(cu[k]) }))];
  const extras = extrasLista.reduce((s, e) => s + n(e.valor), 0);
  const mult = n(orc.multiplicador) > 0 ? n(orc.multiplicador) : n(precos.multiplicador) || 1;
  const multTerc = precos.multiplicarTerceirizados !== false;
  const custoTotal = custoMaterial + maoDeObra + frete + extras;

  // Preço por peça: (material + parte da mão de obra) × multiplicador + frete/extras rateados (sem multiplicar)
  const manual = pecas.map((p) => p.estrutura === "valor_fixo" || n(p.precoManual) > 0);
  const base = custoPorPeca.map((c, i) => (manual[i] ? 0 : c));
  const somaBase = base.reduce((s, v) => s + v, 0);
  const nAuto = manual.filter((x) => !x).length;
  const share = (i) => (manual[i] ? 0 : somaBase > 0 ? base[i] / somaBase : 1 / nAuto);
  const precoPorPeca = pecas.map((p, i) => {
    if (manual[i]) return n(p.precoManual) + (nAuto === 0 ? (maoDeObra * mult + frete + extras) / pecas.length : 0);
    const terc = multTerc ? 0 : levs[i].terceirizados;
    return (custoPorPeca[i] - terc + share(i) * maoDeObra) * mult + terc + share(i) * (frete + extras);
  });

  // Ambientes (com valor fechado opcional)
  const ajustes = orc.valorAmbiente || {};
  const grupos = [];
  const idx = {};
  pecas.forEach((p, i) => {
    const nome = String(p.ambiente || "").trim();
    const chave = chaveAmbiente(nome);
    if (!(chave in idx)) { idx[chave] = grupos.length; grupos.push({ chave, nome, itens: [], calculado: 0, valor: 0, ajustado: false }); }
    grupos[idx[chave]].itens.push(i);
    grupos[idx[chave]].calculado += precoPorPeca[i];
  });
  for (const g of grupos) {
    const v = n(ajustes[g.chave]);
    g.ajustado = v > 0;
    g.valor = g.ajustado ? v : g.calculado;
    if (g.ajustado && g.calculado > 0) for (const i of g.itens) precoPorPeca[i] *= g.valor / g.calculado;
  }
  let precoBruto = grupos.reduce((s, g) => s + g.valor, 0);
  const desconto = n(orc.desconto);
  let precoFinal = Math.max(precoBruto - desconto, 0);
  // Valor final fechado (ex.: arredondar 3.425,45 para 3.500): a diferença é dividida por igual entre os móveis
  const valorCalculado = precoFinal;
  const fechado = n(orc.valorFinal);
  if (fechado > 0 && pecas.length) {
    const dif = fechado - precoFinal, parte = dif / pecas.length;
    pecas.forEach((p, i) => { precoPorPeca[i] += parte; });
    for (const g of grupos) { g.valor += parte * g.itens.length; g.calculado += parte * g.itens.length; }
    precoBruto += dif; precoFinal = fechado;
  }

  // Avisos de preço faltando
  const avisos = [];
  chapas.forEach((c) => { if (c.faltando) avisos.push("Uma peça usa uma chapa que não está mais na tabela."); else if (!c.preco) avisos.push(`${c.nome} está com preço zerado.`); });
  led.forEach((f) => { if (!f.preco) avisos.push(`${f.nome} está com preço zerado.`); });
  if (soma("fita") > 0 && !n(precos.fitaPorMetro)) avisos.push("Fita de borda está com preço zerado.");
  if (precos.consumiveisModo === "fechado") { if (pecas.length && !n(precos.consumiveisValorFechado)) avisos.push("Parafusos e cola: falta o valor fechado (Tabela de Materiais › Parafusos e cola)."); }
  else {
    if (soma("parafusos") > 0 && !n(precos.parafusoCento) && !(n(precos.parafusoCaixa) && n(precos.parafusoCaixaQtd))) avisos.push(`Parafusos: usando preço médio estimado (R$ ${PRECO_MEDIO.parafusoCento} o cento). Coloque o seu na Tabela de Materiais.`);
    if (soma("colaKg") > 0 && !(n(precos.colaKg) || (n(precos.colaLatao) && n(precos.colaLataoKg)))) avisos.push(`Cola: usando preço médio estimado (R$ ${PRECO_MEDIO.colaKg} o kg). Coloque o seu na Tabela de Materiais.`);
  }
  pecas.forEach((p, i) => {
    const l = levs[i], nm = nomeItem(p);
    if (l.dobradicas && !n(precos.dobradicas?.[p.dobradicaModelo]?.[p.dobradicaAltura])) avisos.push(`Dobradiça ${ALTURAS_DOBRADICA[p.dobradicaAltura].toLowerCase()} ${MODELOS_DOBRADICA[p.dobradicaModelo].toLowerCase()} está com preço zerado.`);
    if (l.pistoes && !n(l.pistao?.preco)) avisos.push(l.pistao ? `${nomePistao(l.pistao)} está com preço zerado.` : `${nm}: escolha o pistão.`);
    if (l.kits && !n(l.kit?.preco)) avisos.push(l.kit ? `${l.kit.nome} está com preço zerado.` : `${nm}: escolha o kit de porta de correr.`);
    if (l.corredicas && !n(l.corredica?.preco)) avisos.push(l.corredica ? `${nomeCorredica(l.corredica)} está com preço zerado.` : "Cadastre as corrediças na Tabela de Materiais.");
    if ((l.puxadoresUn || l.puxadorMetros) && !n(l.pux?.preco)) avisos.push(`${l.pux.nome} está com preço zerado.`);
    if (l.acabM2 && !(p.acabamento === "laca" ? n(precos.lacaM2) : n(precos.tintaM2))) avisos.push(`${ACABAMENTOS[p.acabamento]} está com preço zerado.`);
    if (n(p.ledFontes) > 0 && !n(precos.ledFontes.find((x) => x.id === p.ledFonteId)?.preco)) avisos.push("Fonte de LED está com preço zerado.");
    if (p.estrutura === "so_metalon" && !n(p.metalonValor)) avisos.push(`${nm}: falta o valor do metalon.`);
    if ((p.vidros || []).some((v) => !n(v.valor))) avisos.push(`${nm}: falta o valor do vidro/espelho.`);
    if ((n(p.portasVidro) || n(p.portasEspelho)) && !(p.vidros || []).length) avisos.push(`${nm}: tem porta de vidro/espelho sem valor do terceirizado.`);
  });

  return {
    pecas, levs, chapas, led, grupos,
    quantidades: {
      fita: soma("fita"), acabM2: soma("acabM2"), dobradicas: soma("dobradicas"), pistoes: soma("pistoes"), kits: soma("kits"),
      corredicas: soma("corredicas"), puxadoresUn: soma("puxadoresUn"), puxadorMetros: soma("puxadorMetros"), fontes: soma("fontes"),
      parafusos: soma("parafusos"), colaKg: soma("colaKg"),
      ledMetros: led.reduce((s, f) => s + f.metros, 0),
    },
    custoChapas, custoLed, custoTerceirizados,
    custoAcabamentos: somaC("fita") + somaC("acabamento"),
    custoFerragens: somaC("dobradicas") + somaC("pistoes") + somaC("kits") + somaC("corredicas") + somaC("puxadores"),
    custoOutros: somaC("outros"),
    custoConsumiveis: somaC("parafusos") + somaC("cola") + fechadoConsumiveis,
    custoMaterial, maoDeObra, frete, extras, extrasLista, custoTotal, multiplicador: mult,
    precoBruto, desconto, precoFinal, valorCalculado, valorFechado: fechado > 0 && pecas.length > 0, lucro: precoFinal - custoTotal,
    custoPorPeca, precoPorPeca, avisos: [...new Set(avisos)],
  };
}

// Nome curto do item (sem o "Ambiente — " na frente)
export function nomeItem(p) {
  let nome = String(p.nome || "").trim();
  const amb = String(p.ambiente || "").trim();
  if (amb && nome.toLowerCase().startsWith(amb.toLowerCase())) nome = nome.slice(amb.length).replace(/^\s*[—–-]\s*/, "");
  return nome || TIPOS_MOVEL[p.tipo] || "Item";
}

export function descricaoTecnica(p, precosRaw) {
  const precos = precosRaw.puxadores ? precosRaw : normalizarPrecos(precosRaw);
  if (p.estrutura === "valor_fixo") return p.descricao || "Valor fechado";
  const partes = [];
  const L = n(p.largura), A = n(p.altura), P = n(p.profundidade);
  partes.push(p.estrutura === "caixaria" ? `${L} × ${A} × ${P} cm (L × A × P)` : `${L} × ${A} cm`);
  const ch = precos.chapas.find((c) => c.id === p.chapaId);
  if (p.estrutura !== "so_metalon" && ch) partes.push(ch.nome);
  if (p.estrutura === "painel_ripado") partes.push(`ripado com ${contarRipas(p)} ripas`);
  if (p.estrutura === "caixaria") {
    const portas = [];
    if (n(p.portasGiro)) portas.push(`${p.portasGiro} de giro`);
    if (n(p.portasBasculante)) portas.push(`${p.portasBasculante} basculante${p.portasBasculante > 1 ? "s" : ""}`);
    if (n(p.portasCorrer)) portas.push(`${p.portasCorrer} de correr`);
    if (portas.length) {
      let s = `${totalPortas(p)} porta${totalPortas(p) > 1 ? "s" : ""} (${portas.join(", ")})`;
      const esp = [];
      if (n(p.portasVidro)) esp.push(`${p.portasVidro} em vidro`);
      if (n(p.portasEspelho)) esp.push(`${p.portasEspelho} com espelho`);
      if (esp.length) s += ` — ${esp.join(", ")}`;
      partes.push(s);
    }
    const tg = totalGavetas(p);
    if (tg) { const c = escolherCorredica(p, precos); partes.push(`${tg} gaveta${tg > 1 ? "s" : ""}${c ? " com corrediça " + (TIPOS_CORREDICA[c.tipo] || "").toLowerCase() : ""}`); }
    if (n(p.prateleiras)) partes.push(`${p.prateleiras} prateleira${p.prateleiras > 1 ? "s" : ""}`);
    if (n(p.portasGiro) || n(p.portasBasculante)) partes.push(`dobradiças ${ALTURAS_DOBRADICA[p.dobradicaAltura]?.toLowerCase()} ${MODELOS_DOBRADICA[p.dobradicaModelo]?.toLowerCase()}`);
    const pux = precos.puxadores.find((x) => x.id === p.puxadorId);
    if (pux && totalPortas(p) + tg > 0) partes.push(pux.nome.toLowerCase() + (pux.modo === "metro" ? ` ${p.puxadorOrientacao}` : ""));
  }
  if (p.acabamento && p.acabamento !== "nenhum") partes.push(ACABAMENTOS[p.acabamento].toLowerCase());
  const f = precos.ledFitas.find((x) => x.id === p.ledFitaId);
  if (f && n(p.ledMetros) > 0) partes.push(`LED ${CORES_LED[f.cor]?.toLowerCase() || ""} (${p.ledMetros} m)`.replace("  ", " "));
  if (n(p.metalonValor) > 0 || p.estrutura === "so_metalon") partes.push(p.metalonDescricao ? `metalon: ${p.metalonDescricao}` : "estrutura em metalon");
  return partes.join(" · ");
}

export function moeda(v) { return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
export function num(v, casas = 2) { return (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas }); }
