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
  so_metalon: "Só metalon / outros (sem MDF)",
  valor_fixo: "Serviço / valor fechado (sem cálculo)",
};

export const DOBRADICAS = {
  reta: "Reta",
  alta: "Alta",
  super_alta: "Super Alta",
  reta_com_pistao: "Reta c/ Pistão",
  alta_com_pistao: "Alta c/ Pistão",
  super_alta_com_pistao: "Super Alta c/ Pistão",
};

export const GAVETAS = {
  normal: { label: "Gaveta normal", alturaPadrao: 15 },
  gavetao: { label: "Gavetão", alturaPadrao: 25 },
  sapateira: { label: "Sapateira", alturaPadrao: 15 },
  com_divisorias: { label: "Com divisórias", alturaPadrao: 15 },
};

export const STATUS = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aprovado: "Aprovado",
  perdido: "Perdido",
};

export const PRECOS_PADRAO = {
  chapas: [
    { id: "branco_normal", nome: "MDF Branco Normal 15mm", tipo: "estrutural", preco: 280, largura: 275, altura: 183 },
    { id: "branco_ultra", nome: "MDF Branco Ultra 15mm", tipo: "estrutural", preco: 340, largura: 275, altura: 183 },
    { id: "fundo_branco", nome: "Fundo Branco 6mm", tipo: "fundo", preco: 130, largura: 275, altura: 183 },
  ],
  fitaPorMetro: 1.5,
  dobradicas: {
    normal: { reta: 8, alta: 9, super_alta: 12, reta_com_pistao: 20, alta_com_pistao: 22, super_alta_com_pistao: 26 },
    inox: { reta: 18, alta: 20, super_alta: 26, reta_com_pistao: 35, alta_com_pistao: 38, super_alta_com_pistao: 45 },
  },
  corredicaPar: 28,
  kitCorrer: 120,
  pistao: 0,
  puxadorUnidade: 14,
  varoes: [],
  vidroM2: 0,
  espelhoM2: 0,
  metalon: [
    { id: "metalon_20x20", nome: "Metalon 20x20", precoBarra: 0, comprimento: 600 },
    { id: "metalon_30x30", nome: "Metalon 30x30", precoBarra: 0, comprimento: 600 },
    { id: "metalon_40x20", nome: "Metalon 40x20", precoBarra: 0, comprimento: 600 },
  ],
  pinturaMetalonPorMetro: 0,
  perdaPercent: 10,
  whatsappModo: "web",
  maoDeObra: { modo: "nenhum", valor: 0 }, // nenhum | por_chapa | percentual
  margemPercent: 150, // 150% = multiplicar o custo por 2,5 (igual ao app antigo)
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
    modoPdf: "ambiente", // ambiente | item
    observacoes: [
      "Produção 100% sob medida, conforme projeto aprovado junto ao cliente.",
      "Orçamento já contendo espelho e iluminação em led. **( Se constar no projeto inicial )**",
      "Ferragens de excelente qualidade, selecionadas para durabilidade e perfeito funcionamento",
      "Transporte e instalação inclusos no valor apresentado",
    ],
  },
};

export function normalizarPrecos(raw = {}) {
  const p = PRECOS_PADRAO;
  return {
    ...p,
    ...raw,
    dobradicas: {
      normal: { ...p.dobradicas.normal, ...(raw.dobradicas?.normal || {}) },
      inox: { ...p.dobradicas.inox, ...(raw.dobradicas?.inox || {}) },
    },
    maoDeObra: { ...p.maoDeObra, ...(raw.maoDeObra || {}) },
    empresa: { ...p.empresa, ...(raw.empresa || {}) },
    pdf: { ...p.pdf, ...(raw.pdf || {}) },
    chapas: Array.isArray(raw.chapas) && raw.chapas.length ? raw.chapas : p.chapas,
    metalon: Array.isArray(raw.metalon) ? raw.metalon : p.metalon,
    varoes: Array.isArray(raw.varoes) ? raw.varoes : p.varoes,
  };
}

