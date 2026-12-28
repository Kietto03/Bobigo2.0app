import { beforeEach, describe, expect, it, vi } from 'vitest'

const httpFetch = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: httpFetch }))

import { providerFetch } from '../provider-fetch'

const URL_ = 'http://10.0.0.5:11434/v1/chat/completions'
const sent = () => httpFetch.mock.calls[0][1].headers as Headers

describe('providerFetch', () => {
  beforeEach(() => httpFetch.mockReset().mockResolvedValue(new Response('{}')))

  // Empty is how plugin-http is told to leave the header out.
  it('asks for no Origin and keeps the rest of the request', async () => {
    const signal = new AbortController().signal
    await providerFetch(URL_, {
      method: 'POST',
      headers: { Authorization: 'Bearer k' },
      body: '{}',
      signal,
    })
    expect(httpFetch.mock.calls[0][0]).toBe(URL_)
    expect(httpFetch.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{}', signal })
    expect(sent().get('Origin')).toBe('')
    expect(sent().get('Authorization')).toBe('Bearer k')
  })

  it('keeps an Origin the caller set', async () => {
    await providerFetch(URL_, { headers: { origin: 'https://mine.example' } })
    expect(sent().get('Origin')).toBe('https://mine.example')
  })

  it('keeps the headers of a Request', async () => {
    await providerFetch(new Request(URL_, { headers: { 'x-a': '1' } }))
    expect(sent().get('x-a')).toBe('1')
    expect(sent().get('Origin')).toBe('')
  })
})
