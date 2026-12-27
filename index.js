/**
 * Host half of @local/voice-call.
 *
 * Keeps the ElevenLabs API key out of the page. The browser asks this Host
 * for a short-lived realtime transcription token and for synthesized speech;
 * only the authenticated Harness page can reach these routes.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import process from 'node:process'

export const name = 'voice-call'
export const inject = ['webServer']

const BASE_PATH = '/local/voice-call'
const API_KEY_REF = 'ELEVENLABS_API_KEY'
const DEFAULT_API_BASE_URL = 'https://api.elevenlabs.io'
const DEFAULT_REALTIME_URL = 'wss://api.elevenlabs.io/v1/speech-to-text/realtime'
const DEFAULT_STT_MODEL_ID = 'scribe_v2_realtime'
const DEFAULT_TTS_MODEL_ID = 'eleven_multilingual_v2'
const MAX_BODY_BYTES = 32768
const MAX_PIPER_AUDIO_BYTES = 60 * 1024 * 1024
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_PIPER_ROOT = path.join(MODULE_DIR, 'runtime', 'piper')
const DEFAULT_PIPER_VOICES_DIR = path.join(DEFAULT_PIPER_ROOT, 'voices')
const DEFAULT_PIPER_PYTHON = path.join(
  DEFAULT_PIPER_ROOT,
  'venv',
  process.platform === 'win32' ? 'Scripts' : 'bin',
  process.platform === 'win32' ? 'python.exe' : 'python',
)
const DEFAULT_KOKORO_ROOT = path.join(MODULE_DIR, 'runtime', 'kokoro')
const DEFAULT_KOKORO_MODELS_DIR = path.join(DEFAULT_KOKORO_ROOT, 'models')
const DEFAULT_KOKORO_CACHE_DIR = path.join(DEFAULT_KOKORO_ROOT, 'cache')
const DEFAULT_KOKORO_PYTHON = path.join(
  DEFAULT_KOKORO_ROOT,
  'venv',
  process.platform === 'win32' ? 'Scripts' : 'bin',
  process.platform === 'win32' ? 'python.exe' : 'python',
)
const DEFAULT_KOKORO_MODEL = path.join(DEFAULT_KOKORO_MODELS_DIR, 'kokoro-v1.0.onnx')
const DEFAULT_KOKORO_VOICES = path.join(DEFAULT_KOKORO_MODELS_DIR, 'voices-v1.0.bin')
const KOKORO_WORKER = path.join(MODULE_DIR, 'scripts', 'kokoro_worker.py')
const KOKORO_DEFAULT_VOICE = 'pf_dora'
const KOKORO_VOICES = [
  { id: 'pf_dora', name: 'Dora · Kokoro (pt-BR, feminina)' },
  { id: 'pm_alex', name: 'Alex · Kokoro (pt-BR, masculina)' },
  { id: 'pm_santa', name: 'Santa · Kokoro (pt-BR, masculina)' },
]

function trimBaseUrl(value) {
  return String(value).replace(/\/+$/, '')
}

export function resolveConfig(config = {}, env = process.env) {
  const configured = config && typeof config === 'object' ? config : {}
  const vadSilence = Number(configured.vadSilenceThresholdSecs)
  const maxSpeak = Number(configured.maxSpeakChars)
  const piperTimeout = Number(configured.piperTimeoutMs)
  const bargeThreshold = Number(configured.bargeInThreshold)
  const bargeHold = Number(configured.bargeInHoldMs)
  const endpointDelay = Number(configured.utteranceEndDelayMs)
  const kokoroTimeout = Number(configured.kokoroTimeoutMs)
  const kokoroIdle = Number(configured.kokoroIdleMs)
  const kokoroSpeed = Number(configured.kokoroSpeed)
  const requestedBackend = typeof configured.ttsBackend === 'string'
    ? configured.ttsBackend.trim().toLowerCase()
    : 'auto'
  return {
    apiBaseUrl: trimBaseUrl(
      configured.apiBaseUrl || env.ELEVENLABS_API_BASE_URL || DEFAULT_API_BASE_URL,
    ),
    realtimeUrl: String(
      configured.realtimeUrl || env.ELEVENLABS_REALTIME_URL || DEFAULT_REALTIME_URL,
    ),
    sttModelId: String(
      configured.sttModelId || env.ELEVENLABS_STT_MODEL_ID || DEFAULT_STT_MODEL_ID,
    ),
    ttsModelId: String(
      configured.ttsModelId || env.ELEVENLABS_TTS_MODEL_ID || DEFAULT_TTS_MODEL_ID,
    ),
    commitStrategy: configured.commitStrategy === 'manual' ? 'manual' : 'vad',
    vadSilenceThresholdSecs: Number.isFinite(vadSilence) && vadSilence >= 0.3 && vadSilence <= 3
      ? vadSilence
      : 0.8,
    sampleRate: 16000,
    language: typeof configured.language === 'string' && configured.language.trim() !== ''
      ? configured.language.trim()
      : 'pt',
    voiceId: String(configured.voiceId || env.ELEVENLABS_VOICE_ID || '').trim(),
    maxSpeakChars: Number.isFinite(maxSpeak) && maxSpeak >= 100 && maxSpeak <= 10000
      ? Math.floor(maxSpeak)
      : 1800,
    ttsBackend: ['auto', 'piper', 'kokoro', 'elevenlabs'].includes(requestedBackend)
      ? requestedBackend
      : 'auto',
    piperPython: String(configured.piperPython || env.PIPER_PYTHON || DEFAULT_PIPER_PYTHON),
    piperVoicesDir: String(configured.piperVoicesDir || env.PIPER_VOICES_DIR || DEFAULT_PIPER_VOICES_DIR),
    piperTimeoutMs: Number.isFinite(piperTimeout) && piperTimeout >= 1000 && piperTimeout <= 600000
      ? Math.floor(piperTimeout)
      : 90000,
    kokoroPython: String(configured.kokoroPython || env.KOKORO_PYTHON || DEFAULT_KOKORO_PYTHON),
    kokoroModel: String(configured.kokoroModel || env.KOKORO_MODEL || DEFAULT_KOKORO_MODEL),
    kokoroVoices: String(configured.kokoroVoices || env.KOKORO_VOICES || DEFAULT_KOKORO_VOICES),
    kokoroCacheDir: String(configured.kokoroCacheDir || env.KOKORO_CACHE_DIR || DEFAULT_KOKORO_CACHE_DIR),
    kokoroLang: typeof configured.kokoroLang === 'string' && configured.kokoroLang.trim() !== ''
      ? configured.kokoroLang.trim()
      : 'pt-br',
    kokoroSpeed: Number.isFinite(kokoroSpeed) && kokoroSpeed >= 0.5 && kokoroSpeed <= 2
      ? kokoroSpeed
      : 1,
    kokoroTimeoutMs: Number.isFinite(kokoroTimeout) && kokoroTimeout >= 1000 && kokoroTimeout <= 600000
      ? Math.floor(kokoroTimeout)
      : 120000,
    kokoroIdleMs: Number.isFinite(kokoroIdle) && kokoroIdle >= 1000 && kokoroIdle <= 3600000
      ? Math.floor(kokoroIdle)
      : 180000,
    bargeInThreshold: Number.isFinite(bargeThreshold) && bargeThreshold >= 0.005 && bargeThreshold <= 0.25
      ? bargeThreshold
      : 0.035,
    bargeInHoldMs: Number.isFinite(bargeHold) && bargeHold >= 50 && bargeHold <= 1500
      ? Math.floor(bargeHold)
      : 180,
    utteranceEndDelayMs: Number.isFinite(endpointDelay) && endpointDelay >= 100 && endpointDelay <= 1500
      ? Math.floor(endpointDelay)
      : 300,
  }
}

function piperDisplayName(id) {
  const [locale, speaker, quality] = id.split('-')
  const language = locale ? locale.replace('_', '-') : ''
  const label = speaker ? speaker.charAt(0).toUpperCase() + speaker.slice(1) : id
  const meta = [language, quality].filter(Boolean).join(', ')
  return meta ? `${label} · Piper (${meta})` : `${label} · Piper`
}

function pcm16MonoToWav(pcm, sampleRate) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

function writePiperDiagnostic(message) {
  try {
    const file = path.join(MODULE_DIR, 'runtime', 'piper', 'piper-error.log')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${message}\n`, 'utf8')
  } catch { /* diagnostics must never break speech */ }
}

