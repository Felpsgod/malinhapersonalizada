# Malinha Personalizada

Sistema de controle de roupas: estoque com foto, montagem de malinhas por pessoa
(arrastando as peças para dentro de uma bolsa), controle de parcelas a receber e
relatórios de uso.

Site estático — HTML, CSS e JavaScript puro com ES modules. **Sem build, sem
dependências, sem npm.** Basta publicar a pasta.

## Como funciona

| Aba | O que faz |
| --- | --- |
| **Estoque** | Cadastro de peças com foto, nome, **custo**, **valor de venda** e categoria — e o botão **+ Categoria**, para criar as suas além das de fábrica. Busca, filtros por categoria e por situação (livre / em uso), editar e excluir. |
| **Bolsas** | As malinhas **em circulação** — uma por pessoa. Arraste peças do estoque para dentro da bolsa (ou para o cartão da bolsa na lista lateral) e o look vai se montando, com nome, custo e venda de cada peça ao lado e os dois totais embaixo. Editar e excluir bolsa. |
| **Vendidas** | As malinhas que já viraram carnê, com **filtro por mês da venda** para acompanhar o mês a mês. Saem da aba Bolsas para não se confundirem com as que ainda estão com as clientes. Mostra o que foi levado, quanto já entrou, o lucro e o carnê para reimprimir. |
| **Financeiro** | Cada bolsa vira uma conta a receber com o valor de venda das peças que estão nela. Você digita em quantas vezes será paga, marca **PAGO** parcela a parcela e pode corrigir o valor de qualquer uma — a última se ajusta sozinha para fechar o total. O botão **Gerar carnê** imprime as fichas destacáveis para entregar à cliente. |
| **Relatórios** | Traz as **contas a receber do mês**: toda parcela que vence no mês escolhido, com cliente, situação e valor, somando previsto, recebido, em aberto e vencido. Linha atrasada sai marcada. |
| **Relatórios** | O que está em uso e com quem, o que continua livre, custo e venda em circulação x parados, resumo por bolsa e exportação em CSV com linha de total. Traz também a **mensagem de entrega** pronta para mandar para a cliente, com a lista das peças, o total e as formas de pagamento. |

**Regra central:** uma peça só pode estar em uma bolsa por vez. É isso que torna
o relatório de "em uso x livre" confiável — a peça alocada aparece marcada no
estoque com o nome da pessoa e não pode ser colocada em outra malinha.

A bolsa é um SVG desenhado de frente. Cada peça guardada aparece espetada para
fora da boca, com a foto recortada, e some por trás da frente da bolsa — a
leitura é de peça guardada dentro. As peças entram na ordem de vestir (calça
antes da blusa, casaco por último) e, a partir da sexta, o excedente vira um
selo `+n` na frente da bolsa.

## Como as parcelas fecham a conta

O total de uma bolsa é sempre a soma do **valor de venda** das peças que estão
nela agora — tirar ou colocar roupa mexe no total na hora.

As parcelas de 1 a n−1 guardam o valor que foi (ou será) pago. **A última nunca
é guardada:** ela é calculada como *o que falta para fechar o total*. É isso que
faz um mês pago a maior encolher a parcela final:

```
bolsa de R$ 1.000 em 5×      →  200  200  200  200  200
cliente pagou 220 na 2ª      →  200  220  200  200  180   (soma: 1.000)
e depois 250 na 3ª           →  200  220  250  200  130   (soma: 1.000)
```

A sobra de centavos de uma divisão que não fecha cai na última pelo mesmo
caminho: R$ 1.000 em 3× vira `333,33 · 333,33 · 333,34`. Se as parcelas
anteriores passarem do total, a última chega a zero e não fica negativa.

## Mensagem para a cliente

A aba Relatórios monta a entrega de uma malinha em dois formatos, os dois com o
nome da cliente que está na bolsa:

- **Texto para WhatsApp** — saudação, a lista das peças com categoria, tamanho e
  preço, o total, o parcelamento que cabe naquele valor e as formas de
  pagamento. Dá para editar antes de enviar; o texto só é regerado quando você
  troca de malinha ou clica em *Refazer*.
