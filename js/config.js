// Configuração central do Malinha Personalizada.

export const FIREBASE_URL =
  'https://malinhapersonalizada-default-rtdb.firebaseio.com';

// Chave da Web API do projeto (Configurações do projeto → Geral → Seus apps).
// Ela NÃO é um segredo: identifica o projeto e vai no código do navegador de
// qualquer jeito. Quem protege os dados são as regras do Realtime Database,
// que só liberam leitura e escrita para UIDs listados em /acesso.
export const FIREBASE_API_KEY = 'AIzaSyCZkje4-o3qhsTpd52AQdg7dpXUG1sqLAE';

// `z` é a ordem de vestir: define a sequência em que as peças aparecem no look
// e na bolsa — calça (1) < blusa (2) < vestido (3) < casaco (4).
// As de fábrica. As criadas por você vivem em /categorias e entram na lista
// pelo `listaCategorias()` do store — é lá que as duas se juntam.
export const CATEGORIAS_PADRAO = [
  { id: 'blusa',     nome: 'Blusa / Top', z: 2, icon: '👚' },
  { id: 'camisa',    nome: 'Camisa',      z: 2, icon: '👔' },
  { id: 'vestido',   nome: 'Vestido',     z: 3, icon: '👗' },
  { id: 'calca',     nome: 'Calça',       z: 1, icon: '👖' },
  { id: 'saia',      nome: 'Saia',        z: 1, icon: '🩳' },
  { id: 'casaco',    nome: 'Casaco',      z: 4, icon: '🧥' },
  { id: 'calcado',   nome: 'Calçado',     z: 5, icon: '👠' },
  { id: 'acessorio', nome: 'Acessório',   z: 6, icon: '👜' },
];
/** Usada quando a peça aponta para uma categoria que não existe mais. */
export const CATEGORIA_ORFA = { nome: 'Outro', z: 2, icon: '🧺' };

/** Ordem de vestir oferecida ao criar uma categoria. */
export const ORDENS = [
  { z: 1, nome: 'Peça de baixo (calça, saia)' },
  { z: 2, nome: 'Peça de cima (blusa, camisa)' },
  { z: 3, nome: 'Vestido ou macacão' },
  { z: 4, nome: 'Casaco ou sobreposição' },
  { z: 5, nome: 'Calçado' },
  { z: 6, nome: 'Acessório' },
];

// Dados que entram na mensagem enviada para a cliente (aba Relatórios).
export const PIX_CHAVE = 'tvilha@gmail.com';

// Faixas de parcelamento oferecidas, da menor para a maior.
export const FAIXAS_PARCELAMENTO = [
  { ate: 500, vezes: 3 },
  { ate: Infinity, vezes: 5 },
];

export function parcelasOferecidas(total) {
  return (FAIXAS_PARCELAMENTO.find((f) => total <= f.ate) || FAIXAS_PARCELAMENTO.at(-1)).vezes;
}

// Tamanho máximo do lado maior da foto salva (px) e qualidade do JPEG.
// As fotos vão em base64 dentro do Realtime Database, então precisam ser leves.
export const FOTO_MAX_LADO = 900;
export const FOTO_QUALIDADE = 0.72;