function writeKokoroDiagnostic(message) {
  try {
    const file = path.join(MODULE_DIR, 'runtime', 'kokoro', 'kokoro-error.log')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${message}\n`, 'utf8')
  } catch { /* diagnostics must never break speech */ }
}

function codedError(code, httpStatus = 502) {
  return Object.assign(new Error(code), { code, httpStatus })
}

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.writableEnded) return
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value)
  res.end(JSON.stringify(payload))
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += bytes.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        return
      }
      chunks.push(bytes)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error('body too large'), { code: 'body-too-large' }))
        return
      }
      if (size === 0) {
        resolve({})
        return
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('invalid json body'), { code: 'invalid-json' }))
          return
        }
        resolve(parsed)
      } catch {
        reject(Object.assign(new Error('invalid json body'), { code: 'invalid-json' }))
      }
    })
    req.on('error', reject)
  })
}

function tokenFailureForStatus(status) {
  if (status === 401 || status === 403) return codedError('invalid-key', 401)
  if (status === 402) return codedError('quota-exceeded', 402)
  if (status === 429) return codedError('rate-limit', 429)
  if (status === 404 || status >= 500) return codedError('service-unavailable', 502)
  return codedError('token-failed', 502)
}

function ttsFailureForStatus(status) {
  if (status === 401 || status === 403) return codedError('invalid-key', 401)
  if (status === 402) return codedError('quota-exceeded', 402)
  if (status === 429) return codedError('rate-limit', 429)
  if (status === 422) return codedError('tts-failed', 502)
  if (status === 404 || status >= 500) return codedError('service-unavailable', 502)
  return codedError('tts-failed', 502)
}

function voicesFromPayload(payload) {
  const rows = Array.isArray(payload?.voices) ? payload.voices : []
  return rows.flatMap((voice) => {
    if (!voice || typeof voice !== 'object') return []
    const id = typeof voice.voice_id === 'string' ? voice.voice_id : ''
    const name = typeof voice.name === 'string' && voice.name.trim() !== '' ? voice.name.trim() : id
    if (!id) return []
    const labels = voice.labels && typeof voice.labels === 'object' ? voice.labels : {}
    const verified = Array.isArray(voice.verified_languages) ? voice.verified_languages : []
    const languages = [
      labels.language,
      labels.locale,
      labels.accent,
      ...verified.map((entry) => typeof entry === 'string' ? entry : entry?.language ?? entry?.code),
    ]
      .filter((value) => typeof value === 'string')
      .map((value) => value.toLowerCase())
    return [{ id, name, languages }]
  })
}

function pickDefaultVoice(voices, preferredId) {
  if (preferredId) {
    const preferred = voices.find((voice) => voice.id === preferredId)
    if (preferred) return preferred.id
  }
  const portuguese = voices.find((voice) =>
    voice.languages.some((value) => value === 'pt' || value.startsWith('pt-') || value.includes('portug')))
  return portuguese?.id || voices[0]?.id || ''
}

/**
 * Build the Host controller with injectable credentials and fetch for tests.
 */
export function createVoiceCallHost(options = {}) {
  const env = options.env || process.env
  const config = resolveConfig(options.config, env)
  const fetchImpl = options.fetchImpl || ((...args) => globalThis.fetch(...args))
  const log = typeof options.log === 'function' ? options.log : () => {}
  const getCredentials = typeof options.getCredentials === 'function'
    ? options.getCredentials
    : () => options.credentials

  let voiceCache = null
  let voiceCacheAt = 0
  const VOICE_CACHE_MS = 5 * 60 * 1000
  const runPiper = typeof options.runPiper === 'function' ? options.runPiper : runPiperProcess
  const runKokoro = typeof options.runKokoro === 'function' ? options.runKokoro : runKokoroProcess
  let kokoroWorker = null
  let kokoroStderr = ''
  let kokoroStdout = ''
  let kokoroPending = new Map()
  let kokoroNextId = 1
  let kokoroIdleTimer = null

  function listPiperVoices() {
    let entries
    try {
      entries = fs.readdirSync(config.piperVoicesDir, { withFileTypes: true })
    } catch {
      return []
    }
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.onnx'))
      .flatMap((entry) => {
        const id = entry.name.slice(0, -'.onnx'.length)
        const modelPath = path.join(config.piperVoicesDir, entry.name)
        const configPath = path.join(config.piperVoicesDir, `${id}.onnx.json`)
        if (!fs.existsSync(configPath)) return []
        let sampleRate = 22050
        try {
          const rate = Number(JSON.parse(fs.readFileSync(configPath, 'utf8'))?.audio?.sample_rate)
          if (Number.isFinite(rate) && rate >= 8000 && rate <= 96000) sampleRate = rate
        } catch { /* keep the common Piper sample rate */ }
        return [{ id, name: piperDisplayName(id), filePath: modelPath, sampleRate }]
      })
      .sort((left, right) => left.id.localeCompare(right.id))
  }

  function piperReady() {
    return fs.existsSync(config.piperPython) && listPiperVoices().length > 0
  }

  function listKokoroVoices() {
    if (!fs.existsSync(config.kokoroModel) || !fs.existsSync(config.kokoroVoices)) return []
    return KOKORO_VOICES.map((voice) => ({ ...voice }))
  }

  function kokoroReady() {
    return fs.existsSync(config.kokoroPython)
      && fs.existsSync(KOKORO_WORKER)
      && listKokoroVoices().length > 0
  }

  function resolveTtsBackend() {
    if (config.ttsBackend === 'piper') return 'piper'
    if (config.ttsBackend === 'kokoro') return 'kokoro'
    if (config.ttsBackend === 'elevenlabs') return 'elevenlabs'
    if (kokoroReady()) return 'kokoro'
    return piperReady() ? 'piper' : 'elevenlabs'
  }

  function requestedTtsBackend(value) {
    return value === 'piper' || value === 'kokoro' || value === 'elevenlabs'
      ? value
      : resolveTtsBackend()
  }

  function runPiperProcess(text, modelPath, sampleRate = 22050) {
    return new Promise((resolve, reject) => {
      let child
      try {
        child = spawn(config.piperPython, ['-m', 'piper', '-m', modelPath, '--output-raw'], {
          windowsHide: true,
          cwd: path.dirname(config.piperPython),
          env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
          stdio: ['pipe', 'pipe', 'pipe'],
        })
      } catch (error) {
        log('could not start Piper:', error?.message || String(error))
        writePiperDiagnostic(`spawn failed: ${error?.stack || error?.message || String(error)}`)
        reject(codedError('piper-unavailable', 503))
        return
      }
      let settled = false
      let timer = null
      let stderr = ''
      let size = 0
      const chunks = []
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        callback(value)
      }
      timer = setTimeout(() => {
        try { child.kill() } catch { /* already stopped */ }
        finish(reject, codedError('piper-timeout', 504))
      }, config.piperTimeoutMs)
      child.on('error', (error) => {
        log('could not start Piper:', error?.message || String(error))
        writePiperDiagnostic(`child error: ${error?.stack || error?.message || String(error)}`)
        finish(reject, codedError('piper-unavailable', 503))
      })
      child.stdout.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_PIPER_AUDIO_BYTES) {
          try { child.kill() } catch { /* already stopped */ }
          finish(reject, codedError('tts-too-large', 502))
          return
        }
        chunks.push(chunk)
      })
      child.stderr.on('data', (chunk) => {
        if (stderr.length < 4000) stderr += chunk.toString()
      })
      child.stdin.on('error', () => { /* the child may exit before consuming the text */ })
      child.on('close', (code) => {
        if (code !== 0) {
          log(`Piper exited with code ${code}: ${stderr.slice(0, 1000)}`)
          writePiperDiagnostic(`exit ${code}: ${stderr.slice(0, 4000)}`)
          finish(reject, codedError('piper-failed', 502))
          return
        }
        const pcm = Buffer.concat(chunks)
        if (pcm.length < 2) {
          log('Piper returned no WAV audio:', stderr.slice(0, 1000))
          writePiperDiagnostic(`empty audio: ${stderr.slice(0, 4000)}`)
          finish(reject, codedError('piper-failed', 502))
          return
        }
        finish(resolve, pcm16MonoToWav(pcm, sampleRate))
      })
      try {
        child.stdin.end(String(text), 'utf8')
      } catch (error) {
        log('could not send text to Piper:', error?.message || String(error))
        writePiperDiagnostic(`stdin failed: ${error?.stack || error?.message || String(error)}`)
        finish(reject, codedError('piper-failed', 502))
      }
    })
  }

  function settleKokoro(id, error, audio) {
    const pending = kokoroPending.get(id)
    if (!pending) return
    kokoroPending.delete(id)
    if (pending.timer) clearTimeout(pending.timer)
    if (error) pending.reject(error)
    else pending.resolve(audio)
    scheduleKokoroIdle()
  }

  function scheduleKokoroIdle() {
    if (kokoroIdleTimer) clearTimeout(kokoroIdleTimer)
    if (kokoroPending.size > 0 || !kokoroWorker) return
    kokoroIdleTimer = setTimeout(() => {
      kokoroIdleTimer = null
      if (kokoroPending.size === 0) stopKokoroWorker('kokoro-failed')
    }, config.kokoroIdleMs)
    kokoroIdleTimer.unref?.()
  }

  function stopKokoroWorker(reason = 'kokoro-failed') {
    if (kokoroIdleTimer) {
      clearTimeout(kokoroIdleTimer)
      kokoroIdleTimer = null
    }
    const child = kokoroWorker
    kokoroWorker = null
    kokoroStdout = ''
    for (const pending of kokoroPending.values()) {
      if (pending.timer) clearTimeout(pending.timer)
      pending.reject(codedError(reason, 502))
    }
    kokoroPending.clear()
    if (child) {
      try { child.kill() } catch { /* already stopped */ }
    }
  }

  function handleKokoroLine(line) {
    const trimmed = line.trim()
    if (!trimmed) return
    let message
    try {
      message = JSON.parse(trimmed)
    } catch {
      log('Kokoro worker wrote unexpected output:', trimmed.slice(0, 200))
      return
    }
    if (!message || message.ready || !message.id) return
    const pending = kokoroPending.get(message.id)
    if (!pending) return
    if (!message.ok) {
      log('Kokoro synthesis failed:', message.error || 'unknown error')
      writeKokoroDiagnostic(`synthesis failed: ${message.error || 'unknown error'}`)
      settleKokoro(message.id, codedError('kokoro-failed', 502))
      return
    }
    const file = typeof message.path === 'string' ? message.path : ''
    if (!file) {
      settleKokoro(message.id, codedError('kokoro-failed', 502))
      return
    }
    fs.promises.readFile(file).then((audio) => {
      fs.promises.unlink(file).catch(() => {})
      if (!audio || audio.length < 44) {
        settleKokoro(message.id, codedError('kokoro-failed', 502))
        return
      }
      settleKokoro(message.id, null, audio)
    }).catch((error) => {
      log('could not read Kokoro audio:', error?.message || String(error))
      writeKokoroDiagnostic(`read failed: ${error?.stack || error?.message || String(error)}`)
      settleKokoro(message.id, codedError('kokoro-failed', 502))
    })
  }

  function ensureKokoroWorker() {
    if (kokoroWorker && kokoroWorker.exitCode === null) return kokoroWorker
    if (!kokoroReady()) throw codedError('kokoro-unavailable', 503)
    fs.mkdirSync(config.kokoroCacheDir, { recursive: true })
    let child
    try {
      child = spawn(
        config.kokoroPython,
        [KOKORO_WORKER, config.kokoroModel, config.kokoroVoices, config.kokoroCacheDir],
        {
          windowsHide: true,
          cwd: path.dirname(config.kokoroPython),
          env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
          stdio: ['pipe', 'pipe', 'pipe'],
        },
      )
    } catch (error) {
      log('could not start Kokoro:', error?.message || String(error))
      writeKokoroDiagnostic(`spawn failed: ${error?.stack || error?.message || String(error)}`)
      throw codedError('kokoro-unavailable', 503)
    }
    kokoroWorker = child
    kokoroStdout = ''
    kokoroStderr = ''
    child.stdout.on('data', (chunk) => {
      kokoroStdout += chunk.toString('utf8')
      let index
      while ((index = kokoroStdout.indexOf('\n')) >= 0) {
        const line = kokoroStdout.slice(0, index)
        kokoroStdout = kokoroStdout.slice(index + 1)
        handleKokoroLine(line)
      }
      if (kokoroStdout.length > 1024 * 1024) kokoroStdout = kokoroStdout.slice(-4096)
    })
    child.stderr.on('data', (chunk) => {
      kokoroStderr += chunk.toString()
      if (kokoroStderr.length > 8000) kokoroStderr = kokoroStderr.slice(-8000)
    })
    child.stdin.on('error', () => { /* the worker may exit before reading a request */ })
    child.on('error', (error) => {
      log('Kokoro worker error:', error?.message || String(error))
      writeKokoroDiagnostic(`worker error: ${error?.stack || error?.message || String(error)}`)
      if (kokoroWorker === child) stopKokoroWorker('kokoro-unavailable')
    })
    child.on('close', (code) => {
      if (kokoroWorker !== child) return
      if (code !== 0 && code !== null) {
        log(`Kokoro worker exited with code ${code}: ${kokoroStderr.slice(0, 1000)}`)
        writeKokoroDiagnostic(`exit ${code}: ${kokoroStderr.slice(0, 4000)}`)
      }
      if (kokoroIdleTimer) {
        clearTimeout(kokoroIdleTimer)
        kokoroIdleTimer = null
      }
      kokoroWorker = null
      kokoroStdout = ''
      for (const pending of kokoroPending.values()) {
        if (pending.timer) clearTimeout(pending.timer)
        pending.reject(codedError('kokoro-failed', 502))
      }
      kokoroPending.clear()
    })
    return child
  }

  function runKokoroProcess(text, voice, speed, lang) {
    return new Promise((resolve, reject) => {
      let child
      try {
        child = ensureKokoroWorker()
      } catch (error) {
        reject(error)
        return
      }
      const id = kokoroNextId++
      if (kokoroIdleTimer) {
        clearTimeout(kokoroIdleTimer)
        kokoroIdleTimer = null
      }
      const timer = setTimeout(() => {
        if (!kokoroPending.has(id)) return
        kokoroPending.delete(id)
        stopKokoroWorker('kokoro-failed')
        reject(codedError('kokoro-timeout', 504))
      }, config.kokoroTimeoutMs)
      kokoroPending.set(id, { resolve, reject, timer })
      try {
        child.stdin.write(JSON.stringify({ id, text, voice, speed, lang }) + '\n')
      } catch (error) {
        clearTimeout(timer)
        kokoroPending.delete(id)
        reject(codedError('kokoro-failed', 502))
      }
    })
  }

  async function resolveKey() {
    const store = getCredentials()
    if (store) {
      try {
        const hit = await store.resolve(API_KEY_REF)
        const value = hit && typeof hit === 'object' && 'value' in hit ? hit.value : hit
        if (typeof value === 'string' && value.trim() !== '') return { key: value.trim(), source: 'stored' }
      } catch (error) {
        log('could not read credentials:', error?.message || String(error))
        return { error: 'credentials-unavailable' }
      }
    }
    const fallback = env[API_KEY_REF]
    if (typeof fallback === 'string' && fallback.trim() !== '') return { key: fallback.trim(), source: 'environment' }
    return {}
  }

  async function describeStatus() {
    const store = getCredentials()
    if (!store) {
      const configured = typeof env[API_KEY_REF] === 'string' && env[API_KEY_REF].trim() !== ''
      return { configured, ...(configured ? { source: 'environment' } : {}), writable: false, canStore: false }
    }
    try {
      const info = await store.describe(API_KEY_REF)
      return {
        configured: Boolean(info?.configured),
        ...(info?.source ? { source: info.source } : {}),
        ...(info?.masked ? { masked: info.masked } : {}),
        writable: info?.writable !== false,
        canStore: true,
      }
    } catch (error) {
      log('could not describe credentials:', error?.message || String(error))
      return null
    }
  }

  async function requestJson(url, init) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetchImpl(url, { ...init, signal: controller.signal })
      let data = null
      try { data = await response.json() } catch { /* upstream returned no JSON */ }
      return { response, data }
    } catch (error) {
      if (error?.name === 'AbortError') throw codedError('timeout', 504)
      log('could not reach ElevenLabs:', error?.message || String(error))
      throw codedError('network-error', 502)
    } finally {
      clearTimeout(timeout)
    }
  }

  async function createToken() {
    const resolved = await resolveKey()
    if (resolved.error) throw codedError(resolved.error, 503)
    if (!resolved.key) throw codedError('missing-key', 400)
    const { response, data } = await requestJson(
      `${config.apiBaseUrl}/v1/single-use-token/realtime_scribe`,
      {
        method: 'POST',
        headers: { accept: 'application/json', 'xi-api-key': resolved.key },
      },
    )
    if (!response.ok) {
      log(`ElevenLabs token request failed with HTTP ${response.status}`)
      throw tokenFailureForStatus(response.status)
    }
    if (typeof data?.token !== 'string' || data.token.trim() === '') {
      log('ElevenLabs token response contained no token')
      throw codedError('invalid-token-response', 502)
    }
    return { token: data.token }
  }

  async function listVoices() {
    if (voiceCache && Date.now() - voiceCacheAt < VOICE_CACHE_MS) return voiceCache
    const resolved = await resolveKey()
    if (resolved.error) throw codedError(resolved.error, 503)
    if (!resolved.key) throw codedError('missing-key', 400)
    const { response, data } = await requestJson(`${config.apiBaseUrl}/v1/voices`, {
      method: 'GET',
      headers: { accept: 'application/json', 'xi-api-key': resolved.key },
    })
    if (!response.ok) {
      log(`ElevenLabs voices request failed with HTTP ${response.status}`)
      if (response.status === 401 || response.status === 403) throw codedError('invalid-key', 401)
      if (response.status === 429) throw codedError('rate-limit', 429)
      throw codedError('voices-failed', 502)
    }
    const voices = voicesFromPayload(data)
    if (voices.length === 0) throw codedError('no-voices', 502)
    const defaultVoiceId = pickDefaultVoice(voices, config.voiceId)
    voiceCache = {
      voices: voices.map(({ id, name }) => ({ id, name })),
      defaultVoiceId,
    }
    voiceCacheAt = Date.now()
    return voiceCache
  }

  async function synthesize(text, requestedVoiceId) {
    if (typeof text !== 'string' || text.trim() === '') throw codedError('empty-text', 400)
    const spoken = text.trim()
    if (spoken.length > config.maxSpeakChars) throw codedError('text-too-long', 400)
    const resolved = await resolveKey()
    if (resolved.error) throw codedError(resolved.error, 503)
    if (!resolved.key) throw codedError('missing-key', 400)
    let voiceId = typeof requestedVoiceId === 'string' ? requestedVoiceId.trim() : ''
    if (!voiceId) {
      try {
        voiceId = (await listVoices()).defaultVoiceId
      } catch (error) {
        if (error?.code === 'invalid-key' || error?.code === 'missing-key') throw error
        log('could not resolve a default voice:', error?.message || String(error))
      }
    }
    if (!voiceId) throw codedError('missing-voice', 400)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 60000)
    try {
      const response = await fetchImpl(
        `${config.apiBaseUrl}/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: {
            accept: 'audio/mpeg',
            'content-type': 'application/json',
            'xi-api-key': resolved.key,
          },
          body: JSON.stringify({
            text: spoken,
            model_id: config.ttsModelId,
          }),
          signal: controller.signal,
        },
      )
      if (!response.ok) {
        log(`ElevenLabs speech request failed with HTTP ${response.status}`)
        throw ttsFailureForStatus(response.status)
      }
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length === 0) throw codedError('tts-failed', 502)
      return bytes
    } catch (error) {
      if (error?.name === 'AbortError') throw codedError('timeout', 504)
      if (error?.code) throw error
      log('could not reach ElevenLabs speech:', error?.message || String(error))
      throw codedError('network-error', 502)
    } finally {
      clearTimeout(timeout)
    }
  }

  async function listConfiguredVoices(requestedBackend) {
    const backend = requestedTtsBackend(requestedBackend)
    if (backend === 'piper') {
      const voices = listPiperVoices()
      if (!fs.existsSync(config.piperPython) || voices.length === 0) {
        throw codedError('piper-unavailable', 503)
      }
      const ids = new Set(voices.map((voice) => voice.id))
      const preferred = config.voiceId && ids.has(config.voiceId) ? config.voiceId : ''
      const femaleDefault = voices.find((voice) => /helena/i.test(voice.id))?.id
        || voices.find((voice) => /pt[_-]?br/i.test(voice.id))?.id
        || voices[0].id
      return {
        backend,
        voices: voices.map(({ id, name }) => ({ id, name })),
        defaultVoiceId: preferred || femaleDefault,
      }
    }
    if (backend === 'kokoro') {
      const voices = listKokoroVoices()
      if (!kokoroReady() || voices.length === 0) throw codedError('kokoro-unavailable', 503)
      const ids = new Set(voices.map((voice) => voice.id))
      const preferred = config.voiceId && ids.has(config.voiceId) ? config.voiceId : ''
      return {
        backend,
        voices: voices.map(({ id, name }) => ({ id, name })),
        defaultVoiceId: preferred || KOKORO_DEFAULT_VOICE,
      }
    }
    return { backend, ...(await listVoices()) }
  }

  async function synthesizePiper(text, requestedVoiceId) {
    if (typeof text !== 'string' || text.trim() === '') throw codedError('empty-text', 400)
    const spoken = text.trim()
    if (spoken.length > config.maxSpeakChars) throw codedError('text-too-long', 400)
    if (!fs.existsSync(config.piperPython)) throw codedError('piper-unavailable', 503)
    const voices = listPiperVoices()
    if (voices.length === 0) throw codedError('piper-unavailable', 503)
    const voice = voices.find((entry) => entry.id === requestedVoiceId)
      || voices.find((entry) => entry.id === config.voiceId)
      || voices[0]
    const audio = await runPiper(spoken, voice.filePath, voice.sampleRate)
    if (!audio || audio.length < 44) throw codedError('piper-failed', 502)
    return audio
  }

  async function synthesizeKokoro(text, requestedVoiceId) {
    if (typeof text !== 'string' || text.trim() === '') throw codedError('empty-text', 400)
    const spoken = text.trim()
    if (spoken.length > config.maxSpeakChars) throw codedError('text-too-long', 400)
    if (!kokoroReady()) throw codedError('kokoro-unavailable', 503)
    const voices = listKokoroVoices()
    if (voices.length === 0) throw codedError('kokoro-unavailable', 503)
    const voice = voices.find((entry) => entry.id === requestedVoiceId)
      || voices.find((entry) => entry.id === config.voiceId)
      || voices.find((entry) => entry.id === KOKORO_DEFAULT_VOICE)
      || voices[0]
    const audio = await runKokoro(spoken, voice.id, config.kokoroSpeed, config.kokoroLang)
    if (!audio || audio.length < 44) throw codedError('kokoro-failed', 502)
    return audio
  }

  async function synthesizeConfigured(text, requestedVoiceId, requestedBackend) {
    const backend = requestedTtsBackend(requestedBackend)
    if (backend === 'piper') return synthesizePiper(text, requestedVoiceId)
    if (backend === 'kokoro') return synthesizeKokoro(text, requestedVoiceId)
    return synthesize(text, requestedVoiceId)
  }

  function publicConfig() {
    return {
      realtimeUrl: config.realtimeUrl,
      modelId: config.sttModelId,
      commitStrategy: config.commitStrategy,
      vadSilenceThresholdSecs: config.vadSilenceThresholdSecs,
      sampleRate: config.sampleRate,
      audioFormat: 'pcm_16000',
      language: config.language,
      maxSpeakChars: config.maxSpeakChars,
      ttsModelId: config.ttsModelId,
      ttsBackend: resolveTtsBackend(),
      kokoroAvailable: kokoroReady(),
      bargeInThreshold: config.bargeInThreshold,
      bargeInHoldMs: config.bargeInHoldMs,
      utteranceEndDelayMs: config.utteranceEndDelayMs,
    }
  }

  async function route(req, res) {
    const url = new URL(req.url || '/', 'http://voice-call.local')
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname
    const method = (req.method || 'GET').toUpperCase()
    try {
      if (path === `${BASE_PATH}/config`) {
        if (method !== 'GET') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed' } }, { allow: 'GET' })
          return
        }
        sendJson(res, 200, { ok: true, config: publicConfig() })
        return
      }

      if (path === `${BASE_PATH}/status`) {
        if (method !== 'GET') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed' } }, { allow: 'GET' })
          return
        }
        const status = await describeStatus()
        if (!status) {
          sendJson(res, 503, { ok: false, error: { code: 'credentials-unavailable' } })
          return
        }
        sendJson(res, 200, {
          ok: true,
          status: {
            ...status,
            ttsBackend: resolveTtsBackend(),
            piperAvailable: piperReady(),
            kokoroAvailable: kokoroReady(),
          },
        })
        return
      }

      if (path === `${BASE_PATH}/token`) {
        if (method !== 'POST') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed' } }, { allow: 'POST' })
          return
        }
        sendJson(res, 200, { ok: true, ...(await createToken()) })
        return
      }

      if (path === `${BASE_PATH}/voices`) {
        if (method !== 'GET') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed' } }, { allow: 'GET' })
          return
        }
        sendJson(res, 200, { ok: true, ...(await listConfiguredVoices(url.searchParams.get('backend') || undefined)) })
        return
      }

      if (path === `${BASE_PATH}/tts`) {
        if (method !== 'POST') {
          sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed' } }, { allow: 'POST' })
          return
        }
        const body = await readJsonBody(req)
        const backend = requestedTtsBackend(body.backend)
        const audio = await synthesizeConfigured(body.text, body.voiceId, backend)
        if (!res.writableEnded) {
          res.statusCode = 200
          res.setHeader(
            'content-type',
            backend === 'piper' || backend === 'kokoro' ? 'audio/wav' : 'audio/mpeg',
          )
          res.setHeader('content-length', String(audio.length))
          res.setHeader('cache-control', 'no-store')
          res.setHeader('x-content-type-options', 'nosniff')
          res.end(audio)
        }
        return
      }

      sendJson(res, 404, { ok: false, error: { code: 'not-found' } })
    } catch (error) {
      const status = typeof error?.httpStatus === 'number' ? error.httpStatus : 500
      const code = typeof error?.code === 'string' ? error.code : 'internal-error'
      if (code === 'body-too-large') {
        sendJson(res, 413, { ok: false, error: { code } })
        return
      }
      if (code === 'invalid-json') {
        sendJson(res, 400, { ok: false, error: { code } })
        return
      }
      if (status >= 500) log('route failed:', error?.message || String(error))
      sendJson(res, status, { ok: false, error: { code } })
    }
  }

  return {
    config: publicConfig(),
    describeStatus,
    createToken,
    listVoices,
    synthesize,
    listPiperVoices,
    listKokoroVoices,
    listConfiguredVoices,
    synthesizePiper,
    synthesizeKokoro,
    synthesizeConfigured,
    resolveTtsBackend,
    requestedTtsBackend,
    piperReady,
    kokoroReady,
    handle: route,
  }
}

