import { describe, it, expect, afterEach, vi } from 'vitest'
import { Pigeons } from '../pigeons.js'

function captureRequests() {
  const urls: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    urls.push(String(input))
    return new Response(JSON.stringify({ data: [], has_more: false, next_cursor: null }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  return urls
}

const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('inbox list filters', () => {
  it('sends the thread filter as thread_id, the name the API reads', async () => {
    const urls = captureRequests()
    await pigeons.inboxes.messages.list('inb_1', { threadId: 'thr_1', direction: 'inbound', limit: 10 })
    const query = new URL(urls[0]).searchParams
    expect(query.get('thread_id')).toBe('thr_1')
    expect(query.has('threadId')).toBe(false)
    expect(query.get('direction')).toBe('inbound')
    expect(query.get('limit')).toBe('10')
  })

  it('sends one label as label', async () => {
    const urls = captureRequests()
    await pigeons.inboxes.messages.list('inb_1', { labels: ['billing'] })
    const query = new URL(urls[0]).searchParams
    expect(query.get('label')).toBe('billing')
    expect(query.has('labels')).toBe(false)
  })

  it('sends several labels as labels, with the first one as label for older servers', async () => {
    const urls = captureRequests()
    await pigeons.inboxes.list({ labels: ['team-a', 'priority'] })
    const query = new URL(urls[0]).searchParams
    expect(query.get('labels')).toBe('team-a,priority')
    expect(query.get('label')).toBe('team-a')
  })

  it('sends no query string without filters', async () => {
    const urls = captureRequests()
    await pigeons.inboxes.messages.list('inb_1')
    expect(urls[0]).toBe('http://localhost:3891/v1/inboxes/inb_1/messages')
  })
})
