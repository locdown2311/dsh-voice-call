import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(directory, '..', 'client.js'), 'utf8').replace(/\r\n/g, '\n')
const marker = "    return {\n      inject: ['slots', 'locale'],"
assert.ok(source.includes(marker), 'client export marker changed; update the instrumentation in this test')
const exposed = [
  'resampleBlock', 'pcm16Base64', 'toSpeechText', 'takeSpeakableChunks', 'assistantNodes', 'latestReplyAfter',
  'latestAssistantSeq', 'realtimeUrl', 'createController', 'runtime', 'DICTIONARIES', 'KNOWN_ERROR_CODES',
]
const instrumented = source.replace(marker, `    globalThis.__vcTest = { ${exposed.join(', ')} };\n${marker}`)
const fakeWindow = {
  __ModuleLoader__: { load(value) { this.registration = value } },
  localStorage: { getItem() { return null }, setItem() {}, removeItem() {} },
}
globalThis.window = fakeWindow
new Function('window', instrumented)(fakeWindow)
const registration = fakeWindow.__ModuleLoader__.registration
const fakeReact = { createElement() {}, useState() {}, useEffect() {}, useRef() {} }
registration.factory((name) => {
  if (name === 'react') return fakeReact
  throw new Error('unexpected module ' + name)
})
const internals = globalThis.__vcTest
assert.ok(internals, 'test instrumentation did not expose helpers')

test('resamples 48 kHz speech blocks continuously to 16 kHz', () => {
  const inputRate = 48000
  const outputRate = 16000
  const total = 24000
  const tone = (index) => 0.6 * Math.sin(2 * Math.PI * 440 * index / inputRate)
  let carry = new Float32Array(0)
  let position = 0
  const output = []
  for (let start = 0; start < total; start += 2048) {
    const end = Math.min(total, start + 2048)
    const block = new Float32Array(end - start)
    for (let index = start; index < end; index += 1) block[index - start] = tone(index)
    const result = internals.resampleBlock(block, inputRate, outputRate, carry, position)
    carry = result.carry
    position = result.position
    output.push(...result.samples)
  }
  assert.ok(Math.abs(output.length - 8000) <= 2, `expected about 8000 samples, got ${output.length}`)
  for (let index = 2; index < output.length - 2; index += 1) {
    assert.ok(Math.abs(output[index] - tone(index * 3)) < 0.04, `sample ${index}: ${output[index]} vs ${tone(index * 3)}`)
  }
})

test('encodes little-endian signed 16-bit PCM as base64 and keeps its size', () => {
  const encoded = internals.pcm16Base64(Float32Array.from([0, 0.5, -0.5, 1, -1]))
  const bytes = Buffer.from(encoded, 'base64')
  assert.equal(bytes.length, 10)
  assert.equal(bytes.readInt16LE(0), 0)
  assert.equal(bytes.readInt16LE(2), 16384)
  assert.equal(bytes.readInt16LE(4), -16384)
  assert.equal(bytes.readInt16LE(6), 32767)
  assert.equal(bytes.readInt16LE(8), -32768)
})

test('speech text strips code fences, links and markdown noise', () => {
  const spoken = internals.toSpeechText('## Tudo certo\nOlha [este link](https://example.com) e o `código`.\n```js\nconst x = 42\n```\n**Fim.**')
  assert.equal(spoken.includes('const x'), false)
  assert.equal(spoken.includes('http'), false)
  assert.equal(spoken.includes('#'), false)
  assert.equal(spoken.includes('*'), false)
  assert.ok(spoken.includes('Tudo certo'))
  assert.ok(spoken.includes('este link'))
  assert.ok(spoken.includes('Fim.'))
})

