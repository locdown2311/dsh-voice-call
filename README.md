# Modo chamada (`@local/voice-call`)

Repositório: <https://github.com/locdown2311/dsh-voice-call>

Plugin local do DeepSeek Harness que transforma o ditado em um ciclo de chamada:
você fala, o texto vai sozinho para o agente e a resposta é falada em voz alta.
Por padrão, a voz da resposta é gerada **localmente pelo Piper**, sem enviar o
texto para um TTS na nuvem.

## Instalação

Requisitos: DeepSeek Harness `0.4.0-alpha.1` ou posterior na linha `0.4`,
Python 3.12 para o Piper local e uma chave/cota da ElevenLabs para a escuta.
Node.js 22 ou mais recente é necessário apenas para os testes.

1. Clone o repositório:

   ```sh
   git clone https://github.com/locdown2311/dsh-voice-call.git
   ```

2. No DeepSeek Harness, abra **Plugins → Adicionar plugin** e selecione a pasta
   clonada. Também é possível instalar pelo `plugin_manager` com
   `install_bundle`, apontando para essa pasta.

3. No Windows, instale o runtime local do Piper dentro da pasta clonada:

   ```powershell
   pwsh -NoProfile -File .\scripts\install-piper.ps1
   ```

   O script cria `runtime/piper/venv`, instala `piper-tts` e baixa as vozes
   brasileiras `pt_BR-helena-medium` (feminina, padrão) e
   `pt_BR-faber-medium`. Se preferir usar só a ElevenLabs, pule esta etapa: sem
   o Piper o plugin usa o TTS da ElevenLabs como fallback.

4. A escuta usa a chave `ELEVENLABS_API_KEY` do cofre de credenciais do Harness
   (a mesma do **Ditado por voz**) ou a variável de ambiente de mesmo nome. Se
   ela ainda não existir, configure-a nas opções do microfone do ditado.

O runtime local não é versionado no Git — `runtime/` está no `.gitignore` — e
os dois modelos de voz somam cerca de 127 MB. Para forçar o Piper ou a
ElevenLabs mesmo com os dois disponíveis, use o seletor **Motor de voz** em
**Plugins → Modo chamada → Voz e privacidade**.

## Como usar

1. No topo do chat, clique em **Ligar**, ao lado do rótulo do modo do agente
   (por exemplo, **Modo do Criador**), perto dos controles de **Subagentes**.
2. Permita o microfone se o sistema pedir. Fale normalmente e faça uma pausa.
   Quando a fala terminar, o texto é transcrito e enviado ao agente sem você
   apertar Enviar. A resposta começa a ser lida em voz alta **em frases**, antes
   mesmo de o texto inteiro terminar.
3. Quando a leitura termina, o plugin volta a escutar. Se você começar a falar
   enquanto o agente pensa ou fala, a reprodução para, o turno em andamento é
   cancelado e a nova fala vira o próximo pedido. Clique em **Desligar** (ou
   pressione `Esc`) para encerrar. Também é possível usar **Enviar agora**
   enquanto escuta, ou **Interromper fala** manualmente.
4. Abra **Plugins**, selecione **Modo chamada** e use a seção **Voz e
   privacidade**. Em **Motor de voz**, escolha **Piper local** ou **ElevenLabs**;
   depois escolha a **Voz da resposta** disponível para esse motor. Com o Piper
   local, a voz padrão é a feminina **Helena (pt-BR)**; a Faber também fica
   disponível. As duas escolhas ficam guardadas neste navegador.

O botão só liga quando o rascunho está vazio e o agente está ocioso. Texto já
existente no rascunho não é apagado nem enviado. Enquanto o agente trabalha,
o painel mostra **Pensando…**; depois mostra **Falando…**. O áudio da resposta
é reproduzido no próprio aplicativo.
Enquanto você fala, a transcrição aparece em tempo real em um **balão de
mensagem acima do compositor**, alinhado à direita e com largura e altura
conforme o texto. Quando você pausa e o texto é enviado, essa prévia some e dá
lugar ao balão normal da sua mensagem no chat. A pílula de status e ações do
modo chamada fica **acima do compositor**, logo abaixo da prévia, sem ocupar o
rodapé de indicadores; o botão **Enviar agora** aparece quando o reconhecimento
já tem texto.

