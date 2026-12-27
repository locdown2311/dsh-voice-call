import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createVoiceCallHost, resolveConfig } from '../index.js'

const KEY = 'test-key'
const TEST_DIR = path.dirname(fileURLToPath(import.meta.url))

function makePiperVoicesDir() {
  const dir = fs.mkdtempSync(path.join(TEST_DIR, '.tmp-piper-'))
  fs.writeFileSync(path.join(dir, 'pt_BR-faber-medium.onnx'), Buffer.alloc(16))
  fs.writeFileSync(path.join(dir, 'pt_BR-faber-medium.onnx.json'), '{}')
  return dir
}

function makeKokoroFiles() {
  const dir = fs.mkdtempSync(path.join(TEST_DIR, '.tmp-kokoro-'))
  const model = path.join(dir, 'kokoro-v1.0.onnx')
  const voices = path.join(dir, 'voices-v1.0.bin')
  fs.writeFileSync(model, Buffer.alloc(16))
  fs.writeFileSync(voices, Buffer.alloc(16))
  return { dir, model, voices }
}

function fakeCredentials(configured = true) {
  return {
    async resolve(ref) {
      return configured && ref === 'ELEVENLABS_API_KEY' ? { value: KEY, source: 'stored' } : undefined
    },
    async describe(ref) {
      return { configured: configured && ref === 'ELEVENLABS_API_KEY', source: 'stored', writable: true }
    },
  }
}

test('config defaults are suitable for Brazilian Portuguese and protect payloads', () => {
  const config = resolveConfig({ vadSilenceThresholdSecs: 99, maxSpeakChars: 5 }, {})
  assert.equal(config.language, 'pt')
  assert.equal(config.sampleRate, 16000)
  assert.equal(config.vadSilenceThresholdSecs, 0.8)
  assert.equal(config.maxSpeakChars, 1800)
  assert.equal(config.sttModelId, 'scribe_v2_realtime')
  assert.equal(config.ttsModelId, 'eleven_multilingual_v2')
  assert.equal(config.voiceId, '')
  assert.equal(config.bargeInThreshold, 0.035)
  assert.equal(config.bargeInHoldMs, 180)
  assert.equal(config.utteranceEndDelayMs, 300)
  assert.equal(config.kokoroLang, 'pt-br')
  assert.equal(config.kokoroSpeed, 1)
  assert.equal(config.kokoroTimeoutMs, 120000)
  assert.equal(config.kokoroIdleMs, 180000)
})

test('status describes the credential without exposing its value', async () => {
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    fetchImpl: async () => { throw new Error('must not call the network') },
    env: {},
  })
  const status = await host.describeStatus()
  assert.equal(status.configured, true)
  assert.equal(status.source, 'stored')
  assert.equal(JSON.stringify(status).includes(KEY), false)
})

test('createToken requests a single-use realtime Scribe token', async () => {
  const calls = []
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    env: {},
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return {
        ok: true,
        status: 200,
        async json() { return { token: 'single-use-token' } },
      }
    },
  })
  const result = await host.createToken()
  assert.equal(result.token, 'single-use-token')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/single-use-token/realtime_scribe')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers['xi-api-key'], KEY)
})

test('missing key fails explicitly instead of making a request', async () => {
  let called = false
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(false),
    env: {},
    fetchImpl: async () => { called = true; throw new Error('must not call the network') },
  })
  await assert.rejects(() => host.createToken(), (error) => error.code === 'missing-key')
  assert.equal(called, false)
})

test('voices expose only id and name and prefer a Portuguese voice', async () => {
  const calls = []
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    env: {},
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            voices: [
              { voice_id: 'en-voice', name: 'English voice', labels: { language: 'en' }, preview_url: 'https://secret/example.mp3' },
              { voice_id: 'pt-voice', name: 'Voz brasileira', labels: { language: 'pt-BR' }, description: 'not for the page' },
            ],
          }
        },
      }
    },
  })
  const result = await host.listVoices()
  assert.equal(result.defaultVoiceId, 'pt-voice')
  assert.deepEqual(result.voices, [
    { id: 'en-voice', name: 'English voice' },
    { id: 'pt-voice', name: 'Voz brasileira' },
  ])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/voices')
  assert.equal(calls[0].init.headers['xi-api-key'], KEY)
  assert.equal(JSON.stringify(result).includes('secret'), false)
})

test('synthesize streams MP3 through the chosen voice and configured model', async () => {
  const calls = []
  const audio = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00])
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    env: {},
    fetchImpl: async (url, init) => {
      calls.push({ url, init })
      return {
        ok: true,
        status: 200,
        async arrayBuffer() { return audio },
      }
    },
  })
  const result = await host.synthesize('Olá, eu estou aqui.', 'pt-voice')
  assert.deepEqual(Buffer.from(result), audio)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/text-to-speech/pt-voice/stream?output_format=mp3_44100_128')
  assert.equal(calls[0].init.method, 'POST')
  assert.equal(calls[0].init.headers['xi-api-key'], KEY)
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    text: 'Olá, eu estou aqui.',
    model_id: 'eleven_multilingual_v2',
  })
})

