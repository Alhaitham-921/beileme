import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer, nextTick } from 'vue'
import { usePracticeSpeech } from '../../src/composables/usePracticeSpeech.js'
import http from '../../src/api/client.js'
import { nativeSpeech } from '../../src/utils/speechSynthesis.js'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const until = async (predicate) => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (predicate()) return
    await delay(5)
  }
  assert.fail('Timed out waiting for mock microphone lifecycle')
}

function mountSpeech(t, { getUserMedia, post, audioContext, nativePlayback, binaryUpload = false } = {}) {
  const originalGlobals = new Map(['window', 'document', 'navigator', 'MediaRecorder', 'FileReader', 'SpeechSynthesisUtterance', 'requestAnimationFrame', 'cancelAnimationFrame'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  const originalGet = http.get, originalPost = http.post
  const originalNativeSpeech = { ...nativeSpeech }
  if (nativePlayback) Object.assign(nativeSpeech, { isSupported: () => true, ...nativePlayback })
  const tracks = [], requests = [], recorders = [], spoken = []
  const listeners = new Map()
  class Recorder {
    static isTypeSupported(type) { return type.startsWith('audio/webm') }
    constructor(stream, options) { this.stream = stream; this.options = options; this.state = 'inactive'; recorders.push(this) }
    start() { this.state = 'recording' }
    stop() {
      this.state = 'inactive'
      queueMicrotask(() => {
        this.ondataavailable?.({ data: new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...new Array(28).fill(0)])]) })
        this.onstop?.()
      })
    }
  }
  const defaultGetUserMedia = async () => {
    const track = { stopped: 0, stop() { this.stopped += 1 } }
    tracks.push(track)
    return { getTracks: () => [track] }
  }
  const globals = {
    window: { AudioContext: audioContext, isSecureContext: true, addEventListener(name, fn) { listeners.set(name, fn) }, removeEventListener(name) { listeners.delete(name) }, speechSynthesis: { cancel() {}, getVoices: () => [{ lang: 'en-US' }], speak(message) { spoken.push(message); message.onstart?.() } } },
    requestAnimationFrame: (fn) => setTimeout(fn, 10),
    cancelAnimationFrame: (id) => clearTimeout(id),
    document: { hidden: false, addEventListener(name, fn) { listeners.set(name, fn) }, removeEventListener(name) { listeners.delete(name) } },
    navigator: { mediaDevices: { getUserMedia: getUserMedia || defaultGetUserMedia } },
    MediaRecorder: Recorder,
    FileReader: class {
      readAsDataURL(blob) { blob.arrayBuffer().then((buffer) => { this.result = `data:audio/webm;base64,${Buffer.from(buffer).toString('base64')}`; this.onload?.() }) }
    },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text } },
  }
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
  http.get = async (path) => {
    assert.equal(path, '/speech/status')
    return { configured: true, maxSeconds: 60, maxBytes: 2097152, remaining: 100, binaryUpload }
  }
  http.post = async (path, options) => {
    requests.push({ path, ...options })
    return post ? post(path, options) : { text: 'I want to 在河边走一走', remaining: 99 }
  }
  const renderer = createRenderer({
    createComment: () => ({}), insert: () => {}, remove: () => {}, parentNode: () => null, nextSibling: () => null,
  })
  let speech
  const app = renderer.createApp({ setup() { speech = usePracticeSpeech(); return () => null } })
  app.mount({})
  t.after(() => {
    app.unmount()
    http.get = originalGet
    http.post = originalPost
    Object.assign(nativeSpeech, originalNativeSpeech)
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })
  return { speech, app, tracks, requests, recorders, spoken, listeners, defaultGetUserMedia }
}

test('microphone stops tracks and returns an editable mixed-language transcript without posting dialogue', async (t) => {
  const { speech, tracks, requests, spoken } = mountSpeech(t)
  await nextTick()
  assert.equal(speech.available.value, true)
  await speech.start()
  assert.equal(speech.isRecording.value, true)
  await delay(220)
  speech.stop()
  assert.ok(tracks[0].stopped > 0)
  await until(() => speech.transcript.value)
  assert.equal(speech.transcript.value, 'I want to 在河边走一走')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/speech/transcribe')
  assert.equal(requests[0].body.mimeType, 'audio/webm;codecs=opus')
  assert.equal(speech.isTranscribing.value, false)
  speech.speak('Beautiful day!', { rate: 0.75 })
  assert.equal(spoken[0].rate, 0.75)
  speech.stopSpeaking()
  assert.equal(speech.isSpeaking.value, false)
})

