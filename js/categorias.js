// Modal de categorias: lista as de fábrica, cria, renomeia e exclui as suas.
//
// As de fábrica não saem nem mudam — são a base que todo cadastro antigo
// aponta. As suas vivem em /categorias e entram na mesma lista do seletor de
// peça e dos chips do estoque.

import { ORDENS } from './config.js';
import { esc, toast } from './utils.js';
import {
  atualizarCategoria, criarCategoria, excluirCategoria, listaCategorias,
  pecasNaCategoria,
} from './store.js';
import { confirmar } from './modais.js';

const $ = (sel) => document.querySelector(sel);

/** id da categoria em edição, ou null quando o formulário está criando. */
let editando = null;

function linha(cat) {
  const usos = pecasNaCategoria(cat.id);
  const quantas = `${usos} ${usos === 1 ? 'peça' : 'peças'}`;
  return `
    <li class="cat-item${cat.id === editando ? ' is-editando' : ''}">
      <span class="cat-item__icon">${cat.icon}</span>
      <span class="cat-item__nome">${esc(cat.nome)}</span>
      <span class="cat-item__meta">${quantas}</span>
      ${cat.propria
        ? `<span class="cat-item__acoes">
             <button class="link-quiet cat-item__btn" data-editar-cat="${cat.id}">Renomear</button>
             <button class="link-danger" data-excluir-cat="${cat.id}">Excluir</button>
           </span>`
        : '<span class="cat-item__fixa">de fábrica</span>'}
    </li>`;
}

export function renderCategorias() {
  const modal = $('#modal-categorias');
  if (!modal || modal.hidden) return;

  const lista = listaCategorias();
  $('#cat-lista').innerHTML = lista.map(linha).join('');
  $('#cat-submit').textContent = editando ? 'Salvar alterações' : 'Criar categoria';
  $('#cat-cancelar').hidden = !editando;
}

function limparFormulario() {
  editando = null;
  $('#cat-nome').value = '';
  $('#cat-icon').value = '';
  $('#cat-ordem').value = '2';
  $('#cat-err').textContent = '';
}

export function abrirModalCategorias() {
  if (!$('#cat-ordem').options.length) {
    $('#cat-ordem').innerHTML = ORDENS
      .map((o) => `<option value="${o.z}"${o.z === 2 ? ' selected' : ''}>${esc(o.nome)}</option>`)
      .join('');
  }
  limparFormulario();
  $('#modal-categorias').hidden = false;
  document.body.style.overflow = 'hidden';
  renderCategorias();
  $('#cat-nome').focus();
}

function fechar() {
  $('#modal-categorias').hidden = true;
  document.body.style.overflow = '';
}

async function enviar(e) {
  e.preventDefault();
  const err = $('#cat-err');
  const btn = $('#cat-submit');
  const nome = $('#cat-nome').value.trim();
  const icon = $('#cat-icon').value.trim();
  const z = Number($('#cat-ordem').value);

  err.textContent = '';
  if (!nome) { err.textContent = 'Dê um nome à categoria.'; return; }

  const repetida = listaCategorias()
    .some((c) => c.id !== editando && c.nome.toLowerCase() === nome.toLowerCase());
  if (repetida) { err.textContent = 'Já existe uma categoria com esse nome.'; return; }

  btn.disabled = true;
  try {
    if (editando) {
      await atualizarCategoria(editando, { nome, icon, z });
      toast('Categoria atualizada.', 'ok');
    } else {
      await criarCategoria({ nome, icon, z });
      toast(`Categoria "${nome}" criada.`, 'ok');
    }
    limparFormulario();
    renderCategorias();
  } catch (e2) {
    // Nó novo no banco: sem a regra publicada, a gravação é negada.
    err.textContent = `Não consegui salvar: ${e2.message}`;
  } finally {
    btn.disabled = false;
  }
}

export function iniciarCategorias() {
  $('#btn-categorias').addEventListener('click', abrirModalCategorias);
  $('#form-categoria').addEventListener('submit', enviar);
  $('#cat-cancelar').addEventListener('click', () => { limparFormulario(); renderCategorias(); });

  $('#modal-categorias').addEventListener('click', async (e) => {
    if (e.target.closest('[data-fechar-cat]')) { fechar(); return; }

    const editar = e.target.closest('[data-editar-cat]');
    if (editar) {
      const cat = listaCategorias().find((c) => c.id === editar.dataset.editarCat);
      if (!cat) return;
      editando = cat.id;
      $('#cat-nome').value = cat.nome;
      $('#cat-icon').value = cat.icon;
      $('#cat-ordem').value = String(cat.z);
      $('#cat-err').textContent = '';
      renderCategorias();
      $('#cat-nome').focus();
      return;
    }

    const excluir = e.target.closest('[data-excluir-cat]');
    if (!excluir) return;
    const cat = listaCategorias().find((c) => c.id === excluir.dataset.excluirCat);
    if (!cat) return;

    const usos = pecasNaCategoria(cat.id);
    if (usos) {
      $('#cat-err').textContent = `"${cat.nome}" tem ${usos} ${usos === 1 ? 'peça' : 'peças'}. `
        + 'Troque a categoria delas antes de excluir.';
      return;
    }
    const ok = await confirmar({
      titulo: 'Excluir categoria',
      texto: `Excluir "${cat.nome}"? Nenhuma peça usa esta categoria.`,
    });
    if (!ok) return;
    try {
      await excluirCategoria(cat.id);
      if (editando === cat.id) limparFormulario();
      renderCategorias();
      toast('Categoria excluída.', 'ok');
    } catch (err) {
      $('#cat-err').textContent = err.message;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal-categorias').hidden) fechar();
  });
}
