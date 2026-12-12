# Sistema de Governança da Vale da Lama

Este repositório é a casa do Sistema de Governança da **Quinta Vale da Lama, Lda.** — o Manual de
Governança, o mapa da organização e a estrutura em Notion que está por trás dos dois.

*(In English: [README.md](README.md).)*

---

## Comece aqui

**Se é a primeira vez que abre esta página, leia por esta ordem:**

| | Documento | Para quê |
|---|---|---|
| 1 | **[01. Quem Somos](handbook/pt/01_Quem_Somos.md)** | Propósito, Missão, Visão e Valores da Vale da Lama |
| 2 | **[03. Como Estamos Organizados](handbook/pt/03_Como_Estamos_Organizados.md)** | Os Círculos e como se encaixam |
| 3 | **[04. Como Trabalhamos](handbook/pt/04_Como_Trabalhamos.md)** | As reuniões, os Papéis de Círculo e o Registo de Decisões |
| 4 | **[09. Linguagem Comum](handbook/pt/09_Linguagem_Comum.md)** | O glossário. Vale a pena tê-lo aberto ao lado |

**Se desempenha um Papel de Círculo** (Líder de Círculo, Representante do Círculo, Facilitador ou
Secretário), o Propósito de cada Papel, as suas Responsabilidades e a forma como é preenchido estão
na secção **[Os Papéis de Círculo](handbook/pt/04_Como_Trabalhamos.md#os-papéis-de-círculo)** do
documento 04. Há uma versão inglesa em
[The Circle Roles](handbook/en/04_How_We_Work_EN.md#the-circle-roles); a portuguesa é a que conta.

**Se é Secretário de um Círculo**, há dois documentos a ter à mão. O **[Papel de
Secretário](handbook/pt/04_Como_Trabalhamos.md#secretário)** — secção *Secretário* do documento 04 do
Manual de Governança — diz *o que* o Secretário responde: Propósito, Responsabilidades e Domínio. O
**[Manual do Secretário](docs/pt/manual-do-secretario.md)** diz *como se faz*, passo a passo: o que
fazer depois de uma Reunião de Governança, o que se escreve no Registo de Decisões e onde se
registam as alterações.

Há versões inglesas do Papel em
[`04_How_We_Work_EN.md`](handbook/en/04_How_We_Work_EN.md#secretary) e do Manual em
[`docs/en/secretary-manual.md`](docs/en/secretary-manual.md); as portuguesas são as que contam.

**O Manual completo** está em **https://valedalama.github.io/vdl-orgdev/handbook/pt/** — dez
documentos, do 01 ao 10, para ler no navegador ou descarregar em Word. A versão inglesa está em
https://valedalama.github.io/vdl-orgdev/handbook/en/. Os ficheiros-fonte estão em
[`handbook/`](handbook/).

**O mapa da organização** está em **https://valedalama.github.io/vdl-orgdev/** — gerado a partir do
espaço VdL no Notion. Leia primeiro a secção seguinte.

---

## Três coisas que convém saber antes de usar isto

### 1. O Manual está em Markdown, e é essa a versão que conta

Os ficheiros `.md` em `handbook/pt/` **são** o Manual. Os `.docx` são gerados a partir deles, e os
`.pages` e `.pdf` são gerados a partir dos `.docx`. Uma alteração feita num `.docx` não chega ao
Manual — perde-se na geração seguinte.

Se quiser propor uma alteração, há três caminhos e todos servem:

- **Escrever aqui no GitHub** — abrir o ficheiro, carregar no lápis, escrever. O GitHub trata do
  resto e a alteração fica como proposta até alguém a aceitar.
- **Abrir uma Issue** descrevendo o que está errado ou em falta. Não é preciso saber escrever
  Markdown para isto.
- **Dizer a alguém** — por escrito, num documento, num email, numa conversa. Foi assim que se fez
  a última revisão.

O que **não** funciona é editar um `.docx` ou um `.pages` e esperar que a alteração fique.

### 2. Como ler o mapa *(desde 2026-12-12)*

O mapa é gerado a partir do espaço VdL no Notion. Mostra os três Círculos em funcionamento —
**VdL Operations, CasaOps e FarmOps** (no Manual: Operações, Casa e Quinta Regenerativa) — e seis
sub-círculos antigos, vindos do espaço anterior. O **Círculo Âncora** não aparece: já não está
ativo, e o VdL Operations vai decidir se passa a ser o Círculo Âncora ou se assume os seus Domínios
e Políticas.

**Dois estados.** Tudo o que foi herdado — do Manual, que foi adotado apenas por silêncio, ou do
antigo espaço OrgDev — está marcado ***Inherited — to review*** (herdado, a rever) até o Círculo
dar o seu consentimento, através do pacote de revisão desse Círculo no Notion. Só o que um Círculo
consentiu aparece como **Active** (em vigor), e a data de ratificação de um Papel é a data da
decisão de governança que o fixou.

**Para ver os estados no mapa:** carregue em `c` para abrir os controlos e escolha *Colour by →
Status*.

Até um Círculo ter revisto o seu pacote: **o Manual continua a ser a referência de trabalho.**

### 3. O Manual é definitivo; a Constituição é a base

Fazemos Holacracy à nossa maneira. Quando é preciso interpretar uma regra, lê-se por esta ordem:

1. **Este Manual** e as Políticas adotadas pelos Círculos.
2. **O Registo de Variações Adotadas** — documento 05.
3. **A [Constituição da Holacracy, versão 5.0](https://www.holacracy.org/constitution/5-0/)**, para
   tudo o que os dois primeiros não resolvam.

Uma divergência entre o Manual e a Constituição que não conste do Registo não é uma regra nova: é
um defeito, e corrige-se. Está explicado no documento 04 e no documento 10.

---

## O que está aqui dentro

| Pasta | O que contém |
|---|---|
| `handbook/pt/` | **O Manual de Governança**, em português. A versão definitiva |
| `handbook/en/` | O Manual em inglês — tradução da versão portuguesa |
| `docs/pt/` | Guias práticos em português, incluindo o Manual do Secretário |
| `docs/` | Documentação técnica, em inglês. A maior parte descreve o **antigo** espaço OrgDev no Notion e é guardada só por história |
| `index.html`, `graph.json` | O mapa da organização e os dados que o alimentam |
| `scripts/` | Os programas que geram os documentos e o mapa |
| `archive/` | Material antigo, guardado por história. **Não é referência** |

---

## Perguntas, dúvidas, discordâncias

**[Discussions](https://github.com/valedalama/vdl-orgdev/discussions)** — para perguntas e conversas
abertas. Não é preciso ter a certeza de nada para abrir uma.

**[Issues](https://github.com/valedalama/vdl-orgdev/issues)** — para coisas concretas que estão erradas
ou em falta e alguém tem de resolver.

Se não tem a certeza de qual usar, use Discussions. É mais fácil mover uma conversa do que
recuperá-la.
