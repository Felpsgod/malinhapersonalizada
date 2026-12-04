// Aba Estoque: grade de peças com foto, nome, valor, filtros e CRUD.

import { brl, debounce, esc, toast } from './utils.js';
import {
  categoria, excluirPeca, indiceUso, listaCategorias, listaPecas, somar, state,
} from './store.js';
import { abrirModalPeca, confirmar } from './modais.js';

const $ = (sel) => document.querySelector(sel);

const filtros = { busca: '', categoria: '', status: '' };

/** Marca visual reaproveitada por outras telas. */
export function midiaPeca(peca, classe = 'piece__ph') {
  return peca.foto
    ? `<img src="${peca.foto}" alt="${esc(peca.nome)}" loading="lazy">`
    : `<div class="${classe}">${categoria(peca.categoria).icon}</div>`;
}

/**
 * Peça vendida sai do estoque: ela não está mais disponível nem emprestada,
 * já foi embora com a cliente. Só aparece no filtro "Vendidos".
 */
function aplicarFiltros(pecas, uso) {
  const termo = filtros.busca.toLowerCase();
  return pecas.filter((p) => {
    if (termo && !p.nome.toLowerCase().includes(termo)) return false;
    if (filtros.categoria && p.categoria !== filtros.categoria) return false;

    const alocada = uso[p.id];
    const foiVendida = Boolean(alocada?.vendida);
    if (filtros.status === 'vendida') return foiVendida;
    if (foiVendida) return false;
    if (filtros.status === 'uso' && !alocada) return false;
    if (filtros.status === 'livre' && alocada) return false;
    return true;
  });
}

function renderStats(pecas, uso) {
  // Os números do acervo passam a falar só do que ainda é estoque: peça
  // vendida já saiu, e somá-la inflava o valor parado em prateleira.
  const vendidas = pecas.filter((p) => uso[p.id]?.vendida);
  const acervo = pecas.filter((p) => !uso[p.id]?.vendida);
  const emUso = acervo.filter((p) => uso[p.id]);
  const livres = acervo.filter((p) => !uso[p.id]);
  const total = somar(acervo);

  $('#estoque-stats').innerHTML = `
    <div class="stat"><p class="stat__label">Peças em estoque</p>
      <div class="stat__value">${acervo.length}</div></div>
    <div class="stat stat--green"><p class="stat__label">Livres em estoque</p>
      <div class="stat__value">${livres.length}</div></div>
    <div class="stat stat--orange"><p class="stat__label">Em uso nas bolsas</p>
      <div class="stat__value">${emUso.length}</div></div>
    <div class="stat stat--green"><p class="stat__label">Já vendidas</p>
      <div class="stat__value">${vendidas.length}</div></div>
    <div class="stat stat--violet"><p class="stat__label">Custo do estoque</p>
      <div class="stat__value">${brl(total.custo)}</div></div>
    <div class="stat stat--blue"><p class="stat__label">Venda do estoque</p>
      <div class="stat__value">${brl(total.venda)}</div></div>`;
}

function cardPeca(peca, uso) {
  const cat = categoria(peca.categoria);
  const alocada = uso[peca.id];
  return `
    <article class="card piece" draggable="true" data-peca="${peca.id}">
      <div class="piece__media">
        ${midiaPeca(peca)}
        <span class="piece__tag">${cat.icon} ${esc(cat.nome)}</span>
        ${alocada ? `
          <span class="piece__use${alocada.vendida ? ' piece__use--vendida' : ''}"
                title="${alocada.vendida ? 'Vendida para' : 'Na malinha de'} ${esc(alocada.bolsaNome)}">
            ${alocada.vendida ? 'Vendida' : 'Com'} ${esc(alocada.bolsaNome)}
          </span>` : ''}
      </div>
      <div class="piece__body">
        <div class="piece__name">${esc(peca.nome)}</div>
        ${peca.tamanho ? `<div class="piece__size">Tamanho ${esc(peca.tamanho)}</div>` : ''}
        <div class="piece__price">${brl(peca.venda)}</div>
        <div class="piece__cost">custo ${brl(peca.custo)}</div>
      </div>
      <div class="piece__acts">
        <button class="btn btn--neutral btn--sm" data-editar="${peca.id}">Editar</button>
        <button class="link-danger" data-excluir="${peca.id}">Excluir</button>
      </div>
    </article>`;
}