- **Folha para imprimir** — o botão *Imprimir / PDF* abre a caixa de impressão
  do navegador, onde "Salvar como PDF" gera o arquivo (no celular, pelo
  compartilhamento). A folha traz a tabela das peças com miniatura das fotos e
  sai sempre do estado atual da bolsa, sem acompanhar edições feitas na caixa de
  texto. Não há biblioteca de PDF no projeto: quem gera é o navegador.

**A mensagem nunca mostra o custo das peças**, só o preço de venda: é texto que
sai da loja. A chave PIX e as faixas de parcelamento ficam em
[`js/config.js`](js/config.js), em `PIX_CHAVE` e `FAIXAS_PARCELAMENTO`.

## Categorias

Oito vêm de fábrica, em [`js/config.js`](js/config.js), e não saem: é para
elas que todo cadastro antigo aponta. As suas ficam em `/categorias` e se
juntam às de fábrica no `listaCategorias()` do store — daí saem os chips do
estoque, o seletor do cadastro de peça e os nomes que aparecem no carnê e na
mensagem da cliente.

Cada categoria tem **onde entra no look** (`z`), que é o que ordena as peças
dentro da bolsa: peça de baixo antes da de cima, casaco por último. Você
escolhe isso em palavras, não em número.

Dá para renomear e excluir as suas. **Excluir é bloqueado enquanto houver peça
usando a categoria** — o app diz quantas são, para você movê-las antes. Se uma
peça acabar apontando para uma categoria que não existe mais, ela cai em
"Outro" em vez de quebrar a tela.

## Em circulação x vendida

**Bolsa com parcelamento é bolsa vendida.** O carnê nasce do parcelamento, então
é ele que fecha a venda: a partir daí a malinha sai da aba Bolsas e passa a
viver na aba Vendidas. A aba Bolsas fica só com o que ainda está rodando com as
clientes, que era a confusão a evitar.

Não há campo `vendida` no banco — a situação é derivada da existência de
`/financeiro/{bolsaId}`. Isso evita um campo novo (e a publicação de regras que
viria junto) e deixa o caminho de volta pronto: **remover o parcelamento devolve
a bolsa para a aba Bolsas**, que é o conserto para quem parcelou por engano.

No estoque, a peça de uma malinha vendida **sai da listagem**: ela não está
disponível nem emprestada, já foi embora com a cliente. O filtro *Vendidos*, ao
lado de *Em uso*, mostra essas peças quando você quiser consultá-las. Os números
do acervo passam a falar só do que ainda é estoque — somar o que já foi vendido
inflava o valor parado em prateleira.

## Parcelas vencidas

Ao abrir o app, uma parcela em aberto com vencimento no passado dispara um
aviso em pop-up, com cliente, número da parcela, dias de atraso e valor. Ele
aparece **uma vez por dia** por navegador (`localStorage`) — a cada recarga
viraria ruído, e ruído a gente aprende a fechar sem ler. O botão vermelho no
cabeçalho do Financeiro mostra quantas estão atrasadas e reabre o aviso a
qualquer momento.

O relatório de contas a receber e o aviso leem a mesma fonte, `todasAsParcelas()`,
então o que um mostra como atrasado é exatamente o que o outro cobra. Uma
parcela vence no fim do dia: ela só conta como atrasada no dia seguinte.

**A data do pagamento é editável** na coluna *Pago em* da conta — marcar PAGO
grava o dia de hoje, e o campo corrige quando o dinheiro entrou noutro dia.

## Carnê

O botão *Gerar carnê*, em cada conta da aba Financeiro, monta uma ficha
destacável por parcela — número, nome da cliente, vencimento, valor, chave PIX
e espaço para anotar a data do pagamento. Parcela já marcada como paga sai
carimbada. Vão duas fichas por linha no A4 e nenhuma é partida entre páginas.

Fechando a folha vem a relação do que foi comprado — miniatura da foto, peça,
categoria, tamanho e **preço de venda** —, com o total conferindo com a soma das
parcelas. Peça sem foto cadastrada entra com o ícone da categoria. Como todo
papel que fica com a cliente, o custo não aparece.

Cada ficha tem o fio de uma cor, em rodízio, e a cor vai **só na borda**: fundo
colorido a impressora pode descartar, borda ela sempre imprime — e sem gastar
tinta à toa. O verde fica fora do rodízio porque é o sinal de parcela paga.

