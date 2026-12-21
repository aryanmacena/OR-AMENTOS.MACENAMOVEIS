// Camada de dados — funciona OFFLINE.
// Tudo é salvo primeiro no aparelho (IndexedDB) e entra numa fila.
// Quando há internet, a fila é enviada ao Supabase automaticamente.
// Sem Supabase configurado, o app roda em MODO DEMONSTRAÇÃO (só no navegador).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const DEMO = !/^https:\/\//.test(SUPABASE_URL) || SUPABASE_ANON_KEY.includes("COLE_AQUI");
const URL_BASE = SUPABASE_URL.trim().replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/, "").replace(/\/+$/, "");

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); }));
const agora = () => new Date().toISOString();
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ---------- conexão ----------
let falhouEm = 0;
export function online() { return navigator.onLine !== false && Date.now() - falhouEm > 20000; }
function ehErroDeRede(e) { return /fetch|network|timeout|tempo|load failed|abort/i.test(String(e?.message || e)); }
function marcarFalha(e) { if (ehErroDeRede(e)) { falhouEm = Date.now(); avisar(); } }

// fetch com limite de tempo (sinal fraco na casa do cliente não trava o app)
function fetchComLimite(url, op = {}) {
  const longo = /\/(storage|functions)\//.test(String(url));
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), longo ? 120000 : 9000);
  if (op.signal) op.signal.addEventListener("abort", () => ctrl.abort());
  return fetch(url, { ...op, signal: ctrl.signal }).finally(() => clearTimeout(t));
}

let sb = null;
async function cliente() {
  if (sb) return sb;
  if (!window.supabase?.createClient) throw new Error("Não consegui carregar o Supabase. Verifique a internet e atualize a página.");
  sb = window.supabase.createClient(URL_BASE, SUPABASE_ANON_KEY.trim(), {
    auth: { persistSession: true, autoRefreshToken: true },
    global: { fetch: fetchComLimite },
  });
  return sb;
}

