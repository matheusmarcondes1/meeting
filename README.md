# Reunião de Fechamento · Gratidão

Convite impresso com QR code, convite online, sorteio do **Amigo Gratidão** (um único laço entre todos os participantes), painel do organizador e apresentação.

Na dinâmica, cada participante conta pelo que foi grato no ano ("Esse ano eu fui grata por…"): pelo convite online, a pessoa adiciona até 5 fotos, cada uma com uma frase. Na apresentação, essas fotos aparecem na vez dela, antes da revelação do amigo gratidão.

Site estático (HTML, CSS e JavaScript, sem etapa de build), publicado no GitHub Pages em
`https://reuniao-fechamento.marcondes.dev`. Os dados ficam no Supabase.

## Páginas

| Endereço | Para quem | O que faz |
|---|---|---|
| `/c/#CODIGO` | cada pessoa (QR do convite impresso) | confirma que é a pessoa, anima o sorteio, revela o amigo, pede a gratidão do ano (foto + frase) e mostra o resumo com "adicionar à agenda" |
| `/convite/#CHAVE` | todos (link único do grupo) | a pessoa escolhe o nome, confirma presença, adiciona a gratidão do ano e consulta presente, traje e horários. Não revela o amigo |
| `/painel/` | organização (senha) | pessoas, status do sorteio, tela privada para tirar de novo, dados do evento e do presente, roteiro da apresentação |
| `/painel/imprimir.html` | organização | gera os convites em A4 para imprimir |
| `/painel/apresentacao.html` | organização | apresentação 1920×1080 com abertura, slides de título, slide de reflexão (uma pergunta central), vídeo do YouTube, a dinâmica pessoa a pessoa (a gratidão do ano e depois a revelação do amigo), o laço completo, o encerramento e os arquivos enviados (PowerPoint, PDF, imagens) |

## Publicação (GitHub Pages + Cloudflare)

1. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, branch `main`, pasta `/ (root)`.
2. Em **Custom domain**, informe `reuniao-fechamento.marcondes.dev` (o arquivo `CNAME` já está no repositório).
3. No Cloudflare (zona `marcondes.dev`): registro **CNAME** `reuniao-fechamento` → `matheusmarcondes1.github.io`, com o proxy **desligado (DNS only, nuvem cinza)** até o GitHub emitir o certificado.
4. Quando o GitHub mostrar o certificado pronto, marque **Enforce HTTPS**. Se quiser ligar o proxy do Cloudflare depois, use SSL/TLS no modo **Full**.

## Banco (Supabase)

- Tabelas e funções com prefixo `gr_`. As tabelas têm RLS ligado e nenhum acesso direto: tudo passa por funções `SECURITY DEFINER` chamadas com a chave publicável.
- O painel usa uma senha (guardada com bcrypt) e sessões de 21 dias. A senha pode ser trocada em **Painel → Conta**.
- As fotos de gratidão (tabela `gr_gratitude`, até 5 por pessoa, frase de até 160 letras) e os slides ficam no bucket privado `gratidao`, acessado pela Edge Function `gr-files` (código em `supabase/functions/gr-files`).
- O sorteio mantém sempre **um único laço**: cada sorteio liga as correntes e o último fecha o círculo. Excluir pessoas, tirar alguém da dinâmica, incluir alguém novo ou tirar de novo ajustam o laço automaticamente, e o painel avisa quem precisa ver o novo amigo.

Depois do evento, para apagar tudo: siga `supabase/remover-depois-do-evento.sql`.

## Impressão dos convites

Em **Painel → Imprimir convites**:

- **A5 dobrado ao meio (recomendado):** cada convite ocupa as duas faces de uma folha A4. Imprima frente e verso na borda curta; faça antes um teste com um convite.
- **A6 com dobra cruzada:** uma face por convite. Dobre na horizontal (impressão para fora) e depois na vertical.

No Chrome: papel A4, margens **Nenhuma**, escala **100%** e **Gráficos de plano de fundo** marcado. Papel couché de 150 a 250 g/m².

## Apresentação

Setas, espaço, clique ou passador de slides avançam. `F` tela cheia, `B` tela preta, `M` roteiro, `R` atualiza as gratidões e o sorteio sem sair do lugar.

O roteiro é montado em **Painel → Apresentação**. Além dos arquivos, dá para criar **slide de título**, **slide de reflexão** (o título vira a chamada, o campo de baixo guarda a pergunta e o botão **+ Fotos** coloca fotos embaixo da pergunta, guardadas no bucket privado) e **vídeo do YouTube** (cole o link). O vídeo começa sozinho quando o slide abre e para quando você avança. Depois de clicar no player, as setas e o passador de slides continuam funcionando. Precisa de internet.

PowerPoint (`.pptx`) é desenhado no navegador pela biblioteca `pptx-preview`, carregada de `cdn.jsdelivr.net` (precisa de internet). Se algo ficar diferente do original, exporte como PDF no PowerPoint e envie o PDF.

## Fontes e licenças

- As fontes Wallace são carregadas do serviço oficial da marca. Fora da rede ou do domínio autorizado elas podem não carregar, e o site usa Cormorant Garamond e as fontes do sistema. Os arquivos das fontes da marca não estão neste repositório.
- Incluídos no repositório: Cormorant Garamond e Pinyon Script (SIL Open Font License), qrcode-generator (MIT), pdf.js (Apache 2.0). As licenças estão ao lado dos arquivos.