export function apply(ctx, config = {}) {
  const host = createVoiceCallHost({
    config,
    getCredentials: () => ctx.get('credentials'),
    fetchImpl: (...args) => globalThis.fetch(...args),
    log: (...args) => ctx.logger?.warn?.(...args),
  })
  try {
    const resolved = resolveConfig(config, process.env)
    const diagnostics = {
      at: new Date().toISOString(),
      cwd: process.cwd(),
      execPath: process.execPath,
      versions: { node: process.versions.node, electron: process.versions.electron },
      env: {
        PYTHONHOME: process.env.PYTHONHOME ?? null,
        PYTHONPATH: process.env.PYTHONPATH ?? null,
        PYTHONUTF8: process.env.PYTHONUTF8 ?? null,
        PYTHONIOENCODING: process.env.PYTHONIOENCODING ?? null,
        TEMP: process.env.TEMP ?? null,
        TMP: process.env.TMP ?? null,
      },
      piperPython: resolved.piperPython,
      piperVoicesDir: resolved.piperVoicesDir,
      piperReady: host.piperReady(),
      kokoroPython: resolved.kokoroPython,
      kokoroModel: resolved.kokoroModel,
      kokoroVoices: resolved.kokoroVoices,
      kokoroReady: host.kokoroReady(),
      ttsBackend: host.resolveTtsBackend(),
    }
    const file = path.join(MODULE_DIR, 'runtime', 'piper', 'host-diagnostics.json')
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(diagnostics, null, 2), 'utf8')
  } catch { /* diagnostics must never block plugin activation */ }
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: BASE_PATH,
    auth: 'required',
    handler: host.handle,
  }))
}
