// Relatório de contas a receber por mês e o aviso de parcelas vencidas.
//
// As duas telas leem a mesma fonte — `todasAsParcelas()` —, então o que o
// relatório mostra como atrasado é exatamente o que o aviso cobra.

import { brl, dataBR, esc } from './utils.js';
import { parcelasDoMes, parcelasVencidas, todasAsParcelas } from './store.js';

const $ = (sel) => document.querySelector(sel);

// O aviso incomoda uma vez por dia: aparecer a cada recarga vira ruído, e
// ruído a gente aprende a fechar sem ler.
const CHAVE_AVISO = 'malinha.avisoVencidas';

function mesAtual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function rotuloMes(chave) {
  const [ano, m] = chave.split('-');
  const nome = new Date(Number(ano), Number(m) - 1, 1)
    .toLocaleDateString('pt-BR', { month: 'long' });
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}

let mes = mesAtual();

/* ------------------------------- relatório ------------------------------- */

function linha(p) {
  const estado = p.pago
    ? '<span class="selo selo--verde">Paga</span>'
    : p.vencida
      ? `<span class="selo selo--vermelho">${p.atraso} ${p.atraso === 1 ? 'dia' : 'dias'}</span>`
      : '<span class="selo selo--cinza">A vencer</span>';
  return `
    <tr class="${p.vencida ? 'is-vencida' : ''}">
      <td>${dataBR(p.venceEm)}</td>
      <td><strong>${esc(p.cliente)}</strong></td>
      <td>${p.n}ª de ${p.qtd}</td>
      <td>${estado}</td>
      <td class="ta-r">${brl(p.valor)}</td>
    </tr>`;
}

export function renderReceber() {
  const todas = todasAsParcelas();
  const meses = [...new Set(todas.map((p) => (p.venceEm || '').slice(0, 7)).filter(Boolean))].sort();
  if (meses.length && !meses.includes(mes)) mes = meses.includes(mesAtual()) ? mesAtual() : meses[0];

  $('#rec-mes').innerHTML = meses
    .map((m) => `<option value="${m}"${m === mes ? ' selected' : ''}>${rotuloMes(m)}</option>`)
    .join('') || '<option value="">—</option>';

  const doMes = parcelasDoMes(mes);
  const recebido = doMes.filter((p) => p.pago).reduce((s, p) => s + p.valor, 0);
  const aberto = doMes.filter((p) => !p.pago).reduce((s, p) => s + p.valor, 0);
  const atrasado = doMes.filter((p) => p.vencida).reduce((s, p) => s + p.valor, 0);

  $('#rec-resumo').innerHTML = `
    <span>Previsto <strong>${brl(recebido + aberto)}</strong></span>
    <span>Recebido <strong class="rec-ok">${brl(recebido)}</strong></span>
    <span>Em aberto <strong>${brl(aberto)}</strong></span>
    ${atrasado ? `<span>Vencido <strong class="rec-atraso">${brl(atrasado)}</strong></span>` : ''}`;

  $('#tbl-receber tbody').innerHTML = doMes.length
    ? doMes.map(linha).join('')
    : '<tr class="empty-row"><td colspan="5">Nenhuma parcela vence neste mês.</td></tr>';
}

/* --------------------------------- aviso --------------------------------- */

function montarAviso(vencidas) {
  const total = vencidas.reduce((s, p) => s + p.valor, 0);
  return `
    <p class="aviso__total">
      ${vencidas.length} ${vencidas.length === 1 ? 'parcela vencida' : 'parcelas vencidas'},
      somando <strong>${brl(total)}</strong>.
    </p>
    <ul class="aviso__lista">
      ${vencidas.map((p) => `
        <li>
          <span class="aviso__cliente">${esc(p.cliente)}</span>
          <span class="aviso__parc">${p.n}ª de ${p.qtd} · venceu ${dataBR(p.venceEm)}</span>
          <span class="aviso__dias">${p.atraso} ${p.atraso === 1 ? 'dia' : 'dias'}</span>
          <span class="aviso__valor">${brl(p.valor)}</span>
        </li>`).join('')}
    </ul>`;
}

/** Abre o aviso. `forcado` ignora o "já mostrei hoje". */
export function abrirAvisoVencidas(forcado = false) {
  const vencidas = parcelasVencidas();
  if (!vencidas.length) return false;

  if (!forcado) {
    const hoje = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(CHAVE_AVISO) === hoje) return false;
      localStorage.setItem(CHAVE_AVISO, hoje);
    } catch {
      // Armazenamento bloqueado: o aviso aparece a cada abertura, o que é
      // chato mas melhor do que sumir.
    }
  }

  $('#aviso-corpo').innerHTML = montarAviso(vencidas);
  $('#modal-vencidas').hidden = false;
  document.body.style.overflow = 'hidden';
  return true;
}

function fecharAviso() {
  $('#modal-vencidas').hidden = true;
  document.body.style.overflow = '';
}

/** Botão de atalho no Financeiro, que também diz quantas estão atrasadas. */
export function renderAvisoBotao() {
  const n = parcelasVencidas().length;
  const btn = $('#btn-vencidas');
  btn.hidden = n === 0;
  btn.textContent = `${n} ${n === 1 ? 'parcela vencida' : 'parcelas vencidas'}`;
}

export function iniciarReceber() {
  $('#rec-mes').addEventListener('change', (e) => {
    mes = e.target.value;
    renderReceber();
  });

  $('#modal-vencidas').addEventListener('click', (e) => {
    if (e.target.closest('[data-fechar-aviso]')) fecharAviso();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal-vencidas').hidden) fecharAviso();
  });
  $('#btn-vencidas').addEventListener('click', () => abrirAvisoVencidas(true));
}