test('a rejected binary upload uses the same recording through the JSON endpoint', async t => {
  const { speech, requests } = mountSpeech(t, {
    binaryUpload: true,
    post(path) {
      if (path === '/speech/transcribe-audio') throw Object.assign(new Error('Binary upload rejected'), { status: 415 })
      return { text: 'Can I check in?' }
    },
  })
  await nextTick()
  await speech.start()
  await delay(220)
  speech.stop()
  await until(() => speech.transcript.value)
  assert.deepEqual(requests.map(call => call.path), ['/speech/transcribe-audio', '/speech/transcribe'])
  assert.deepEqual(Buffer.from(await requests[0].rawBody.arrayBuffer()), Buffer.from(requests[1].body.audioBase64, 'base64'))
  assert.equal(speech.transcript.value, 'Can I check in?')
})

test('cancel, background and recorder error release microphone without transcribing', async (t) => {
  const { speech, tracks, requests, recorders, listeners } = mountSpeech(t)
  await nextTick()
  await speech.start()
  speech.cancel()
  await nextTick()
  assert.ok(tracks[0].stopped > 0)
  await speech.start()
  document.hidden = true
  listeners.get('visibilitychange')()
  assert.ok(tracks[1].stopped > 0)
  document.hidden = false
  await speech.start()
  recorders[2].onerror({ error: new Error('recording failed') })
  assert.ok(tracks[2].stopped > 0)
  await nextTick()
  assert.equal(requests.length, 0)
  assert.equal(speech.isRecording.value, false)
})

test('late permission grant after unmount stops newly acquired stream', async (t) => {
  let grant
  const track = { stopped: false, stop() { this.stopped = true } }
  const { speech, app } = mountSpeech(t, { getUserMedia: () => new Promise((resolve) => { grant = resolve }) })
  await nextTick()
  const starting = speech.start()
  app.unmount()
  grant({ getTracks: () => [track] })
  await starting
  assert.equal(track.stopped, true)
  assert.equal(speech.isRecording.value, false)
})

test('cancel during transcription ignores late result and permission denial remains actionable', async (t) => {
  let finish
  const { speech, requests, tracks } = mountSpeech(t, { post: () => new Promise((resolve) => { finish = resolve }) })
  await nextTick()
  await speech.start()
  await delay(220)
  speech.stop()
  await until(() => requests.length === 1)
  speech.cancel()
  finish({ text: 'late transcript' })
  await nextTick()
  assert.equal(speech.transcript.value, '')
  assert.ok(tracks[0].stopped > 0)
  navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') }
  await speech.start()
  assert.match(speech.error.value, /麦克风权限/)
  assert.equal(speech.isStarting.value, false)
})

test('live meter follows actual samples and empty transcript preserves playback with accurate diagnosis', async (t) => {
  let amplitude = 0, closed = 0, disconnected = 0
  class AudioContext {
    state = 'running'
    createMediaStreamSource() { return { connect() {}, disconnect() { disconnected++ } } }
    createAnalyser() { return { fftSize: 1024, getFloatTimeDomainData(samples) { samples.fill(amplitude) } } }
    async resume() {}
    async close() { closed++ }
  }
  const { speech } = mountSpeech(t, { audioContext: AudioContext, post: async () => {
    throw Object.assign(new Error('empty'), { code: 'SPEECH_EMPTY_TRANSCRIPT' })
  } })
  await nextTick()
  await speech.start()
  assert.equal(speech.detectedSound.value, false)
  assert.ok(speech.waveform.value.every(value => value === 0))
  amplitude = 0.1
  await until(() => speech.detectedSound.value)
  assert.ok(speech.waveform.value.some(value => value > 0))
  assert.match(speech.inputStatus.value, /正在接收声音/)
  amplitude = 0
  await until(() => speech.inputLevel.value === 0)
  assert.match(speech.inputStatus.value, /已收到声音/)
  await delay(220)
  speech.stop()
  await until(() => speech.error.value)
  assert.match(speech.error.value, /麦克风已收到声音/)
  assert.ok(speech.recordingUrl.value.startsWith('blob:'))
  assert.equal(closed, 1)
  assert.equal(disconnected, 1)
  speech.cancel()
  assert.ok(speech.recordingUrl.value.startsWith('blob:'))
  speech.cancel({ discard: true })
  assert.equal(speech.recordingUrl.value, '')
})

