import test from 'node:test'
import assert from 'node:assert/strict'
import { createPdfQueue } from '../src/pdf.js'

test('single-slot deployments queue the next PDF until the browser is released', async () => {
  const first = Promise.withResolvers()
  const started = []
  const enqueue = createPdfQueue(id => {
    started.push(id)
    return id === 1 ? first.promise : 'second'
  }, 1)
  const a = enqueue(1, new AbortController().signal)
  const b = enqueue(2, new AbortController().signal)
  assert.deepEqual(started, [1])
  first.resolve('first')
  assert.deepEqual(await Promise.all([a, b]), ['first', 'second'])
  assert.deepEqual(started, [1, 2])
})

test('PDFs start in order, skip cancellations and release slots after errors', async () => {
  const started = []
  const jobs = Array.from({ length: 6 }, () => Promise.withResolvers())
  const enqueue = createPdfQueue(id => {
    started.push(id)
    return jobs[id].promise
  })
  const controllers = jobs.map(() => new AbortController())
  const results = controllers.map((controller, id) => enqueue(id, controller.signal))
  assert.deepEqual(started, [0, 1])
  controllers[3].abort()
  await assert.rejects(results[3], { name: 'AbortError' })
  jobs[1].reject(new Error('render failed'))
  await assert.rejects(results[1], /render failed/)
  assert.deepEqual(started, [0, 1, 2])
  for (const id of [0, 2, 4, 5]) {
    jobs[id].resolve(id)
    assert.equal(await results[id], id)
  }
  assert.deepEqual(started, [0, 1, 2, 4, 5])
})
