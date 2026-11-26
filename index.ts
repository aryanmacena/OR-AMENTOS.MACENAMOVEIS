// Supabase Edge Function: analisar-movel
// Recebe fotos + descrição do móvel e devolve as peças preenchidas para o orçamento.
// A IA NÃO dá preço: ela só monta as quantidades. O preço vem da sua tabela de materiais.
//
// Segredo necessário no Supabase (Edge Functions > Secrets): ANTHROPIC_API_KEY
// Opcional: ANTHROPIC_MODEL (padrão abaixo)

const MODELO = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TIPOS = ["armario_superior", "armario_inferior", "torre", "gaveteiro", "balcao", "nicho", "painel", "closet",
  "guarda_roupa", "rack_tv", "cristaleira", "sapateira", "estante", "mesa", "peca_avulsa", "outro"];

function ferramenta(chapas: string[], fundos: string[], perfis: string[], varoes: string[]) {
  return {
    name: "registrar_pecas",
    description: "Registra as peças (módulos) do móvel para o cálculo do orçamento.",
    input_schema: {
      type: "object",
      required: ["pecas", "resumo", "duvidas"],
      properties: {
        resumo: { type: "string", description: "Resumo curto do que foi entendido, em português." },
        duvidas: {
          type: "array", items: { type: "string" },
          description: "Medidas ou detalhes que você supôs ou que o marceneiro precisa confirmar. Lista vazia se nada.",
        },
        pecas: {
          type: "array",
          items: {
            type: "object",
            required: ["tipo", "estrutura", "largura", "altura", "profundidade", "descricao"],
            properties: {
              ambiente: { type: "string", description: "Ex.: Cozinha, Quarto casal, Sala" },
              tipo: { type: "string", enum: TIPOS },
              nome: { type: "string", description: "Nome que aparece no PDF, ex.: 'Cozinha — Armário superior'" },
              descricao: { type: "string", description: "Descrição clara para o cliente (1 a 2 frases)." },
              estrutura: { type: "string", enum: ["caixaria", "painel_liso", "painel_ripado", "so_metalon"] },
              quantidade: { type: "integer", minimum: 1 },
              largura: { type: "number", description: "cm" },
              altura: { type: "number", description: "cm" },
              profundidade: { type: "number", description: "cm (0 para painel)" },
              chapaId: { type: "string", enum: chapas.length ? chapas : [""] },
              chapaFundoId: { type: "string", enum: fundos.length ? fundos : [""] },
              temFundo: { type: "boolean" },
              prateleiras: { type: "integer", minimum: 0 },
              divisorias: { type: "integer", minimum: 0, description: "divisórias verticais internas" },
              portasGiro: { type: "integer", minimum: 0 },
              portasBasculante: { type: "integer", minimum: 0 },
              portasCorrer: { type: "integer", minimum: 0 },
              portasVidro: { type: "integer", minimum: 0, description: "quantas das portas são de vidro" },
              portasEspelho: { type: "integer", minimum: 0, description: "quantas das portas têm espelho" },
              dobradicaTipo: { type: "string", enum: ["reta", "alta", "super_alta", "reta_com_pistao", "alta_com_pistao", "super_alta_com_pistao"] },
              dobradicaAcabamento: { type: "string", enum: ["normal", "inox"] },
              gavetas: {
                type: "object",
                properties: {
                  normal: { type: "integer", minimum: 0 }, gavetao: { type: "integer", minimum: 0 },
                  sapateira: { type: "integer", minimum: 0 }, com_divisorias: { type: "integer", minimum: 0 },
                },
              },
              colunasGavetas: { type: "integer", minimum: 1 },
              puxadorModo: { type: "string", enum: ["unidade", "varao", "nenhum"] },
              varaoId: { type: "string", enum: varoes.length ? varoes : [""] },
              varaoOrientacao: { type: "string", enum: ["horizontal", "vertical"] },
              ripaLargura: { type: "number" }, ripaEspaco: { type: "number" },
              metalon: {
                type: "array",
                items: {
                  type: "object", required: ["perfilId", "metros"],
                  properties: { perfilId: { type: "string", enum: perfis.length ? perfis : [""] }, metros: { type: "number" } },
                },
              },
              pintarMetalon: { type: "boolean" },
              outros: {
                type: "array", description: "Itens que não estão na tabela (LED, tampo de granito etc.) — valor 0, o marceneiro preenche.",
                items: { type: "object", properties: { descricao: { type: "string" }, valor: { type: "number" } } },
              },
            },
          },
        },
      },
    },
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const chave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!chave) throw new Error("Falta o segredo ANTHROPIC_API_KEY no Supabase.");
    const { descricao = "", imagens = [], chapas = [], perfis = [], varoes = [] } = await req.json();
    if (!descricao.trim() && !imagens.length) throw new Error("Envie uma foto ou uma descrição.");

    const chapasEstr = chapas.filter((c: any) => c.tipo === "estrutural");
    const chapasFundo = chapas.filter((c: any) => c.tipo === "fundo");
    const lista = (arr: any[]) => arr.map((c) => `- ${c.id}: ${c.nome}`).join("\n") || "- (nenhum)";

    const sistema = `Você é um projetista de marcenaria experiente da Macena Móveis Planejados (Natal/RN). Recebe fotos, renders ou desenhos de móveis e a explicação do marceneiro, e transforma isso em peças (módulos) para o orçamento.
Regras:
- Medidas sempre em centímetros. Use as medidas informadas no texto. Se faltar alguma, estime pela foto e por medidas padrão de marcenaria (armário superior 35 cm de profundidade, inferior/balcão 55–60 cm, torre 55–60 cm, guarda-roupa 55–60 cm) e anote em "duvidas".
- Divida em módulos como o marceneiro fabricaria (ex.: cozinha = armários superiores + inferiores + torre). Use "quantidade" para módulos iguais.
- "estrutura": caixaria para armários, nichos, gaveteiros, racks com caixa; painel_liso/painel_ripado para painéis de TV ou cabeceiras; so_metalon para peças só de ferro.
- Metalon: estime os metros lineares de cada perfil (somando todas as barras do quadro, pés e travessas).
- Escolha a chapa pelo padrão citado (ex.: Concrete, Freijó). Se o padrão citado não existir na lista, use a mais próxima e avise em "duvidas".
- Nunca invente preço. Itens fora da tabela (LED, vidro especial, tampo de pedra) vão em "outros" com valor 0.
- Responda sempre chamando a ferramenta registrar_pecas.

Chapas estruturais disponíveis:
${lista(chapasEstr)}
Chapas de fundo disponíveis:
${lista(chapasFundo)}
Perfis de metalon disponíveis:
${lista(perfis)}
Puxadores varão disponíveis:
${lista(varoes)}`;

    const conteudo: any[] = [];
    for (const img of imagens.slice(0, 5)) {
      const m = String(img).match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (m) conteudo.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
    }
    conteudo.push({ type: "text", text: `Explicação do marceneiro:\n${descricao || "(sem texto, use só as imagens)"}` });

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 4096,
        system: sistema,
        tools: [ferramenta(chapasEstr.map((c: any) => c.id), chapasFundo.map((c: any) => c.id), perfis.map((p: any) => p.id), varoes.map((v: any) => v.id))],
        tool_choice: { type: "tool", name: "registrar_pecas" },
        messages: [{ role: "user", content: conteudo }],
      }),
    });
    const dados = await resp.json();
    if (!resp.ok) throw new Error(dados?.error?.message || `Erro da IA (${resp.status})`);
    const uso = dados.content?.find((b: any) => b.type === "tool_use");
    if (!uso) throw new Error("A IA não devolveu as peças. Tente descrever com mais detalhes.");
    return new Response(JSON.stringify(uso.input), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message || e) }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
