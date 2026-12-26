<div align="center">

<img src="jogar/icone-192.png" width="120" alt="Ícone do Melpe: o Perseu e a Mel na frente de uma ilha com um farol">

# Melpe

**Um mapa para os projetos que você quer tirar do papel.**

Cada projeto vira uma ilha, com fases curtinhas.<br>
O Perseu e a Mel, dois gatos laranja, vão junto com você.

[**Conhecer o Melpe**](https://pauloalfeu.github.io/melpe/) · [**Fazer a minha cópia**](https://pauloalfeu.github.io/melpe/tutorial/) · [**Abrir o jogo**](https://pauloalfeu.github.io/melpe/jogar/)

</div>

<br>

<div align="center">
<img src="pagina/mapa.png" width="23%" alt="O mapa, com uma ilha para cada projeto">
<img src="pagina/trilha.png" width="23%" alt="As fases de um projeto, em uma montanha">
<img src="pagina/treino.png" width="23%" alt="Um treino em slides, com os gatos fazendo o exercício">
<img src="pagina/farol.png" width="23%" alt="O farol, com o tempo de foco correndo">
</div>

<br>

## O que tem no jogo

- 🏝️ **Ilhas para os projetos.** Cada uma tem uma montanha, com uma fase por vez e poucos passos.
- 🌴 **Tarefas do dia a dia.** Compras, limpeza ou treino, em lista ou em slides animados. Terminou, é só reiniciar.
- 🗼 **Farol do foco.** Escolha um tempo e comece. Na pausa, os gatos dormem.
- 🪙 **Moedas e lojinha.** Cada fase concluída rende moedas para comprar roupinhas e brinquedos.
- 🏆 **Missões do mês.** Elas recomeçam todo mês, e as moedas continuam com você.
- 📓 **Diário de bordo.** Um bloco de notas rápido, separado por dia.
- 📸 **Resumo em Stories.** O seu mês vira imagens prontas para postar. O texto do diário nunca aparece.

## Seus dados ficam com você

Este repositório tem **só o jogo**: telas, desenhos e botões. Os seus projetos ficam em uma planilha na sua conta do Google.

```mermaid
flowchart LR
    A["📱 O jogo<br>no seu celular"] -->|"endereço + chave"| B["⚙️ O código<br>da sua planilha"]
    B --> C["📊 A sua planilha<br>no seu Google Drive"]
```

O jogo não tem cadastro nem servidor próprio. A chave fica guardada só no seu aparelho e, sem ela, a planilha não responde.

> [!IMPORTANT]
> Nunca coloque a sua chave aqui nem mande para alguém. Quem tem a chave consegue ler e mudar a sua planilha. Se ela vazar, rode a função `trocarChave` no Apps Script.

## Faça a sua cópia

Não precisa saber programar. O [tutorial](https://pauloalfeu.github.io/melpe/tutorial/) mostra cada passo:

1. Copie a planilha modelo para a sua conta.
2. Rode a função `minhaChave` e guarde a chave.
3. Autorize o código a usar a sua planilha, se o Google pedir.
4. Crie o seu endereço no Apps Script.
5. Coloque o jogo na tela inicial do celular.
6. Cole o endereço e a chave. Pronto!

<details>
<summary><b>O que tem em cada pasta</b></summary>

<br>

| Onde | Para que serve |
| --- | --- |
| `index.html` | A página de apresentação |
| `tutorial/` | O passo a passo para fazer a cópia |
| `jogar/` | O jogo, com a tela de conectar a planilha |
| `planilha/Codigo.gs` | O código que fica dentro da planilha |
| `pagina/` | Os prints e as fontes da apresentação e do tutorial |

O jogo é feito em HTML, CSS e JavaScript, sem bibliotecas. Os desenhos são feitos em código, no próprio navegador.

</details>

## Créditos

As fontes do jogo e da página são Jost, Gabarito e Figtree, pela licença SIL Open Font License 1.1. O farol do foco foi inspirado no [FocusBuddy](https://github.com/toprakpt1/Focusbuddy).

<div align="center">
<br>
<sub>Melpe é <b>Mel</b> + <b>Pe</b>rseu. 🐾</sub>
</div>