test('streaming speech takes complete sentences, skips code and waits for the rest', () => {
  const partial = internals.takeSpeakableChunks('Olá! Tudo bem? Ainda estou', 0, false)
  assert.deepEqual(partial.chunks, ['Olá!', 'Tudo bem?'])
  assert.equal(partial.cursor, 'Olá! Tudo bem? '.length)
  const completed = internals.takeSpeakableChunks('Olá! Tudo bem? Ainda estou', partial.cursor, true)
  assert.deepEqual(completed.chunks, ['Ainda estou'])
  const withCode = internals.takeSpeakableChunks(
    'Antes. ```js\nconst valor = 3.14\n``` Depois.',
    0,
    true,
  )
  assert.deepEqual(withCode.chunks, ['Antes.', 'Depois.'])
  const openCode = internals.takeSpeakableChunks('Fala. ```js\nconst x = 1', 0, false)
  assert.deepEqual(openCode.chunks, ['Fala.'])
  const openCodeEnd = internals.takeSpeakableChunks('Fala. ```js\nconst x = 1', openCode.cursor, true)
  assert.deepEqual(openCodeEnd.chunks, [])
})

test('incremental streaming of the same reply never repeats a sentence', () => {
  const text = 'Que bom! 😄 Então deixamos a **Dora (Kokoro)** como voz padrão. Se quiser, posso ajustar a velocidade da fala ou testar as vozes masculinas Alex e Santa.'
  let cursor = 0
  const chunks = []
  for (let index = 1; index <= text.length; index += 1) {
    const result = internals.takeSpeakableChunks(text.slice(0, index), cursor, false)
    cursor = result.cursor
    chunks.push(...result.chunks)
  }
  chunks.push(...internals.takeSpeakableChunks(text, cursor, true).chunks)
  assert.deepEqual(chunks, [
    'Que bom!',
    '😄 Então deixamos a Dora (Kokoro) como voz padrão.',
    'Se quiser, posso ajustar a velocidade da fala ou testar as vozes masculinas Alex e Santa.',
  ])
})

test('reply selection waits for the final settled assistant message after the baseline', () => {
  const node = (seq, status, text) => ({ anchorSeq: seq, data: { status, blocks: [{ kind: 'text', text }] } })
  const oldChat = { nodes: { values: () => [node(10, 'settled', 'antiga')] } }
  const chat = {
    nodes: {
      values: () => [
        node(10, 'settled', 'antiga'),
        node(12, 'settled', 'resposta intermediária'),
        node(14, 'running', 'ainda escrevendo'),
        node(16, 'settled', 'resposta final'),
      ],
    },
  }
  assert.equal(internals.latestAssistantSeq(oldChat), 10)
  assert.equal(internals.latestReplyAfter(oldChat, 10), null)
  assert.equal(internals.latestReplyAfter(chat, 10).text, 'resposta final')
  assert.equal(internals.latestReplyAfter(chat, 16), null)
})

test('realtime URL carries single-use token, VAD, language and model', () => {
  const url = new URL(internals.realtimeUrl({
    realtimeUrl: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime',
    modelId: 'scribe_v2_realtime',
    audioFormat: 'pcm_16000',
    commitStrategy: 'vad',
    vadSilenceThresholdSecs: 1,
    language: 'pt',
  }, 'tok-123'))
  assert.equal(url.searchParams.get('token'), 'tok-123')
  assert.equal(url.searchParams.get('language_code'), 'pt')
  assert.equal(url.searchParams.get('model_id'), 'scribe_v2_realtime')
  assert.equal(url.searchParams.get('audio_format'), 'pcm_16000')
  assert.equal(url.searchParams.get('commit_strategy'), 'vad')
  assert.equal(url.searchParams.get('vad_silence_threshold_secs'), '1')
})