export function novaPeca(id, precos = PRECOS_PADRAO) {
  const estrutural = precos.chapas.find((c) => c.tipo === "estrutural");
  const fundo = precos.chapas.find((c) => c.tipo === "fundo");
  return {
    id,
    ambiente: "",
    tipo: "armario_superior",
    nome: "",
    descricao: "",
    fotos: [],
    estrutura: "caixaria",
    largura: 100,
    altura: 70,
    profundidade: 35,
    espessura: 1.5,
    quantidade: 1,
    chapaId: estrutural?.id || "",
    chapaFundoId: fundo?.id || "",
    temFundo: true,
    prateleiras: 1,
    divisorias: 0,
    portasGiro: 0,
    portasBasculante: 0,
    portasCorrer: 0,
    portasVidro: 0,
    portasEspelho: 0,
    dobradicaTipo: "alta",
    dobradicaAcabamento: "normal",
    gavetas: { normal: 0, gavetao: 0, sapateira: 0, com_divisorias: 0 },
    alturasGaveta: { normal: 15, gavetao: 25, sapateira: 15, com_divisorias: 15 },
    colunasGavetas: 1,
    divisoriasPorGaveta: 0,
    puxadorModo: "unidade", // unidade | varao | nenhum
    varaoId: "",
    varaoOrientacao: "horizontal",
    ripaLargura: 5,
    ripaEspaco: 3,
    ripaEspessuraMm: 15,
    metalon: [], // [{ perfilId, metros }]
    pintarMetalon: true,
    outros: [], // [{ descricao, valor }]
    observacaoInterna: "",
    precoManual: 0, // valor de venda fechado (total da linha); 0 = calcular
  };
}

export function normalizarPeca(raw, precos) {
  const base = novaPeca(raw?.id || "", precos);
  return {
    ...base,
    ...raw,
    gavetas: { ...base.gavetas, ...(raw?.gavetas || {}) },
    alturasGaveta: { ...base.alturasGaveta, ...(raw?.alturasGaveta || {}) },
    metalon: Array.isArray(raw?.metalon) ? raw.metalon : [],
    outros: Array.isArray(raw?.outros) ? raw.outros : [],
    fotos: Array.isArray(raw?.fotos) ? raw.fotos : [],
  };
}

const n = (v) => (Number.isFinite(+v) ? +v : 0);

export function totalPortas(m) {
  return n(m.portasGiro) + n(m.portasBasculante) + n(m.portasCorrer);
}

export function totalGavetas(m) {
  return Object.values(m.gavetas || {}).reduce((s, v) => s + n(v), 0);
}

export function contarRipas(m) {
  const l = n(m.ripaLargura), e = n(m.ripaEspaco);
  if (l <= 0 || e < 0) return 0;
  return Math.floor((n(m.largura) + e) / (l + e));
}

// Altura ocupada pelas gavetas (empilhadas em colunas)
function alturaPilhaGavetas(m) {
  const cols = Math.max(1, n(m.colunasGavetas) || 1);
  let h = 0;
  for (const k of Object.keys(GAVETAS)) h += n(m.gavetas?.[k]) * n(m.alturasGaveta?.[k]);
  return h / cols;
}

function dimensoesPortas(m) {
  const tp = totalPortas(m);
  if (!tp) return { largura: 0, altura: 0 };
  const altura = totalGavetas(m) > 0 ? Math.max(n(m.altura) - alturaPilhaGavetas(m), 0) : n(m.altura);
  return { largura: n(m.largura) / tp, altura };
}

function larguraFrenteGaveta(m) {
  const cols = Math.max(1, n(m.colunasGavetas) || 1);
  return n(m.largura) / cols;
}

