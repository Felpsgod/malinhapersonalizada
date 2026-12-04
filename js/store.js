// Estado da aplicação + operações que persistem no Firebase.
//
// Modelo no Realtime Database:
//   /pecas/{id}  = { nome, custo, venda, categoria, tamanho, foto, criadoEm }
//   /bolsas/{id} = { nome, obs, criadoEm, itens: { pecaId: true } }
//   /categorias/{id} = { nome, icon, z, criadoEm }   (as criadas por você)
//   /perfis/{uid} = { senhaTrocada }
//   /financeiro/{bolsaId} = { qtd, criadoEm, primeiroVenc, parcelas: { p1: { valor, pago, pagoEm } } }
//
// Peças antigas guardavam um único `valor`. Ele é lido como preço de venda e
// sai do registro na primeira edição — ver `normalizarPeca`.
//
// Regra de negócio: uma peça só pode estar em uma bolsa por vez — é isso que
// torna os relatórios de "em uso" x "livre" confiáveis.

import { db } from './db.js';
import { CATEGORIAS_PADRAO, CATEGORIA_ORFA } from './config.js';
import { somarMeses } from './impressao.js';

export const state = {
  pecas: {},
  bolsas: {},
  categorias: {},
  financeiro: {},
  perfil: {},
  bolsaAtiva: null,
  carregado: false,
};

const listeners = new Set();

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => fn());
}

/* ------------------------------- carga ---------------------------------- */

/**
 * Deixa toda peça com `custo` e `venda` numéricos, inclusive as antigas, que
 * tinham só `valor`. Normalizar aqui evita espalhar `?? valor` por toda tela.
 */
function normalizarPeca(peca) {
  peca.custo = Number(peca.custo) || 0;
  peca.venda = Number(peca.venda ?? peca.valor) || 0;
  delete peca.valor;
  return peca;
}

export async function carregar(uid) {
  const dados = (await db.get('')) || {};
  state.pecas = dados.pecas || {};
  state.bolsas = dados.bolsas || {};
  state.financeiro = dados.financeiro || {};
  state.categorias = dados.categorias || {};
  state.perfil = (uid && dados.perfis?.[uid]) || {};
  Object.values(state.pecas).forEach(normalizarPeca);
  // Normaliza: garante que toda bolsa tenha `itens`.
  Object.values(state.bolsas).forEach((b) => { b.itens = b.itens || {}; });
  state.carregado = true;
  if (state.bolsaAtiva && !state.bolsas[state.bolsaAtiva]) state.bolsaAtiva = null;
  if (state.bolsaAtiva && vendida(state.bolsaAtiva)) state.bolsaAtiva = null;
  if (!state.bolsaAtiva) state.bolsaAtiva = listaBolsasAbertas()[0]?.id || null;
  emit();
}

/** Zera o estado ao sair — nada do acervo fica na tela para o próximo. */
export function limpar() {
  state.pecas = {};
  state.bolsas = {};
  state.categorias = {};
  state.financeiro = {};
  state.perfil = {};
  state.bolsaAtiva = null;
  state.carregado = false;
  emit();
}

/* ----------------------------- categorias -------------------------------- */