test('explicit microphone selection uses exact device and raw input constraints', async (t) => {
  let constraints
  const { speech, defaultGetUserMedia } = mountSpeech(t, { getUserMedia: async (options) => {
    constraints = options
    return defaultGetUserMedia()
  } })
  navigator.mediaDevices.enumerateDevices = async () => [
    { kind: 'audioinput', deviceId: 'usb-mic', label: 'USB microphone' },
    { kind: 'audiooutput', deviceId: 'speaker', label: 'Speaker' },
  ]
  await nextTick()
  await speech.refreshMicrophones()
  assert.deepEqual(speech.microphones.value, [{ id: 'usb-mic', label: 'USB microphone' }])
  speech.selectedMicrophone.value = 'usb-mic'
  await speech.start()
  assert.deepEqual(constraints.audio, { channelCount:{ideal:1},sampleRate:{ideal:16000},deviceId: { exact: 'usb-mic' }, echoCancellation: false, noiseSuppression: false, autoGainControl: false })
  speech.cancel()
  speech.rawAudio.value = false
  await speech.start()
  assert.equal(constraints.audio.noiseSuppression, true)
  speech.cancel()
})

test('disconnected selected microphone reports device recovery without fallback', async (t) => {
  const { speech } = mountSpeech(t, { getUserMedia: async () => { throw new DOMException('gone', 'OverconstrainedError') } })
  await nextTick()
  speech.selectedMicrophone.value = 'gone'
  await speech.start()
  assert.match(speech.error.value, /重新选择/)
  assert.equal(speech.isRecording.value, false)
  assert.equal(speech.isStarting.value, false)
})

test('device discovery requests permission only on demand and enumerates before releasing the temporary stream', async (t) => {
  const { speech, tracks, requests, recorders } = mountSpeech(t)
  await nextTick()
  assert.equal(tracks.length, 0)
  navigator.mediaDevices.enumerateDevices = async () => tracks.some(track => !track.stopped)
    ? [{ kind: 'audioinput', deviceId: 'usb', label: 'USB microphone' }]
    : [{ kind: 'audioinput', deviceId: '', label: '' }]
  await speech.refreshMicrophones()
  assert.deepEqual(speech.microphones.value, [])
  assert.equal(tracks.length, 0)
  await speech.refreshMicrophones({ requestPermission: true })
  assert.deepEqual(speech.microphones.value, [{ id: 'usb', label: 'USB microphone' }])
  assert.equal(tracks[0].stopped, 1)
  assert.equal(speech.isRefreshingMicrophones.value, false)
  assert.equal(requests.length, 0)
  assert.equal(recorders.length, 0)
})