// Lista de peças de MDF de UMA unidade do móvel
export function listarPecas(m) {
  const pecas = [];
  const add = (nome, largura, altura, qtd, material) => {
    if (qtd > 0 && largura > 0 && altura > 0) pecas.push({ nome, largura, altura, qtd, material });
  };
  const L = n(m.largura), A = n(m.altura), P = n(m.profundidade), t = n(m.espessura) || 1.5;

  if (m.estrutura === "so_metalon" || m.estrutura === "valor_fixo") return pecas;

  if (m.estrutura === "painel_liso" || m.estrutura === "painel_ripado") {
    add("Painel (base)", L, A, 1, "estrutural");
    if (m.estrutura === "painel_ripado") {
      const r = contarRipas(m);
      add(`Ripa ${n(m.ripaEspessuraMm)}mm`, n(m.ripaLargura), A, r, n(m.ripaEspessuraMm) <= 6 ? "fundo" : "estrutural");
    }
    return pecas;
  }

  const interna = Math.max(L - 2 * t, 0);
  add("Lateral", P, A, 2, "estrutural");
  add("Base/Tampo", interna, P, 2, "estrutural");
  add("Prateleira", interna, P - 2, n(m.prateleiras), "estrutural");
  add("Divisória vertical", P - 2, A - 2 * t, n(m.divisorias), "estrutural");

  const dp = dimensoesPortas(m);
  const portasMdf = Math.max(totalPortas(m) - n(m.portasVidro) - n(m.portasEspelho), 0);
  add("Porta", dp.largura, dp.altura, portasMdf, "estrutural");

  const fw = larguraFrenteGaveta(m);
  const profG = Math.max(P - 5, 0);
  const internaG = Math.max(fw - 2 * t - 2.6, 0);
  for (const [k, info] of Object.entries(GAVETAS)) {
    const q = n(m.gavetas?.[k]);
    if (!q) continue;
    const h = n(m.alturasGaveta?.[k]);
    const hc = Math.max(h - 4, 0);
    add(`Frente gaveta (${info.label})`, fw, h, q, "estrutural");
    add(`Lateral gaveta (${info.label})`, profG, hc, q * 2, "estrutural");
    add(`Traseira gaveta (${info.label})`, internaG, hc, q, "estrutural");
    add(`Fundo gaveta (${info.label})`, internaG, profG, q, "fundo");
  }
  if (n(m.gavetas?.com_divisorias) > 0 && n(m.divisoriasPorGaveta) > 0) {
    add("Divisória de gaveta", profG, Math.max(n(m.alturasGaveta.com_divisorias) - 4, 0),
      n(m.divisoriasPorGaveta) * n(m.gavetas.com_divisorias), "fundo");
  }
  if (m.temFundo) add("Fundo", L, A, 1, "fundo");
  return pecas;
}

// Fita de borda (metros) de UMA unidade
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

// Quantidades e custos diretos (tudo menos chapas e metalon, que são somados no projeto) de UMA unidade
export function levantamentoPeca(mRaw, precos) {
  const m = mRaw;
  const pecas = listarPecas(m);
  const caixaria = m.estrutura === "caixaria";
  const area = {}; // chapaId -> m²
  for (const p of pecas) {
    const id = p.material === "fundo" ? m.chapaFundoId : m.chapaId;
    area[id] = (area[id] || 0) + (p.largura * p.altura * p.qtd) / 1e4;
  }
  const dp = dimensoesPortas(m);
  const porPorta = dp.altura > 180 ? 3 : 2;
  const dobradicas = caixaria ? porPorta * n(m.portasGiro) + 2 * n(m.portasBasculante) : 0;
  const tabDob = precos.dobradicas[m.dobradicaAcabamento === "inox" ? "inox" : "normal"];
  const pistoes = caixaria ? n(m.portasBasculante) : 0;
  const kitsCorrer = caixaria ? Math.ceil(n(m.portasCorrer) / 2) : 0;
  const corredicas = caixaria ? totalGavetas(m) : 0;
  const frentes = caixaria ? totalPortas(m) + totalGavetas(m) : 0;
  const puxadores = m.puxadorModo === "unidade" ? frentes : 0;
  let varaoMetros = 0;
  if (m.puxadorModo === "varao" && caixaria) {
    if (m.varaoOrientacao === "vertical") {
      varaoMetros = (dp.altura * totalPortas(m) +
        Object.keys(GAVETAS).reduce((s, k) => s + n(m.alturasGaveta?.[k]) * n(m.gavetas?.[k]), 0)) / 100;
    } else {
      varaoMetros = (dp.largura * totalPortas(m) + larguraFrenteGaveta(m) * totalGavetas(m)) / 100;
    }
  }
  const varao = precos.varoes.find((v) => v.id === m.varaoId);
  const vidroM2 = caixaria ? (dp.largura * dp.altura * n(m.portasVidro)) / 1e4 : 0;
  const espelhoM2 = caixaria ? (dp.largura * dp.altura * n(m.portasEspelho)) / 1e4 : 0;
  const fita = metrosFita(m);
  const metalon = {};
  for (const it of m.metalon || []) if (it.perfilId) metalon[it.perfilId] = (metalon[it.perfilId] || 0) + n(it.metros);
  const metrosMetalon = Object.values(metalon).reduce((s, v) => s + v, 0);
  const outros = (m.outros || []).reduce((s, o) => s + n(o.valor), 0);

  const custos = {
    fita: fita * n(precos.fitaPorMetro),
    dobradicas: dobradicas * n(tabDob[m.dobradicaTipo]),
    pistoes: pistoes * n(precos.pistao),
    kitsCorrer: kitsCorrer * n(precos.kitCorrer),
    corredicas: corredicas * n(precos.corredicaPar),
    puxadores: puxadores * n(precos.puxadorUnidade),
    varao: varaoMetros * n(varao?.precoMetro),
    vidro: vidroM2 * n(precos.vidroM2),
    espelho: espelhoM2 * n(precos.espelhoM2),
    pinturaMetalon: m.pintarMetalon ? metrosMetalon * n(precos.pinturaMetalonPorMetro) : 0,
    outros,
  };
  const custoDireto = Object.values(custos).reduce((s, v) => s + v, 0);
  return {
    pecas, area, fita, dobradicas, pistoes, kitsCorrer, corredicas, puxadores,
    varaoMetros, vidroM2, espelhoM2, metalon, metrosMetalon, custos, custoDireto,
  };
}

