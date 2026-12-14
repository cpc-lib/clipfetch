import { authState, setAuth, clearAuth } from '../stores/auth'

/**
 * 轻量 HTTP 客户端：用 XMLHttpRequest 实现本项目实际用到的请求能力
 * （baseURL / params / JSON 与 FormData 请求体 / blob 响应 / 超时 / 取消 / 上传进度），
 * 替代 axios 以缩小首屏脚本体积（api/* 的调用写法保持不变）。
 */
const DEFAULT_BASE_URL = '/api'
const DEFAULT_TIMEOUT = 300000

function buildUrl(url, baseURL, params) {
  if (/^https?:\/\//i.test(url)) return url
  const base = baseURL === undefined ? DEFAULT_BASE_URL : baseURL
  let full = base + url
  if (params) {
    const search = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null) return
      search.append(key, value)
    })
    const query = search.toString()
    if (query) full += (full.includes('?') ? '&' : '?') + query
  }
  return full
}

function makeError(config, message, extra) {
  const error = new Error(message)
  error.config = config
  return Object.assign(error, extra)
}

function parseResponse(xhr, config) {
  if (config.responseType === 'blob') return xhr.response
  const text = xhr.responseText
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** 响应头统一转小写键，供下载文件名解析使用 */
function parseHeaders(xhr) {
  const headers = {}
  const raw = xhr.getAllResponseHeaders() || ''
  raw.trim().split(/[\r\n]+/).forEach((line) => {
    const index = line.indexOf(':')
    if (index > 0) {
      headers[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim()
    }
  })
  return headers
}

/** 发出一次原始请求（不含 401 刷新重试） */
function transport(config) {
  return new Promise((resolve, reject) => {
    const { signal } = config
    if (signal?.aborted) {
      reject(makeError(config, '请求已取消', { code: 'ERR_CANCELED' }))
      return
    }

    const xhr = new XMLHttpRequest()
    xhr.open((config.method || 'get').toUpperCase(), buildUrl(config.url, config.baseURL, config.params), true)
    if (config.responseType === 'blob') xhr.responseType = 'blob'
    const timeout = config.timeout === undefined ? DEFAULT_TIMEOUT : config.timeout
    if (timeout > 0) xhr.timeout = timeout

    const headers = { ...(config.headers || {}) }
    let body = config.data
    if (body instanceof FormData) {
      // multipart 的 boundary 必须由浏览器补，手工设置反而会丢参数
      Object.keys(headers).forEach((key) => {
        if (key.toLowerCase() === 'content-type') delete headers[key]
      })
    } else if (body !== undefined && body !== null) {
      if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) {
        headers['Content-Type'] = 'application/json'
      }
      body = JSON.stringify(body)
    }
    if (authState.accessToken) headers.Authorization = `Bearer ${authState.accessToken}`
    Object.entries(headers).forEach(([key, value]) => {
      if (value !== undefined && value !== null) xhr.setRequestHeader(key, value)
    })

    if (typeof config.onUploadProgress === 'function' && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        config.onUploadProgress({
          loaded: event.loaded,
          total: event.total,
          lengthComputable: event.lengthComputable
        })
      }
    }

    const onAbort = () => xhr.abort()
    signal?.addEventListener('abort', onAbort, { once: true })
    const settle = (fn) => (payload) => {
      signal?.removeEventListener('abort', onAbort)
      fn(payload)
    }
    const done = settle(resolve)
    const fail = settle(reject)

    xhr.onload = () => {
      const data = parseResponse(xhr, config)
      const headers = parseHeaders(xhr)
      if (xhr.status >= 200 && xhr.status < 300) {
        done({ data, status: xhr.status, headers, config })
      } else {
        fail(makeError(config, `请求失败（HTTP ${xhr.status}）`, {
          response: { status: xhr.status, data, headers }
        }))
      }
    }
    xhr.onerror = () => fail(makeError(config, '网络异常，请稍后重试', {
      response: { status: 0, data: null, headers: {} }
    }))
    xhr.ontimeout = () => fail(makeError(config, '请求超时，请稍后重试', { code: 'ECONNABORTED' }))
    xhr.onabort = () => fail(makeError(config, '请求已取消', { code: 'ERR_CANCELED' }))

    try {
      xhr.send(body === undefined ? null : body)
    } catch (e) {
      fail(makeError(config, e.message || '请求发送失败'))
    }
  })
}

let refreshing = null

async function refreshTokens() {
  const resp = await transport({
    method: 'post',
    url: '/api/auth/refresh',
    baseURL: '',
    data: { refreshToken: authState.refreshToken }
  })
  return resp.data?.data
}

/** 统一入口：401 时用 refresh token 刷新并原样重试一次 */
async function request(config) {
  try {
    return await transport(config)
  } catch (error) {
    const status = error.response?.status
    if (status === 401 && authState.refreshToken && !config._retried) {
      config._retried = true
      try {
        refreshing = refreshing || refreshTokens()
        const data = await refreshing
        refreshing = null
        if (data && data.accessToken) {
          setAuth(data)
          return request(config)
        }
      } catch {
        refreshing = null
        clearAuth()
      }
    }
    throw error
  }
}

const client = {
  get: (url, config = {}) => request({ ...config, method: 'get', url }),
  delete: (url, config = {}) => request({ ...config, method: 'delete', url }),
  post: (url, data, config = {}) => request({ ...config, method: 'post', url, data }),
  put: (url, data, config = {}) => request({ ...config, method: 'put', url, data })
}

/**
 * 统一提取后端错误信息
 */
export function errMsg(error) {
  const resp = error?.response?.data
  if (resp && resp.error) return resp.error
  if (error?.code === 'ECONNABORTED') return '请求超时，请稍后重试'
  if (error?.code === 'ERR_CANCELED') return '请求已取消'
  if (error?.message) return error.message
  return '网络异常，请稍后重试'
}

export default client