test('synthesize rejects empty and overly long text before calling the network', async () => {
  let called = false
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    env: {},
    config: { maxSpeakChars: 100 },
    fetchImpl: async () => { called = true; throw new Error('must not call the network') },
  })
  await assert.rejects(() => host.synthesize('   ', 'any'), (error) => error.code === 'empty-text')
  await assert.rejects(() => host.synthesize('a'.repeat(101), 'any'), (error) => error.code === 'text-too-long')
  assert.equal(called, false)
})

test('upstream rejection is mapped to a stable error code', async () => {
  const host = createVoiceCallHost({
    getCredentials: () => fakeCredentials(true),
    env: {},
    fetchImpl: async () => ({ ok: false, status: 402, async arrayBuffer() { return new ArrayBuffer(0) } }),
  })
  await assert.rejects(() => host.synthesize('Oi', 'voz'), (error) => error.code === 'quota-exceeded')
})

test('Piper lists local voices and synthesizes without calling ElevenLabs', async () => {
  const dir = makePiperVoicesDir()
  const calls = []
  try {
    const audio = Buffer.alloc(128, 0x2a)
    const host = createVoiceCallHost({
      config: { ttsBackend: 'piper', piperPython: process.execPath, piperVoicesDir: dir },
      env: {},
      fetchImpl: async () => { throw new Error('must not call the cloud') },
      runPiper: async (text, modelPath) => {
        calls.push({ text, modelPath })
        return audio
      },
    })
    assert.equal(host.resolveTtsBackend(), 'piper')
    assert.equal(host.piperReady(), true)
    const listed = await host.listConfiguredVoices()
    assert.equal(listed.backend, 'piper')
    assert.deepEqual(listed.voices, [{ id: 'pt_BR-faber-medium', name: 'Faber · Piper (pt-BR, medium)' }])
    assert.equal(listed.defaultVoiceId, 'pt_BR-faber-medium')
    const result = await host.synthesizeConfigured('Olá, Piper!', 'voz-que-nao-existe')
    assert.deepEqual(result, audio)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].text, 'Olá, Piper!')
    assert.equal(path.basename(calls[0].modelPath), 'pt_BR-faber-medium.onnx')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Piper reports a clear error when the local runtime or voices are missing', async () => {
  const dir = makePiperVoicesDir()
  try {
    const missingVoices = createVoiceCallHost({
      config: { ttsBackend: 'piper', piperPython: process.execPath, piperVoicesDir: path.join(dir, 'missing') },
      env: {},
    })
    await assert.rejects(() => missingVoices.listConfiguredVoices(), (error) => error.code === 'piper-unavailable')
    await assert.rejects(() => missingVoices.synthesizePiper('Oi', ''), (error) => error.code === 'piper-unavailable')
    assert.equal(missingVoices.resolveTtsBackend(), 'piper')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Helena is the default Piper voice when both Brazilian voices are installed', async () => {
  const dir = makePiperVoicesDir()
  try {
    fs.writeFileSync(path.join(dir, 'pt_BR-helena-medium.onnx'), Buffer.alloc(16))
    fs.writeFileSync(path.join(dir, 'pt_BR-helena-medium.onnx.json'), JSON.stringify({ audio: { sample_rate: 22050 } }))
    const host = createVoiceCallHost({
      config: { ttsBackend: 'piper', piperPython: process.execPath, piperVoicesDir: dir },
      env: {},
    })
    const listed = await host.listConfiguredVoices('piper')
    assert.equal(listed.defaultVoiceId, 'pt_BR-helena-medium')
    assert.deepEqual(listed.voices.map((voice) => voice.id), ['pt_BR-faber-medium', 'pt_BR-helena-medium'])
    assert.equal(listed.voices.find((voice) => voice.id === 'pt_BR-helena-medium').name, 'Helena · Piper (pt-BR, medium)')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('auto backend falls back to ElevenLabs when Piper is not installed', () => {
  const host = createVoiceCallHost({
    config: {
      ttsBackend: 'auto',
      piperPython: path.join(TEST_DIR, 'nao-existe-python.exe'),
      piperVoicesDir: path.join(TEST_DIR, 'nao-existem-vozes'),
      kokoroPython: path.join(TEST_DIR, 'nao-existe-kokoro.exe'),
      kokoroModel: path.join(TEST_DIR, 'nao-existe-kokoro.onnx'),
      kokoroVoices: path.join(TEST_DIR, 'nao-existem-vozes.bin'),
    },
    env: {},
  })
  assert.equal(host.resolveTtsBackend(), 'elevenlabs')
  assert.equal(host.piperReady(), false)
  assert.equal(host.kokoroReady(), false)
})

test('the request can choose Piper or ElevenLabs independently of the default config', async () => {
  const dir = makePiperVoicesDir()
  const piperCalls = []
  const fetchCalls = []
  try {
    const host = createVoiceCallHost({
      config: { ttsBackend: 'piper', piperPython: process.execPath, piperVoicesDir: dir },
      env: {},
      getCredentials: () => fakeCredentials(true),
      runPiper: async (text) => {
        piperCalls.push(text)
        return Buffer.alloc(64, 0x11)
      },
      fetchImpl: async (url) => {
        fetchCalls.push(url)
        if (url.endsWith('/v1/voices')) {
          return { ok: true, status: 200, async json() { return { voices: [{ voice_id: 'cloud-voice', name: 'Cloud', labels: { language: 'pt' } }] } } }
        }
        return { ok: true, status: 200, async arrayBuffer() { return Buffer.alloc(64, 0x22) } }
      },
    })
    assert.equal(host.requestedTtsBackend('elevenlabs'), 'elevenlabs')
    assert.equal(host.requestedTtsBackend('piper'), 'piper')
    assert.equal(host.requestedTtsBackend('kokoro'), 'kokoro')
    assert.equal(host.requestedTtsBackend(undefined), 'piper')
    const cloudVoices = await host.listConfiguredVoices('elevenlabs')
    assert.equal(cloudVoices.backend, 'elevenlabs')
    assert.equal(cloudVoices.defaultVoiceId, 'cloud-voice')
    const localVoices = await host.listConfiguredVoices('piper')
    assert.equal(localVoices.backend, 'piper')
    assert.equal(localVoices.defaultVoiceId, 'pt_BR-faber-medium')
    const cloudAudio = await host.synthesizeConfigured('Voz da nuvem', 'cloud-voice', 'elevenlabs')
    assert.equal(cloudAudio[0], 0x22)
    assert.ok(fetchCalls.some((url) => url.includes('/text-to-speech/cloud-voice/')))
    assert.equal(piperCalls.length, 0)
    const localAudio = await host.synthesizeConfigured('Voz local', 'pt_BR-faber-medium', 'piper')
    assert.equal(localAudio[0], 0x11)
    assert.deepEqual(piperCalls, ['Voz local'])
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('Kokoro lists Brazilian voices and synthesizes locally without calling the cloud', async () => {
  const files = makeKokoroFiles()
  const calls = []
  try {
    const audio = Buffer.alloc(128, 0x33)
    const host = createVoiceCallHost({
      config: {
        ttsBackend: 'kokoro',
        kokoroPython: process.execPath,
        kokoroModel: files.model,
        kokoroVoices: files.voices,
      },
      env: {},
      fetchImpl: async () => { throw new Error('must not call the cloud') },
      runKokoro: async (text, voice, speed, lang) => {
        calls.push({ text, voice, speed, lang })
        return audio
      },
    })
    assert.equal(host.kokoroReady(), true)
    assert.equal(host.resolveTtsBackend(), 'kokoro')
    const listed = await host.listConfiguredVoices()
    assert.equal(listed.backend, 'kokoro')
    assert.equal(listed.defaultVoiceId, 'pf_dora')
    assert.deepEqual(listed.voices.map((voice) => voice.id), ['pf_dora', 'pm_alex', 'pm_santa'])
    const result = await host.synthesizeConfigured('Olá, Kokoro!', 'pm_alex', 'kokoro')
    assert.deepEqual(result, audio)
    assert.deepEqual(calls, [{ text: 'Olá, Kokoro!', voice: 'pm_alex', speed: 1, lang: 'pt-br' }])
  } finally {
    fs.rmSync(files.dir, { recursive: true, force: true })
  }
})

test('Kokoro reports a clear error when its runtime or model files are missing', async () => {
  const host = createVoiceCallHost({
    config: {
      ttsBackend: 'kokoro',
      kokoroPython: process.execPath,
      kokoroModel: path.join(TEST_DIR, 'nao-existe-kokoro.onnx'),
      kokoroVoices: path.join(TEST_DIR, 'nao-existem-vozes.bin'),
    },
    env: {},
  })
  await assert.rejects(() => host.listConfiguredVoices(), (error) => error.code === 'kokoro-unavailable')
  await assert.rejects(() => host.synthesizeKokoro('Oi', 'pf_dora'), (error) => error.code === 'kokoro-unavailable')
  assert.equal(host.kokoroReady(), false)
})

test('auto backend prefers Kokoro when it is installed', () => {
  const files = makeKokoroFiles()
  try {
    const host = createVoiceCallHost({
      config: {
        ttsBackend: 'auto',
        kokoroPython: process.execPath,
        kokoroModel: files.model,
        kokoroVoices: files.voices,
      },
      env: {},
    })
    assert.equal(host.kokoroReady(), true)
    assert.equal(host.resolveTtsBackend(), 'kokoro')
  } finally {
    fs.rmSync(files.dir, { recursive: true, force: true })
  }
})