test('Portuguese and English labels match and every visible error code is translated', () => {
  const { en, pt } = internals.DICTIONARIES
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort())
  assert.equal(en['button.idle'], 'Call')
  assert.equal(pt['button.idle'], 'Ligar')
  assert.equal(pt['button.hangup'], 'Desligar')
  assert.ok(en['settings.backendKokoro'])
  assert.ok(pt['settings.backendKokoroDescription'])
  assert.ok(en['note.voiceKokoro'])
  assert.ok(pt['note.voiceKokoro'])
  for (const code of internals.KNOWN_ERROR_CODES) {
    assert.ok(en[`error.${code}`], `missing English error.${code}`)
    assert.ok(pt[`error.${code}`], `missing Portuguese error.${code}`)
  }
  for (const phase of ['requesting', 'listening', 'thinking', 'speaking', 'error']) {
    assert.ok(en[`phase.${phase}`], `missing English phase.${phase}`)
    assert.ok(pt[`phase.${phase}`], `missing Portuguese phase.${phase}`)
  }
})

test('call button registers beside the agent mode label in the chat header', () => {
  assert.match(source, /ctx\.slots\.inject\('conversation\.session\.header\.actions'/)
  assert.match(source, /name: 'conversation\.session\.header\.actions',[\s\S]*?id: 'voice-call-button',[\s\S]*?order: -5/)
  assert.equal(source.includes("ctx.slots.inject('conversation.input.right'"), false)
  assert.match(source, /data-placement': placement/)
})

test('voice choice and privacy notes live on the plugin page, not in the chat dock', () => {
  assert.match(source, /ctx\.slots\.inject\('plugins\.bundle\.config',[\s\S]*?key: '@local\/voice-call'/)
  assert.match(source, /className: 'vc-settings-select'/)
  assert.equal(source.includes("className: 'vc-select'"), false)
  assert.equal(source.includes("className: 'vc-hint'"), false)
  assert.equal(source.includes("className: 'vc-note'"), false)
})

test('plugin page can choose Piper, Kokoro or ElevenLabs and sends the choice with each request', () => {
  assert.match(source, /const BACKEND_STORAGE_KEY = 'dsh\.voice-call\.backend'/)
  assert.match(source, /name: 'vc-tts-backend'/)
  assert.match(source, /value: 'piper'/)
  assert.match(source, /value: 'kokoro'/)
  assert.match(source, /value: 'elevenlabs'/)
  assert.match(source, /value === 'kokoro'/)
  assert.match(source, /backend: targetRuntime\.getState\(\)\.backendChoice \|\| undefined/)
})

test('the saved voice preference uses the new female-default storage key', () => {
  assert.match(source, /VOICE_STORAGE_KEY = 'dsh\.voice-call\.voiceId\.v2'/)
})

test('live transcript fills an expandable bubble above the composer only while listening', () => {
  assert.match(source, /ctx\.slots\.inject\('conversation\.input\.dock'[\s\S]*?id: 'voice-call-live-preview'/)
  assert.match(source, /function CallPreview[\s\S]*?snapshot\.phase !== 'listening'/)
  assert.match(source, /\.vc-live-bubble \{\s*box-sizing: border-box; width: fit-content;/)
  assert.match(source, /max-height: min\(45vh, 360px\)/)
  assert.equal(source.includes('vc-transcript'), false)
  assert.match(source, /const hasSpeech = Boolean\(\(snapshot\.transcript \|\| snapshot\.interim\)\.trim\(\)\)/)
  assert.match(source, /onClick: \(\) => runtime\.controller\?\.sendNow\(\)/)
})

test('call status sits above the composer instead of the footer indicators', () => {
  assert.match(source, /ctx\.slots\.inject\('conversation\.input\.dock'[\s\S]*?id: 'voice-call-status'/)
  assert.equal(source.includes("ctx.slots.inject('conversation.composer.dock'"), false)
})

test('call controller transcribes, submits, speaks the final reply and listens again', async () => {
  const saved = {
    fetch: globalThis.fetch,
    navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  }
  const wsInstances = []
  const processors = []
  const audioInstances = []
  class FakeWebSocket {
    constructor(url) {
      this.url = url
      this.readyState = 0
      this.sent = []
      wsInstances.push(this)
    }
    send(data) {
      if (this.readyState !== 1) throw new Error('not open')
      this.sent.push(JSON.parse(data))
    }
    close() { this.readyState = 3 }
  }
  class FakeAudio {
    constructor(url) {
      this.url = url
      this.paused = false
      audioInstances.push(this)
    }
    play() {
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true }
  }
  class FakeAudioContext {
    constructor() { this.sampleRate = 16000; this.destination = {} }
    createMediaStreamSource() { return { connect() {}, disconnect() {} } }
    createScriptProcessor() {
      const processor = { connect() {}, disconnect() {}, onaudioprocess: null }
      processors.push(processor)
      return processor
    }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} } }
    resume() { return Promise.resolve() }
    close() { return Promise.resolve() }
  }
  fakeWindow.WebSocket = FakeWebSocket
  fakeWindow.Audio = FakeAudio
  fakeWindow.AudioContext = FakeAudioContext

  const ttsCalls = []
  const fetchCalls = []
  globalThis.fetch = async (url, options = {}) => {
    fetchCalls.push({ url, options })
    if (url === '/local/voice-call/config') {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            ok: true,
            config: {
              realtimeUrl: 'wss://api.elevenlabs.io/v1/speech-to-text/realtime',
              modelId: 'scribe_v2_realtime',
              audioFormat: 'pcm_16000',
              commitStrategy: 'vad',
              vadSilenceThresholdSecs: 1,
              language: 'pt',
              maxSpeakChars: 1800,
              bargeInThreshold: 0.035,
              bargeInHoldMs: 180,
            },
          }
        },
      }
    }
    if (url === '/local/voice-call/token') {
      return { ok: true, status: 200, async json() { return { ok: true, token: 'token-1' } } }
    }
    if (url.startsWith('/local/voice-call/voices')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return { ok: true, backend: 'piper', defaultVoiceId: 'voz-pt', voices: [{ id: 'voz-pt', name: 'Voz brasileira' }] }
        },
      }
    }
    if (url === '/local/voice-call/tts') {
      ttsCalls.push(JSON.parse(options.body))
      return { ok: true, status: 200, async blob() { return { size: 24 } } }
    }
    throw new Error('unexpected fetch ' + url)
  }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        async getUserMedia() {
          return { getTracks() { return [{ stop() {} }] } }
        },
      },
    },
  })
  URL.createObjectURL = () => 'blob:voice-call-test'
  URL.revokeObjectURL = () => {}

  const node = (seq, status, text) => ({ anchorSeq: seq, data: { status, blocks: [{ kind: 'text', text }] } })
  const oldChat = { nodes: { values: () => [node(10, 'settled', 'antiga')] } }
  const newChat = {
    nodes: {
      values: () => [
        node(10, 'settled', 'antiga'),
        node(16, 'settled', 'Olá! O agente está falando agora.'),
        node(18, 'settled', 'Olá! O agente está falando agora.'),
      ],
    },
  }
  const runningChat = {
    nodes: {
      values: () => [
        node(10, 'settled', 'antiga'),
        node(16, 'running', 'Olá! O agente está falando agora.'),
        node(18, 'running', 'Olá! O agente está falando agora.'),
      ],
    },
  }
  const newChat2 = {
    nodes: {
      values: () => [
        node(10, 'settled', 'antiga'),
        node(16, 'settled', 'Olá! O agente está falando agora.'),
        node(20, 'settled', 'Segunda resposta do agente.'),
      ],
    },
  }
  const calls = { setDraft: [], submit: 0 }
  let cancelCalls = 0
  const live = {
    current: {
      draft: '',
      running: false,
      chat: oldChat,
      t: (key) => key,
      inputActions: {
        setDraft(text) {
          calls.setDraft.push(text)
          live.current.draft = text
        },
        submit() {
          calls.submit += 1
          live.current.draft = ''
        },
      },
    },
  }
  const state = {
    sessionId: null, phase: 'idle', error: null, transcript: '', interim: '', reply: '',
    level: 0, notice: null, voices: [], voiceId: '', maxSpeakChars: 1800, backendChoice: 'piper', ttsBackend: '',
  }
  const runtime = {
    getState() { return state },
    set(patch) { Object.assign(state, patch) },
    clear(patch = {}) { Object.assign(state, { sessionId: null, phase: 'idle', error: null, transcript: '', interim: '', reply: '', level: 0, notice: null }, patch) },
    cancelTurn() { cancelCalls += 1; return Promise.resolve({ ok: true }) },
  }
  const controller = internals.createController(runtime, { sessionId: 's1', live })
  const waitFor = async (predicate, timeout = 2500) => {
    const started = Date.now()
    while (!predicate()) {
      if (Date.now() - started > timeout) throw new Error('waitFor timed out in phase ' + state.phase)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  try {
    controller.toggle()
    assert.equal(state.phase, 'requesting')
    await waitFor(() => wsInstances.length === 1)
    await waitFor(() => state.voices.length === 1)
    assert.equal(state.ttsBackend, 'piper')
    const ws = wsInstances[0]
    assert.ok(ws.url.startsWith('wss://api.elevenlabs.io/v1/speech-to-text/realtime'))
    assert.ok(ws.url.includes('token=token-1'))
    assert.ok(ws.url.includes('language_code=pt'))
    ws.readyState = 1
    ws.onopen?.()
    ws.onmessage({ data: JSON.stringify({ message_type: 'session_started' }) })
    assert.equal(state.phase, 'listening')
    ws.onmessage({ data: JSON.stringify({ message_type: 'partial_transcript', text: 'olá' }) })
    assert.equal(state.interim, 'olá')
    ws.onmessage({ data: JSON.stringify({ message_type: 'committed_transcript', text: 'olá, tudo bem?' }) })
    await waitFor(() => calls.submit === 1)
    assert.deepEqual(calls.setDraft, ['olá, tudo bem?'])
    assert.equal(state.phase, 'thinking')
    assert.equal(state.transcript, 'olá, tudo bem?')

    live.current.running = true
    live.current.chat = runningChat
    controller.sync()
    await waitFor(() => ttsCalls.length === 1)
    await waitFor(() => audioInstances.length === 1)
    assert.equal(ttsCalls[0].text, 'Olá!')
    assert.equal(ttsCalls[0].voiceId, 'voz-pt')
    assert.equal(ttsCalls[0].backend, 'piper')
    assert.equal(state.phase, 'speaking', 'first sentence should start before the turn ends')
    live.current.running = false
    live.current.chat = newChat
    controller.sync()
    audioInstances[0].onended?.()
    await waitFor(() => ttsCalls.length === 2)
    await waitFor(() => audioInstances.length === 2)
    assert.equal(ttsCalls[1].text, 'O agente está falando agora.')
    audioInstances[1].onended?.()
    await waitFor(() => wsInstances.length === 2)
    const ws2 = wsInstances[1]
    assert.ok(ws2.url.includes('token=token-1'))
    ws2.readyState = 1
    ws2.onmessage({ data: JSON.stringify({ message_type: 'session_started' }) })
    assert.equal(state.phase, 'listening')
    assert.equal(state.reply, '')
    controller.toggle()
    assert.equal(state.phase, 'idle')
    assert.equal(state.sessionId, null)

    // A draft typed during the call is never overwritten by a later transcript.
    controller.toggle()
    await waitFor(() => wsInstances.length === 3)
    const ws3 = wsInstances[2]
    ws3.readyState = 1
    ws3.onmessage({ data: JSON.stringify({ message_type: 'session_started' }) })
    live.current.draft = 'texto digitado durante a chamada'
    ws3.onmessage({ data: JSON.stringify({ message_type: 'partial_transcript', text: 'nova fala' }) })
    controller.sendNow()
    assert.equal(state.phase, 'error')
    assert.equal(state.error, 'draft-changed')
    assert.equal(calls.setDraft.length, 1)
    assert.equal(calls.submit, 1)
    assert.equal(live.current.draft, 'texto digitado durante a chamada')
    controller.dismissError()
    assert.equal(state.phase, 'idle')

    // Barge-in: voice activity while the agent is speaking stops audio,
    // cancels the active turn, and reopens listening with the onset audio.
    live.current.draft = ''
    controller.toggle()
    await waitFor(() => wsInstances.length === 4)
    const ws4 = wsInstances[3]
    ws4.readyState = 1
    ws4.onmessage({ data: JSON.stringify({ message_type: 'session_started' }) })
    assert.equal(state.phase, 'listening')
    ws4.onmessage({ data: JSON.stringify({ message_type: 'partial_transcript', text: 'segunda pergunta' }) })
    ws4.onmessage({ data: JSON.stringify({ message_type: 'committed_transcript', text: 'segunda pergunta' }) })
    await waitFor(() => calls.submit === 2)
    live.current.chat = newChat2
    live.current.running = false
    controller.sync()
    await waitFor(() => ttsCalls.length === 3)
    assert.equal(state.phase, 'speaking')
    await waitFor(() => audioInstances.length === 3)
    live.current.running = true
    await new Promise((resolve) => setTimeout(resolve, 520))
    const processor = processors[processors.length - 1]
    const loud = new Float32Array(2048).fill(0.2)
    processor.onaudioprocess({ inputBuffer: { getChannelData: () => loud } })
    await new Promise((resolve) => setTimeout(resolve, 220))
    processor.onaudioprocess({ inputBuffer: { getChannelData: () => loud } })
    await waitFor(() => state.phase === 'requesting')
    assert.equal(cancelCalls, 1)
    assert.equal(audioInstances[2].paused, true)
    assert.equal(audioInstances[2].onended, null)
    await waitFor(() => wsInstances.length === 5)
    const ws5 = wsInstances[4]
    assert.ok(ws5.url.includes('language_code=pt'))
    ws5.readyState = 1
    ws5.onmessage({ data: JSON.stringify({ message_type: 'session_started' }) })
    assert.equal(state.phase, 'listening')
    assert.equal(state.transcript, '')
    assert.ok(ws5.sent.some((message) => message.message_type === 'input_audio_chunk'))
    controller.toggle()
    assert.equal(state.phase, 'idle')
  } finally {
    controller.dispose()
    globalThis.fetch = saved.fetch
    if (saved.navigator) Object.defineProperty(globalThis, 'navigator', saved.navigator)
    URL.createObjectURL = saved.createObjectURL
    URL.revokeObjectURL = saved.revokeObjectURL
  }
})

test('a non-empty draft blocks starting the call instead of being overwritten', () => {
  const state = {
    sessionId: null, phase: 'idle', error: null, transcript: '', interim: '', reply: '',
    level: 0, notice: null, voices: [], voiceId: '', maxSpeakChars: 1800,
  }
  const runtime = {
    getState() { return state },
    set(patch) { Object.assign(state, patch) },
    clear(patch = {}) { Object.assign(state, { sessionId: null, phase: 'idle', error: null, transcript: '', interim: '', reply: '', level: 0, notice: null }, patch) },
  }
  const live = {
    current: {
      draft: 'texto que já estava aqui', running: false, chat: undefined,
      inputActions: { setDraft() {}, submit() {} },
    },
  }
  const controller = internals.createController(runtime, { sessionId: 's1', live })
  controller.toggle()
  assert.equal(state.phase, 'error')
  assert.equal(state.error, 'draft-not-empty')
  assert.equal(state.sessionId, 's1')
  controller.dispose()
})
