// Caixa única de impressão. Quem quer imprimir monta o HTML e chama `imprimir`
// — a folha é escrita no container e a caixa do navegador abre em seguida.
//
// O container vive fora da tela (`#impressao { display: none }`) e só aparece
// dentro do `@media print`.

export function imprimir(html) {
  const caixa = document.getElementById('impressao');
  if (!caixa || !html) return;
  caixa.innerHTML = html;
  window.print();
}

/**
 * Aceita data-hora ISO e data pura 'AAAA-MM-DD'.
 *
 * A data pura precisa de tratamento à parte: `new Date('2026-11-20')` é lido
 * como meia-noite UTC e, num fuso atrás de Greenwich, volta o dia 19.
 */
export function paraData(valor) {
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  const texto = String(valor || '');
  const pura = texto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (pura) return new Date(Number(pura[1]), Number(pura[2]) - 1, Number(pura[3]));
  const d = new Date(texto);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Data em 'AAAA-MM-DD' local, que é o formato do <input type="date">. */
export function paraCampoData(valor) {
  const d = paraData(valor);
  if (!d) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Mesmo dia do mês, `meses` à frente. Encurta para o último dia quando o mês
 * de destino é mais curto — 31/01 + 1 mês vira 28/02, não 03/03.
 */
export function somarMeses(iso, meses) {
  const base = paraData(iso);
  if (!base) return null;
  const dia = base.getDate();
  const alvo = new Date(base.getFullYear(), base.getMonth() + meses, 1);
  const ultimoDoMes = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(dia, ultimoDoMes));
  return alvo;
}