/** As de fábrica mais as suas, na ordem de vestir e depois por nome. */
export function listaCategorias() {
  const minhas = Object.entries(state.categorias).map(([id, c]) => ({
    id,
    nome: c.nome || 'Sem nome',
    icon: c.icon || '🧺',
    z: Number(c.z) || 2,
    criadoEm: c.criadoEm || '',
    propria: true,
  }));
  return [...CATEGORIAS_PADRAO.map((c) => ({ ...c, propria: false })), ...minhas]
    .sort((a, b) => a.z - b.z || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function categoria(id) {
  const achada = listaCategorias().find((c) => c.id === id);
  return achada || { id: id || 'outro', ...CATEGORIA_ORFA, propria: false };
}

/** Quantas peças usam esta categoria — o que impede uma exclusão às cegas. */
export function pecasNaCategoria(id) {
  return Object.values(state.pecas).filter((p) => p.categoria === id).length;
}

export async function criarCategoria({ nome, icon, z }) {
  const cat = {
    nome: nome.trim(),
    icon: (icon || '🧺').trim(),
    z: Number(z) || 2,
    criadoEm: new Date().toISOString(),
  };
  const id = await db.push('categorias', cat);
  state.categorias[id] = cat;
  emit();
  return id;
}

export async function atualizarCategoria(id, { nome, icon, z }) {
  const patch = { nome: nome.trim(), icon: (icon || '🧺').trim(), z: Number(z) || 2 };
  await db.patch(`categorias/${id}`, patch);
  state.categorias[id] = { ...state.categorias[id], ...patch };
  emit();
}

export async function excluirCategoria(id) {
  if (pecasNaCategoria(id)) {
    throw new Error('Esta categoria ainda tem peças. Mova-as antes de excluir.');
  }
  await db.remove(`categorias/${id}`);
  delete state.categorias[id];
  emit();
}

/* ------------------------------ seletores -------------------------------- */

export function listaPecas() {
  return Object.entries(state.pecas)
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
}

export function listaBolsas() {
  return Object.entries(state.bolsas)
    .map(([id, b]) => ({ id, ...b, itens: b.itens || {} }))
    .sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
}

/**
 * Bolsa com parcelamento é bolsa vendida: o carnê nasce dele, e a partir daí a
 * malinha não está mais rodando com a cliente. Remover o parcelamento desfaz —
 * é o caminho de volta quando alguém parcela por engano.
 */
export function vendida(bolsaId) {
  return Boolean(state.financeiro[bolsaId]);
}

/** Malinhas ainda em circulação — as que aparecem na aba Bolsas. */
export function listaBolsasAbertas() {
  return listaBolsas().filter((b) => !vendida(b.id));
}

/** Vendidas, da venda mais recente para a mais antiga. */
export function listaBolsasVendidas() {
  return listaBolsas()
    .filter((b) => vendida(b.id))
    .sort((a, b) => (state.financeiro[b.id].criadoEm || '')
      .localeCompare(state.financeiro[a.id].criadoEm || ''));
}

/** Mapa pecaId -> { bolsaId, bolsaNome } para tudo que está alocado. */
export function indiceUso() {
  const idx = {};
  listaBolsas().forEach((b) => {
    const foiVendida = vendida(b.id);
    Object.keys(b.itens).forEach((pecaId) => {
      if (state.pecas[pecaId]) {
        idx[pecaId] = { bolsaId: b.id, bolsaNome: b.nome, vendida: foiVendida };
      }
    });
  });
  return idx;
}

/** Peças de uma bolsa, já ordenadas pela ordem de vestir do look. */
export function itensDaBolsa(bolsaId) {
  const bolsa = state.bolsas[bolsaId];
  if (!bolsa) return [];
  return Object.keys(bolsa.itens || {})
    .filter((id) => state.pecas[id])
    .map((id) => ({ id, ...state.pecas[id], cat: categoria(state.pecas[id].categoria) }))
    .sort((a, b) => a.cat.z - b.cat.z);
}

/** Soma de custo e de venda das peças de uma bolsa. */
export function totaisDaBolsa(bolsaId) {
  return somar(itensDaBolsa(bolsaId));
}

/** Soma custo e venda de uma lista de peças. */
export function somar(pecas) {
  return pecas.reduce(
    (t, p) => ({ custo: t.custo + (Number(p.custo) || 0), venda: t.venda + (Number(p.venda) || 0) }),
    { custo: 0, venda: 0 },
  );
}

/* -------------------------------- perfil --------------------------------- */

/**
 * Quem nunca trocou a senha ainda está com a senha provisória que o
 * administrador cadastrou — o app pede a troca antes de abrir.
 */
export function precisaTrocarSenha() {
  return state.perfil?.senhaTrocada !== true;
}

export async function marcarSenhaTrocada(uid) {
  await db.put(`perfis/${uid}/senhaTrocada`, true);
  state.perfil = { ...state.perfil, senhaTrocada: true };
  emit();
}

/* ------------------------------- peças ----------------------------------- */

export async function criarPeca({ nome, custo, venda, categoria: cat, tamanho, foto }) {
  const peca = {
    nome: nome.trim(),
    custo: Number(custo) || 0,
    venda: Number(venda) || 0,
    categoria: cat,
    tamanho: (tamanho || '').trim(),
    foto: foto || '',
    criadoEm: new Date().toISOString(),
  };
  const id = await db.push('pecas', peca);
  state.pecas[id] = peca;
  emit();
  return id;
}

export async function atualizarPeca(id, { nome, custo, venda, categoria: cat, tamanho, foto }) {
  const patch = {
    nome: nome.trim(),
    custo: Number(custo) || 0,
    venda: Number(venda) || 0,
    categoria: cat,
    tamanho: (tamanho || '').trim(),
    foto: foto || '',
    // `null` apaga o campo: peça antiga migra de `valor` para custo/venda ao
    // ser editada, em vez de ficar com os dois esquemas no mesmo registro.
    valor: null,
  };
  await db.patch(`pecas/${id}`, patch);
  state.pecas[id] = normalizarPeca({ ...state.pecas[id], ...patch });
  emit();
}

/** Remove a peça e a tira de qualquer bolsa em que estivesse. */
export async function excluirPeca(id) {
  const bolsasAfetadas = listaBolsas().filter((b) => b.itens[id]);
  await Promise.all([
    db.remove(`pecas/${id}`),
    ...bolsasAfetadas.map((b) => db.remove(`bolsas/${b.id}/itens/${id}`)),
  ]);
  delete state.pecas[id];
  bolsasAfetadas.forEach((b) => { delete state.bolsas[b.id].itens[id]; });
  emit();
}

/* ------------------------------- bolsas ---------------------------------- */

export async function criarBolsa({ nome, obs }) {
  const bolsa = {
    nome: nome.trim(),
    obs: (obs || '').trim(),
    criadoEm: new Date().toISOString(),
    itens: {},
  };
  const id = await db.push('bolsas', bolsa);
  state.bolsas[id] = bolsa;
  state.bolsaAtiva = id;
  emit();
  return id;
}

export async function atualizarBolsa(id, { nome, obs }) {
  const patch = { nome: nome.trim(), obs: (obs || '').trim() };
  await db.patch(`bolsas/${id}`, patch);
  state.bolsas[id] = { ...state.bolsas[id], ...patch };
  emit();
}

export async function excluirBolsa(id) {
  // O parcelamento não existe sem a bolsa: sai junto, senão fica um registro
  // órfão em /financeiro, invisível no app e somando dinheiro de uma malinha
  // que não existe mais.
  await Promise.all([
    db.remove(`bolsas/${id}`),
    state.financeiro[id] ? db.remove(`financeiro/${id}`) : Promise.resolve(),
  ]);
  delete state.bolsas[id];
  delete state.financeiro[id];
  if (state.bolsaAtiva === id) state.bolsaAtiva = listaBolsasAbertas()[0]?.id || null;
  emit();
}

export function selecionarBolsa(id) {
  state.bolsaAtiva = id;
  emit();
}

/* --------------------------- bolsa x peça -------------------------------- */

export async function adicionarPeca(bolsaId, pecaId) {
  const bolsa = state.bolsas[bolsaId];
  if (!bolsa || !state.pecas[pecaId]) return { ok: false, motivo: 'Peça ou bolsa não encontrada.' };
  if (bolsa.itens?.[pecaId]) return { ok: false, motivo: 'Esta peça já está na bolsa.' };

  const uso = indiceUso()[pecaId];
  if (uso) return { ok: false, motivo: `Peça já está na malinha de ${uso.bolsaNome}.` };

  await db.put(`bolsas/${bolsaId}/itens/${pecaId}`, true);
  bolsa.itens = bolsa.itens || {};
  bolsa.itens[pecaId] = true;
  emit();
  return { ok: true };
}

export async function removerPeca(bolsaId, pecaId) {
  await db.remove(`bolsas/${bolsaId}/itens/${pecaId}`);
  if (state.bolsas[bolsaId]?.itens) delete state.bolsas[bolsaId].itens[pecaId];
  emit();
}

/* ------------------------------ financeiro ------------------------------- */
//
// Uma bolsa vira uma conta a receber. O total é sempre o valor de venda das
// peças que estão nela agora — tirar ou botar roupa mexe no total na hora.
//
// As parcelas 1..n-1 guardam o valor que foi (ou será) pago. A ÚLTIMA nunca é
// guardada: ela é calculada como "o que falta para fechar o total". É isso que
// faz um mês pago a maior encolher a parcela final — pagou 220 numa de 200, a
// última cai 20 sozinha.

export const MAX_PARCELAS = 36;

/** Centavos, sem lixo de ponto flutuante (0.1 + 0.2 e amigos). */
export function centavos(valor) {
  return Math.round((Number(valor) || 0) * 100) / 100;
}

/**
 * Plano de parcelas de uma bolsa, com a última já fechando a conta.
 * Devolve `null` para bolsa sem parcelamento definido.
 */
export function planoDaBolsa(bolsaId) {
  const bruto = state.financeiro[bolsaId];
  if (!bruto) return null;

  const qtd = Math.min(MAX_PARCELAS, Math.max(1, Number(bruto.qtd) || 1));
  const total = totaisDaBolsa(bolsaId).venda;
  const guardadas = bruto.parcelas || {};

  const parcelas = [];
  let anteriores = 0;
  for (let n = 1; n <= qtd; n += 1) {
    const guardada = guardadas[`p${n}`] || {};
    const ultima = n === qtd;
    const valor = ultima
      // Nunca negativa: se as anteriores já passaram do total, a última zera.
      ? Math.max(0, centavos(total - anteriores))
      : centavos(guardada.valor);
    if (!ultima) anteriores = centavos(anteriores + valor);
    parcelas.push({
      n,
      valor,
      ultima,
      pago: guardada.pago === true,
      pagoEm: guardada.pagoEm || '',
    });
  }

  const recebido = centavos(parcelas.reduce((s, p) => s + (p.pago ? p.valor : 0), 0));
  return {
    bolsaId,
    qtd,
    total,
    parcelas,
    recebido,
    aberto: centavos(Math.max(0, total - recebido)),
    quitado: recebido >= total && total > 0,
    criadoEm: bruto.criadoEm || '',
    // Vazio = vencimentos contados a partir da criação do plano.
    primeiroVenc: bruto.primeiroVenc || '',
  };
}

/** Todas as bolsas com a situação financeira, tenham plano ou não. */
export function listaFinanceiro() {
  return listaBolsas().map((bolsa) => ({
    bolsa,
    total: totaisDaBolsa(bolsa.id).venda,
    plano: planoDaBolsa(bolsa.id),
  }));
}

/** Cria (ou refaz) o parcelamento, dividindo o total em `qtd` vezes. */
export async function criarPlano(bolsaId, qtd) {
  const vezes = Math.min(MAX_PARCELAS, Math.max(1, Math.round(Number(qtd) || 1)));
  const total = totaisDaBolsa(bolsaId).venda;
  // As primeiras levam o valor redondo; a sobra de centavos cai na última,
  // que é calculada na leitura.
  const base = centavos(total / vezes);

  const parcelas = {};
  for (let n = 1; n <= vezes; n += 1) {
    parcelas[`p${n}`] = n === vezes ? { pago: false } : { valor: base, pago: false };
  }
  const plano = { qtd: vezes, criadoEm: new Date().toISOString(), parcelas };

  await db.put(`financeiro/${bolsaId}`, plano);
  state.financeiro[bolsaId] = plano;
  emit();
}

export async function removerPlano(bolsaId) {
  await db.remove(`financeiro/${bolsaId}`);
  delete state.financeiro[bolsaId];
  emit();
}

/** Troca o valor de uma parcela. A última não aceita: ela é sempre derivada. */
export async function definirValorParcela(bolsaId, n, valor) {
  const plano = state.financeiro[bolsaId];
  if (!plano) return;
  if (n >= (Number(plano.qtd) || 1)) return;

  const limpo = Math.max(0, centavos(valor));
  await db.put(`financeiro/${bolsaId}/parcelas/p${n}/valor`, limpo);
  plano.parcelas = plano.parcelas || {};
  plano.parcelas[`p${n}`] = { ...plano.parcelas[`p${n}`], valor: limpo };
  emit();
}

/**
 * Data da 1ª parcela, em 'AAAA-MM-DD'. As outras seguem dela, de mês em mês.
 * Sem isso o carnê conta a partir do dia em que o plano foi criado, o que
 * atrasa tudo quando o parcelamento é montado dias depois da venda.
 */
export async function definirPrimeiroVenc(bolsaId, data) {
  const plano = state.financeiro[bolsaId];
  if (!plano) return;

  if (data) {
    await db.put(`financeiro/${bolsaId}/primeiroVenc`, data);
    plano.primeiroVenc = data;
  } else {
    await db.remove(`financeiro/${bolsaId}/primeiroVenc`);
    delete plano.primeiroVenc;
  }
  emit();
}

/**
 * Vencimento da parcela `n`. Com `primeiroVenc` definido, a 1ª cai nessa data e
 * as outras seguem de mês em mês; sem ele, conta a partir da criação do plano.
 */
export function vencimento(plano, n) {
  const d = plano.primeiroVenc
    ? somarMeses(plano.primeiroVenc, n - 1)
    : somarMeses(plano.criadoEm || new Date().toISOString(), n);
  return d ? d.toISOString() : '';
}

/** Hoje à meia-noite: a parcela só vence depois que o dia dela termina. */
function hoje() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Todas as parcelas de todas as malinhas vendidas, já com cliente, vencimento
 * e situação. É a base dos relatórios de recebimento e do aviso de atraso.
 */
export function todasAsParcelas() {
  const linhas = [];
  const limite = hoje();
  listaBolsas().forEach((bolsa) => {
    const plano = planoDaBolsa(bolsa.id);
    if (!plano) return;
    plano.parcelas.forEach((p) => {
      const venceEm = vencimento(plano, p.n);
      const venc = venceEm ? new Date(venceEm) : null;
      const atraso = !p.pago && venc
        ? Math.floor((limite - venc) / 86400000)
        : 0;
      linhas.push({
        bolsaId: bolsa.id,
        cliente: bolsa.nome,
        n: p.n,
        qtd: plano.qtd,
        valor: p.valor,
        pago: p.pago,
        pagoEm: p.pagoEm,
        venceEm,
        atraso: Math.max(0, atraso),
        vencida: atraso > 0,
      });
    });
  });
  return linhas.sort((a, b) => (a.venceEm || '').localeCompare(b.venceEm || ''));
}

/** Parcelas que vencem no mês 'AAAA-MM'. */
export function parcelasDoMes(mes) {
  return todasAsParcelas().filter((p) => (p.venceEm || '').slice(0, 7) === mes);
}

/** Parcelas em aberto cujo vencimento já passou. */
export function parcelasVencidas() {
  return todasAsParcelas().filter((p) => p.vencida);
}

/** Corrige a data em que a cliente pagou — 'AAAA-MM-DD' ou vazio. */
export async function definirPagoEm(bolsaId, n, data) {
  const plano = state.financeiro[bolsaId];
  if (!plano?.parcelas?.[`p${n}`]) return;

  const valor = data || new Date().toISOString();
  await db.put(`financeiro/${bolsaId}/parcelas/p${n}/pagoEm`, valor);
  plano.parcelas[`p${n}`].pagoEm = valor;
  emit();
}

export async function marcarParcela(bolsaId, n, pago) {
  const plano = state.financeiro[bolsaId];
  if (!plano) return;

  const patch = { pago, pagoEm: pago ? new Date().toISOString() : null };
  await db.patch(`financeiro/${bolsaId}/parcelas/p${n}`, patch);
  plano.parcelas = plano.parcelas || {};
  plano.parcelas[`p${n}`] = {
    ...plano.parcelas[`p${n}`],
    pago,
    pagoEm: pago ? patch.pagoEm : '',
  };
  emit();
}