Se você começar a digitar no rascunho durante uma chamada, a próxima fala não
é enviada e o texto digitado é preservado; a chamada para com um aviso para
você enviar ou limpar o rascunho e ligar de novo.

## Dados, privacidade e custos

- O microfone fica ativo durante a chamada para detectar quando você começa a
  falar, inclusive enquanto o agente pensa ou fala. O áudio só é enviado ao
  Scribe durante a escuta; enquanto o agente responde, o nível é processado
  localmente para detectar interrupção e um pequeno trecho desde o início da
  fala é guardado em memória para não perder as primeiras palavras. O
  microfone é desligado ao encerrar, quando a janela fica oculta, quando a
  sessão é trocada e quando o plugin é desativado. Use fones de ouvido para
  evitar que o som do alto-falante seja confundido com sua voz.
- O áudio da sua fala vai para o **ElevenLabs Scribe Realtime** para
  transcrição, usando a chave da sua conta, e pode consumir créditos da
  ElevenLabs. A chave nunca é enviada à página: o Host pede um token de uso
  único para a escuta.
- Por padrão, o texto falável da resposta é sintetizado **localmente pelo
  Piper** e não é enviado a um serviço de TTS. Se o Piper não estiver
  disponível (ou se `ttsBackend` for `elevenlabs`), o plugin usa o **TTS da
  ElevenLabs**, que pode consumir créditos. A página **Plugins → Modo chamada**
  mostra o motor ativo, os avisos de custo/privacidade e as aprovações manuais.
- A resposta falada é uma versão limpa do texto: blocos de código são
  removidos e marcação Markdown é simplificada. Por padrão a fala é limitada a
  1800 caracteres; se a resposta for maior, o plugin fala o começo e avisa que
  o restante está no chat. As frases são sintetizadas e tocadas em sequência,
  então a primeira começa a tocar enquanto o agente ainda escreve as próximas.
- Aprovações de ferramentas, perguntas com opções e permissões continuam
  exigindo sua ação na tela. O modo chamada só envia texto comum e nunca
  aprova nada automaticamente.
- O modo chamada tem **barge-in automático**: enquanto o agente pensa ou fala,
  o microfone continua monitorando. Ao detectar sua voz por tempo suficiente,
  ele interrompe a fala, cancela o turno do agente e volta a escutar. A
  detecção usa cancelamento de eco do navegador; volume alto no alto-falante,
  ruído ambiente ou fones ruins podem atrapalhar. Os botões **Interromper
  fala** e **Enviar agora** continuam disponíveis no painel compacto.

## Sequência técnica

`Ligar → abrir microfone persistente → pedir token Scribe → WebSocket → pausa
detectada pelo VAD → transcrição → enviar ao compositor → acompanhar o texto do
assistente enquanto ele ainda está sendo gerado → sintetizar e tocar cada frase
completa em sequência → nova escuta; durante o turno e a fala, o microfone
monitora o nível localmente e, se você falar, cancela o turno, para o áudio e
abre uma nova escuta com o áudio do início da fala → Desligar`

O Host registra rotas autenticadas em `/local/voice-call/`: `status`,
`config`, `token`, `voices` e `tts`. O cliente consulta a projeção `chat` para
acompanhar o texto do assistente em geração e enfileirar frases completas; ao
detectar o fim do turno, termina a fila de fala e só então volta a escutar.

## Runtime local do Piper

O script `scripts/install-piper.ps1` instala o runtime em `runtime/piper/`:

- `venv/` — Python isolado com `piper-tts` 1.9.2 e ONNX Runtime;
- `voices/pt_BR-helena-medium.onnx` e `.onnx.json` — voz feminina brasileira
  média, padrão; modelo de `brunodbarros`, licença MIT;
- `voices/pt_BR-faber-medium.onnx` e `.onnx.json` — voz brasileira média
  alternativa do Piper (`rhasspy/piper-voices`).

O download das vozes é feito por `scripts/download_piper_voices.py`. Esses
arquivos não vão para o Git.

