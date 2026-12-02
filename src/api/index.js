/**
 * 接口清单。页面与 store 只调用这里的函数，不直接拼 URL，
 * 这样后端调整路径时只需改一处。
 */
import http from './client.js'
export const practice = {
  extendLength:(id,body)=>http.put(`/practice/sessions/${id}/length`,{body}),
  workflow:(id,body)=>http.post(`/practice/sessions/${id}/workflow`,{body}),
  illustrationSettings: () => http.get('/practice/illustration-settings'),
  saveIllustrationSettings: (autoImages) => http.put('/practice/illustration-settings', { body: { autoImages } }),
  illustrations: (query, options = {}) => http.get('/practice/illustrations', { query, ...options }),
  retryIllustration: (id, sceneId) => id ? http.post(`/practice/illustrations/${id}/retry`) : http.post('/practice/illustrations', { body: { sceneId } }),
  list: () => http.get('/practice'),
  generateScene: (body, options = {}) => http.post('/practice/scenes/generate', { body, timeoutMs: 150000, ...options }),
  saveScene: (body) => http.post('/practice/scenes/save', { body }),
  repeatSession: (id, body = {}) => http.post(`/practice/sessions/${encodeURIComponent(id)}/repeat`, { body, timeoutMs: 150000 }),
  submit: (body) => http.post('/practice', { body }),
  startSession: (body) => http.post('/practice/sessions', { body, timeoutMs: 150000 }),
  startImageSession: (body) => http.post('/practice/image-sessions', { body, timeoutMs: 150000 }),
  getSession: (id) => http.get(`/practice/sessions/${encodeURIComponent(id)}`, { timeoutMs: 15000 }),
  prepare: (id, body) => http.post(`/practice/sessions/${id}/preparation`, {body}),
  begin: (id, body) => http.post(`/practice/sessions/${id}/begin`, {body}),
  switchActor: (id, body) => http.post(`/practice/sessions/${id}/actor`, {body}),
  consolidate: (id, body) => http.post(`/practice/sessions/${id}/consolidation`, {body}),
  turn: (id, body, options = {}) => http.post(`/practice/sessions/${encodeURIComponent(id)}/turns`, { body, timeoutMs: 150000, ...options }),
  help: (id, body) => http.post(`/practice/sessions/${encodeURIComponent(id)}/help`, { body, timeoutMs: 150000 }),
  finish: (id) => http.post(`/practice/sessions/${encodeURIComponent(id)}/finish`, { timeoutMs: 150000 }),
  retryReport: (id) => http.post(`/practice/sessions/${encodeURIComponent(id)}/retry-report`, { timeoutMs: 150000 }),
}
export const library={
  readingCompanion:(id,chapter)=>http.get(`/library/books/${id}/translation`,{query:chapter?{chapter}:{}}),
  importCompanion:(id,body)=>http.put(`/library/books/${id}/translation`,{body,timeoutMs:60000}),
  mapCompanion:(id,body)=>http.put(`/library/books/${id}/translation/chapter`,{body}),
  removeCompanion:id=>http.del(`/library/books/${id}/translation`),
  importBook:body=>http.post('/library/books/import',{body,timeoutMs:60000}),
  removeBook:id=>http.del(`/library/books/${id}`),
  preferences:()=>http.get('/library/preferences'),
  savePreferences:body=>http.put('/library/preferences',{body}),
  explainPage:(id,body,signal)=>http.post(`/library/books/${id}/explain-page`,{body,signal,timeoutMs:135000}),
  analyseSelection:(id,body,signal)=>http.post(`/library/books/${id}/analyse-selection`,{body,signal,timeoutMs:135000}),
  explainListening:(id,attemptId)=>http.post(`/library/listening/${id}/attempts/${attemptId}/explain`,{timeoutMs:135000}),
  overview:(signal)=>http.get('/library',{signal,timeoutMs:12000,timeoutMessage:'听读目录加载超时，请重试。'}),
  lesson:(id,signal)=>http.get(`/library/listening/${id}`,{signal,timeoutMs:12000,timeoutMessage:'听力材料加载超时，请重试。'}),
  audio:(id,revision,signal)=>http.get(`/library/listening/${id}/audio`,{query:revision?{v:revision}:{},signal,timeoutMs:25000,timeoutMessage:'听力音频下载超时，请重试。',responseType:'blob'}),
  listen:(id,body)=>http.post(`/library/listening/${id}`,{body}),
  read:(id,chapter)=>http.get(`/library/books/${id}`,{query:chapter?{chapter}:{}}),
  saveReading:(id,body)=>http.put(`/library/books/${id}/progress`,{body}),
  notice:async id=>(await http.get(`/library/books/${id}/notice`)).notice,
}
export const assessment = {
  history: () => http.get('/assessment/placement', { timeoutMs: 8000 }),
  start: () => http.post('/assessment/placement', { timeoutMs: 8000 }),
  setPreference: (level) => http.put('/assessment/placement/preference', { body: { level }, timeoutMs: 8000 }),
  answer: (id, body) => http.post(`/assessment/${id}/answers`, { body, timeoutMs: 8000 }),
  report: (id, options = {}) => http.get(`/assessment/placement/${id}/report`, { timeoutMs: 12000, ...options }),
  explain: (id) => http.post(`/assessment/placement/${id}/explanation`, { timeoutMs: 150000 }),
}

