window.__ModuleLoader__.load({
  id: '@local/voice-call',
  factory(require) {
    const React = require('react')
    const { useEffect, useRef, useState } = React
    const h = React.createElement

    const API_BASE = '/local/voice-call'
    const STYLE_ID = 'dsh-voice-call-styles'
    const VOICE_STORAGE_KEY = 'dsh.voice-call.voiceId.v2'
    const BACKEND_STORAGE_KEY = 'dsh.voice-call.backend'

    const CSS = `
      .vc-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        height: 30px; padding: 0 9px; border-radius: 8px;
        border: 1px solid var(--dsw-alias-border-l2); background: transparent;
        color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; font-weight: 500;
        line-height: 1; white-space: nowrap; cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease, color 120ms ease, box-shadow 160ms ease;
      }
      .vc-btn:hover:not(:disabled) {
        background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
      }
      .vc-btn[data-active="true"] {
        border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 65%, transparent);
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
      }
      .vc-btn[data-active="true"]:hover:not(:disabled) {
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 16%, transparent);
        color: var(--dsw-alias-state-error-primary);
      }
      .vc-btn[data-phase="listening"] {
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-error-primary) 18%, transparent);
      }
      .vc-btn[data-placement="header"] {
        height: 22px; padding: 0 7px 0 5px; gap: 4px; border-radius: var(--dsw-radius-xs, 6px);
        font-size: 12px; line-height: 22px;
      }
      .vc-btn[data-placement="header"]:hover:not(:disabled):not([data-active="true"]) {
        background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l1);
        color: var(--dsw-alias-label-primary);
      }
      .vc-btn:focus-visible, .vc-action:focus-visible, .vc-settings-select:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px;
      }
      .vc-dock {
        box-sizing: border-box; width: 100%; max-width: 760px; margin: 0 auto 8px;
        display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
        padding: 0; border: 0; background: transparent; color: var(--dsw-alias-label-primary);
        font-size: 12px; line-height: 1.4;
      }
      .vc-live-dock {
        box-sizing: border-box; display: flex; justify-content: flex-end;
        width: 100%; max-width: 760px; margin: 0 auto 8px; padding: 0 4px;
      }
      .vc-live-bubble {
        box-sizing: border-box; width: fit-content; max-width: min(100%, 640px);
        min-width: 48px; padding: 8px 13px 9px;
        border-radius: 18px 18px 6px 18px;
        border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, var(--dsw-alias-border-l1));
        background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, var(--dsw-alias-bg-layer-1));
        color: var(--dsw-alias-label-primary);
        font-size: 13px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere;
        max-height: min(45vh, 360px); overflow-y: auto;
      }
      .vc-live-interim { color: var(--dsw-alias-label-secondary); font-style: italic; }
      .vc-sr-only {
        position: absolute !important; width: 1px !important; height: 1px !important;
        padding: 0 !important; margin: -1px !important; overflow: hidden !important;
        clip: rect(0, 0, 0, 0) !important; white-space: nowrap !important; border: 0 !important;
      }
      .vc-head {
        display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px 8px;
        min-height: 26px; max-width: 100%; padding: 2px 9px 2px 10px;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px;
        background: var(--dsw-alias-bg-layer-1);
      }
      .vc-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); }
      .vc-dock[data-phase="listening"] .vc-dot {
        background: var(--dsw-alias-state-error-primary); animation: vc-pulse 1.25s ease-in-out infinite;
      }
      .vc-dock[data-phase="speaking"] .vc-dot { background: var(--dsw-alias-state-success-primary); }
      .vc-dock[data-phase="thinking"] .vc-dot,
      .vc-dock[data-phase="requesting"] .vc-dot {
        background: var(--dsw-alias-state-warn-primary); animation: vc-pulse 1.1s ease-in-out infinite;
      }
      .vc-dock[data-phase="error"] .vc-dot { background: var(--dsw-alias-state-error-primary); }
      @keyframes vc-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .32; } }
      .vc-state { font-size: 12px; font-weight: 600; }
      .vc-meter { display: inline-flex; align-items: center; gap: 2px; height: 16px; margin-left: 1px; }
      .vc-meter i {
        display: block; width: 2.5px; height: 5px; border-radius: 2px;
        background: var(--dsw-alias-brand-primary); transition: height 80ms linear;
      }
      .vc-inline-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }
      .vc-notice, .vc-error {
        margin: 0; align-self: flex-end; width: fit-content;
        max-width: min(100%, 640px); padding: 6px 10px;
        border-radius: 14px 14px 5px 14px;
        font-size: 12px; line-height: 1.45; color: var(--dsw-alias-label-primary);
      }
      .vc-notice {
        border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2);
      }
      .vc-error {
        border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, transparent);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 11%, transparent);
      }
      .vc-action {
        display: inline-flex; align-items: center; justify-content: center;
        min-height: 24px; padding: 2px 8px; border-radius: 6px;
        border: 1px solid var(--dsw-alias-border-l2); background: transparent;
        color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 1.2; cursor: pointer;
      }
      .vc-action:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }
      .vc-action:disabled { opacity: .45; cursor: not-allowed; }
      .vc-settings {
        display: grid; gap: 9px; margin: 10px 0 14px; padding: 12px 14px;
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
        font-size: 13px; line-height: 1.5;
      }
      .vc-settings-title { margin: 0; font-size: 13px; font-weight: 600; }
      .vc-settings-row { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 10px; }
      .vc-settings-label { font-size: 12px; font-weight: 500; }
      .vc-backend-option { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; cursor: pointer; }
      .vc-backend-option input { margin: 0; accent-color: var(--dsw-alias-brand-primary); }
      .vc-settings-select {
        box-sizing: border-box; min-width: 220px; max-width: 100%; height: 30px; padding: 0 8px;
        border-radius: 7px; border: 1px solid var(--dsw-alias-border-l1);
        background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
        font: inherit; font-size: 12px; cursor: pointer;
      }
      .vc-settings-help, .vc-settings-error { margin: 0; font-size: 12px; line-height: 1.5; }
      .vc-settings-help { color: var(--dsw-alias-label-secondary); }
      .vc-settings-error { color: var(--dsw-alias-state-error-primary); }
      .vc-settings-divider { height: 1px; margin: 2px 0; background: var(--dsw-alias-border-l1); }
      .vc-settings .vc-action { justify-self: start; }
      @media (max-width: 560px) {
        .vc-settings-select { min-width: 0; width: 100%; }
      }
      @media (prefers-reduced-motion: reduce) {
        .vc-dot { animation: none !important; }
      }
    `

    const KNOWN_ERROR_CODES = new Set([
      'missing-key', 'invalid-key', 'quota-exceeded', 'usage-limit', 'rate-limit',
      'service-unavailable', 'service-busy', 'timeout', 'network-error', 'token-failed',
      'invalid-token-response', 'mic-unavailable', 'mic-permission', 'mic-missing',
      'mic-busy', 'mic-failed', 'audio-context-failed', 'websocket-unavailable',
      'connection-timeout', 'connection-failed', 'connection-lost', 'terms', 'audio-error',
      'time-limit', 'service-error', 'draft-not-empty', 'agent-busy', 'submit-failed',
      'draft-changed', 'reply-timeout', 'empty-reply', 'tts-failed', 'audio-play-failed', 'host-unavailable',
      'host-error', 'voices-failed', 'no-voices', 'missing-voice', 'text-too-long',
      'piper-unavailable', 'piper-failed', 'piper-timeout',
      'kokoro-unavailable', 'kokoro-failed', 'kokoro-timeout', 'tts-too-large',
      'invalid-json', 'body-too-large', 'credentials-unavailable',
    ])

    const DICTIONARIES = {
      en: {
        'button.idle': 'Call',
        'button.hangup': 'Hang up',
        'button.titleIdle': 'Start voice call mode',
        'button.titleActive': 'End voice call mode',
        'phase.requesting': 'Preparing the microphone…',
        'phase.listening': 'Listening — speak now',
        'phase.thinking': 'Thinking…',
        'phase.speaking': 'Speaking…',
        'phase.error': 'Call interrupted',
        'hint.requesting': 'Connecting to speech recognition.',
        'hint.listening': 'Speak normally. Your words are sent to the agent when you pause.',
        'hint.thinking': 'Waiting for the agent to finish its reply.',
        'hint.speaking': 'The reply is being read aloud.',
        'action.sendNow': 'Send now',
        'action.interrupt': 'Interrupt speech',
        'action.dismiss': 'Dismiss',
        'voiceLabel': 'Voice',
        'notice.truncated': 'The reply was long; I spoke the beginning and left the rest in the chat.',
        'notice.no-speech': 'I did not hear anything. Keep speaking.',
        'note.approvals': 'Tool approvals still require your action on screen.',
        'note.listening': 'Your speech audio is sent to ElevenLabs Scribe for transcription and can consume account credits.',
        'note.bargeIn': 'During a call the microphone stays active to detect when you start speaking; the agent stops, its turn is cancelled, and you take the next turn. Headphones reduce echo.',
        'note.voiceLocal': 'Reply voice is generated locally by Piper. It does not use cloud TTS or consume ElevenLabs credits.',
        'note.voiceKokoro': 'Reply voice is generated locally by Kokoro. It does not use cloud TTS or consume ElevenLabs credits.',
        'note.voiceCloud': 'Reply text is sent to ElevenLabs TTS and can consume account credits.',
        'settings.title': 'Voice and privacy',
        'settings.voiceLabel': 'Response voice',
        'settings.voiceHelp': 'Choose the voice that reads the agent replies. It is saved for this browser.',
        'settings.backendLocal': 'Voice engine: Piper local — reply text stays on this computer.',
        'settings.backendKokoroDescription': 'Voice engine: Kokoro local — reply text stays on this computer.',
        'settings.backendCloud': 'Voice engine: ElevenLabs (cloud).',
        'settings.backendLabel': 'Voice engine',
        'settings.backendPiper': 'Piper local',
        'settings.backendKokoro': 'Kokoro local',
        'settings.backendElevenlabs': 'ElevenLabs',
        'settings.loading': 'Loading voices…',
        'settings.retry': 'Try again',
        'settings.loadFailed': 'Could not load the voices. Check the ElevenLabs key in the voice dictation options.',
        'settings.keyMissing': 'Configure the ElevenLabs key in the voice dictation options to use voice calls.',
        'error.generic': 'The voice call stopped. Check the chat and try again.',
        'error.missing-key': 'Configure the ElevenLabs key in the voice dictation options first.',
        'error.invalid-key': 'ElevenLabs rejected the saved key.',
        'error.quota-exceeded': 'ElevenLabs reports insufficient credits or quota.',
        'error.usage-limit': 'The ElevenLabs speech limit was reached.',
        'error.rate-limit': 'Too many requests in a short time. Wait a moment and try again.',
        'error.service-unavailable': 'The speech service is unavailable right now.',
        'error.service-busy': 'The speech service is busy. Try again shortly.',
        'error.timeout': 'The speech service took too long to answer.',
        'error.network-error': 'Could not reach ElevenLabs. Check your internet connection.',
        'error.token-failed': 'Could not start the speech recognition session.',
        'error.invalid-token-response': 'The speech service returned an invalid session token.',
        'error.mic-unavailable': 'This environment does not provide microphone access.',
        'error.mic-permission': 'Microphone permission was denied. Allow access and try again.',
        'error.mic-missing': 'No microphone was found.',
        'error.mic-busy': 'The microphone is in use by another app.',
        'error.mic-failed': 'Could not access the microphone.',
        'error.audio-context-failed': 'Could not process the microphone audio.',
        'error.websocket-unavailable': 'This environment cannot open a real-time connection.',
        'error.connection-timeout': 'Connecting to speech recognition took too long.',
        'error.connection-failed': 'Could not connect to speech recognition.',
        'error.connection-lost': 'The speech recognition connection was interrupted.',
        'error.terms': 'Accept the ElevenLabs terms on their website to use speech recognition.',
        'error.audio-error': 'The speech service rejected an audio chunk.',
        'error.time-limit': 'The speech recognition time limit was reached.',
        'error.service-error': 'The speech recognition service reported an error.',
        'error.draft-not-empty': 'Send or clear the draft before starting a voice call.',
        'error.draft-changed': 'You typed in the draft during the call. The speech was not sent; the draft was preserved. Send or clear it, then call again.',
        'error.agent-busy': 'Wait for the agent to finish before starting a voice call.',
        'error.submit-failed': 'Could not send the transcribed message to the agent.',
        'error.reply-timeout': 'The agent did not finish its reply in time.',
        'error.empty-reply': 'The agent reply had no text to speak.',
        'error.tts-failed': 'Could not generate the agent voice.',
        'error.audio-play-failed': 'Could not play the agent voice.',
        'error.host-unavailable': 'The voice call service is unavailable. Re-enable the plugin and reload the page.',
        'error.host-error': 'The voice call service returned an unexpected response.',
        'error.voices-failed': 'Could not load the ElevenLabs voices.',
        'error.no-voices': 'The ElevenLabs account has no voices available.',
        'error.missing-voice': 'Choose a voice before speaking.',
        'error.text-too-long': 'The reply is too long to speak in one request.',
        'error.piper-unavailable': 'Local Piper is unavailable. Check its installation and voice model.',
        'error.piper-failed': 'Piper could not generate the voice.',
        'error.piper-timeout': 'Piper took too long to generate the voice.',
        'error.kokoro-unavailable': 'Local Kokoro is unavailable. Check its installation and model files.',
        'error.kokoro-failed': 'Kokoro could not generate the voice.',
        'error.kokoro-timeout': 'Kokoro took too long to generate the voice.',
        'error.tts-too-large': 'The generated voice audio was too large.',
        'error.invalid-json': 'The voice call request was not valid.',
        'error.body-too-large': 'The voice call request was too large.',
        'error.credentials-unavailable': 'The Harness credential store is unavailable.',
      },
      pt: {
        'button.idle': 'Ligar',
        'button.hangup': 'Desligar',
        'button.titleIdle': 'Ligar modo chamada por voz',
        'button.titleActive': 'Desligar modo chamada por voz',
        'phase.requesting': 'Preparando o microfone…',
        'phase.listening': 'Ouvindo — fale agora',
        'phase.thinking': 'Pensando…',
        'phase.speaking': 'Falando…',
        'phase.error': 'Chamada interrompida',
        'hint.requesting': 'Conectando ao reconhecimento de voz.',
        'hint.listening': 'Fale normalmente. Sua fala será enviada ao agente quando você pausar.',
        'hint.thinking': 'Aguardando o agente terminar a resposta.',
        'hint.speaking': 'A resposta está sendo falada em voz alta.',
        'action.sendNow': 'Enviar agora',
        'action.interrupt': 'Interromper fala',
        'action.dismiss': 'Fechar',
        'voiceLabel': 'Voz',
        'notice.truncated': 'A resposta era longa; falei o começo e deixei o restante no chat.',
        'notice.no-speech': 'Não ouvi nada. Continue falando.',
        'note.approvals': 'Aprovações de ferramentas continuam exigindo sua ação na tela.',
        'note.listening': 'O áudio da sua fala é enviado ao ElevenLabs Scribe para transcrição e pode consumir créditos da conta.',
        'note.bargeIn': 'Durante a chamada o microfone fica ativo para detectar quando você começa a falar; o agente para, o turno é cancelado e você retoma a vez. Use fones para reduzir eco.',
        'note.voiceLocal': 'A voz da resposta é gerada localmente pelo Piper. Ela não usa TTS na nuvem nem consome créditos da ElevenLabs.',
        'note.voiceKokoro': 'A voz da resposta é gerada localmente pelo Kokoro. Ela não usa TTS na nuvem nem consome créditos da ElevenLabs.',
        'note.voiceCloud': 'O texto da resposta é enviado ao TTS da ElevenLabs e pode consumir créditos da conta.',
        'settings.title': 'Voz e privacidade',
        'settings.voiceLabel': 'Voz da resposta',
        'settings.voiceHelp': 'Escolha a voz que lê as respostas do agente. Ela fica salva neste navegador.',
        'settings.backendLocal': 'Motor de voz: Piper local — o texto das respostas não sai deste computador.',
        'settings.backendKokoroDescription': 'Motor de voz: Kokoro local — o texto das respostas não sai deste computador.',
        'settings.backendCloud': 'Motor de voz: ElevenLabs (nuvem).',
        'settings.backendLabel': 'Motor de voz',
        'settings.backendPiper': 'Piper local',
        'settings.backendKokoro': 'Kokoro local',
        'settings.backendElevenlabs': 'ElevenLabs',
        'settings.loading': 'Carregando vozes…',
        'settings.retry': 'Tentar novamente',
        'settings.loadFailed': 'Não foi possível carregar as vozes. Verifique a chave da ElevenLabs nas opções do ditado por voz.',
        'settings.keyMissing': 'Configure a chave da ElevenLabs nas opções do ditado por voz para usar o modo chamada.',
        'error.generic': 'A chamada de voz parou. Veja o chat e tente novamente.',
        'error.missing-key': 'Configure a chave da ElevenLabs nas opções do ditado por voz primeiro.',
        'error.invalid-key': 'A ElevenLabs recusou a chave salva.',
        'error.quota-exceeded': 'A ElevenLabs informa créditos ou cota insuficientes.',
        'error.usage-limit': 'O limite de fala da ElevenLabs foi atingido.',
        'error.rate-limit': 'Muitas solicitações em pouco tempo. Aguarde um instante e tente de novo.',
        'error.service-unavailable': 'O serviço de fala está indisponível no momento.',
        'error.service-busy': 'O serviço de fala está ocupado. Tente novamente em instantes.',
        'error.timeout': 'O serviço de fala demorou demais para responder.',
        'error.network-error': 'Não foi possível alcançar a ElevenLabs. Verifique a internet.',
        'error.token-failed': 'Não foi possível iniciar a sessão de reconhecimento de voz.',
        'error.invalid-token-response': 'O serviço de fala retornou um token inválido.',
        'error.mic-unavailable': 'Este ambiente não oferece acesso ao microfone.',
        'error.mic-permission': 'A permissão de microfone foi negada. Permita o acesso e tente de novo.',
        'error.mic-missing': 'Nenhum microfone foi encontrado.',
        'error.mic-busy': 'O microfone está em uso por outro aplicativo.',
        'error.mic-failed': 'Não foi possível acessar o microfone.',
        'error.audio-context-failed': 'Não foi possível processar o áudio do microfone.',
        'error.websocket-unavailable': 'Este ambiente não consegue abrir uma conexão em tempo real.',
        'error.connection-timeout': 'A conexão com o reconhecimento de voz demorou demais.',
        'error.connection-failed': 'Não foi possível conectar ao reconhecimento de voz.',
        'error.connection-lost': 'A conexão com o reconhecimento de voz foi interrompida.',
        'error.terms': 'Aceite os termos da ElevenLabs no site deles para usar o reconhecimento de voz.',
        'error.audio-error': 'O serviço de fala recusou um trecho do áudio.',
        'error.time-limit': 'O limite de duração do reconhecimento de voz foi atingido.',
        'error.service-error': 'O serviço de reconhecimento de voz relatou um erro.',
        'error.draft-not-empty': 'Envie ou limpe o texto do rascunho antes de ligar o modo chamada.',
        'error.draft-changed': 'Você digitou no rascunho durante a chamada. A fala não foi enviada e o rascunho foi preservado. Envie ou limpe o texto e ligue novamente.',
        'error.agent-busy': 'Aguarde o agente terminar antes de ligar o modo chamada.',
        'error.submit-failed': 'Não foi possível enviar a mensagem transcrita ao agente.',
        'error.reply-timeout': 'O agente não terminou a resposta a tempo.',
        'error.empty-reply': 'A resposta do agente não tinha texto para falar.',
        'error.tts-failed': 'Não foi possível gerar a voz do agente.',
        'error.audio-play-failed': 'Não foi possível reproduzir a voz do agente.',
        'error.host-unavailable': 'O serviço de chamada não está disponível. Reative o plugin e recarregue a página.',
        'error.host-error': 'O serviço de chamada respondeu de forma inesperada.',
        'error.voices-failed': 'Não foi possível carregar as vozes da ElevenLabs.',
        'error.no-voices': 'A conta da ElevenLabs não tem vozes disponíveis.',
        'error.missing-voice': 'Escolha uma voz antes de falar.',
        'error.text-too-long': 'A resposta é longa demais para falar em uma única solicitação.',
        'error.piper-unavailable': 'O Piper local não está disponível. Verifique a instalação e o modelo de voz.',
        'error.piper-failed': 'O Piper não conseguiu gerar a voz.',
        'error.piper-timeout': 'O Piper demorou demais para gerar a voz.',
        'error.kokoro-unavailable': 'O Kokoro local não está disponível. Verifique a instalação e os arquivos do modelo.',
        'error.kokoro-failed': 'O Kokoro não conseguiu gerar a voz.',
        'error.kokoro-timeout': 'O Kokoro demorou demais para gerar a voz.',
        'error.tts-too-large': 'O áudio de voz gerado ficou grande demais.',
        'error.invalid-json': 'A solicitação de chamada não era válida.',
        'error.body-too-large': 'A solicitação de chamada era grande demais.',
        'error.credentials-unavailable': 'O cofre de credenciais do Harness não está disponível.',
      },
    }

    const SERVER_ERROR_CODES = {
      auth_error: 'invalid-key',
      quota_exceeded: 'usage-limit',
      rate_limited: 'rate-limit',
      commit_throttled: 'rate-limit',
      unaccepted_terms: 'terms',
      transcriber_error: 'service-unavailable',
      queue_overflow: 'service-busy',
      resource_exhausted: 'service-busy',
      session_time_limit_exceeded: 'time-limit',
      input_error: 'audio-error',
      invalid_request: 'service-error',
      chunk_size_exceeded: 'audio-error',
      error: 'service-error',
    }

    function codedError(code) {
      return Object.assign(new Error(code), { code })
    }

    function errorCodeOf(error, fallback) {
      if (error && typeof error.code === 'string') return error.code
      if (error && typeof error.message === 'string' && KNOWN_ERROR_CODES.has(error.message)) return error.message
      return fallback
    }

    function errorText(t, code) {
      return t(KNOWN_ERROR_CODES.has(code) ? `error.${code}` : 'error.generic')
    }

    async function apiJson(path, options = {}) {
      let response
      try {
        response = await fetch(API_BASE + path, {
          method: options.method || 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: options.body ? { 'content-type': 'application/json' } : undefined,
          body: options.body ? JSON.stringify(options.body) : undefined,
        })
      } catch {
        throw codedError('host-unavailable')
      }
      let data = null
      try { data = await response.json() } catch { /* non-JSON means the Host route did not answer */ }
      if (!response.ok || !data || data.ok === false) {
        const code = data && data.error && typeof data.error.code === 'string'
          ? data.error.code
          : (response.status === 404 ? 'host-unavailable' : 'host-error')
        throw codedError(code)
      }
      return data
    }

    function readSavedVoiceId() {
      try { return window.localStorage.getItem(VOICE_STORAGE_KEY) || '' } catch { return '' }
    }

    function saveVoiceId(id) {
      try {
        if (id) window.localStorage.setItem(VOICE_STORAGE_KEY, id)
        else window.localStorage.removeItem(VOICE_STORAGE_KEY)
      } catch { /* storage is optional */ }
    }

    function readSavedBackend() {
      try {
        const value = window.localStorage.getItem(BACKEND_STORAGE_KEY)
        return value === 'piper' || value === 'kokoro' || value === 'elevenlabs' ? value : ''
      } catch { return '' }
    }

    function saveBackend(value) {
      try {
        if (value === 'piper' || value === 'kokoro' || value === 'elevenlabs') {
          window.localStorage.setItem(BACKEND_STORAGE_KEY, value)
        } else {
          window.localStorage.removeItem(BACKEND_STORAGE_KEY)
        }
      } catch { /* storage is optional */ }
    }

    const runtime = (() => {
      const listeners = new Set()
      let state = {
        sessionId: null,
        phase: 'idle',
        error: null,
        transcript: '',
        interim: '',
        reply: '',
        level: 0,
        notice: null,
        voices: [],
        voiceId: readSavedVoiceId(),
        maxSpeakChars: 1800,
        ttsBackend: '',
        backendChoice: readSavedBackend(),
      }
      function emit() {
        for (const listener of [...listeners]) {
          try { listener() } catch { /* one listener must not block the rest */ }
        }
      }
      return {
        controller: null,
        getState() { return state },
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        set(patch) {
          state = { ...state, ...patch }
          emit()
        },
        clear(patch = {}) {
          state = {
            ...state,
            sessionId: null,
            phase: 'idle',
            error: null,
            transcript: '',
            interim: '',
            reply: '',
            level: 0,
            notice: null,
            ...patch,
          }
          emit()
        },
      }
    })()

    function useRuntime() {
      const [value, setValue] = useState(() => runtime.getState())
      useEffect(() => {
        setValue(runtime.getState())
        return runtime.subscribe(() => setValue(runtime.getState()))
      }, [])
      return value
    }

    function resampleBlock(input, inputRate, outputRate, carry, position) {
      const step = inputRate / outputRate
      const combined = new Float32Array(carry.length + input.length)
      combined.set(carry)
      combined.set(input, carry.length)
      const out = []
      let next = position
      while (Math.floor(next) + 1 < combined.length) {
        const lower = Math.floor(next)
        const fraction = next - lower
        out.push(combined[lower] * (1 - fraction) + combined[lower + 1] * fraction)
        next += step
      }
      const keepFrom = Math.min(Math.floor(next), Math.max(0, combined.length - 1))
      return {
        samples: Float32Array.from(out),
        carry: combined.slice(keepFrom),
        position: next - keepFrom,
      }
    }

    function pcm16Base64(samples) {
      if (!samples || samples.length === 0) return ''
      const buffer = new ArrayBuffer(samples.length * 2)
      const view = new DataView(buffer)
      for (let index = 0; index < samples.length; index += 1) {
        let value = samples[index]
        if (!Number.isFinite(value)) value = 0
        value = Math.max(-1, Math.min(1, value))
        view.setInt16(index * 2, value < 0 ? Math.round(value * 32768) : Math.round(value * 32767), true)
      }
      const bytes = new Uint8Array(buffer)
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 0x8000))
      }
      return btoa(binary)
    }

    /** Capture mono PCM in 100 ms frames for the realtime recognizer. */
    function createCapture(stream, config, onFrame, onLevel) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext
      if (!AudioCtor) throw codedError('audio-context-failed')
      let context
      try {
        context = new AudioCtor({ sampleRate: config.sampleRate || 16000 })
      } catch {
        try { context = new AudioCtor() } catch { throw codedError('audio-context-failed') }
      }
      let source
      let processor
      let sink
      try {
        source = context.createMediaStreamSource(stream)
        processor = context.createScriptProcessor(2048, 1, 1)
        sink = context.createGain()
        sink.gain.value = 0
        source.connect(processor)
        processor.connect(sink)
        sink.connect(context.destination)
      } catch {
        try { context.close?.().catch?.(() => {}) } catch { /* already closed */ }
        throw codedError('audio-context-failed')
      }
      try {
        const resuming = context.resume?.()
        if (resuming && typeof resuming.catch === 'function') resuming.catch(() => {})
      } catch { /* resume errors surface as silence */ }

      const outputRate = config.sampleRate || 16000
      const frameLength = Math.round(outputRate * 0.1)
      let frame = new Float32Array(frameLength)
      let offset = 0
      let carry = new Float32Array(0)
      let position = 0
      let stopped = false

      function push(samples) {
        let index = 0
        while (index < samples.length) {
          const take = Math.min(frameLength - offset, samples.length - index)
          frame.set(samples.subarray(index, index + take), offset)
          offset += take
          index += take
          if (offset === frameLength) {
            const finished = frame
            frame = new Float32Array(frameLength)
            offset = 0
            onFrame(finished)
          }
        }
      }

      processor.onaudioprocess = (event) => {
        if (stopped) return
        const input = event.inputBuffer.getChannelData(0)
        let energy = 0
        for (let index = 0; index < input.length; index += 1) energy += input[index] * input[index]
        onLevel(Math.sqrt(energy / Math.max(1, input.length)))
        try {
          const result = resampleBlock(input, context.sampleRate || outputRate, outputRate, carry, position)
          carry = result.carry
          position = result.position
          if (result.samples.length > 0) push(result.samples)
        } catch { /* a bad block must not kill the capture */ }
      }

      return {
        stop() {
          if (stopped) return
          stopped = true
          processor.onaudioprocess = null
          try { source.disconnect() } catch { /* disconnected already */ }
          try { processor.disconnect() } catch { /* disconnected already */ }
          try { sink.disconnect() } catch { /* disconnected already */ }
          try { const closing = context.close?.(); if (closing && closing.catch) closing.catch(() => {}) } catch { /* already closed */ }
        },
      }
    }

    function realtimeUrl(config, token) {
      const url = new URL(config.realtimeUrl)
      url.searchParams.set('model_id', config.modelId)
      url.searchParams.set('audio_format', config.audioFormat || 'pcm_16000')
      url.searchParams.set('token', token)
      url.searchParams.set('commit_strategy', config.commitStrategy || 'vad')
      if (typeof config.vadSilenceThresholdSecs === 'number') {
        url.searchParams.set('vad_silence_threshold_secs', String(config.vadSilenceThresholdSecs))
      }
      if (config.language && config.language !== 'auto') url.searchParams.set('language_code', config.language)
      return url.toString()
    }

    function wsSend(session, base64, commit) {
      if (!session.ws || session.ws.readyState !== 1) return false
      try {
        session.ws.send(JSON.stringify({
          message_type: 'input_audio_chunk',
          audio_base_64: base64,
          commit: Boolean(commit),
          sample_rate: 16000,
        }))
        return true
      } catch {
        return false
      }
    }

    function textFromBlocks(blocks) {
      if (!Array.isArray(blocks)) return ''
      return blocks
        .filter((block) => block && block.kind === 'text' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('\n')
        .trim()
    }

    function assistantSeq(node) {
      if (typeof node?.anchorSeq === 'number') return node.anchorSeq
      if (typeof node?.data?.seq === 'number') return node.data.seq
      return 0
    }

    function assistantNodes(chat) {
      const found = []
      if (!chat || !chat.nodes || typeof chat.nodes.values !== 'function') return found
      for (const node of chat.nodes.values()) {
        const data = node && node.data
        if (!data || typeof data !== 'object' || !Array.isArray(data.blocks)) continue
        if (typeof data.status !== 'string') continue
        found.push({
          seq: assistantSeq(node),
          status: data.status,
          text: textFromBlocks(data.blocks),
        })
      }
      return found
    }

    function latestAssistantSeq(chat) {
      let latest = 0
      for (const node of assistantNodes(chat)) {
        if (node.seq > latest) latest = node.seq
      }
      return latest
    }

    function latestReplyAfter(chat, baseline) {
      let best = null
      for (const node of assistantNodes(chat)) {
        if (node.seq <= baseline || node.status === 'running' || !node.text) continue
        if (!best || node.seq > best.seq) best = node
      }
      return best
    }

    function toSpeechText(markdown) {
      return String(markdown)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
        .replace(/[*_~|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    }

    /**
     * Take complete speakable sentences from a growing assistant message.
     * Code fences are skipped and an unfinished sentence waits for more text.
     */
    function takeSpeakableChunks(raw, cursor, final) {
      const source = typeof raw === 'string' ? raw : ''
      const chunks = []
      let index = Math.max(0, Math.min(Number(cursor) || 0, source.length))
      const length = source.length
      while (index < length) {
        while (index < length && /\s/.test(source[index])) index += 1
        if (index >= length) break
        if (source.startsWith('```', index)) {
          const close = source.indexOf('```', index + 3)
          if (close === -1) {
            if (final) index = length
            break
          }
          index = close + 3
          continue
        }
        let scan = index
        let inlineCode = false
        let boundary = -1
        while (scan < length) {
          if (source.startsWith('```', scan)) {
            boundary = scan
            break
          }
          const character = source[scan]
          if (character === '`') {
            inlineCode = !inlineCode
            scan += 1
            continue
          }
          if (!inlineCode && character === '\n') {
            boundary = scan + 1
            break
          }
          if (!inlineCode && (character === '.' || character === '!' || character === '?' || character === '…')) {
            const next = source[scan + 1]
            if (next === undefined) {
              if (final) {
                boundary = scan + 1
                break
              }
              scan += 1
              continue
            }
            if (/\s/.test(next)) {
              const candidate = source.slice(index, scan).trim()
              if (!(character === '.' && /^\d+$/.test(candidate))) {
                boundary = scan + 1
                break
              }
            }
          }
          scan += 1
        }
        if (boundary === -1) {
          if (!final) break
          boundary = length
        }
        if (boundary <= index) {
          index = boundary + 1
          continue
        }
        const speech = toSpeechText(source.slice(index, boundary))
        if (speech) chunks.push(speech)
        index = boundary
      }
      return { chunks, cursor: index }
    }

    function microphoneErrorCode(error) {
      if (error && error.name === 'NotAllowedError') return 'mic-permission'
      if (error && (error.name === 'NotFoundError' || error.name === 'OverconstrainedError')) return 'mic-missing'
      if (error && error.name === 'NotReadableError') return 'mic-busy'
      return 'mic-failed'
    }

    function createController(targetRuntime, { sessionId, live }) {
      let disposed = false
      let active = false
      let runId = 0
      let session = null
      let audio = null
      let audioUrl = null
      let replyBaseline = 0
      let replyTimer = null
      let submitTimer = null
      let emptyReplyTimer = null
      let sawRunning = false
      let speakId = 0
      let ttsAbort = null
      let awaitingReply = false
      let replyFinished = false
      let speechNodeSeq = null
      let speechCursor = 0
      let speechRaw = ''
      let speechQueue = []
      let speechWorkerActive = false
      let speechHasEnqueued = false
      let speechCharsEnqueued = 0
      let spokenChunks = new Set()
      let playbackResolve = null
      let capture = null
      let micStream = null
      let pendingFrames = []
      let recentFrames = []
      let bargeAboveSince = null
      let bargeTriggered = false
      let monitorArmedAt = 0
      let bargeThreshold = 0.035
      let bargeHoldMs = 180
      let utteranceEndDelayMs = 300

      const set = (patch) => targetRuntime.set(patch)

      function stopAudio() {
        speakId += 1
        if (ttsAbort) {
          try { ttsAbort.abort() } catch { /* already aborted */ }
          ttsAbort = null
        }
        if (playbackResolve) {
          const resolve = playbackResolve
          playbackResolve = null
          resolve(false)
        }
        if (audio) {
          audio.onended = null
          audio.onerror = null
          try { audio.pause() } catch { /* already stopped */ }
          audio = null
        }
        if (audioUrl) {
          try { URL.revokeObjectURL(audioUrl) } catch { /* already revoked */ }
          audioUrl = null
        }
        speechQueue = []
        speechWorkerActive = false
      }

      function resetReplyTracking() {
        awaitingReply = false
        replyFinished = false
        speechNodeSeq = null
        speechCursor = 0
        speechRaw = ''
        speechQueue = []
        speechWorkerActive = false
        speechHasEnqueued = false
        speechCharsEnqueued = 0
        spokenChunks = new Set()
        playbackResolve = null
      }

      function closeCapture() {
        if (capture) {
          try { capture.stop() } catch { /* already stopped */ }
          capture = null
        }
        if (micStream) {
          try { micStream.getTracks().forEach((track) => track.stop()) } catch { /* already stopped */ }
          micStream = null
        }
        pendingFrames = []
        recentFrames = []
        bargeAboveSince = null
        bargeTriggered = false
      }

      function closeSession(current) {
        if (!current) return
        if (current.utteranceTimer) {
          clearTimeout(current.utteranceTimer)
          current.utteranceTimer = null
        }
        if (current.openTimer) {
          clearTimeout(current.openTimer)
          current.openTimer = null
        }
        if (current.ws) {
          try {
            current.ws.onopen = null
            current.ws.onmessage = null
            current.ws.onerror = null
            current.ws.onclose = null
          } catch { /* detached already */ }
          try { current.ws.close() } catch { /* already closing */ }
          current.ws = null
        }
        current.queue.length = 0
        if (session === current) session = null
      }

      function clearResources() {
        if (replyTimer) {
          clearTimeout(replyTimer)
          replyTimer = null
        }
        if (submitTimer) {
          clearTimeout(submitTimer)
          submitTimer = null
        }
        if (emptyReplyTimer) {
          clearTimeout(emptyReplyTimer)
          emptyReplyTimer = null
        }
        if (session) closeSession(session)
        closeCapture()
        stopAudio()
        resetReplyTracking()
      }

      function fail(code) {
        if (disposed) return
        active = false
        runId += 1
        clearResources()
        targetRuntime.clear({ sessionId, phase: 'error', error: code })
      }

      function hangup() {
        if (disposed) return
        active = false
        runId += 1
        clearResources()
        targetRuntime.clear({ sessionId: null })
      }

      function dispose() {
        if (disposed) return
        disposed = true
        active = false
        runId += 1
        clearResources()
        targetRuntime.clear({ sessionId: null })
      }

      async function refreshVoices(id) {
        try {
          const choice = targetRuntime.getState().backendChoice
          const suffix = choice ? `?backend=${encodeURIComponent(choice)}` : ''
          const data = await apiJson('/voices' + suffix)
          if (!active || disposed || id !== runId) return
          const voices = Array.isArray(data.voices) ? data.voices : []
          let voiceId = targetRuntime.getState().voiceId
          if (!voices.some((voice) => voice.id === voiceId)) {
            voiceId = data.defaultVoiceId || voices[0]?.id || ''
            saveVoiceId(voiceId)
          }
          set({ voices, voiceId, ttsBackend: data.backend || '' })
        } catch { /* the first speech request still has a Host default */ }
      }

      function scheduleUtteranceEnd(current) {
        if (current.utteranceTimer) clearTimeout(current.utteranceTimer)
        current.utteranceTimer = setTimeout(() => {
          current.utteranceTimer = null
          if (active && !disposed && session === current && !current.finishing) {
            finishUtterance(current, false)
          }
        }, utteranceEndDelayMs)
      }

      function onServerMessage(current, event) {
        if (!active || disposed || session !== current || typeof event.data !== 'string') return
        let message
        try { message = JSON.parse(event.data) } catch { return }
        if (!message || typeof message !== 'object') return
        const type = message.message_type

        if (type === 'session_started') {
          if (current.openTimer) {
            clearTimeout(current.openTimer)
            current.openTimer = null
          }
          current.ready = true
          set({ phase: 'listening', error: null })
          for (const queued of current.queue) {
            if (!wsSend(current, queued, false)) {
              fail('connection-lost')
              return
            }
          }
          current.queue.length = 0
          return
        }

        if (type === 'partial_transcript') {
          if (current.finishing) return
          if (current.utteranceTimer) {
            clearTimeout(current.utteranceTimer)
            current.utteranceTimer = null
          }
          const text = typeof message.text === 'string' ? message.text : ''
          set({ interim: text })
          return
        }

        if (type === 'committed_transcript' || type === 'committed_transcript_with_timestamps'
          || type === 'redacted_transcript' || type === 'edited_transcript') {
          const raw = type === 'redacted_transcript' ? message.redacted_text
            : type === 'edited_transcript' ? message.edited_text
              : message.text
          const segment = typeof raw === 'string' ? raw.trim() : ''
          if (segment) {
            current.finalText = current.finalText ? current.finalText + ' ' + segment : segment
            set({ transcript: current.finalText, interim: '' })
          } else {
            set({ interim: '' })
          }
          scheduleUtteranceEnd(current)
          return
        }

        if (typeof type === 'string' && Object.prototype.hasOwnProperty.call(SERVER_ERROR_CODES, type)) {
          fail(SERVER_ERROR_CODES[type])
        }
      }

      async function ensureCapture(id, config) {
        if (capture && micStream) return
        const mediaDevices = navigator.mediaDevices
        if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') throw codedError('mic-unavailable')

        let stream
        try {
          stream = await mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
            video: false,
          })
        } catch (error) {
          throw codedError(microphoneErrorCode(error))
        }
        if (!active || disposed || id !== runId) {
          try { stream.getTracks().forEach((track) => track.stop()) } catch { /* already stopped */ }
          return
        }
        micStream = stream
        try {
          capture = createCapture(stream, config, handleCaptureFrame, handleCaptureLevel)
        } catch (error) {
          try { stream.getTracks().forEach((track) => track.stop()) } catch { /* already stopped */ }
          micStream = null
          throw error
        }
      }

      function handleCaptureFrame(frame) {
        if (!active || disposed) return
        const encoded = pcm16Base64(frame)
        recentFrames.push({ b64: encoded, at: Date.now() })
        if (recentFrames.length > 50) recentFrames.shift()
        if (session && !session.finishing) {
          if (session.ready) {
            if (!wsSend(session, encoded, false)) fail('connection-lost')
          } else {
            session.queue.push(encoded)
            if (session.queue.length > 400) fail('connection-timeout')
          }
        } else if (!session && targetRuntime.getState().phase === 'requesting') {
          pendingFrames.push(encoded)
          if (pendingFrames.length > 400) pendingFrames.shift()
        }
      }

      function cancelActiveTurn() {
        if (!live.current.running) return
        try {
          const result = targetRuntime.cancelTurn?.(sessionId)
          if (result && typeof result.catch === 'function') result.catch(() => {})
        } catch { /* the user can still use Stop in the chat */ }
      }

      function triggerBargeIn() {
        if (!active || disposed || bargeTriggered) return
        const phase = targetRuntime.getState().phase
        if (phase !== 'thinking' && phase !== 'speaking') return
        bargeTriggered = true
        const id = runId
        const onset = bargeAboveSince || Date.now()
        const preRoll = recentFrames
          .filter((frame) => frame.at >= onset - 120)
          .map((frame) => frame.b64)
          .slice(-30)
        stopAudio()
        resetReplyTracking()
        cancelActiveTurn()
        set({ reply: '', notice: null, interim: '', transcript: '' })
        void openListening(id, preRoll)
      }

      function handleCaptureLevel(level) {
        if (!active || disposed) return
        const normalized = Math.min(1, Math.max(0, level * 8))
        const rounded = Math.round(normalized * 20) / 20
        if (Math.abs(rounded - targetRuntime.getState().level) >= 0.05) set({ level: rounded })
        const phase = targetRuntime.getState().phase
        if ((phase === 'speaking' || phase === 'thinking') && Date.now() >= monitorArmedAt && !bargeTriggered) {
          if (level >= bargeThreshold) {
            if (bargeAboveSince === null) bargeAboveSince = Date.now()
            if (Date.now() - bargeAboveSince >= bargeHoldMs) triggerBargeIn()
          } else {
            bargeAboveSince = null
          }
        } else if (phase !== 'speaking' && phase !== 'thinking') {
          bargeAboveSince = null
        }
      }

      async function openSocket(id, config, token) {
        if (!active || disposed || id !== runId) return
        if (typeof window.WebSocket === 'undefined') throw codedError('websocket-unavailable')
        let ws
        try {
          ws = new window.WebSocket(realtimeUrl(config, token))
        } catch {
          throw codedError('connection-failed')
        }

        const current = {
          ws,
          ready: false,
          queue: pendingFrames.splice(0),
          finalText: '',
          finishing: false,
          utteranceTimer: null,
          openTimer: null,
        }
        session = current
        ws.onopen = () => {}
        ws.onmessage = (event) => { onServerMessage(current, event) }
        ws.onerror = () => {}
        ws.onclose = () => {
          if (session !== current || current.finishing || disposed || !active) return
          fail(current.ready ? 'connection-lost' : 'connection-failed')
        }
        current.openTimer = setTimeout(() => {
          if (session === current && !current.ready) fail('connection-timeout')
        }, 12000)
      }

      async function openListening(id, preRollFrames = []) {
        try {
          if (active && !disposed && typeof live.current.draft === 'string' && live.current.draft.trim() !== '') {
            fail('draft-changed')
            return
          }
          set({ phase: 'requesting', transcript: '', interim: '', reply: '', notice: null, level: 0 })
          pendingFrames = Array.isArray(preRollFrames) ? preRollFrames.slice(-40) : []
          recentFrames = []
          bargeAboveSince = null
          bargeTriggered = false
          const [configData, tokenData] = await Promise.all([
            apiJson('/config'),
            apiJson('/token', { method: 'POST' }),
          ])
          if (!active || disposed || id !== runId) return
          const config = configData.config
          set({ maxSpeakChars: Number(config.maxSpeakChars) || 1800 })
          bargeThreshold = Number(config.bargeInThreshold) || 0.035
          bargeHoldMs = Number(config.bargeInHoldMs) || 180
          utteranceEndDelayMs = Number(config.utteranceEndDelayMs) || 300
          if (targetRuntime.getState().voices.length === 0) void refreshVoices(id)
          await ensureCapture(id, config)
          await openSocket(id, config, tokenData.token)
        } catch (error) {
          if (active && !disposed && id === runId) fail(errorCodeOf(error, 'host-unavailable'))
        }
      }

      function startCall() {
        if (disposed || active) return
        const current = live.current
        if (typeof current.inputActions?.setDraft !== 'function' || typeof current.inputActions?.submit !== 'function') {
          fail('host-unavailable')
          return
        }
        if (typeof current.draft === 'string' && current.draft.trim() !== '') {
          set({ sessionId, phase: 'error', error: 'draft-not-empty', transcript: '', interim: '', reply: '', notice: null, level: 0 })
          return
        }
        if (current.running) {
          set({ sessionId, phase: 'error', error: 'agent-busy', transcript: '', interim: '', reply: '', notice: null, level: 0 })
          return
        }
        active = true
        const id = ++runId
        set({ sessionId, phase: 'requesting', error: null, transcript: '', interim: '', reply: '', notice: null, level: 0 })
        void openListening(id)
      }

      function finishUtterance(current, manual) {
        if (!active || disposed || session !== current || current.finishing) return
        const combined = [current.finalText.trim(), (targetRuntime.getState().interim || '').trim()]
          .filter(Boolean)
          .join(' ')
          .trim()
        if (!combined) {
          if (manual) set({ notice: 'no-speech' })
          return
        }
        if (typeof live.current.draft === 'string' && live.current.draft.trim() !== '') {
          fail('draft-changed')
          return
        }
        current.finishing = true
        closeSession(current)
        set({ phase: 'thinking', transcript: combined, interim: '', reply: '', notice: null, level: 0 })
        pendingFrames = []
        recentFrames = []
        bargeAboveSince = null
        bargeTriggered = false
        monitorArmedAt = Date.now() + 450
        submitTranscript(combined)
      }

      function submitTranscript(text) {
        replyBaseline = latestAssistantSeq(live.current.chat)
        resetReplyTracking()
        awaitingReply = true
        sawRunning = false
        if (emptyReplyTimer) {
          clearTimeout(emptyReplyTimer)
          emptyReplyTimer = null
        }
        try {
          live.current.inputActions.setDraft(text)
        } catch {
          fail('submit-failed')
          return
        }
        submitTimer = setTimeout(() => {
          submitTimer = null
          if (!active || disposed) return
          try {
            live.current.inputActions.submit()
          } catch {
            fail('submit-failed')
            return
          }
          replyTimer = setTimeout(() => {
            replyTimer = null
            if (active && !disposed && targetRuntime.getState().phase === 'thinking') fail('reply-timeout')
          }, 180000)
        }, 30)
      }

      function sync() {
        if (!active || disposed || !awaitingReply) return
        const current = live.current
        const running = Boolean(current.running)
        if (running) {
          sawRunning = true
          if (emptyReplyTimer) {
            clearTimeout(emptyReplyTimer)
            emptyReplyTimer = null
          }
        }
        const nodes = assistantNodes(current.chat)
          .filter((node) => node.seq > replyBaseline && node.text)
          .sort((left, right) => left.seq - right.seq)
        // Follow only the newest assistant step. Older steps may be tool
        // preambles or repeated projections of the same reply; speaking all
        // of them makes the same phrase come out twice.
        const node = nodes.length > 0 ? nodes[nodes.length - 1] : null
        if (node && (speechNodeSeq === null || node.seq >= speechNodeSeq)) {
          if (node.seq !== speechNodeSeq) {
            if (speechNodeSeq !== null) consumeSpeech(speechRaw, true)
            speechNodeSeq = node.seq
            speechCursor = 0
            speechRaw = ''
          }
          speechRaw = node.text
          consumeSpeech(speechRaw, node.status !== 'running' || !running)
        }
        if (nodes.length > 0 && emptyReplyTimer) {
          clearTimeout(emptyReplyTimer)
          emptyReplyTimer = null
        }
        if (!running) {
          if (speechNodeSeq !== null) {
            consumeSpeech(speechRaw, true)
            replyFinished = true
            if (replyTimer) {
              clearTimeout(replyTimer)
              replyTimer = null
            }
          }
          if (replyFinished) {
            if (speechHasEnqueued) {
              if (!speechWorkerActive && speechQueue.length > 0) ensureSpeechWorker()
              else if (!speechWorkerActive && speechQueue.length === 0) finishSpokenReply()
            } else if (!emptyReplyTimer) {
              emptyReplyTimer = setTimeout(() => {
                emptyReplyTimer = null
                if (active && !disposed && awaitingReply && !speechHasEnqueued) fail('empty-reply')
              }, 2500)
            }
          } else if (sawRunning && !emptyReplyTimer) {
            emptyReplyTimer = setTimeout(() => {
              emptyReplyTimer = null
              if (active && !disposed && awaitingReply && !speechHasEnqueued) fail('empty-reply')
            }, 2500)
          }
        }
      }

      function consumeSpeech(raw, final) {
        const result = takeSpeakableChunks(raw, speechCursor, final)
        speechCursor = result.cursor
        for (const chunk of result.chunks) enqueueSpeechChunk(chunk)
      }

      function enqueueSpeechChunk(chunk) {
        const text = String(chunk || '').trim()
        if (!text) return
        const normalized = text.toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim()
        if (!normalized || spokenChunks.has(normalized)) return
        const maxChars = Number(targetRuntime.getState().maxSpeakChars) || 1800
        const remaining = maxChars - speechCharsEnqueued
        if (remaining <= 0) {
          if (targetRuntime.getState().notice !== 'truncated') set({ notice: 'truncated' })
          return
        }
        const piece = text.length > remaining ? text.slice(0, remaining) : text
        if (!piece) return
        spokenChunks.add(normalized)
        speechQueue.push(piece)
        speechCharsEnqueued += piece.length
        speechHasEnqueued = true
        if (piece.length < text.length) set({ notice: 'truncated' })
        if (replyTimer) {
          clearTimeout(replyTimer)
          replyTimer = null
        }
        ensureSpeechWorker()
      }

      function ensureSpeechWorker() {
        if (!active || disposed || speechWorkerActive) return
        speechWorkerActive = true
        set({ phase: 'speaking' })
        void runSpeechWorker(speakId)
      }

      async function runSpeechWorker(workerId) {
        const id = runId
        try {
          while (active && !disposed && workerId === speakId && speechQueue.length > 0) {
            const piece = speechQueue.shift()
            const abort = new AbortController()
            ttsAbort = abort
            const response = await fetch(API_BASE + '/tts', {
              method: 'POST',
              credentials: 'same-origin',
              cache: 'no-store',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                text: piece,
                voiceId: targetRuntime.getState().voiceId || undefined,
                backend: targetRuntime.getState().backendChoice || undefined,
              }),
              signal: abort.signal,
            })
            if (!active || disposed || id !== runId || workerId !== speakId) return
            if (!response.ok) {
              let code = 'tts-failed'
              try {
                const data = await response.json()
                if (data && data.error && typeof data.error.code === 'string') code = data.error.code
              } catch { /* no structured error */ }
              throw codedError(code)
            }
            const blob = await response.blob()
            if (!active || disposed || id !== runId || workerId !== speakId) return
            if (!blob || blob.size === 0) throw codedError('tts-failed')
            if (ttsAbort === abort) ttsAbort = null
            const url = URL.createObjectURL(blob)
            const player = new window.Audio(url)
            audio = player
            audioUrl = url
            let settlePlayback = null
            let played = false
            try {
              played = await new Promise((resolve, reject) => {
                settlePlayback = (value) => resolve(Boolean(value))
                playbackResolve = settlePlayback
                player.onended = () => resolve(true)
                player.onerror = () => reject(codedError('audio-play-failed'))
                try {
                  const playing = player.play()
                  if (playing && typeof playing.catch === 'function') {
                    playing.catch(() => reject(codedError('audio-play-failed')))
                  }
                } catch {
                  reject(codedError('audio-play-failed'))
                }
              })
            } finally {
              if (audio === player) {
                audio = null
                try { URL.revokeObjectURL(url) } catch { /* already revoked */ }
                if (audioUrl === url) audioUrl = null
              }
              if (playbackResolve === settlePlayback) playbackResolve = null
            }
            if (!played || !active || disposed || id !== runId || workerId !== speakId) return
          }
        } catch (error) {
          if (active && !disposed && workerId === speakId) {
            fail(errorCodeOf(error, 'tts-failed'))
            return
          }
        }
        if (!active || disposed || workerId !== speakId) return
        speechWorkerActive = false
        if (speechQueue.length > 0) {
          ensureSpeechWorker()
          return
        }
        if (replyFinished && speechHasEnqueued) finishSpokenReply()
      }

      function finishSpokenReply() {
        if (!active || disposed) return
        const id = runId
        resetReplyTracking()
        recentFrames = []
        pendingFrames = []
        bargeAboveSince = null
        bargeTriggered = false
        set({ reply: '', notice: null })
        void openListening(id)
      }

      function interruptSpeech() {
        if (!active || disposed || targetRuntime.getState().phase !== 'speaking') return
        const id = runId
        stopAudio()
        resetReplyTracking()
        cancelActiveTurn()
        set({ reply: '', notice: null })
        void openListening(id)
      }

      function setVoice(voiceId) {
        if (typeof voiceId !== 'string') return
        if (!targetRuntime.getState().voices.some((voice) => voice.id === voiceId)) return
        set({ voiceId })
        saveVoiceId(voiceId)
      }

      function dismissError() {
        if (targetRuntime.getState().phase !== 'error') return
        targetRuntime.clear({ sessionId: null })
      }

      return {
        toggle() {
          if (active) hangup()
          else startCall()
        },
        sync,
        dispose,
        hangup,
        sendNow() {
          if (active && !disposed && targetRuntime.getState().phase === 'listening' && session) {
            finishUtterance(session, true)
          }
        },
        interruptSpeech,
        setVoice,
        dismissError,
      }
    }

    function PhoneIcon() {
      return h(
        'svg',
        { viewBox: '0 0 24 24', width: 15, height: 15, 'aria-hidden': true, style: { display: 'block', flex: 'none' } },
        h('path', {
          d: 'M7.1 4.6 4.8 6.9c-.5.5-.7 1.2-.4 1.9 1.8 4.9 5.7 8.8 10.6 10.6.7.2 1.4 0 1.9-.5l2.3-2.3-4.6-2.9-1.5 1.5a12.3 12.3 0 0 1-4.5-4.5l1.5-1.5-2.9-4.6Z',
          fill: 'currentColor',
        }),
      )
    }

    function VoiceSettings({ runtime, t, view }) {
      const snapshot = useRuntime()
      const [status, setStatus] = useState(() => runtime.getState().voices.length > 0 ? 'ready' : 'loading')
      const [loadError, setLoadError] = useState('')
      const [reload, setReload] = useState(0)
      const backendChoice = snapshot.backendChoice
      const selectedBackend = backendChoice || snapshot.ttsBackend || 'piper'

      useEffect(() => {
        if (view !== 'page') return undefined
        let cancelled = false
        setStatus(runtime.getState().voices.length > 0 ? 'ready' : 'loading')
        setLoadError('')
        const suffix = backendChoice ? `?backend=${encodeURIComponent(backendChoice)}` : ''
        apiJson('/voices' + suffix).then((data) => {
          if (cancelled) return
          const voices = Array.isArray(data.voices) ? data.voices : []
          let voiceId = runtime.getState().voiceId
          if (!voices.some((voice) => voice.id === voiceId)) {
            voiceId = data.defaultVoiceId || voices[0]?.id || ''
            saveVoiceId(voiceId)
          }
          runtime.set({ voices, voiceId, ttsBackend: data.backend || '' })
          setLoadError('')
          setStatus('ready')
        }).catch((error) => {
          if (cancelled) return
          const code = errorCodeOf(error, 'voices-failed')
          setLoadError(code)
          setStatus(code === 'missing-key' ? 'missing-key' : 'error')
        })
        return () => { cancelled = true }
      }, [view, reload, backendChoice])

      if (view !== 'page') return null

      const ready = status === 'ready'
      const chooseBackend = (value) => {
        if (value !== 'piper' && value !== 'kokoro' && value !== 'elevenlabs') return
        runtime.set({ backendChoice: value, ttsBackend: value, voices: [], voiceId: '' })
        saveBackend(value)
        setLoadError('')
        setStatus('loading')
      }
      const backendDescription = snapshot.ttsBackend === 'kokoro'
        ? 'settings.backendKokoroDescription'
        : snapshot.ttsBackend === 'piper'
          ? 'settings.backendLocal'
          : 'settings.backendCloud'
      const voiceNote = snapshot.ttsBackend === 'kokoro'
        ? 'note.voiceKokoro'
        : snapshot.ttsBackend === 'piper'
          ? 'note.voiceLocal'
          : 'note.voiceCloud'
      return h(
        'section',
        { className: 'vc-settings', 'aria-labelledby': 'vc-settings-title' },
        h('h3', { className: 'vc-settings-title', id: 'vc-settings-title' }, t('settings.title')),
        h(
          'div',
          { className: 'vc-settings-row', role: 'radiogroup', 'aria-label': t('settings.backendLabel') },
          h('span', { className: 'vc-settings-label' }, t('settings.backendLabel')),
          h(
            'label',
            { className: 'vc-backend-option' },
            h('input', {
              type: 'radio',
              name: 'vc-tts-backend',
              value: 'piper',
              checked: selectedBackend === 'piper',
              onChange: (event) => chooseBackend(event.target.value),
            }),
            t('settings.backendPiper'),
          ),
          h(
            'label',
            { className: 'vc-backend-option' },
            h('input', {
              type: 'radio',
              name: 'vc-tts-backend',
              value: 'kokoro',
              checked: selectedBackend === 'kokoro',
              onChange: (event) => chooseBackend(event.target.value),
            }),
            t('settings.backendKokoro'),
          ),
          h(
            'label',
            { className: 'vc-backend-option' },
            h('input', {
              type: 'radio',
              name: 'vc-tts-backend',
              value: 'elevenlabs',
              checked: selectedBackend === 'elevenlabs',
              onChange: (event) => chooseBackend(event.target.value),
            }),
            t('settings.backendElevenlabs'),
          ),
        ),
        ready
          ? h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'vc-settings-row' },
              h('label', { className: 'vc-settings-label', htmlFor: 'vc-voice-select' }, t('settings.voiceLabel')),
              h(
                'select',
                {
                  id: 'vc-voice-select',
                  className: 'vc-settings-select',
                  value: snapshot.voiceId,
                  onChange: (event) => {
                    const voiceId = event.target.value
                    if (runtime.controller) {
                      runtime.controller.setVoice(voiceId)
                    } else {
                      runtime.set({ voiceId })
                      saveVoiceId(voiceId)
                    }
                  },
                },
                ...snapshot.voices.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.name)),
              ),
            ),
            h('p', { className: 'vc-settings-help' }, t('settings.voiceHelp')),
          )
          : status === 'loading'
            ? h('p', { className: 'vc-settings-help', role: 'status' }, t('settings.loading'))
            : h(
              React.Fragment,
              null,
              h(
                'p',
                { className: 'vc-settings-error', role: 'alert' },
                status === 'missing-key'
                  ? t('settings.keyMissing')
                  : loadError
                    ? errorText(t, loadError)
                    : t('settings.loadFailed'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'vc-action',
                  onClick: () => setReload((value) => value + 1),
                },
                t('settings.retry'),
              ),
            ),
        h('div', { className: 'vc-settings-divider' }),
        snapshot.ttsBackend
          ? h('p', { className: 'vc-settings-help' }, t(backendDescription))
          : null,
        h('p', { className: 'vc-settings-help' }, t('note.listening')),
        h('p', { className: 'vc-settings-help' }, t('note.bargeIn')),
        snapshot.ttsBackend
          ? h('p', { className: 'vc-settings-help' }, t(voiceNote))
          : null,
        h('p', { className: 'vc-settings-help' }, t('note.approvals')),
      )
    }

    function CallButton({ sessionId, t, inputActions, useInput, useSession, useConversation, placement = 'composer' }) {
      const snapshot = useRuntime()
      const draft = typeof useInput === 'function' ? useInput((state) => state?.draft ?? '') : ''
      const running = typeof useSession === 'function' ? useSession((state) => Boolean(state?.running)) : false
      const chat = typeof useConversation === 'function'
        ? useConversation((state) => state?.views?.get?.('chat'))
        : undefined
      const live = useRef({})
      live.current = { draft, running, chat, inputActions, t }
      const controllerRef = useRef(null)

      useEffect(() => {
        const controller = createController(runtime, { sessionId, live })
        controllerRef.current = controller
        runtime.controller = controller
        controller.sync()
        return () => {
          if (runtime.controller === controller) runtime.controller = null
          if (controllerRef.current === controller) controllerRef.current = null
          controller.dispose()
        }
      }, [runtime, sessionId])

      useEffect(() => {
        controllerRef.current?.sync()
      }, [running, chat])

      const same = snapshot.sessionId === sessionId
      const active = same && snapshot.phase !== 'idle' && snapshot.phase !== 'error'
      const label = active ? t('button.hangup') : t('button.idle')
      const title = active ? t('button.titleActive') : t('button.titleIdle')
      return h(
        'button',
        {
          type: 'button',
          className: 'vc-btn',
          'data-placement': placement,
          'data-active': active ? 'true' : 'false',
          'data-phase': same ? snapshot.phase : 'idle',
          'aria-label': title,
          'aria-pressed': active ? 'true' : 'false',
          title,
          onClick: () => controllerRef.current?.toggle(),
        },
        h(PhoneIcon),
        h('span', null, label),
      )
    }

    function CallPreview({ sessionId }) {
      const snapshot = useRuntime()
      if (snapshot.sessionId !== sessionId || snapshot.phase !== 'listening') return null
      const confirmed = (snapshot.transcript || '').trim()
      const interim = (snapshot.interim || '').trim()
      if (!confirmed && !interim) return null
      return h(
        'div',
        { className: 'vc-live-dock' },
        h(
          'div',
          { className: 'vc-live-bubble' },
          confirmed ? h('span', null, confirmed) : null,
          interim ? h('span', { className: 'vc-live-interim' }, `${confirmed ? ' ' : ''}${interim}`) : null,
        ),
      )
    }

    function CallDock({ sessionId, t }) {
      const snapshot = useRuntime()
      const active = Boolean(snapshot.sessionId) && snapshot.sessionId === sessionId && snapshot.phase !== 'idle'
      const liveText = active && snapshot.phase !== 'error'
        ? [t(`phase.${snapshot.phase}`), snapshot.notice ? t(`notice.${snapshot.notice}`) : '']
          .filter(Boolean)
          .join('. ')
        : ''
      const liveRegion = h(
        'span',
        { className: 'vc-sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
        liveText,
      )
      if (!active) return liveRegion
      const phase = snapshot.phase
      const isError = phase === 'error'
      const hasSpeech = Boolean((snapshot.transcript || snapshot.interim).trim())
      const bars = [0.45, 0.85, 0.65, 1, 0.55].map((weight, index) =>
        h('i', { key: index, style: { height: `${Math.max(4, Math.round(4 + snapshot.level * 12 * weight))}px` } }))

      const actions = []
      if (phase === 'listening' && hasSpeech) {
        actions.push(h(
          'button',
          {
            type: 'button',
            key: 'send',
            className: 'vc-action',
            onClick: () => runtime.controller?.sendNow(),
          },
          t('action.sendNow'),
        ))
      }
      if (phase === 'speaking') {
        actions.push(h(
          'button',
          {
            type: 'button',
            key: 'interrupt',
            className: 'vc-action',
            onClick: () => runtime.controller?.interruptSpeech(),
          },
          t('action.interrupt'),
        ))
      }
      if (isError) {
        actions.push(h(
          'button',
          {
            type: 'button',
            key: 'dismiss',
            className: 'vc-action',
            onClick: () => runtime.controller?.dismissError(),
          },
          t('action.dismiss'),
        ))
      }

      const panel = h(
        'div',
        { className: 'vc-dock', 'data-phase': phase },
        h(
          'div',
          { className: 'vc-head' },
          h('span', { className: 'vc-dot', 'aria-hidden': true }),
          h('span', { className: 'vc-state' }, t(`phase.${phase}`)),
          phase === 'listening' ? h('span', { className: 'vc-meter', 'aria-hidden': true }, ...bars) : null,
          actions.length > 0 ? h('div', { className: 'vc-inline-actions' }, ...actions) : null,
        ),
        isError
          ? h('div', { className: 'vc-error', role: 'alert', 'aria-atomic': 'true' }, errorText(t, snapshot.error))
          : null,
        snapshot.notice ? h('div', { className: 'vc-notice' }, t(`notice.${snapshot.notice}`)) : null,
      )
      return h(React.Fragment, null, liveRegion, panel)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('voice-call', DICTIONARIES))
        const t = ctx.locale.bind('voice-call')
        runtime.cancelTurn = (sessionId) => {
          try {
            const binding = ctx.get('sessions')?.binding?.(sessionId)
            return binding?.session?.cancel?.()
          } catch {
            return undefined
          }
        }

        ctx.effect(() => {
          if (typeof document === 'undefined') return undefined
          const existing = document.getElementById(STYLE_ID)
          if (existing) existing.remove()
          const style = document.createElement('style')
          style.id = STYLE_ID
          style.setAttribute('data-plugin', '@local/voice-call')
          style.textContent = CSS
          document.head.appendChild(style)
          return () => { if (style.parentNode) style.parentNode.removeChild(style) }
        }, 'voice-call: styles')

        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: '@local/voice-call',
        }, (props) => h(VoiceSettings, { ...props, runtime, t })))

        ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'voice-call-button',
          order: -5,
        }, (props) => h(CallButton, { ...props, runtime, t, placement: 'header' })))

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'voice-call-live-preview',
          order: 25,
        }, (props) => h(CallPreview, { ...props, runtime, t })))

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'voice-call-status',
          order: 30,
        }, (props) => h(CallDock, { ...props, runtime, t })))

        ctx.effect(() => {
          if (typeof document === 'undefined') return undefined
          const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') runtime.controller?.hangup()
          }
          const onKeyDown = (event) => {
            if (event.key !== 'Escape' || !runtime.controller) return
            const phase = runtime.getState().phase
            if (phase === 'error') runtime.controller.dismissError()
            else if (phase !== 'idle') runtime.controller.hangup()
          }
          document.addEventListener('visibilitychange', onVisibilityChange)
          document.addEventListener('keydown', onKeyDown)
          return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange)
            document.removeEventListener('keydown', onKeyDown)
          }
        }, 'voice-call: page visibility and escape')

        ctx.effect(() => () => {
          runtime.controller?.dispose()
          runtime.controller = null
          runtime.cancelTurn = null
        }, 'voice-call: cleanup')
      },
    }
  },
})
