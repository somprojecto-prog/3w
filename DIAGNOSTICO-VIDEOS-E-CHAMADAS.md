# Diagnóstico — vídeos e chamadas no 3W

## Vídeos

Na versão publicada, a consulta de vídeos ao Supabase respondia e existiam vídeos públicos. Os ficheiros MP4 consultados também respondiam com `Content-Type: video/mp4`, suporte a `Range` (`206 Partial Content`) e permissões CORS. A falha estava no renderizador de `mercado/videos.html`: `reelHTML()` usava a variável `av` antes da declaração `const av`, provocando um `ReferenceError` e impedindo o feed de desenhar qualquer cartão. O erro era apresentado como se não fosse possível ligar ao servidor.

Foi corrigida a ordem das declarações. No teste da versão local com os mesmos dados do Supabase, o feed apresentou os quatro itens disponíveis e o primeiro vídeo ficou com `readyState: 4`, dimensões 576×1024, sem erro de media e em reprodução. A correcção ainda tem de ser publicada na Vercel para chegar ao telemóvel.

## Chamadas de voz e vídeo

A aplicação actual não contém chamadas ao vivo: não há botões de chamada no cabeçalho do chat, código WebRTC, sinalização entre utilizadores nem fluxo de aceitação/recusa. O que existe é envio de mensagens e anexos de foto/vídeo; isso não é uma chamada. Por isso, não se trata de um botão escondido apenas no layout do telemóvel.

Para adicionar chamadas reais, é necessário desenvolver e instalar um fluxo completo: botões e interface para voz/vídeo, permissões de câmara/microfone após acção explícita, WebRTC, sinalização autenticada em tempo real, tratamento de chamadas recebidas e encerramento/expiração. Para funcionar de forma fiável entre redes móveis e Wi‑Fi, é normalmente necessária infraestrutura TURN com credenciais; uma ligação STUN directa, sem TURN, não garante conectividade em todas as redes. O dashboard Supabase fornecido identifica o projecto, mas esta entrega não altera a configuração remota nem cria tabelas no dashboard.