export function multiplicar(lev, q) {
  const r = { ...lev, area: {}, metalon: {}, custos: {} };
  for (const k of ["fita", "dobradicas", "pistoes", "kitsCorrer", "corredicas", "puxadores", "varaoMetros", "vidroM2", "espelhoM2", "metrosMetalon", "custoDireto"]) r[k] = lev[k] * q;
  for (const [k, v] of Object.entries(lev.area)) r.area[k] = v * q;
  for (const [k, v] of Object.entries(lev.metalon)) r.metalon[k] = v * q;
  for (const [k, v] of Object.entries(lev.custos)) r.custos[k] = v * q;
  return r;
}

export const CUSTOS_ORCAMENTO = {
  frete: "Frete",
  instalacao: "Instalação",
  parafusos: "Parafusos",
  cola: "Cola",
  consumiveis: "Consumíveis diversos",
  servicos: "Serviços adicionais",
};

// Totais do orçamento inteiro
export function calcularOrcamento(orc, precosRaw) {
  const precos = normalizarPrecos(precosRaw);
  const perda = 1 + n(precos.perdaPercent) / 100;
  const pecas = (orc.pecas || []).map((p) => normalizarPeca(p, precos));
  const levs = pecas.map((p) => multiplicar(levantamentoPeca(p, precos), Math.max(1, n(p.quantidade) || 1)));

  // Chapas: soma a área de todo o projeto por padrão, aplica perda e arredonda
  const areaTotal = {};
  levs.forEach((l) => { for (const [id, a] of Object.entries(l.area)) areaTotal[id] = (areaTotal[id] || 0) + a; });
  const chapas = Object.entries(areaTotal).map(([id, area]) => {
    const c = precos.chapas.find((x) => x.id === id);
    const areaChapa = c ? (n(c.largura) * n(c.altura)) / 1e4 : 0;
    const qtd = areaChapa > 0 ? Math.ceil((area * perda) / areaChapa - 1e-9) : 0;
    return { id, nome: c?.nome || "Chapa não cadastrada", tipo: c?.tipo || "", area, qtd, preco: n(c?.preco), custo: qtd * n(c?.preco), faltando: !c };
  });

  // Metalon: soma metros por perfil, aplica perda e arredonda em barras
  const metrosTotal = {};
  levs.forEach((l) => { for (const [id, mt] of Object.entries(l.metalon)) metrosTotal[id] = (metrosTotal[id] || 0) + mt; });
  const metalon = Object.entries(metrosTotal).map(([id, metros]) => {
    const pf = precos.metalon.find((x) => x.id === id);
    const comp = n(pf?.comprimento) / 100;
    const barras = comp > 0 ? Math.ceil((metros * perda) / comp - 1e-9) : 0;
    return { id, nome: pf?.nome || "Perfil não cadastrado", metros, barras, preco: n(pf?.precoBarra), custo: barras * n(pf?.precoBarra) };
  });

  const custoChapas = chapas.reduce((s, c) => s + c.custo, 0);
  const custoMetalon = metalon.reduce((s, c) => s + c.custo, 0);
  const custoDireto = levs.reduce((s, l) => s + l.custoDireto, 0);
  const custoMaterial = custoChapas + custoMetalon + custoDireto;

  const chapasEstruturais = chapas.filter((c) => c.tipo === "estrutural").reduce((s, c) => s + c.qtd, 0);
  const mo = precos.maoDeObra;
  let maoDeObra = 0;
  if (mo.modo === "por_chapa") maoDeObra = chapasEstruturais * n(mo.valor);
  else if (mo.modo === "percentual") maoDeObra = custoMaterial * (n(mo.valor) / 100);

  const extras = orc.custos || {};
  const custosExtras = Object.keys(CUSTOS_ORCAMENTO).reduce((s, k) => s + n(extras[k]), 0);
  const custoTotal = custoMaterial + maoDeObra + custosExtras;
  const margem = orc.margemPercent ?? precos.margemPercent;
  const margemF = 1 + n(margem) / 100;

  // Custo de cada peça (chapas e metalon rateados pela área/metros que ela usa)
  const custoPorPeca = levs.map((l) => {
    let c = l.custoDireto;
    for (const [id, a] of Object.entries(l.area)) {
      const ch = chapas.find((x) => x.id === id);
      if (ch && ch.area > 0) c += (a / ch.area) * ch.custo;
    }
    for (const [id, mt] of Object.entries(l.metalon)) {
      const pf = metalon.find((x) => x.id === id);
      if (pf && pf.metros > 0) c += (mt / pf.metros) * pf.custo;
    }
    return c;
  });

  // Preço de cada peça: valor fechado (se tiver) ou custo + rateio de mão de obra/extras + margem
  const manual = pecas.map((p) => p.estrutura === "valor_fixo" || n(p.precoManual) > 0);
  const custoAuto = custoPorPeca.reduce((s, c, i) => s + (manual[i] ? 0 : c), 0);
  const nAuto = manual.filter((x) => !x).length;
  const rateio = maoDeObra + custosExtras;
  const precoPorPeca = pecas.map((p, i) => {
    if (manual[i]) return n(p.precoManual) + (nAuto === 0 ? (rateio * margemF) / pecas.length : 0);
    const share = custoAuto > 0 ? custoPorPeca[i] / custoAuto : 1 / nAuto;
    return (custoPorPeca[i] + share * rateio) * margemF;
  });

  // Agrupa por ambiente (permite valor fechado por ambiente)
  const ajustes = orc.valorAmbiente || {};
  const grupos = [];
  const idx = {};
  pecas.forEach((p, i) => {
    const nome = String(p.ambiente || "").trim();
    const chave = chaveAmbiente(nome);
    if (!(chave in idx)) { idx[chave] = grupos.length; grupos.push({ chave, nome, itens: [], calculado: 0, valor: 0, ajustado: false }); }
    const g = grupos[idx[chave]];
    g.itens.push(i);
    g.calculado += precoPorPeca[i];
  });
  for (const g of grupos) {
    const v = n(ajustes[g.chave]);
    g.ajustado = v > 0;
    g.valor = g.ajustado ? v : g.calculado;
    if (g.ajustado && g.calculado > 0) for (const i of g.itens) precoPorPeca[i] *= g.valor / g.calculado;
  }
  const precoBruto = grupos.reduce((s, g) => s + g.valor, 0);
  const desconto = n(orc.desconto);
  const precoFinal = Math.max(precoBruto - desconto, 0);

  const soma = (k) => levs.reduce((s, l) => s + l[k], 0);
  const avisos = [];
  chapas.forEach((c) => { if (c.faltando) avisos.push("Uma peça usa uma chapa que não está na tabela de materiais."); else if (!c.preco) avisos.push(`${c.nome} está com preço zerado.`); });
  metalon.forEach((m) => { if (!m.preco) avisos.push(`${m.nome} está com preço zerado.`); });
  if (soma("pistoes") > 0 && !n(precos.pistao)) avisos.push("Pistão de basculante está com preço zerado.");
  if (soma("vidroM2") > 0 && !n(precos.vidroM2)) avisos.push("Vidro (m²) está com preço zerado.");
  if (soma("espelhoM2") > 0 && !n(precos.espelhoM2)) avisos.push("Espelho (m²) está com preço zerado.");
  if (soma("metrosMetalon") > 0 && pecas.some((p) => p.pintarMetalon) && !n(precos.pinturaMetalonPorMetro)) avisos.push("Pintura de metalon está com preço zerado.");
  if (soma("varaoMetros") > 0 && pecas.some((p) => p.puxadorModo === "varao" && !precos.varoes.find((v) => v.id === p.varaoId))) avisos.push("Tem peça com puxador varão sem modelo escolhido.");

  return {
    pecas, levs, chapas, metalon,
    quantidades: {
      fita: soma("fita"), dobradicas: soma("dobradicas"), pistoes: soma("pistoes"), kitsCorrer: soma("kitsCorrer"),
      corredicas: soma("corredicas"), puxadores: soma("puxadores"), varaoMetros: soma("varaoMetros"),
      vidroM2: soma("vidroM2"), espelhoM2: soma("espelhoM2"), chapasEstruturais,
    },
    custoChapas, custoMetalon, custoFerragens: custoDireto, custoMaterial, maoDeObra, custosExtras, custoTotal,
    margemPercent: n(margem), precoBruto, desconto, precoFinal, lucro: precoFinal - custoTotal,
    multiplicadorSobreMaterial: custoMaterial > 0 ? precoFinal / custoMaterial : 0,
    custoPorPeca, precoPorPeca, grupos, avisos: [...new Set(avisos)],
  };
}

