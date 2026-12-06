# Menu Studio (versão 2.6.3) · Made by GE

Menu digital para tablet, personalizável dentro da própria app.

## Como entrar nas definições
No ecrã de entrada, toque na **engrenagem** (canto inferior esquerdo, discreta).
No primeiro arranque a app pede para criar o utilizador e a palavra-passe do restaurante.

## O que se pode personalizar
- Restaurante: nome, título, horário, preço do modo passante, tempo até voltar ao ecrã de entrada
- Aparência: cor principal, logótipo, fotos do ecrã de entrada, fundo dos pratos, fontes (pode juntar as suas)
- Set menu: pratos de cada dia, vegetariano (V), traduções
- Abas e páginas: novas abas com cartões (foto, frase, preço)
- Bebidas: separadores, secções, bebidas e preços
- Cópia de segurança: descarregar, repor, voltar ao original

As alterações ficam guardadas neste tablet (IndexedDB). Para pôr noutro tablet, use a cópia de segurança.

## Publicar
Carregue o conteúdo desta pasta para o repositório do GitHub Pages (raiz) e abra a app uma vez com internet.
Para atualizações futuras, mude `VERSAO` em `sw.js`.

## Sincronização (futuro)
Toda a leitura e escrita passa por `Store` em `index.html`. Para sincronizar entre tablets basta trocar o
`Store` por um que fale com um serviço online.


## Novidades 2.6.3
- **Alergénios por prato** (14 da UE, 6 línguas): botão "Alergénios" no rodapé; o cliente marca os que quer evitar e os pratos ficam assinalados. Definições > Set menu > prato.
- **Períodos** (almoço/jantar/fim de semana): cada período tem dias, horas, preço, horário e menu próprios; a app escolhe pela hora de Lisboa. Fora de qualquer horário usa o primeiro período.
- **Destaques**: faixa por baixo dos dias e etiqueta no screensaver, com datas, dias e página associada (roda a cada 7 s). Definições > Destaques.

## Novidades 2.6.3
- Faixa do título e barra do preço: cor própria ou imagem (reduzida automaticamente a ≤250 KB, com véu escuro para o texto ler-se). Definições > Aparência.

## 2.6.3
- O login aparece sempre que a app abre (pode desligar em Definições > Acesso).

## 2.6.3
- Bloqueio de saída (modo quiosque): código para sair da app (botão voltar), ecrã inteiro e ecrã sempre ligado. Definições > Acesso.

## 2.6.3
- Carta de bebidas redesenhada: separadores no topo, lista de secções à esquerda, bebidas ao centro e foto grande com descrição e preços à direita. Foto por bebida em Definições > Bebidas (≤150 KB).

## 2.6.3
- Bateria do tablet: percentagem discreta e semitransparente num canto (Definições > Aparência). Só no Chrome em Android.
