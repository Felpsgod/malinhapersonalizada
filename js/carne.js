// Carnê de pagamento: uma ficha destacável por parcela, para entregar junto
// com a malinha.
//
// O vencimento da 1ª parcela sai de `primeiroVenc`, escolhido na aba
// Financeiro; as seguintes caem de mês em mês a partir dele. Plano antigo, sem
// essa data, continua contando a partir da criação — é o comportamento que
// existia antes de o campo existir.

import { PIX_CHAVE, categoria } from './config.js';
import { brl, dataBR, esc } from './utils.js';
import { itensDaBolsa, planoDaBolsa, state } from './store.js';
import { somarMeses } from './impressao.js';

// Cor do fio de cada ficha, em rodízio. Verde fica de fora do rodízio: ele é o
// sinal de parcela paga, e repetido aqui viraria confusão.
const FIOS = ['#8668ff', '#0071e3', '#00a1b3', '#ed6300', '#d6336c'];
const FIO_PAGO = '#03aa49';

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

function ficha(bolsa, plano, parcela, indice) {
  const venceEm = dataBR(vencimento(plano, parcela.n));
  const rodape = parcela.pago
    ? `<div class="ficha__pago">PAGO${parcela.pagoEm ? ` em ${dataBR(parcela.pagoEm)}` : ''}</div>`
    : '<div class="ficha__assina">Pago em ____ /____ /______</div>';

  // A cor sai daqui, e não do CSS: `style` inline vence qualquer regra de
  // folha, então uma ficha paga continuaria com a cor do rodízio.
  const fio = parcela.pago ? FIO_PAGO : FIOS[indice % FIOS.length];

  return `
    <article class="ficha${parcela.pago ? ' is-paga' : ''}" style="--fio: ${fio}">
      <div class="ficha__canhoto">
        <span class="ficha__num">${parcela.n}<span>/${plano.qtd}</span></span>
        <span class="ficha__marca">Malinha<br><strong>Personalizada</strong></span>
      </div>
      <div class="ficha__corpo">
        <div class="ficha__cliente">${esc(bolsa.nome)}</div>
        <div class="ficha__grade">
          <div><span>Vencimento</span><strong>${venceEm}</strong></div>
          <div><span>Valor</span><strong class="ficha__valor">${brl(parcela.valor)}</strong></div>
        </div>
        <div class="ficha__pix">PIX <strong>${esc(PIX_CHAVE)}</strong></div>
        ${rodape}
      </div>
    </article>`;
}

/**
 * Relação do que foi comprado, fechando o carnê. Só preço de venda: é papel
 * que fica com a cliente.
 */
function compra(bolsaId, total) {
  const itens = itensDaBolsa(bolsaId);
  if (!itens.length) return '';

  const linhas = itens.map((peca, i) => {
    const cat = categoria(peca.categoria);
    const detalhe = peca.tamanho ? `${cat.nome} · Tam. ${peca.tamanho}` : cat.nome;
    // Miniatura em <img>: imagem de conteúdo a impressora imprime, fundo não.
    const foto = peca.foto
      ? `<img src="${peca.foto}" alt="">`
      : `<span class="compra__ph">${cat.icon}</span>`;
    return `
      <tr>
        <td class="compra__n">${i + 1}</td>
        <td class="compra__foto">${foto}</td>
        <td class="compra__peca">${esc(peca.nome)}</td>
        <td class="compra__cat">${esc(detalhe)}</td>
        <td class="ta-r">${brl(peca.venda)}</td>
      </tr>`;
  }).join('');

  return `
    <section class="carne__compra">
      <h2>Peças desta malinha</h2>
      <table class="compra__tabela">
        <tbody>${linhas}</tbody>
        <tfoot>
          <tr>
            <td colspan="4">Total · ${itens.length} ${itens.length === 1 ? 'peça' : 'peças'}</td>
            <td class="ta-r">${brl(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>`;
}

/** Carnê completo de uma bolsa. Devolve '' se ela não tiver parcelamento. */
export function montarCarne(bolsaId) {
  const bolsa = state.bolsas[bolsaId];
  const plano = planoDaBolsa(bolsaId);
  if (!bolsa || !plano) return '';

  const primeiro = dataBR(vencimento(plano, 1));
  const ultimo = dataBR(vencimento(plano, plano.qtd));

  return `
    <section class="carne">
      <header class="doc__head">
        <span class="doc__marca">Malinha <strong>Personalizada</strong></span>
        <span class="doc__data">Carnê de pagamento</span>
      </header>

      <h1 class="doc__titulo">${esc(bolsa.nome)}</h1>
      <p class="carne__resumo">
        <strong>${plano.qtd}</strong> ${plano.qtd === 1 ? 'parcela' : 'parcelas'} ·
        total <strong>${brl(plano.total)}</strong> ·
        de ${primeiro} a ${ultimo}
      </p>

      <div class="carne__fichas">
        ${plano.parcelas.map((p, i) => ficha(bolsa, plano, p, i)).join('')}
      </div>

      ${compra(bolsaId, plano.total)}
    </section>`;
}