export function chaveAmbiente(nome) {
  return String(nome || "").trim().toLowerCase().replace(/\./g, "");
}

// Nome curto do item (sem o "Ambiente — " na frente)
export function nomeItem(p) {
  let nome = String(p.nome || "").trim();
  const amb = String(p.ambiente || "").trim();
  if (amb && nome.toLowerCase().startsWith(amb.toLowerCase())) nome = nome.slice(amb.length).replace(/^\s*[—–-]\s*/, "");
  return nome || TIPOS_MOVEL[p.tipo] || "Item";
}

export function descricaoTecnica(p, precos) {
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
    if (tg) partes.push(`${tg} gaveta${tg > 1 ? "s" : ""} com corrediça telescópica`);
    if (n(p.prateleiras)) partes.push(`${p.prateleiras} prateleira${p.prateleiras > 1 ? "s" : ""}`);
    if (totalPortas(p)) partes.push(`dobradiças ${p.dobradicaAcabamento === "inox" ? "inox " : ""}${DOBRADICAS[p.dobradicaTipo]?.toLowerCase() || ""}`.trim());
    if (p.puxadorModo === "varao") {
      const v = precos.varoes.find((x) => x.id === p.varaoId);
      partes.push(`puxador ${v ? v.nome : "varão"} ${p.varaoOrientacao}`);
    }
  }
  const perfis = (p.metalon || []).filter((x) => n(x.metros) > 0).map((x) => precos.metalon.find((m) => m.id === x.perfilId)?.nome).filter(Boolean);
  if (perfis.length) partes.push(`estrutura em ${[...new Set(perfis)].join(" e ").toLowerCase()}${p.pintarMetalon ? " pintado" : ""}`);
  return partes.join(" · ");
}

export function moeda(v) {
  return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function num(v, casas = 2) {
  return (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas });
}
