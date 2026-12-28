<div align="center">

<img src="jogar/icone-192.png" width="110" alt="Ícone do Melpe: o Perseu e a Mel na frente de um caderno">

# Melpe

**Um app de celular sem servidor próprio, com uma planilha do Google como banco de dados.**

[**Conhecer**](https://pauloalfeu.github.io/melpe/) · [**Tutorial de cópia**](https://pauloalfeu.github.io/melpe/tutorial/) · [**Abrir o jogo**](https://pauloalfeu.github.io/melpe/jogar/)

<br>

<img src="pagina/mapa.png" width="23%" alt="O mapa, com uma ilha para cada projeto">
<img src="pagina/trilha.png" width="23%" alt="As fases de um projeto, em uma montanha">
<img src="pagina/treino.png" width="23%" alt="Um treino em slides, com os gatos fazendo o exercício">
<img src="pagina/farol.png" width="23%" alt="O farol, com o tempo de foco correndo">

</div>

<br>

O Melpe transforma projetos pessoais em ilhas de um mapa, com fases curtas, moedas e dois gatos, o Perseu e a Mel.

Este README conta **como ele foi feito**: as tecnologias, a ordem do trabalho, as decisões e os limites. Ele também serve de **ponto de partida para outros apps pessoais** com a mesma base.

> **Só quer usar o jogo?** Vá direto para o [tutorial](https://pauloalfeu.github.io/melpe/tutorial/).

**Neste README**

1. [Tecnologias](#1-tecnologias)
2. [Como as partes conversam](#2-como-as-partes-conversam)
3. [Como o app foi desenvolvido](#3-como-o-app-foi-desenvolvido)
4. [A planilha como banco de dados](#4-a-planilha-como-banco-de-dados)
5. [Como o jogo salva](#5-como-o-jogo-salva)
6. [Segurança](#6-segurança)
7. [Benefícios e para quais projetos serve](#7-benefícios-e-para-quais-projetos-serve)
8. [Limitações](#8-limitações)
9. [Lições que custaram tempo](#9-lições-que-custaram-tempo)
10. [Começar outro projeto com esta base](#10-começar-outro-projeto-com-esta-base)
11. [O que tem em cada pasta](#11-o-que-tem-em-cada-pasta)

---

## 1. Tecnologias

| Parte | O que usamos | Por quê |
| --- | --- | --- |
| Telas | HTML, CSS e JavaScript puros, sem bibliotecas | Nada para instalar ou atualizar, e o app carrega poucos arquivos |
| Desenhos | SVG e canvas gerados por código | Ficam nítidos em qualquer tela e mudam de cor, roupa e pose sem precisar de novas imagens |
| Hospedagem | GitHub Pages | Grátis em repositório público, com HTTPS e endereço fixo |
| App no celular | Web app, com `manifest.webmanifest` e ícones | Vai para a tela inicial e abre em tela cheia, sem loja de aplicativos |
| API | Google Apps Script, publicado como App da Web | Lê e grava na planilha sem precisar de um servidor |
| Banco de dados | Planilha do Google | Dá para ver, corrigir e fazer backup dos dados sem ferramenta especial |
| Dados no aparelho | `localStorage` | Guarda a conexão e o que ainda não foi enviado |
| Testes | Python com Playwright e uma planilha de mentira | Confere as telas e a gravação sem mexer nos dados reais |

O jogo foi construído em conversas com o Claude: a pessoa decide, testa no iPhone e pede ajustes, e a IA escreve o código e roda os testes.

## 2. Como as partes conversam

```mermaid
flowchart LR
    G["GitHub Pages<br>telas e desenhos"] -->|"entrega o app"| A["App no celular"]
    A -->|"POST com a chave"| B["Apps Script<br>doPost"]
    B -->|"lê e grava"| C["Planilha<br>da pessoa"]
    A <-->|"conexão e fila"| D["localStorage"]
```

- **O app é igual para todo mundo.** Ele não traz nenhum dado de ninguém.
- **Cada pessoa tem a própria planilha**, com o próprio endereço de Apps Script e a própria chave.
- **Os dois pedidos principais** são `carregar`, que devolve todas as abas, e `salvar`, que recebe apenas o que mudou.
- **`versao`** diz qual é o código da planilha. Se for menor que `PRECISA`, em `jogar/melpe.js`, o jogo mostra o aviso de atualização, no máximo uma vez por semana. Ao mudar `Codigo.gs`, aumente `VERSAO`. Só aumente `PRECISA` se a pessoa realmente precisar trocar o código.

O pedido é simples:

```js
fetch(enderecoDoAppsScript, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  credentials: 'omit',
  body: JSON.stringify({ chave, acao: 'salvar', dados })
});
```

Dois detalhes importam aqui:
- **`text/plain`** evita a consulta prévia do navegador (CORS), que o Apps Script não responde.
- **`credentials: 'omit'`** evita erro em aparelhos com mais de uma conta do Google conectada.

## 3. Como o app foi desenvolvido

A ideia central foi **simular primeiro e ligar os dados depois**. As telas ficaram prontas, com dados de exemplo, antes de existir qualquer planilha.

1. **Simulação das telas.** Um único arquivo HTML, com dados inventados dentro do código. Dava para abrir no celular, jogar e pedir mudanças na hora.
2. **Escolha do visual.** O app começou em pixel art. Depois de comparar estilos lado a lado, ficou o mapa em blocos, e todas as telas passaram para ele.
3. **Ajuste fino no uso real.** Botões, espaços, textos, avisos e animações, sempre testados no iPhone.
4. **Modelo de dados.** Só com as telas decididas é que a planilha foi desenhada. Cada aba existe porque uma tela precisa dela.
5. **Ligação com a planilha.** Uma camada separada traduz o estado do jogo para as abas e de volta. As telas quase não mudaram.
6. **Teste com planilha de mentira.** Abrir, salvar, ficar sem internet, reabrir e conferir se tudo voltou igual.
7. **Publicação.** A primeira versão era servida pelo próprio Apps Script. Ela funcionava, mas mostrava um aviso do Google ao abrir e não aceitava ícone. Por isso as telas foram para o GitHub Pages, e o Apps Script ficou só como API.
8. **Versão para outras pessoas.** Os dados pessoais saíram do código, e entraram a planilha modelo, a tela de conectar e o tutorial.

**Por que essa ordem funcionou**
- Mudar de ideia é barato enquanto não há banco de dados.
- A planilha nasce do que o app usa de verdade, sem colunas sobrando.
- A pessoa vê algo funcionando desde o primeiro dia.

**O cuidado que ela pede:** desde a simulação, manter os dados separados das telas. Se eles se misturam, ligar o banco depois vira reescrever o app.

## 4. A planilha como banco de dados

Cada aba é uma tabela, a primeira linha tem os nomes das colunas e cada linha tem um código que não muda.

| Aba | Guarda | Como a linha é encontrada |
| --- | --- | --- |
| Projetos | As ilhas: nome, situação e lugar no mapa | `id` |
| Fases | As fases de cada projeto | `id` |
| Passos | Os passos de cada fase | `id` |
| Links | Os links de cada projeto | `projeto` + `ordem` |
| Tarefas | As ilhotas: listas e treinos | `id` |
| Itens | Os itens de cada tarefa | `id` |
| Perfil | Preferências, em pares de campo e valor | `campo` |
| Lojinha | O que foi comprado e o que está em uso | `item` |
| Moedas | Histórico de ganhos e gastos | `id` |
| Dias | Dias jogados | `data` |
| Focos | Focos concluídos | `id` |
| Diário | Anotações | `id` |

O app cria sozinho as linhas da aba Perfil que faltam (lista `LINHASP`, em `jogar/melpe.js`), se o código da planilha for da versão 4 ou mais nova. Com código mais antigo, ele só preenche as linhas que já existem. O arquipélago (tarefas juntas no mapa) usa a linha `arquipélagos`, com um valor como `deitado: t02, t03, t04`. Os formatos são deitado, em V e em pé.

O botão Reorganizar guarda o lugar das ilhas na linha `meu mapa`, um trecho para cada formato de tela, como `1.52 620x942 p01:-120,40 t01:200,85`. São as distâncias até o farol. Vazio, vale a arrumação automática. Se a planilha não tem essa linha, a arrumação fica só no aparelho.

O chão escolhido para cada ilha ou ilhota (sertão, dunas, mangue ou o de sempre) fica na linha `chão das ilhas`, como `p02: dunas; t01: mangue`. Na ilhota compartilhada e na do Notion, o chão muda só o topo e a planta. Quem não aparece usa o chão automático: os ícones Pedra Furada, Toca das pinturas, Dunas e Manguezal já trazem o deles. Se a planilha não tem essa linha, a escolha fica só no aparelho.

A Caverna do sono, no alto à esquerda do mapa, calcula ciclos de 1h30. Ela guarda só o último tempo para pegar no sono, em minutos, na linha `tempo para pegar no sono`.

O modo noturno fica na engrenagem do mapa, com Dia, Noite e Automático. No automático, a noite vai das 19h30 às 6h, pelo relógio do aparelho. A escolha fica só no aparelho (`localStorage`), não na planilha. `jogar/noite.js` decide a hora e liga a classe `nox`, e as cores da noite ficam no fim de `melpe.css`.

Regras que evitaram problemas:
- **Colunas achadas pelo nome**, não pela posição. Dá para reordenar as colunas sem quebrar o app.
- **O código da linha carrega o parentesco.** `p01f02s03` é o passo 3 da fase 2 do projeto 1.
- **Saldo é a soma do histórico.** As moedas não são um número solto. Cada ganho tem um código próprio, como `fase:p02f01`, então o mesmo prêmio nunca entra duas vezes.
- **Histórico não se apaga.** O código só deixa apagar linhas nas abas em que isso faz sentido.

## 5. Como o jogo salva

1. **Ao abrir**, o app pede todas as abas e guarda uma cópia de como a planilha está.
2. **A cada 700 ms**, compara o estado do jogo com essa cópia.
3. **Se algo mudou**, guarda a diferença no aparelho.
4. **Depois de quase 1 segundo sem mudanças**, envia só os campos diferentes.
5. **Quando a planilha confirma**, a fila é limpa. Se a internet cair, o app tenta de novo e, na próxima abertura, envia o que ficou.

No Apps Script, `LockService` faz uma gravação por vez, para dois pedidos juntos não se atropelarem.

As funções principais em `jogar/melpe.js`:

| Função | O que faz |
| --- | --- |
| `tabelas()` | Transforma o estado do jogo em abas |
| `poe(d)` | Transforma as abas em estado do jogo |
| `mudou(antes, agora)` | Acha só o que é diferente |
| `salvaP()` | Cuida da fila, da espera e do envio |
| `conecta()` | Mostra a tela do endereço e da chave |

Este é o pedaço mais reaproveitável do projeto, junto com o `planilha/Codigo.gs`.

### Seções dentro de uma lista

Uma seção é uma linha comum da aba Itens, com a palavra `secao` na coluna `animação`. Ela não conta como item e não precisa de mudança no código da planilha. Os itens que vêm depois dela, até a próxima seção, são dela. Uma tarefa com seções aparece sempre em lista. O limite é de 100 itens, ou 60 linhas (contando as seções) quando a tarefa é em dupla.

### Tarefas em dupla

A lista mora só na planilha de quem convidou. O convite leva o endereço dela e um código próprio, sorteado para aquela tarefa, e nunca a chave.

- **Quem convida** guarda `enviado:código` na coluna `convite` da aba Tarefas.
- **Quem entra** guarda `recebido:endereço:código` na própria planilha. Os itens não são copiados para lá.
- **O pedido vai com `convite` no lugar de `chave`.** O Apps Script acha a tarefa daquele código e só aceita mudar os itens dela.
- **Com a lista aberta**, o app busca novidades a cada 5 segundos. Se algo ainda não foi salvo, ele espera.
- **Completar a lista** paga a moeda para os dois, cada um no próprio histórico.
- **Apagar o código da coluna `convite`** cancela o acesso.

### Listas do Notion (opcional)

A lista mora na página do Notion. A planilha guarda só `notion:código da página` na coluna `convite`.

- **`planilha/Notion.gs` é um arquivo à parte.** Quem não usa Notion não precisa dele, nem da permissão extra do Google.
- **A chave fica na propriedade `notion` do script.** O jogo pede para o Apps Script, e ele fala com o Notion.
- **Títulos viram seções, e quadradinhos viram itens.** O link de dentro do item, ou logo abaixo dele, vira o link do item. O resto da página fica só no Notion.
- **O jogo cria, muda, marca e apaga itens e seções.** O que ele apaga vai para a lixeira do Notion. A ordem só muda pela página, porque a API do Notion não move blocos.
- **Item com outros itens dentro não é apagado pelo jogo**, para nada sumir sem querer.
- **Com a lista aberta**, o app confere a página a cada 15 segundos. Se ela não mudou, gasta um pedido só, porque a última leitura fica guardada.

## 6. Segurança

- **A planilha continua privada.** Quem acessa é o código, em nome da dona da conta.
- **O endereço do Apps Script é público, mas não basta.** Sem a chave de 64 caracteres, ele não devolve nada.
- **A chave não fica no código.** Ela mora nas propriedades do projeto no Apps Script e no aparelho da pessoa.
- **Um convite abre uma tarefa só.** Quem tiver a mensagem do convite pode ver e mudar os itens dela, até o convite ser cancelado.
- **O acesso é só à planilha do app**, por causa do `@OnlyCurrentDoc`.
- **As funções internas terminam em `_`**, e a resposta é sempre texto, nunca uma página.
- **Textos que começam com `=` são guardados como texto**, para ninguém criar fórmulas pelo app.
- **A página só pode falar com o Google**, por uma regra de segurança (CSP) no HTML.

> [!IMPORTANT]
> A chave funciona como uma senha única: quem tem o endereço e a chave lê e muda tudo. Nunca coloque a sua aqui, em prints ou em conversas. Se ela vazar, rode `trocarChave` no Apps Script.

## 7. Benefícios e para quais projetos serve

**Benefícios**
- **Custo zero** para uso pessoal, sem servidor nem banco para manter.
- **Os dados são da pessoa**, abertos e fáceis de corrigir na mão.
- **Atualizar é simples:** um envio ao GitHub muda o app de todos, sem mexer nos dados.
- **Compartilhar também:** cada pessoa copia a planilha e tem a própria versão.
- **Um código só** para iPhone, Android e computador.

**Serve bem para**
- Controle de hábitos, estudos, treinos, leituras ou gastos pessoais.
- Mapas de progresso e trilhas de aprendizado, com etapas e marcos.
- Listas, catálogos, coleções e diários.
- Protótipos que precisam guardar dados de verdade para serem testados.

**Não serve para**
- **Dados de pacientes ou de outras pessoas**, senhas e documentos. A proteção é uma chave única, sem contas, permissões ou registro de quem acessou.
- Muitas pessoas editando os mesmos dados ao mesmo tempo. Listas em dupla funcionam, mas não em tempo real.
- Muitos registros, buscas pesadas ou relatórios grandes.
- Chat, tempo real ou avisos no celular.
- Loja virtual ou serviço cobrado. O GitHub Pages [não permite esse uso](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## 8. Limitações

- **Velocidade.** O Apps Script responde mais devagar que um banco de dados comum. Por isso o app salva em segundo plano e não faz a pessoa esperar.
- **Carrega tudo de uma vez.** É simples e serve para uma pessoa. Com milhares de linhas, seria preciso buscar por partes.
- **Dois aparelhos ao mesmo tempo.** Vale a última gravação de cada campo. O app busca novidades ao voltar para a tela, mas não em tempo real.
- **Sem internet, só parcialmente.** O que mudou fica guardado e vai depois, mas o app precisa de internet para abrir.
- **Limites do Google.** Existem [cotas do Apps Script](https://developers.google.com/apps-script/guides/services/quotas), como 6 minutos por execução, e elas podem mudar.
- **Instalação em seis passos.** Criar a chave e o endereço é a parte mais difícil para quem não é da área.
- **O código da planilha não se atualiza sozinho.** O app muda para todos, mas cada cópia do `Codigo.gs` precisa ser trocada na mão.
- **Sem recuperação automática.** Se a pessoa apagar algo, o caminho é o histórico de versões da planilha.
- **Android ainda não testado em aparelho real**, só em simulação.

## 9. Lições que custaram tempo

**No iPhone**
- O app da tela inicial **não divide dados com o Safari**. A pessoa precisa conectar pelo ícone.
- Um site não consegue abrir o pedido de instalação no iPhone. No Android, o Chrome oferece o evento `beforeinstallprompt`.
- A faixa do relógio **não acompanha a troca de cor** entre telas. Usar uma cor só nela e fazer cada tela nascer dessa cor resolveu.
- Descontar o espaço da barra de baixo por inteiro (`safe-area-inset-bottom`) deixa um vão. Usamos no máximo 12 px.
- A planilha aberta no celular não mostra o menu Extensões. O caminho que funciona é [script.google.com/home/my](https://script.google.com/home/my).

**No Google**
- Com duas contas conectadas, os links do Apps Script podem dar "não foi possível abrir o arquivo". Uma guia anônima resolve.
- A planilha tenta adivinhar o tipo do que recebe: `25/12` vira data e `=1+1` vira conta. O apóstrofo na frente impede isso.
- Mudar o código não muda o endereço publicado. É preciso criar uma **nova versão** na mesma implantação para manter o endereço.
- Páginas servidas pelo Apps Script mostram um aviso do Google e não aceitam ícone próprio. Use o Apps Script só como API.

**No trabalho**
- Testar no aparelho real mostrou problemas que a simulação não mostrou, como o topo e a instalação.
- Gravar a tela do celular foi o jeito mais rápido de fazer o tutorial e achar passos confusos.
- Tirar os dados pessoais do código dá menos trabalho no começo. Deixe os exemplos separados desde a simulação.

## 10. Começar outro projeto com esta base

**A ordem sugerida**

1. Escreva em uma frase o que o app faz e quem usa.
2. Confira a lista de "não serve para". Se o projeto cair nela, escolha outra base.
3. Liste as telas e monte a simulação com dados inventados.
4. Use no celular e ajuste até gostar.
5. Desenhe as abas a partir das telas.
6. Adapte o `Codigo.gs`: as listas `CHAVE`, `DATAS`, `MARCAR` e `PODE_APAGAR` descrevem as abas. O resto quase não muda.
7. Reescreva só `tabelas()` e `poe()` para o novo app. Reaproveite `mudou()`, `salvaP()` e a tela de conectar.
8. Teste com uma planilha de mentira e depois com uma de verdade.
9. Publique no GitHub Pages e instale na tela inicial.

**Antes de publicar**
- [ ] Nenhum dado pessoal, link privado ou chave no código
- [ ] Todas as gravações testadas, inclusive sem internet
- [ ] Reabrir o app traz tudo igual
- [ ] Topo, barra de baixo e ícone conferidos no aparelho
- [ ] Chave errada é recusada

**Para começar com uma IA em outra conversa**, copie e complete:

```text
Quero criar um app pessoal de celular chamado [nome].
Ele serve para [o que faz] e quem usa é [quem].

Use como referência o README de https://github.com/pauloalfeu/melpe:
mesma base (HTML, CSS e JavaScript puros no GitHub Pages, Apps Script
como API e planilha do Google como banco de dados) e mesma ordem de
trabalho: primeiro a simulação das telas com dados inventados, depois
a planilha.

Antes de começar, confira se o projeto cabe nas limitações do README
e me avise se não couber. Ainda não crie a planilha.
Comece me perguntando sobre as telas.
```

## 11. O que tem em cada pasta

| Onde | Para que serve |
| --- | --- |
| `index.html` | A página de apresentação |
| `tutorial/` | O passo a passo da cópia, com imagens |
| `jogar/melpe.js` e `melpe.css` | O jogo inteiro: telas, desenhos, regras e gravação |
| `jogar/index.html` | A estrutura das telas e a tela de conectar |
| `jogar/instalar.js` | O pedido para colocar na tela inicial |
| `jogar/vidro.css` | O visual de vidro (Liquid Glass). A chave Efeito de vidro, nas Configurações, liga e desliga este arquivo |
| `jogar/noite.js` | Dia, noite ou automático, e o vidro ligado ou não: roda antes de a tela aparecer |
| `planilha/Codigo.gs` | O código que fica dentro da planilha |
| `icones/` | O histórico dos ícones do app, com a data de cada um |
| `pagina/` | Os prints e as fontes da apresentação e do tutorial |

Os arquivos de `jogar/` são os que rodam de verdade, sem etapa de montagem. Para testar uma mudança no computador, rode `python3 -m http.server` na pasta do projeto e abra `localhost:8000/jogar/`.

## Créditos

As fontes são Jost, Gabarito e Figtree, pela licença SIL Open Font License 1.1. O farol do foco foi inspirado no [FocusBuddy](https://github.com/toprakpt1/Focusbuddy).

<div align="center">
<br>
<sub>Melpe é <b>Mel</b> + <b>Pe</b>rseu. 🐾</sub>
</div>
