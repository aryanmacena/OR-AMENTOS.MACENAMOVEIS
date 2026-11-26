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

function ferramenta(L: Record<string, string[]>) {
  const en = (a: string[]) => (a && a.length ? a : [""]);
  return {
    name: "registrar_pecas",
    description: "Registra as peças (módulos) do móvel para o cálculo do orçamento.",
    input_schema: {
      type: "object",
      required: ["pecas", "resumo", "duvidas"],
      properties: {
        resumo: { type: "string", description: "Resumo curto do que foi entendido, em português." },
        duvidas: { type: "array", items: { type: "string" }, description: "Medidas ou detalhes que você supôs ou que o marceneiro precisa confirmar. Lista vazia se nada." },
        pecas: {
          type: "array",
          items: {
            type: "object",
            required: ["tipo", "estrutura", "largura", "altura", "profundidade", "nome"],
            properties: {
              ambiente: { type: "string", description: "Ex.: Cozinha, Quarto casal, Sala" },
              tipo: { type: "string", enum: TIPOS },
              nome: { type: "string", description: "Nome curto do móvel, SEM o ambiente. Ex.: 'Armário superior', 'Painel TV', 'Ilha'" },
              descricao: { type: "string", description: "Descrição clara para o cliente (1 frase)." },
              estrutura: { type: "string", enum: ["caixaria", "painel_liso", "painel_ripado", "so_metalon"] },
              quantidade: { type: "integer", minimum: 1 },
              largura: { type: "number", description: "cm" }, altura: { type: "number", description: "cm" },
              profundidade: { type: "number", description: "cm (0 para painel)" },
              chapaId: { type: "string", enum: en(L.chapas) },
              chapaFundoId: { type: "string", enum: en(L.fundos) },
              temFundo: { type: "boolean" },
              prateleiras: { type: "integer", minimum: 0 }, divisorias: { type: "integer", minimum: 0 },
              portasGiro: { type: "integer", minimum: 0 }, portasBasculante: { type: "integer", minimum: 0 }, portasCorrer: { type: "integer", minimum: 0 },
              portasVidro: { type: "integer", minimum: 0, description: "quantas das portas são de vidro" },
              portasEspelho: { type: "integer", minimum: 0, description: "quantas das portas têm espelho" },
              dobradicaAltura: { type: "string", enum: ["reta", "alta", "super_alta"] },
              dobradicaModelo: { type: "string", enum: ["sem_pistao", "com_pistao", "inox"] },
              pistaoId: { type: "string", enum: en(L.pistoes) },
              kitId: { type: "string", enum: en(L.kits) },
              gavetas: { type: "object", properties: { normal: { type: "integer", minimum: 0 }, gavetao: { type: "integer", minimum: 0 }, sapateira: { type: "integer", minimum: 0 }, com_divisorias: { type: "integer", minimum: 0 } } },
              colunasGavetas: { type: "integer", minimum: 1 },
              corredicaTipo: { type: "string", enum: en(L.corredicas) },
              puxadorId: { type: "string", enum: ["", ...(L.puxadores || [])], description: "vazio = sem puxador (cava/toque)" },
              puxadorOrientacao: { type: "string", enum: ["horizontal", "vertical"] },
              acabamento: { type: "string", enum: ["nenhum", "pintura", "laca"] },
              ledFitaId: { type: "string", enum: ["", ...(L.ledFitas || [])] },
              ledMetros: { type: "number" }, ledFontes: { type: "integer", minimum: 0 },
              temMetalon: { type: "boolean" }, metalonDescricao: { type: "string" },
              ripaLargura: { type: "number" }, ripaEspaco: { type: "number" },
              outros: { type: "array", description: "Itens fora da tabela (tampo de pedra, rodízios...) — valor 0, o marceneiro preenche.", items: { type: "object", properties: { descricao: { type: "string" }, valor: { type: "number" } } } },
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
    const { descricao = "", imagens = [], chapas = [], puxadores = [], corredicas = [], pistoes = [], kits = [], ledFitas = [] } = await req.json();
    if (!descricao.trim() && !imagens.length) throw new Error("Envie uma foto ou uma descrição.");

    const chapasEstr = chapas.filter((c: any) => c.tipo === "estrutural");
    const chapasFundo = chapas.filter((c: any) => c.tipo === "fundo");
    const lista = (arr: any[]) => arr.map((c) => `- ${c.id}: ${c.nome}`).join("\n") || "- (nenhum)";

    const sistema = `Você é um projetista de marcenaria experiente da Macena Móveis Planejados (Natal/RN). Recebe fotos, renders ou desenhos de móveis e a explicação do marceneiro, e transforma isso em peças (módulos) para o orçamento.
Regras:
- Medidas sempre em centímetros. Use as medidas informadas no texto. Se faltar alguma, estime pela foto e por medidas padrão de marcenaria (armário superior 35 cm de profundidade, inferior/balcão 55–60 cm, torre 55–60 cm, guarda-roupa 55–60 cm) e anote em "duvidas".
- Divida em módulos como o marceneiro fabricaria (ex.: cozinha = armários superiores + inferiores + torre). Use "quantidade" para módulos iguais.
- "estrutura": caixaria para armários, nichos, gaveteiros, racks com caixa; painel_liso/painel_ripado para painéis de TV ou cabeceiras; so_metalon para peças só de ferro.
- Metalon é terceirizado: só marque temMetalon e descreva onde vai (ex.: "base e pés"). Não estime preço.
- Vidro e espelho são terceirizados: só indique quantas portas são de vidro/espelho.
- LED: se citado, estime os metros de fita e quantas fontes (1 fonte a cada ~5 m).
- Escolha a chapa pelo padrão citado (ex.: Concrete, Freijó). Se o padrão citado não existir na lista, use a mais próxima e avise em "duvidas".
- Nunca invente preço. Itens fora da tabela (LED, vidro especial, tampo de pedra) vão em "outros" com valor 0.
- Responda SEMPRE chamando a ferramenta registrar_pecas, nunca em texto.

Chapas estruturais disponíveis:
${lista(chapasEstr)}
Chapas de fundo disponíveis:
${lista(chapasFundo)}
Puxadores:
${lista(puxadores)}
Tipos de corrediça:
${lista(corredicas)}
Pistões:
${lista(pistoes)}
Kits de porta de correr:
${lista(kits)}
Fitas de LED:
${lista(ledFitas)}`;

    const conteudo: any[] = [];
    for (const img of imagens.slice(0, 5)) {
      const m = String(img).match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (m) conteudo.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
    }
    conteudo.push({ type: "text", text: `Explicação do marceneiro:\n${descricao || "(sem texto, use só as imagens)"}` });

    const ferr = ferramenta({
      chapas: chapasEstr.map((c: any) => c.id), fundos: chapasFundo.map((c: any) => c.id),
      puxadores: puxadores.map((x: any) => x.id), corredicas: corredicas.map((x: any) => x.id),
      pistoes: pistoes.map((x: any) => x.id), kits: kits.map((x: any) => x.id), ledFitas: ledFitas.map((x: any) => x.id),
    });

    // Chama a IA. O modelo escolhe usar a ferramenta (tool_choice "auto");
    // se responder em texto, pedimos de novo para registrar pela ferramenta.
    const chamar = async (mensagens: any[]) => {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODELO, max_tokens: 8000, system: sistema, tools: [ferr], tool_choice: { type: "auto" }, messages: mensagens }),
      });
      const dados = await resp.json();
      if (!resp.ok) throw new Error(dados?.error?.message || `Erro da IA (${resp.status})`);
      return dados;
    };
    const mensagens: any[] = [{ role: "user", content: conteudo }];
    let dados = await chamar(mensagens);
    let uso = dados.content?.find((b: any) => b.type === "tool_use");
    if (!uso) {
      mensagens.push({ role: "assistant", content: dados.content });
      mensagens.push({ role: "user", content: "Agora registre as peças chamando a ferramenta registrar_pecas. Não responda em texto." });
      dados = await chamar(mensagens);
      uso = dados.content?.find((b: any) => b.type === "tool_use");
    }
    if (!uso) {
      // Última tentativa: procurar um JSON no texto
      const txt = (dados.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
      const m = txt.match(/\{[\s\S]*\}/);
      if (m) { try { uso = { input: JSON.parse(m[0]) }; } catch { /* ignora */ } }
    }
    if (!uso?.input?.pecas) throw new Error("A IA não devolveu as peças. Tente descrever com mais detalhes.");
    return new Response(JSON.stringify(uso.input), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message || e) }), {
      status: 400, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