// ---------- armazenamento no aparelho (IndexedDB) ----------
let dbp;
function abrirIdb() {
  return (dbp ||= new Promise((ok, erro) => {
    const r = indexedDB.open("macena-offline", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  }));
}
async function idb(modo, fn) {
  const d = await abrirIdb();
  return new Promise((ok, erro) => {
    const t = d.transaction("kv", modo);
    const req = fn(t.objectStore("kv"));
    t.oncomplete = () => ok(req?.result);
    t.onerror = () => erro(t.error);
  });
}
const idbGet = (k) => idb("readonly", (s) => s.get(k));
const idbSet = (k, v) => idb("readwrite", (s) => s.put(v, k));

let mem = null;
async function carregar() {
  if (mem) return mem;
  mem = {
    orcamentos: (await idbGet("orcamentos")) || {},
    visitas: (await idbGet("visitas")) || {},
    projetos: (await idbGet("projetos")) || {},
    ia_licoes: (await idbGet("ia_licoes")) || {},
    config: (await idbGet("config")) ?? null,
    fila: (await idbGet("fila")) || [],
  };
  return mem;
}
const guardar = (k) => idbSet(k, mem[k]).catch((e) => console.error("IndexedDB", e));

// ---------- status de sincronização ----------
const ouvintes = new Set();
let sincronizando = false, ultimoErro = "";
export function statusSync() {
  return { demo: DEMO, online: online(), pendentes: mem?.fila.length || 0, sincronizando, erro: ultimoErro };
}
export function aoMudarSync(fn) { ouvintes.add(fn); fn(statusSync()); return () => ouvintes.delete(fn); }
function avisar() { const s = statusSync(); ouvintes.forEach((f) => { try { f(s); } catch {} }); }

let syncT;
function agendarSync(ms = 1500) { clearTimeout(syncT); syncT = setTimeout(sincronizar, ms); }
function enfileirar(tabela, id, tipo = "salvar") {
  mem.fila = mem.fila.filter((f) => !(f.tabela === tabela && f.id === id));
  mem.fila.push({ tabela, id, tipo, em: agora() });
  guardar("fila");
  avisar();
  agendarSync(5000);
}
const pendente = (tabela, id) => mem.fila.some((f) => f.tabela === tabela && f.id === id);

if (!DEMO) {
  addEventListener("online", () => { falhouEm = 0; avisar(); sincronizar(); });
  addEventListener("offline", avisar);
  setInterval(() => { if (mem?.fila.length) sincronizar(); else avisar(); }, 30000);
}

// Envia as fotos tiradas sem internet (guardadas como imagem dentro do registro)
async function subirFotosDe(obj, c) {
  if (typeof obj === "string") {
    if (!obj.startsWith("data:image")) return obj;
    return await subirFoto(obj, "offline", c);
  }
  if (Array.isArray(obj)) { const r = []; for (const x of obj) r.push(await subirFotosDe(x, c)); return r; }
  if (obj && typeof obj === "object") { const r = {}; for (const [k, v] of Object.entries(obj)) r[k] = await subirFotosDe(v, c); return r; }
  return obj;
}
const CAMPOS = {
  orcamentos: "id,numero,titulo,cliente_nome,cliente_telefone,cliente_endereco,status,pecas,custos,condicoes,margem_percent,desconto,valor_final,criado_em,atualizado_em",
  visitas: "id,cliente_nome,cliente_telefone,endereco,data_visita,status,titulo,observacoes,medidas,fotos,esbocos,criado_em,atualizado_em",
  projetos: "id,titulo,cliente_nome,cliente_telefone,arquiteto,observacao,status,paginas,itens,original,fora,resumo,duvidas,ia,orcamento_id,correcoes,criado_em,atualizado_em",
  ia_licoes: "id,texto,origem,projeto_id,ativo,criado_em,atualizado_em",
};

export async function sincronizar() {
  if (DEMO || sincronizando) return;
  await carregar();
  if (!mem.fila.length || !online()) return avisar();
  sincronizando = true; ultimoErro = ""; avisar();
  try {
    const c = await cliente();
    const { data } = await c.auth.getSession();
    if (!data.session) throw new Error("Entre de novo no app para enviar as alterações.");
    while (mem.fila.length) {
      const op = mem.fila[0];
      if (op.tabela === "configuracoes") {
        mem.config = await subirFotosDe(mem.config || {}, c);
        await guardar("config");
        const { error } = await c.from("configuracoes").update({ dados: mem.config, atualizado_em: agora() }).eq("id", 1);
        if (error) throw error;
      } else if (op.tipo === "excluir") {
        const { error } = await c.from(op.tabela).delete().eq("id", op.id);
        if (error) throw error;
      } else if (mem[op.tabela][op.id]) {
        const reg = await subirFotosDe(mem[op.tabela][op.id], c);
        mem[op.tabela][op.id] = reg;
        await guardar(op.tabela);
        const { numero, ...dados } = reg;
        const { data: salvo, error } = await c.from(op.tabela).upsert(dados).select(CAMPOS[op.tabela]).single();
        if (error) throw error;
        // atualiza a cópia local (ex.: número do orçamento) se não houve mudança nova enquanto enviava
        if (mem.fila.filter((f) => f.tabela === op.tabela && f.id === op.id).length === 1 && mem.fila.includes(op)) {
          mem[op.tabela][op.id] = { ...mem[op.tabela][op.id], ...salvo };
          await guardar(op.tabela);
        }
      }
      mem.fila = mem.fila.filter((f) => f !== op);
      await guardar("fila");
      avisar();
    }
  } catch (e) {
    marcarFalha(e);
    ultimoErro = ehErroDeRede(e) ? "" : String(e.message || e);
    console.warn("Sincronização:", e);
  } finally { sincronizando = false; avisar(); }
}

// ---------- login ----------
const LS_USER = "macena_usuario";
export async function usuarioAtual() {
  if (DEMO) return { email: "demonstracao" };
  await carregar();
  const salvo = lsGet(LS_USER, null);
  try {
    const c = await cliente();
    const { data, error } = await c.auth.getSession();
    if (data?.session?.user) {
      const u = { id: data.session.user.id, email: data.session.user.email };
      lsSet(LS_USER, u);
      return u;
    }
    if (error) throw error;
  } catch (e) {
    marcarFalha(e);
    if (salvo) return { ...salvo, offline: true }; // sem internet: continua com o último login
  }
  if (salvo && !online()) return { ...salvo, offline: true };
  return null;
}
export async function entrar(email, senha) {
  if (!online()) throw new Error("Sem internet. O primeiro login precisa de conexão.");
  const c = await cliente();
  const { data, error } = await c.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  lsSet(LS_USER, { id: data.user.id, email: data.user.email });
}
export async function sair() {
  if (DEMO) return;
  await carregar();
  if (mem.fila.length && !confirm(`Ainda há ${mem.fila.length} alteração(ões) não enviada(s). Se sair agora, elas ficam guardadas neste aparelho até você entrar de novo. Sair mesmo assim?`)) return false;
  localStorage.removeItem(LS_USER);
  try { const c = await cliente(); await c.auth.signOut(); } catch {}
  return true;
}

// ---------- leitura/escrita genérica (offline primeiro) ----------
async function listar(tabela) {
  await carregar();
  if (online()) {
    try {
      const c = await cliente();
      const { data, error } = await c.from(tabela).select(CAMPOS[tabela]).order("atualizado_em", { ascending: false });
      if (error) throw error;
      const novo = {};
      for (const r of data) if (!pendente(tabela, r.id)) novo[r.id] = r;
      for (const f of mem.fila) if (f.tabela === tabela && f.tipo !== "excluir" && mem[tabela][f.id]) novo[f.id] = mem[tabela][f.id];
      mem[tabela] = novo;
      guardar(tabela);
    } catch (e) { marcarFalha(e); }
  }
  return Object.values(mem[tabela]).sort((a, b) => String(b.atualizado_em).localeCompare(String(a.atualizado_em)));
}
async function obter(tabela, id) {
  await carregar();
  if (online() && !pendente(tabela, id)) {
    try {
      const c = await cliente();
      const { data, error } = await c.from(tabela).select(CAMPOS[tabela]).eq("id", id).maybeSingle();
      if (error) throw error;
      if (data) { mem[tabela][id] = data; guardar(tabela); }
      else if (mem[tabela][id]) { delete mem[tabela][id]; guardar(tabela); }
    } catch (e) { marcarFalha(e); }
  }
  return mem[tabela][id] ? JSON.parse(JSON.stringify(mem[tabela][id])) : null;
}
async function criar(tabela, base) {
  await carregar();
  const r = { ...base, id: uid(), criado_em: agora(), atualizado_em: agora() };
  mem[tabela][r.id] = r;
  await guardar(tabela);
  enfileirar(tabela, r.id);
  return JSON.parse(JSON.stringify(r));
}
async function salvar(tabela, reg) {
  await carregar();
  const atual = mem[tabela][reg.id] || {};
  mem[tabela][reg.id] = { ...JSON.parse(JSON.stringify(reg)), numero: reg.numero ?? atual.numero ?? null, atualizado_em: agora() };
  await guardar(tabela);
  enfileirar(tabela, reg.id);
}
async function excluir(tabela, id) {
  await carregar();
  delete mem[tabela][id];
  await guardar(tabela);
  enfileirar(tabela, id, "excluir");
}

// ---------- demonstração (sem Supabase) ----------
const LS = { orcamentos: "macena_orc_demo", visitas: "macena_visitas_demo", projetos: "macena_proj_demo", ia_licoes: "macena_licoes_demo", config: "macena_cfg_demo" };
const demo = {
  listar: (t) => lsGet(LS[t], []).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)),
  obter: (t, id) => lsGet(LS[t], []).find((o) => o.id === id) || null,
  criar(t, base) {
    const lista = lsGet(LS[t], []);
    const r = { ...base, id: uid(), criado_em: agora(), atualizado_em: agora() };
    if (t === "orcamentos") r.numero = lista.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1;
    lista.push(r); lsSet(LS[t], lista); return r;
  },
  salvar(t, reg) { const lista = lsGet(LS[t], []); const i = lista.findIndex((x) => x.id === reg.id); if (i >= 0) lista[i] = { ...reg, atualizado_em: agora() }; lsSet(LS[t], lista); },
  excluir(t, id) { lsSet(LS[t], lsGet(LS[t], []).filter((o) => o.id !== id)); },
};
const D = (t) => ({
  listar: () => (DEMO ? demo.listar(t) : listar(t)),
  obter: (id) => (DEMO ? demo.obter(t, id) : obter(t, id)),
  criar: (b) => (DEMO ? demo.criar(t, b) : criar(t, b)),
  salvar: (r) => (DEMO ? demo.salvar(t, r) : salvar(t, r)),
  excluir: (id) => (DEMO ? demo.excluir(t, id) : excluir(t, id)),
});

