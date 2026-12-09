import { afterEach, expect, test, vi } from 'vitest'
import worker from '../../worker/index'

const url = 'https://flipos.example/api/assistant'
const issuer = 'https://test-team.cloudflareaccess.com'
const request = (token: string, origin = 'https://flipos.example') => new Request(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: origin, 'Cf-Access-Jwt-Assertion': token },
  body: JSON.stringify({ text: 'I bought a synthetic camera for 42', date: '2025-01-01' }),
})

afterEach(() => vi.unstubAllGlobals())

test('requires a signed owner Access token, origin, rate limit and valid proposal schema', async () => {
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
  const keys = await crypto.subtle.generateKey(algorithm, true, ['sign', 'verify'])
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey)
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ keys: [{ ...jwk, kid: 'test' }] })))
  const base64url = (data: ArrayBuffer | string) => (typeof data === 'string' ? btoa(data) : btoa(String.fromCharCode(...new Uint8Array(data))))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  async function token(aud = 'test-app') {
    const head = base64url(JSON.stringify({ alg: 'RS256', kid: 'test' }))
    const body = base64url(JSON.stringify({
      iss: issuer, aud: [aud], sub: 'synthetic-owner', exp: Math.floor(Date.now() / 1000) + 60, type: 'app',
    }))
    const signature = await crypto.subtle.sign(algorithm.name, keys.privateKey, new TextEncoder().encode(`${head}.${body}`))
    return `${head}.${body}.${base64url(signature)}`
  }
  const AI = { run: vi.fn(async (): Promise<unknown> => ({ response: { proposals: [
    { kind: 'purchase', name: 'Synthetic camera', date: '2025-01-01', amount: '42', payment: 'unknown' },
  ] } })) }
  const ASSISTANT_LIMIT = { limit: vi.fn(async () => ({ success: true })) }
  const env = { AI, ASSISTANT_LIMIT, ACCESS_TEAM: 'test-team', ACCESS_AUDIENCE: 'test-app', ASSETS: { fetch } }
  const signed = await token()
  expect((await worker.fetch(request(signed, 'https://other.example'), env)).status).toBe(403)
  expect((await worker.fetch(request(''), env)).status).toBe(401)
  expect((await worker.fetch(request(await token('wrong-app')), env)).status).toBe(401)
  const [head, body] = signed.split('.')
  expect((await worker.fetch(request(`${head}.${body}.AA`), env)).status).toBe(401)
  expect(AI.run).not.toHaveBeenCalled()
  ASSISTANT_LIMIT.limit.mockResolvedValueOnce({ success: false })
  expect((await worker.fetch(request(signed), env)).status).toBe(429)
  const response = await worker.fetch(request(signed), env)
  expect(response.status).toBe(200)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  AI.run.mockResolvedValueOnce({ response: { proposals: [{ kind: 'arbitrary_write' }] } })
  expect((await worker.fetch(request(signed), env)).status).toBe(502)
})