test('device discovery reports denied permission and insecure origins', async (t) => {
  const { speech } = mountSpeech(t, { getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError') } })
  navigator.mediaDevices.enumerateDevices = async () => []
  await speech.refreshMicrophones({ requestPermission: true })
  assert.match(speech.deviceError.value, /麦克风权限/)
  assert.equal(speech.isRefreshingMicrophones.value, false)
  window.isSecureContext = false
  await speech.refreshMicrophones({ requestPermission: true })
  assert.match(speech.deviceError.value, /HTTPS 或 localhost/)
})

test('device discovery releases temporary tracks when enumeration fails', async (t) => {
  const { speech, tracks } = mountSpeech(t)
  navigator.mediaDevices.enumerateDevices = async () => { throw new Error('cannot enumerate') }
  await speech.refreshMicrophones({ requestPermission: true })
  assert.equal(tracks[0].stopped, 1)
  assert.match(speech.deviceError.value, /cannot enumerate/)
  assert.equal(speech.isRefreshingMicrophones.value, false)
})

test('late device-discovery permission after unmount releases tracks without enumerating', async (t) => {
  let grant, enumerations = 0
  const track = { stopped: 0, stop() { this.stopped++ } }
  const { speech, app } = mountSpeech(t, { getUserMedia: () => new Promise(resolve => { grant = resolve }) })
  navigator.mediaDevices.enumerateDevices = async () => { enumerations++; return [] }
  const refreshing = speech.refreshMicrophones({ requestPermission: true })
  assert.equal(speech.isRefreshingMicrophones.value, true)
  await speech.start()
  assert.equal(speech.isStarting.value, false)
  app.unmount()
  grant({ getTracks: () => [track] })
  await refreshing
  assert.equal(track.stopped, 1)
  assert.equal(enumerations, 0)
})

test('native speech keeps a replacement active when an older call completes and reports engine recovery', async (t) => {
  const calls = []
  let stops = 0
  const { speech, spoken } = mountSpeech(t, { nativePlayback: {
    stop: async () => { stops++ },
    speak: (text, rate) => new Promise((resolve, reject) => { calls.push({ text, rate, resolve, reject }) }),
  } })
  await nextTick()
  speech.speak('First sentence', { rate: 0.8 })
  assert.equal(speech.isSpeaking.value, true)
  speech.speak('Second sentence', { rate: 1.1 })
  assert.equal(calls[1].rate, 1.1)
  calls[0].resolve({ cancelled: true })
  await delay(0)
  assert.equal(speech.isSpeaking.value, true)
  calls[1].reject(new Error('手机缺少英语语音包，请下载英语语音。'))
  await delay(0)
  assert.equal(speech.isSpeaking.value, false)
  assert.match(speech.error.value, /英语语音包/)
  assert.equal(spoken.length, 0)
  speech.speak('Third sentence')
  speech.stopSpeaking()
  calls[2].resolve({ cancelled: true })
  await delay(0)
  assert.equal(speech.isSpeaking.value, false)
  assert.ok(stops >= 4)
})

test('native app pagehide stops microphone without requiring document.hidden to change', async (t) => {
  const { speech, tracks, listeners } = mountSpeech(t)
  await nextTick()
  await speech.start()
  assert.equal(document.hidden, false)
  listeners.get('pagehide')()
  assert.ok(tracks[0].stopped > 0)
  assert.equal(speech.isRecording.value, false)
  assert.match(speech.error.value, /后台/)
})

test('native microphone denial points to app permissions', async (t) => {
  const { speech } = mountSpeech(t, {
    getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError') },
    nativePlayback: { stop: async () => {} },
  })
  await nextTick()
  await speech.start()
  assert.match(speech.error.value, /系统设置.*背了么.*麦克风/)
})


test('failed recognition retains the same audio for retry and exposes upload/recognition phases',async t=>{
 let attempts=0,finish
 const {speech,requests}=mountSpeech(t,{post:async(path,options)=>{attempts++;options.onUploadComplete?.();if(attempts===1)throw Object.assign(new Error('识别超时'),{code:'TIMEOUT'});return new Promise(resolve=>{finish=resolve})}})
 await nextTick();await speech.start();await delay(220);speech.stop();await until(()=>speech.error.value)
 const preview=speech.recordingUrl.value;assert.ok(preview.startsWith('blob:'));assert.equal(speech.canRetry.value,true);assert.match(speech.error.value,/已保留/)
 const pending=speech.retryTranscription();await until(()=>attempts===2);assert.equal(speech.phase.value,'recognizing');assert.equal(requests[0].body.audioBase64,requests[1].body.audioBase64);assert.equal(speech.recordingUrl.value,preview)
 finish({text:'I have a reservation.'});await pending;assert.equal(speech.transcript.value,'I have a reservation.');assert.equal(speech.phase.value,'idle')
})

test('cancel during recognition aborts the request, retains audio and ignores the old result after retry',async t=>{
 const jobs=[];const {speech,requests}=mountSpeech(t,{post:()=>new Promise(resolve=>jobs.push(resolve))})
 await nextTick();await speech.start();await delay(220);speech.stop();await until(()=>jobs.length===1)
 const preview=speech.recordingUrl.value;speech.cancel();assert.equal(requests[0].signal.aborted,true);assert.equal(speech.recordingUrl.value,preview)
 const pending=speech.retryTranscription();await until(()=>jobs.length===2);jobs[0]({text:'stale'});await nextTick();assert.equal(speech.transcript.value,'');assert.equal(speech.isTranscribing.value,true)
 jobs[1]({text:'new result'});await pending;assert.equal(speech.transcript.value,'new result')
})