// ---------- configurações / tabela de materiais ----------
export async function carregarConfig() {
  if (DEMO) return lsGet(LS.config, {});
  await carregar();
  if (online() && !pendente("configuracoes", 1)) {
    try {
      const c = await cliente();
      const { data, error } = await c.from("configuracoes").select("dados").eq("id", 1).maybeSingle();
      if (error) throw error;
      mem.config = data?.dados || {};
      guardar("config");
    } catch (e) { marcarFalha(e); }
  }
  return mem.config ? JSON.parse(JSON.stringify(mem.config)) : {};
}
export async function salvarConfig(dados) {
  if (DEMO) return lsSet(LS.config, dados);
  await carregar();
  mem.config = JSON.parse(JSON.stringify(dados));
  await guardar("config");
  enfileirar("configuracoes", 1);
}

// ---------- orçamentos ----------
const ORC = D("orcamentos");
export const listarOrcamentos = () => ORC.listar();
export const obterOrcamento = (id) => ORC.obter(id);
export const criarOrcamento = (campos) => ORC.criar({ titulo: "", cliente_nome: "", cliente_telefone: "", cliente_endereco: "", status: "rascunho", pecas: [], custos: {}, condicoes: {}, margem_percent: null, desconto: 0, valor_final: 0, ...campos });
export const salvarOrcamento = (o) => ORC.salvar(o);
export const excluirOrcamento = (id) => ORC.excluir(id);

