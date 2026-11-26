// Camada de dados: Supabase (produção) ou navegador (modo demonstração)
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const DEMO = !/^https:\/\//.test(SUPABASE_URL) || SUPABASE_ANON_KEY.includes("COLE_AQUI");
// Aceita a URL mesmo se colarem com /rest/v1/ no final
const URL_BASE = SUPABASE_URL.trim().replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/, "").replace(/\/+$/, "");

let sb = null;
async function cliente() {
  if (sb) return sb;
  if (!window.supabase?.createClient) throw new Error("Não consegui carregar o Supabase. Verifique a internet e atualize a página.");
  sb = window.supabase.createClient(URL_BASE, SUPABASE_ANON_KEY.trim(), { auth: { persistSession: true, autoRefreshToken: true } });
  return sb;
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const LS_ORC = "macena_orc_demo";
const LS_CFG = "macena_cfg_demo";
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ---------- Login ----------
export async function usuarioAtual() {
  if (DEMO) return { email: "demonstracao" };
  const c = await cliente();
  const { data } = await c.auth.getSession();
  return data.session?.user || null;
}
export async function entrar(email, senha) {
  const c = await cliente();
  const { error } = await c.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
}
export async function sair() {
  if (DEMO) return;
  const c = await cliente();
  await c.auth.signOut();
}

// ---------- Configurações / tabela de materiais ----------
export async function carregarConfig() {
  if (DEMO) return lsGet(LS_CFG, {});
  const c = await cliente();
  const { data, error } = await c.from("configuracoes").select("dados").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data?.dados || {};
}
export async function salvarConfig(dados) {
  if (DEMO) return lsSet(LS_CFG, dados);
  const c = await cliente();
  const { error } = await c.from("configuracoes").update({ dados, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) throw error;
}

// ---------- Orçamentos ----------
const CAMPOS = "id,numero,titulo,cliente_nome,cliente_telefone,cliente_endereco,status,pecas,custos,condicoes,margem_percent,desconto,valor_final,criado_em,atualizado_em";

export async function listarOrcamentos() {
  if (DEMO) return lsGet(LS_ORC, []).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em));
  const c = await cliente();
  const { data, error } = await c.from("orcamentos").select(CAMPOS).order("atualizado_em", { ascending: false });
  if (error) throw error;
  return data;
}
export async function obterOrcamento(id) {
  if (DEMO) return lsGet(LS_ORC, []).find((o) => o.id === id) || null;
  const c = await cliente();
  const { data, error } = await c.from("orcamentos").select(CAMPOS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
export async function criarOrcamento(campos) {
  const agora = new Date().toISOString();
  const base = { titulo: "", cliente_nome: "", cliente_telefone: "", cliente_endereco: "", status: "rascunho", pecas: [], custos: {}, condicoes: {}, margem_percent: null, desconto: 0, valor_final: 0, ...campos };
  if (DEMO) {
    const lista = lsGet(LS_ORC, []);
    const o = { ...base, id: uid(), numero: lista.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1, criado_em: agora, atualizado_em: agora };
    lista.push(o); lsSet(LS_ORC, lista); return o;
  }
  const c = await cliente();
  const { data, error } = await c.from("orcamentos").insert(base).select(CAMPOS).single();
  if (error) throw error;
  return data;
}
export async function salvarOrcamento(o) {
  const agora = new Date().toISOString();
  const { id, numero, criado_em, ...resto } = o;
  if (DEMO) {
    const lista = lsGet(LS_ORC, []);
    const i = lista.findIndex((x) => x.id === id);
    if (i >= 0) lista[i] = { ...o, atualizado_em: agora };
    lsSet(LS_ORC, lista); return;
  }
  const c = await cliente();
  const { error } = await c.from("orcamentos").update({ ...resto, atualizado_em: agora }).eq("id", id);
  if (error) throw error;
}
export async function excluirOrcamento(id) {
  if (DEMO) return lsSet(LS_ORC, lsGet(LS_ORC, []).filter((o) => o.id !== id));
  const c = await cliente();
  const { error } = await c.from("orcamentos").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Fotos ----------
// Recebe um dataURL já reduzido (jpeg) e devolve a URL pública
export async function enviarFoto(dataUrl, pasta = "pecas") {
  if (DEMO) return dataUrl; // no modo demonstração a foto fica dentro do próprio orçamento
  const c = await cliente();
  const blob = await (await fetch(dataUrl)).blob();
  const png = blob.type === "image/png";
  const caminho = `${pasta}/${new Date().toISOString().slice(0, 10)}/${uid()}.${png ? "png" : "jpg"}`;
  const { error } = await c.storage.from("fotos").upload(caminho, blob, { contentType: png ? "image/png" : "image/jpeg", upsert: false });
  if (error) throw error;
  return c.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
}

// ---------- IA ----------
export async function analisarMovel(payload) {
  if (DEMO) throw new Error("A leitura por IA só funciona depois de ligar o Supabase (veja o passo a passo).");
  const c = await cliente();
  const { data, error } = await c.functions.invoke("analisar-movel", { body: payload });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.erro) msg = j.erro; } catch {}
    throw new Error(msg);
  }
  if (data?.erro) throw new Error(data.erro);
  return data;
}