export const spelling = {
  overview: () => http.get('/spelling'),
  create: (wordIds, requestKey, scheduled = false) => http.post('/spelling', { body: { wordIds, requestKey, scheduled }, timeoutMs: 30000 }),
  get: id => http.get(`/spelling/${encodeURIComponent(id)}`),
  action: (id, body) => http.post(`/spelling/${encodeURIComponent(id)}/actions`, { body }),
}
export const recall = {
  status: () => http.get('/recall', { timeoutMs: 10000 }),
  extend: () => http.post('/recall/extra', { timeoutMs: 10000 }),
  start: (mode) => http.post('/recall', { body: { mode }, timeoutMs: 10000 }),
  hint: (id, wordId) => http.post(`/recall/${id}/hint`, { body: { wordId }, timeoutMs: 10000 }),
  answer: (id, wordId, answer) => http.post(`/recall/${id}/answers`, { body: { wordId, answer }, timeoutMs: 10000 }),
}

export const auth = {
  register: (body) => http.post('/auth/register', { body, auth: false }),
  login: (body) => http.post('/auth/login', { body, auth: false }),
  refresh: (refreshToken) => http.post('/auth/refresh', { body: { refreshToken }, auth: false }),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
  changePassword: (body) => http.post('/auth/password', { body }),
}

export const profile = {
  get: () => http.get('/profile'),
  update: (body) => http.put('/profile', { body }),
  completeOnboarding: (body) => http.post('/profile/onboarding', { body }),
  wordbooks: () => http.get('/profile/wordbooks'),
  importWordbook: (body) => http.post('/profile/wordbooks', { body }),
  selectWordbook: (wordbookId) => http.put('/profile/wordbooks/current', { body: { wordbookId } }),
}

export const words = {
  lookup: (q, signal) => http.get('/words/lookup', { query: { q }, signal, timeoutMs: 12000, timeoutMessage: '词库查询超时，请重试。' }),
  lookupAi: (q, signal) => http.post('/words/lookup/ai', { body: { q }, signal, timeoutMs: 30_000 }),
  collection: (query) => http.get('/words/collections', {query}),
  collectionIds: (query) => http.get('/words/collections/ids', {query}),
  favorites: () => http.get('/words/favorites'),
  notebooks: (wordId) => http.get('/words/notebooks', { query: wordId ? { wordId } : {} }),
  createNotebook: (name) => http.post('/words/notebooks', { body: { name } }),
  notebookWords: (id) => http.get(`/words/notebooks/${id}/words`),
  favorite: (id, notebookId = 0) => http.put(`/words/${id}/favorite`, { body: { notebookId } }),
  unfavorite: (id, notebookId = 0) => http.del(`/words/${id}/favorite`, { query: { notebookId } }),
  books: () => http.get('/words/books'),
  listByBook: (code, query) => http.get(`/words/books/${code}/words`, { query }),
  detail: (id) => http.get(`/words/${id}`),
  related: (id, query) => http.get(`/words/${id}/related`, { query }),
  /** 对比记忆卡片（纯算法生成，不消耗 AI 额度） */
  contrast: (id) => http.get(`/words/${id}/contrast`),
  /** 最近学过的词，供主界面气泡彩蛋使用 */
  recent: (query) => http.get('/words/recent', { query }),
}