// ---------- visitas ----------
const VIS = D("visitas");
export const listarVisitas = () => VIS.listar();
export const obterVisita = (id) => VIS.obter(id);
export const criarVisita = (campos) => VIS.criar({ cliente_nome: "", cliente_telefone: "", endereco: "", data_visita: agora().slice(0, 10), status: "agendada", titulo: "", observacoes: "", medidas: [], fotos: [], esbocos: [], ...campos });
export const salvarVisita = (v) => VIS.salvar(v);
export const excluirVisita = (id) => VIS.excluir(id);

// ---------- fotos ----------
async function subirFoto(dataUrl, pasta, c) {
  const blob = await (await fetch(dataUrl)).blob();
  const png = blob.type === "image/png";
  const caminho = `${pasta}/${agora().slice(0, 10)}/${uid()}.${png ? "png" : "jpg"}`;
  const { error } = await c.storage.from("fotos").upload(caminho, blob, { contentType: png ? "image/png" : "image/jpeg", upsert: false });
  if (error) throw error;
  return c.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
}
// Sem internet a foto fica guardada no aparelho e é enviada na sincronização
export async function enviarFoto(dataUrl, pasta = "pecas") {
  if (DEMO || !online()) return dataUrl;
  try { return await subirFoto(dataUrl, pasta, await cliente()); }
  catch (e) { marcarFalha(e); return dataUrl; }
}

// ---------- projetos (a análise precisa de internet; o resto fica guardado no aparelho) ----------
const PROJ = D("projetos");
export const listarProjetos = () => PROJ.listar();
export const obterProjeto = (id) => PROJ.obter(id);
export const criarProjeto = (campos) => PROJ.criar({ titulo: "", cliente_nome: "", cliente_telefone: "", arquiteto: "", observacao: "", status: "importado", paginas: [], itens: [], original: [], fora: [], resumo: "", duvidas: [], ia: "", orcamento_id: null, correcoes: [], ...campos });
export const salvarProjeto = (p) => PROJ.salvar(p);
export const excluirProjeto = (id) => PROJ.excluir(id);

// ---------- memória da IA (lições aprendidas com as correções) ----------
const LIC = D("ia_licoes");
export const listarLicoes = () => LIC.listar();
export const criarLicao = (campos) => LIC.criar({ texto: "", origem: "manual", projeto_id: null, ativo: true, ...campos });
export const salvarLicao = (l) => LIC.salvar(l);
export const excluirLicao = (id) => LIC.excluir(id);

// ---------- IA (várias IAs: se uma acabar o crédito, a função passa para a próxima) ----------
async function chamarIA(nome, payload) {
  if (DEMO) throw new Error("A IA só funciona depois de ligar o Supabase (veja o passo a passo).");
  if (!online()) throw new Error("Sem internet: a IA precisa de conexão. O resto do app funciona offline.");
  const c = await cliente();
  const { data, error } = await c.functions.invoke(nome, { body: payload });
  if (error) {
    let msg = error.message, status = error.context?.status;
    try { const j = await error.context?.json?.(); if (j?.erro) msg = j.erro; } catch {}
    const e = new Error(msg); e.status = status; throw e;
  }
  if (data?.erro) throw new Error(data.erro);
  return data;
}
export async function ia(payload) { return await chamarIA("ia-macena", payload); }
export async function analisarMovel(payload) {
  try { return await chamarIA("ia-macena", { modo: "movel", ...payload }); }
  catch (e) {
    // função nova ainda não publicada: usa a antiga
    if (e.status === 404 || /not found|404|Failed to send/i.test(e.message)) return await chamarIA("analisar-movel", payload);
    throw e;
  }
}