**O 1º vencimento é escolhido** no campo *1º vencimento* da conta, na aba
Financeiro; as parcelas seguintes caem de mês em mês a partir dele, encurtando
para o último dia quando o mês de destino é mais curto (31/01 + 1 mês = 28/02).
Limpar o campo volta ao padrão: um mês depois da criação do parcelamento.

A data é gravada em `/financeiro/{bolsaId}/primeiroVenc` como `AAAA-MM-DD`, e
lida como data local — `new Date('2026-11-20')` seria meia-noite UTC e, no
Brasil, voltaria o dia 19.

## Dados

Tudo é salvo no Firebase Realtime Database via API REST, sem SDK:

```
https://malinhapersonalizada-default-rtdb.firebaseio.com
```

Estrutura:

```jsonc
{
  "pecas": {
    "-Nxxxx": {
      "nome": "Blusa de linho off-white",
      "custo": 89.9,
      "venda": 189.9,
      "categoria": "blusa",
      "foto": "data:image/jpeg;base64,...",  // reduzida para 900px / qualidade 0.72
      "criadoEm": "2026-09-02T12:00:00.000Z"
    }
  },
  "perfis": {
    "UID_DA_PESSOA": { "senhaTrocada": true }  // já trocou a senha provisória
  },
  "financeiro": {
    "-Nyyyy": {                  // mesma chave da bolsa
      "qtd": 5,
      "criadoEm": "2026-10-06T12:00:00.000Z",
      "parcelas": {
        "p1": { "valor": 200, "pago": true, "pagoEm": "2026-10-06T12:00:00.000Z" },
        "p2": { "valor": 220, "pago": true, "pagoEm": "2026-11-05T12:00:00.000Z" },
        "p5": { "pago": false }  // a última não guarda valor: é calculada
      }
    }
  },
  "bolsas": {
    "-Nyyyy": {
      "nome": "Marina Ribeiro",
      "obs": "entrega quinta · tam M",
      "criadoEm": "2026-09-02T12:00:00.000Z",
      "itens": { "-Nxxxx": true }
    }
  }
}
```

As fotos são comprimidas no navegador antes de subir (redimensionadas para no
máximo 900px no lado maior e convertidas em JPEG), então cabem tranquilamente
como base64 dentro do Realtime Database.

## Acesso

O site é público (GitHub Pages), então **quem protege os dados são as regras do
Realtime Database, não a visibilidade do repositório**. A `FIREBASE_URL` e a
`FIREBASE_API_KEY` vão no código do navegador de qualquer jeito — nenhuma das
duas é segredo. Elas apenas identificam o projeto.

O app abre numa tela de login. A autenticação é por e-mail e senha, via API REST
do Identity Toolkit (sem SDK), e as regras só liberam leitura e escrita para
UIDs listados em `/acesso`. Quem não estiver na lista não passa, mesmo tendo
conta no projeto.

O token de acesso vale 1 hora e é renovado sozinho pelo refresh token, que fica
no `localStorage` — fechar e reabrir a aba não pede a senha de novo.

### Configurar (uma vez, no console do Firebase)

1. **Ativar o login.** Authentication → Sign-in method → ative *E-mail/senha*.
2. **Criar o usuário.** Authentication → Users → *Add user*, com e-mail e senha.
   Copie o **UID** que aparece na lista.
3. **Liberar o UID.** Realtime Database → Dados → crie o nó `acesso` e, dentro
   dele, um filho com o UID como chave e o booleano `true` como valor:

   ```jsonc
   { "acesso": { "SEU_UID_AQUI": true } }
   ```

4. **Publicar as regras.** Realtime Database → Regras → cole o conteúdo de
   [`firebase-rules.json`](firebase-rules.json) e publique.
5. **Apontar a chave.** Configurações do projeto → Geral → Seus apps → copie a
   *Web API Key* e cole em `FIREBASE_API_KEY`, em
   [`js/config.js`](js/config.js).

Faça o passo 3 **antes** do 4: publicar as regras com `/acesso` vazio tranca o
banco para todo mundo, inclusive para você, e a única saída é reabrir as regras
pelo console.

