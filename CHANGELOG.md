# Changelog

## 1.2.1 — 2026-12-27

- Corrige a fala repetida no streaming: o cliente agora acompanha apenas o
  passo mais recente do assistente, em vez de percorrer todos os nós após o
  envio, e ignora frases idênticas já enfileiradas na mesma resposta.
- Adiciona testes de regressão para nós duplicados e para o streaming
  incremental da resposta que havia repetido.

## 1.2.0 — 2026-12-27

- Novo motor **Kokoro local**, com as vozes brasileiras `pf_dora` (Dora,
  feminina, padrão), `pm_alex` (Alex) e `pm_santa` (Santa).
- O Host mantém um worker Python persistente para o Kokoro: o modelo é carregado
  uma vez e reutilizado entre frases, com encerramento automático após
  `kokoroIdleMs` sem uso. A primeira frase inclui o carregamento; as seguintes
  ficam bem mais rápidas.
- O padrão `auto` agora prefere Kokoro, depois Piper e, por último, ElevenLabs.
  A escolha manual na página **Plugins → Modo chamada → Voz e privacidade**
  continua tendo prioridade e agora inclui **Kokoro local**.
- Novos scripts `scripts/install-kokoro.ps1`, `scripts/install_kokoro.py` e
  `scripts/download_kokoro_models.py`, com versões fixas e download direto de
  wheels para evitar o resolvedor lento do `pip`.
- Novas mensagens de erro e avisos de privacidade para o Kokoro, além de testes
  de listagem de vozes, síntese local, fallback e ausência do runtime.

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
