# Carta Digital — app Android para tablet

Carta digital de restaurante para tablets Android (horizontal), em ecrã inteiro e com modo quiosque.
A carta ajusta-se ao formato de cada tablet (16:10, 16:9 ou 4:3) sem faixas pretas.
Funciona sem internet: a carta, as fotos, os tipos de letra e as definições ficam guardados no tablet.
Compatível com Android 5.0 ou mais recente, incluindo tablets sem serviços Google e com o WebView desatualizado.

Se alguma coisa falhar, a app mostra no ecrã um aviso vermelho com o erro e as versões do Android e do WebView: envie uma fotografia desse aviso.

## Descarregar o APK

Este projeto vive no ramo `carta-digital-android` do repositório menu-studio (o ramo `main` continua a ser o Menu Studio).
Cada alteração enviada para este ramo gera um APK novo automaticamente (GitHub Actions).

1. No tablet, abra a página **Releases** deste repositório e toque em `CartaDigital.apk` na versão "Carta Digital (APK)" mais recente.
2. Abra o ficheiro descarregado. Se o Android pedir, autorize "Instalar apps desconhecidas" para o browser.
3. Abra a app **Carta Digital**.

O APK é assinado sempre com a mesma chave (guardada nos segredos do GitHub `CARTA_KEYSTORE_B64` e
`CARTA_KEYSTORE_PASSWORD`), por isso cada versão nova instala-se por cima da anterior sem perder as definições.
Guarde uma cópia da chave num sítio seguro: se se perder, a app terá de ser desinstalada e instalada de novo.

## Definições

Toque na engrenagem no canto inferior esquerdo. O PIN inicial é **1234** — mude-o em *Este tablet › PIN das definições*.

- **Pratos**: criar, editar, eliminar, fotos (até 10 MB, o tablet reduz automaticamente), alergénios, formatos (garrafa/copo), esgotado.
- **Separadores e categorias**: criar separadores e categorias, com traduções.
- **Horários da carta**, **Sugestão do dia**, **Traduções**, **Aparência** (temas Noite, Linho, Oliva, Revista e Galeria, logótipo, fundo, letras, tamanho do texto).
- **Este tablet**: número da mesa, modo quiosque, PIN.
- **Cópia e transferência**: gera um ficheiro com toda a configuração (pratos, fotos, categorias, traduções, horários,
  aparência, PIN) para guardar ou enviar por Bluetooth, e carrega esse ficheiro noutro tablet para ficar igual.
  O número da mesa de cada tablet mantém-se.

## Modo quiosque

Ative em *Definições › Este tablet › Modo quiosque*. As opções fazem o seguinte no Android:

| Opção | O que acontece |
| --- | --- |
| Bloquear botões Voltar e Início | A app fixa-se no ecrã (*lock task*). O botão Voltar deixa de funcionar. |
| Esconder barras do sistema | A app já está sempre em ecrã inteiro; deslizar a partir da borda mostra as barras por instantes. |
| Abrir a carta ao ligar o tablet | A app passa a poder ser o ecrã principal (*Home*). Na primeira vez escolha **Carta Digital** e **Sempre**. |
| Manter o ecrã sempre ligado | O tablet não adormece. |
| Voltar ao início após 2 min sem uso | Repõe a língua e a categoria e fecha as definições. |

Sem configuração extra, o Android pede confirmação para "fixar a app" e é possível sair com um gesto (fixação de ecrã).

### Bloqueio total (recomendado para os tablets das mesas)

Para que o cliente não consiga sair de forma nenhuma, defina a app como *proprietária do dispositivo*.
Faça isto uma vez por tablet, **com o tablet acabado de repor de fábrica e sem contas Google adicionadas**:

1. Ative as *Opções de programador* e a *Depuração USB* no tablet.
2. Ligue o tablet a um computador com o [ADB](https://developer.android.com/tools/releases/platform-tools) e instale o APK.
3. Execute:

   ```
   adb shell dpm set-device-owner pt.cartadigital.app/.AdminReceiver
   ```

A partir daí o modo quiosque bloqueia o tablet sem confirmação e só se sai com o PIN.
Para desfazer: desligue o modo quiosque na app e reponha o tablet de fábrica.

## Estrutura

```
app/src/main/assets/www/    carta (HTML gerado a partir do protótipo) e imagens
app/src/main/java/...       MainActivity (WebView + quiosque), BootReceiver, AdminReceiver
design/                     protótipo original e ferramentas para regenerar a carta
.github/workflows/          compilação automática do APK
```

Para regenerar a carta depois de mudar o protótipo:

```
python3 design/tools/build_web.py design/Main.dc.html design/img design/tools app/src/main/assets/www
# precisa do TypeScript (npm i -g typescript) para tornar o código compatível com WebViews antigos; indique o caminho em TSC=...
```
