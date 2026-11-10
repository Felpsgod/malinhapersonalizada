// Aba Vendidas: as malinhas que já viraram carnê.
//
// Gerar o parcelamento fecha a venda, e a bolsa sai da aba Bolsas — que fica
// só com o que ainda está rodando com as clientes. Aqui ela continua
// consultável: o que foi levado, quanto já entrou e o carnê para reimprimir.

import { categoria } from './config.js';
import { brl, dataBR, esc } from './utils.js';
import { itensDaBolsa, listaBolsasVendidas, planoDaBolsa, somar } from './store.js';
import { montarCarne } from './carne.js';
import { imprimir } from './impressao.js';

const $ = (sel) => document.querySelector(sel);

function renderStats(vendas) {
  const total = vendas.reduce((s, v) => s + (v.plano?.total || 0), 0);
  const recebido = vendas.reduce((s, v) => s + (v.plano?.recebido || 0), 0);
  const quitadas = vendas.filter((v) => v.plano?.quitado).length;
  const pecas = vendas.reduce((s, v) => s + v.itens.length, 0);

  $('#vend-stats').innerHTML = `
    <div class="stat"><p class="stat__label">Malinhas vendidas</p>
      <div class="stat__value">${vendas.length}</div></div>
    <div class="stat"><p class="stat__label">Peças vendidas</p>
      <div class="stat__value">${pecas}</div></div>
    <div class="stat stat--blue"><p class="stat__label">Total vendido</p>
      <div class="stat__value">${brl(total)}</div></div>
    <div class="stat stat--green"><p class="stat__label">Já recebido</p>
      <div class="stat__value">${brl(recebido)}</div></div>
    <div class="stat stat--orange"><p class="stat__label">A receber</p>
      <div class="stat__value">${brl(Math.max(0, total - recebido))}</div></div>
    <div class="stat stat--violet"><p class="stat__label">Quitadas</p>
      <div class="stat__value">${quitadas} <span class="stat__de">de ${vendas.length}</span></div></div>`;
}

function listaPecas(itens) {
  return itens.map((peca) => {
    const cat = categoria(peca.categoria);
    const media = peca.foto
      ? `<img src="${peca.foto}" alt="">`
      : `<span class="venda__ph">${cat.icon}</span>`;
    return `
      <li class="venda__peca">
        ${media}
        <span class="venda__nome">${esc(peca.nome)}</span>
        <span class="venda__cat">${esc(cat.nome)}${peca.tamanho ? ` · ${esc(peca.tamanho)}` : ''}</span>
        <span class="venda__preco">${brl(peca.venda)}</span>
      </li>`;
  }).join('');
}

function cartao({ bolsa, plano, itens }) {
  const pagas = plano.parcelas.filter((p) => p.pago).length;
  const pct = plano.total > 0 ? Math.min(100, (plano.recebido / plano.total) * 100) : 0;
  const custo = somar(itens).custo;

  return `
    <article class="card venda" data-venda="${bolsa.id}">
      <div class="venda__head">
        <div>
          <h3 class="h-xs">
            ${esc(bolsa.nome)}
            ${plano.quitado
              ? '<span class="selo selo--verde">Quitada</span>'
              : '<span class="selo selo--laranja">Recebendo</span>'}
          </h3>
          <p class="muted">
            Vendida em ${dataBR(plano.criadoEm)} ·
            ${itens.length} ${itens.length === 1 ? 'peça' : 'peças'} ·
            <strong>${brl(plano.total)}</strong>
            <span class="venda__lucro">lucro ${brl(plano.total - custo)}</span>
          </p>
        </div>
        <div class="venda__acoes">
          <button class="btn btn--neutral btn--sm" data-carne-venda="${bolsa.id}">Carnê</button>
          <button class="link-quiet venda__link" data-tab-link="financeiro">Ver parcelas</button>
        </div>
      </div>

      <div class="conta__barra"><span style="width:${pct.toFixed(1)}%"></span></div>
      <div class="conta__resumo">
        <span><strong>${pagas}</strong> de ${plano.qtd} parcelas pagas</span>
        <span>Recebido <strong>${brl(plano.recebido)}</strong></span>
        <span>A receber <strong>${brl(plano.aberto)}</strong></span>
      </div>

      <details class="venda__detalhe">
        <summary>${itens.length === 1 ? 'Ver a peça' : `Ver as ${itens.length} peças`}</summary>
        <ul class="venda__pecas">${listaPecas(itens)}</ul>
      </details>
    </article>`;
}

export function renderVendidas() {
  const vendas = listaBolsasVendidas().map((bolsa) => ({
    bolsa,
    plano: planoDaBolsa(bolsa.id),
    itens: itensDaBolsa(bolsa.id),
  }));

  renderStats(vendas);

  const lista = $('#vend-list');
  const vazio = $('#vend-empty');
  if (!vendas.length) {
    lista.innerHTML = '';
    vazio.hidden = false;
    return;
  }
  vazio.hidden = true;
  lista.innerHTML = vendas.map(cartao).join('');
}

export function iniciarVendidas() {
  $('#vend-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-carne-venda]');
    if (btn) imprimir(montarCarne(btn.dataset.carneVenda));
  });
}