Para dar acesso a outra pessoa, repita os passos 2 e 3 — as regras não mudam.

### Senha provisória e primeira entrada

O usuário criado no passo 2 nasce com uma senha provisória, escolhida por quem
cadastrou. Na primeira entrada o app não abre direto: pede a troca por uma senha
que só a pessoa conheça, e só depois libera o estoque. O que marca isso é
`/perfis/{uid}/senhaTrocada` — sem esse `true`, a troca é pedida de novo.

Vale para todo mundo, inclusive para quem já usava o app antes desta versão: a
primeira entrada depois da atualização pede uma senha nova uma única vez.

### Esqueci minha senha

O botão na tela de login dispara o e-mail de redefinição do Firebase. Ele manda
um **link**, não uma senha: pelo link a própria pessoa escolhe a nova senha, e
ninguém — nem o administrador — chega a conhecê-la.

Enviar uma senha pronta por e-mail exigiria um servidor para gerá-la e disparar
o e-mail, o que este site não tem (é estático), e deixaria a senha em texto na
caixa de entrada. O link resolve a mesma necessidade sem esses dois problemas.
Para que os e-mails saiam com o nome certo, ajuste o remetente e o texto em
Authentication → Templates.

## Rodar localmente

Os ES modules exigem um servidor HTTP (abrir o `index.html` direto pelo
`file://` não funciona):

```powershell
cd C:\Users\Felipe\projetos\malinhapersonalizada
npx serve .        # ou: python -m http.server 8000
```

## Publicar no GitHub Pages

```powershell
git remote add origin https://github.com/<seu-usuario>/malinhapersonalizada.git
git branch -M main
git push -u origin main
```

Depois, em **Settings → Pages**, escolha *Deploy from a branch* → `main` → `/ (root)`.

O arquivo `.nojekyll` já está no repositório para o Pages servir a pasta `js/`
sem processamento do Jekyll.

## Estrutura

```
index.html            tela de login, marcação das três abas e dos modais
css/styles.css        design tokens e componentes
js/config.js          URL e chave do Firebase, categorias de fábrica
js/categorias.js      criar, renomear e excluir categorias
js/auth.js            login por e-mail e senha (REST) e renovação do token
js/db.js              cliente REST do Realtime Database, assinado com o token
js/store.js           estado + operações que persistem
js/utils.js           formatação BRL, compressão de imagem, toasts, CSV
js/tote.js            SVG da bolsa e das peças guardadas dentro
js/estoque.js         aba Estoque
js/bolsas.js          aba Bolsas (drag & drop, look, bolsa)
js/vendidas.js        aba Vendidas (malinhas já parceladas)
js/financeiro.js      aba Financeiro (parcelas, PAGO, acerto da última)
js/relatorios.js      aba Relatórios
js/mensagem.js        mensagem de entrega para a cliente (WhatsApp)
js/receber.js         contas a receber do mês e aviso de parcelas vencidas
js/carne.js           carnê de pagamento, uma ficha por parcela
js/impressao.js       caixa única de impressão e soma de meses
js/app.js             portão de acesso, abas, carga inicial, sincronização
```

## Design

Paleta da marca: creme e linho no fundo, cartões brancos, fios de 1px em
`#e6dbc8`, texto em marrom profundo `#2a2119` e o dourado como cor de ação. Os
títulos usam Cormorant Garamond, a serifa da logo, com a serifa do sistema como
reserva; o resto do texto segue na fonte do sistema, que lê melhor em tabela e
formulário. Cantos de 28px nos cartões, botões em pílula, sem sombras.

**São dois dourados, de propósito.** O claro (`#b8933f`) é decorativo — fios,
selo da marca, o ponto final dos títulos. O escuro (`#8c6e2a`) é o que carrega
texto e botões: branco sobre o dourado claro dá 2,9:1, bem abaixo do mínimo
legível. As cores de apoio (sálvia para pago, terracota para em uso, tijolo
para vencido, rosé para destaque) foram todas conferidas em 4,5:1 sobre branco.

Os nomes antigos das variáveis (`--blue`, `--green`, …) continuam no CSS,
apontando para os tons novos. A paleta troca num lugar só, no topo de
[`css/styles.css`](css/styles.css), em vez de espalhada por centenas de usos.