export const study = {
  activeCollectionReview: () => http.get('/study/review-batches/active'),
  createCollectionReview: (wordIds) => http.post('/study/review-batches', {body:{wordIds}}),
  continueCollectionReview: (id) => http.post(`/study/review-batches/${id}/continue`),
  pausedSession: () => http.get('/study/paused-session'),
  createSession: (kind = 'daily', studyMode = 'review-first', budgetMinutes = null) => http.post('/study/sessions', { body: { kind, studyMode, budgetMinutes } }),
  /** 针对指定单词开一轮「错词重练」，不受每日计划限制 */
  createReviewSession: (wordIds) => http.post('/study/review-sessions', { body: { wordIds } }),
  /** 今日错词 + 今日生成的短文（回顾页用） */
  reviewToday: () => http.get('/study/review/today'),
  getSession: (id) => http.get(`/study/sessions/${id}`),
  /**
   * 提交作答。只上报所选选项下标，由服务端判定对错，
   * 因此不要试图在前端推算答案。
   */
  answer: (sessionId, body) => http.post(`/study/sessions/${sessionId}/answers`, { body, timeoutMs: 12000 }),
  finish: (sessionId) => http.post(`/study/sessions/${sessionId}/finish`),
  errorDigest: (query) => http.get('/study/errors/digest', { query }),
}

export const plan = {
  today: () => http.get('/plan/today'),
  adjustmentPrompt: () => http.get('/plan/today/prompt'),
  adjust: (reason) => http.post('/plan/adjust', { body: { reason } }),
  calendar: (query) => http.get('/plan/calendar', { query }),
  markArticleDone: (done = true) => http.post('/plan/today/article', { body: { done } }),
  markGameDone: (done = true) => http.post('/plan/today/game', { body: { done } }),
}

export const stats = {
  overview: () => http.get('/stats/overview'),
  trend: (query) => http.get('/stats/trend', { query }),
  strength: () => http.get('/stats/strength'),
  errors: (query) => http.get('/stats/errors', { query }),
  weakSummary: (query) => http.get('/stats/weak-summary', { query }),
  hourly: (query) => http.get('/stats/hourly', { query }),
  badges: () => http.get('/stats/badges'),
}

export const content = {
  quota: () => http.get('/content/quota'),
  /** 生成前预估：本地算 token，不调用模型，成本为 0 */
  preflight: (body) => http.post('/content/preflight', { body }),
  generateArticle: (body) => http.post('/content/articles', { body }),
  generateQuiz: (body) => http.post('/content/quizzes', { body }),
  /** 批量生成易错词卡片：一次请求覆盖多个词，比逐词调用省得多 */
  generateErrorCards: (body, options = {}) => http.post('/content/error-cards', { body, timeoutMs:120000,timeoutMessage:'错词卡片等待超时。再次尝试会优先检查已生成的缓存。', ...options }),
  list: (query) => http.get('/content', { query }),
  detail: (id) => http.get(`/content/${id}`),
}

/**
 * AI 设置与用量。
 * Key 的明文永远不会回传，列表里只有打码值，用于确认「我填过哪一个」。
 */
export const ai = {
  status: () => http.get('/ai/status'),
  usage: (query) => http.get('/ai/usage', { query }),
  providers: () => http.get('/ai/providers'),
  listKeys: () => http.get('/ai/keys'),
  /** 拉取账号可用模型列表（只调 /models，不消耗 token），用于做模型下拉选择 */
  listModels: (body) => http.post('/ai/models', { body }),
  /** 只校验不保存：可以在不留下记录的前提下反复调试 Key / 地址 / 模型名 */
  verifyKey: (body) => http.post('/ai/keys/verify', { body }),
  /** 保存前服务端会先分步校验；填错了会返回 400 AI_KEY_UNVERIFIED，details 里含诊断过程 */
  saveKey: (body) => http.put('/ai/keys', { body }),
  deleteKey: (id) => http.del(`/ai/keys/${id}`),
  /** 用最小请求测试当前生效的 Key，成本几乎为 0 */
  testKey: () => http.post('/ai/keys/test'),
  /** token 额度：读取当前生效值 + 可选档位 + 实测参考值 */
  limits: () => http.get('/ai/limits'),
  /** 套用档位。可直接传 { preset: 'frugal' | 'balanced' | 'quality' } */
  saveLimits: (body) => http.put('/ai/limits', { body }),
  resetLimits: () => http.post('/ai/limits/reset'),
}

export const games = {
  record: (body) => http.post('/games/records', { body }),
  list: (query) => http.get('/games/records', { query }),
  summary: () => http.get('/games/summary'),
}

export const health = () => http.get('/health', { auth: false })

export default { auth, profile, words, study, plan, stats, content, ai, games, health }
