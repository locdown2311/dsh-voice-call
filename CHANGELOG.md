# Changelog

## 1.1.0 — 2026-12-27

- A resposta falada agora começa antes do fim do texto: o cliente acompanha o
  texto do assistente em geração, separa frases completas e sintetiza/toca cada
  frase em sequência. Blocos de código são ignorados durante o streaming.
- O primeiro trecho é falado assim que a primeira frase fica completa, reduzindo
  a espera para ouvir a resposta.
- Turnos mais rápidos: o VAD padrão passou de 1s para 0,8s e a pausa extra
  configurável (`utteranceEndDelayMs`) é de 300ms.
- Barge-in durante o streaming: falar enquanto o agente ainda escreve ou já está
  falando interrompe o turno, cancela a fila de fala e retoma a escuta com o
  áudio do início da fala.
- A prévia da transcrição aparece acima do compositor; a pílula de status e
  ações também fica acima do compositor, sem sobrepor o rodapé de indicadores.
- O plugin local do Piper continua com Helena (pt-BR, feminina) como voz padrão,
  Faber como alternativa e seletor entre Piper local e ElevenLabs.

## 1.0.0

- Primeira publicação: modo chamada com botão no cabeçalho, transcrição ao vivo,
  envio automático, resposta em voz alta, barge-in, Piper local/Helena e
  ElevenLabs, seleção de voz na página de Plugins.