O Host procura esses arquivos automaticamente dentro da pasta do plugin. O
backend padrão é `auto`: usa o Piper quando o Python e pelo menos uma voz
`.onnx` com o `.onnx.json` correspondente existem; caso contrário, usa a
ElevenLabs. A síntese roda em um processo Python separado por resposta e
devolve WAV ao navegador. O áudio bruto do Piper é convertido em WAV pelo Host,
sem arquivo temporário. A primeira resposta pode demorar um pouco mais por
causa do carregamento do modelo. Se a síntese local falhar, o erro do processo
fica registrado em `runtime/piper/piper-error.log` para diagnóstico.

Para forçar um motor, use `ttsBackend: piper` ou `ttsBackend: elevenlabs` na
configuração. Os caminhos podem ser trocados com `piperPython` e
`piperVoicesDir`. Se a pasta do plugin for movida, o runtime precisa ser
reinstalado ou apontado por esses campos.

O seletor **Motor de voz** da página Plugins tem prioridade sobre o padrão do
arquivo e é enviado em cada pedido de voz. Assim dá para alternar entre Piper e
ElevenLabs sem reiniciar o Harness. Se o motor escolhido não estiver
disponível, a página mostra o erro e permite voltar ao outro.

## Configuração opcional

A linha do plugin em `cordis.patch.yml` aceita os campos abaixo. Também é
possível definir `ELEVENLABS_API_BASE_URL`, `ELEVENLABS_REALTIME_URL`,
`ELEVENLABS_STT_MODEL_ID`, `ELEVENLABS_TTS_MODEL_ID` e `ELEVENLABS_VOICE_ID`
no ambiente do processo.

| Campo | Padrão | Uso |
| --- | --- | --- |
| `voiceId` | escolhida na interface | voz preferida; a interface lista as vozes do motor ativo |
| `language` | `pt` | idioma enviado ao reconhecimento de voz |
| `sttModelId` | `scribe_v2_realtime` | modelo de transcrição |
| `ttsBackend` | `auto` | padrão sem escolha na página: `auto`, `piper` ou `elevenlabs` |
| `ttsModelId` | `eleven_multilingual_v2` | modelo de voz do fallback ElevenLabs |
| `piperPython` | runtime/piper/venv/... | Python do runtime local do Piper |
| `piperVoicesDir` | runtime/piper/voices | pasta com os modelos `.onnx` do Piper |
| `piperTimeoutMs` | `90000` | tempo máximo para uma síntese local |
| `vadSilenceThresholdSecs` | `0.8` | silêncio que encerra a fala no VAD (0,3 a 3 segundos) |
| `utteranceEndDelayMs` | `300` | pausa extra após o VAD antes de enviar a fala (100 a 1500 ms) |
| `maxSpeakChars` | `1800` | limite de caracteres falados (100 a 10000) |
| `bargeInThreshold` | `0.035` | nível RMS mínimo da sua voz para interromper o agente (0,005 a 0,25) |
| `bargeInHoldMs` | `180` | tempo que sua voz precisa se manter acima do limiar (50 a 1500 ms) |

## Limitações conhecidas

- A escuta ainda requer internet e uma chave/cota válidos da ElevenLabs. A
  síntese local não precisa de internet; a qualidade e a latência da voz
  dependem do modelo Piper e do CPU. Para uma chamada totalmente offline,
  também seria preciso trocar o reconhecimento de fala.
- A resposta é falada em frases conforme o texto chega, mas não é uma chamada
  telefônica nem saída de voz nativa do modelo: o texto continua sendo a fonte,
  e o primeiro trecho só começa quando a primeira frase está completa. O
  barge-in cancela o turno e a reprodução; não há histórico de áudio, pausa,
  recuo nem controle de velocidade da leitura.
- A detecção de fim de fala usa o VAD do Scribe; hesitações longas podem partir
  uma fala em duas mensagens. Use **Enviar agora** para controlar o momento.
- Se a resposta contiver apenas ferramentas/chamadas sem texto finalizável, a
  chamada mostra um erro em vez de falar algo vazio.

## Testes

Dentro desta pasta:

```sh
npm test
```

Os testes cobrem o Host (token, vozes, Piper local, fallback ElevenLabs, TTS e mapeamento de erros) e o cliente
(reamostragem de áudio, divisão de texto em frases, streaming de fala durante a
geração, barge-in com cancelamento do turno e pré-áudio da fala que interrompeu).