export function renderEstoque() {
  renderChips();
  const pecas = listaPecas();
  const uso = indiceUso();
  renderStats(pecas, uso);

  const visiveis = aplicarFiltros(pecas, uso);
  const grid = $('#grid-estoque');
  const vazio = $('#estoque-empty');

  if (!pecas.length) {
    grid.innerHTML = '';
    vazio.hidden = false;
    vazio.querySelector('h3').textContent = 'Nenhuma peça por aqui ainda';
    vazio.querySelector('p').textContent = 'Comece adicionando a primeira roupa do seu estoque.';
    vazio.querySelector('.btn').hidden = false;
    return;
  }
  if (!visiveis.length) {
    grid.innerHTML = '';
    vazio.hidden = false;
    const soVendidas = filtros.status === 'vendida';
    vazio.querySelector('h3').textContent = soVendidas ? 'Nenhuma peça vendida ainda' : 'Nada encontrado';
    vazio.querySelector('p').textContent = soVendidas
      ? 'A peça entra aqui quando a malinha dela vira carnê.'
      : 'Ajuste a busca ou os filtros para ver outras peças.';
    vazio.querySelector('.btn').hidden = true;
    return;
  }
  vazio.hidden = true;
  grid.innerHTML = visiveis.map((p) => cardPeca(p, uso)).join('');
}

/** Chips de categoria: refeitos a cada render, porque a lista agora muda. */
function renderChips() {
  const chips = $('#filtro-categoria');
  const atual = filtros.categoria;
  // Se a categoria filtrada deixou de existir, volta para "Todas".
  const existe = !atual || listaCategorias().some((c) => c.id === atual);
  if (!existe) filtros.categoria = '';

  chips.innerHTML = [
    `<button class="chip${filtros.categoria ? '' : ' is-active'}" data-cat="">Todas</button>`,
    ...listaCategorias().map((c) => `
      <button class="chip${c.id === filtros.categoria ? ' is-active' : ''}" data-cat="${c.id}">
        ${c.icon} ${esc(c.nome)}
      </button>`),
  ].join('');
}

export function iniciarEstoque() {
  $('#busca-peca').addEventListener('input', debounce((e) => {
    filtros.busca = e.target.value.trim();
    renderEstoque();
  }, 180));

  document.querySelector('#panel-estoque .toolbar').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const grupo = btn.parentElement;
    grupo.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
    btn.classList.add('is-active');
    if ('cat' in btn.dataset) filtros.categoria = btn.dataset.cat;
    else filtros.status = btn.dataset.status;
    renderEstoque();
  });

  $('#btn-nova-peca').addEventListener('click', () => abrirModalPeca());
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-peca]')) abrirModalPeca();
  });

  $('#grid-estoque').addEventListener('click', async (e) => {
    const editar = e.target.closest('[data-editar]');
    if (editar) {
      const id = editar.dataset.editar;
      abrirModalPeca({ id, ...state.pecas[id] });
      return;
    }
    const excluir = e.target.closest('[data-excluir]');
    if (!excluir) return;

    const id = excluir.dataset.excluir;
    const peca = state.pecas[id];
    const alocada = indiceUso()[id];
    const aviso = alocada ? ` Ela será removida da malinha de ${alocada.bolsaNome}.` : '';
    const ok = await confirmar({
      titulo: 'Excluir peça',
      texto: `Excluir "${peca.nome}" do estoque?${aviso} Esta ação não pode ser desfeita.`,
    });
    if (!ok) return;
    try {
      await excluirPeca(id);
      toast('Peça excluída.', 'ok');
    } catch (err) {
      toast(`Falha ao excluir: ${err.message}`, 'err');
    }
  });

  // Arrastar do estoque também funciona: leva a peça para a aba Bolsas.
  $('#grid-estoque').addEventListener('dragstart', (e) => {
    const card = e.target.closest('[data-peca]');
    if (!card) return;
    e.dataTransfer.setData('text/plain', card.dataset.peca);
    e.dataTransfer.effectAllowed = 'copy';
  });
}
