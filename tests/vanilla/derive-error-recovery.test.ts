import { describe, expect, it, vi } from 'vitest'
import { atom, createStore } from 'jotai/vanilla'
import { RESET, atomWithDefault } from 'jotai/vanilla/utils'

describe('derive error recovery', () => {
  it('mounted: recovers after error when dependency changes to valid', () => {
    const store = createStore()
    const a = atom(0)
    const d = atom((get) => {
      const v = get(a)
      if (v < 0) throw new Error('negative')
      return v * 2
    })
    const cb = vi.fn()
    store.sub(d, cb)
    expect(store.get(d)).toBe(0)

    store.set(a, -1)
    cb.mockClear()

    store.set(a, 5)
    expect(store.get(d)).toBe(10)
  })

  it('unmounted: recovers after error when dependency changes to valid', () => {
    const store = createStore()
    const a = atom(0)
    const d = atom((get) => {
      const v = get(a)
      if (v < 0) throw new Error('negative')
      return v * 2
    })
    expect(store.get(d)).toBe(0)

    store.set(a, -1)
    store.set(a, 5)
    expect(store.get(d)).toBe(10)
  })

  it('queued error-time changes do not replay one by one', () => {
    const store = createStore()
    const a = atom(0)
    const d = atom((get) => {
      const v = get(a)
      if (v < 0) throw new Error('negative')
      return v * 2
    })
    const seen: number[] = []
    store.sub(d, () => {
      try { seen.push(store.get(d)) } catch { /* skip */ }
    })

    store.set(a, -1)
    store.set(a, -2)
    store.set(a, -3)
    store.set(a, 5)
    expect(seen).toEqual([10])
  })

  describe('atomWithDefault', () => {
    it('recovers via dependency change after error', () => {
      const store = createStore()
      const a = atom(0)
      const d = atomWithDefault((get) => {
        const v = get(a)
        if (v < 0) throw new Error('negative')
        return v
      })
      store.sub(d, vi.fn())
      expect(store.get(d)).toBe(0)

      store.set(a, -1)
      expect(() => store.get(d)).toThrow('negative')

      store.set(a, 5)
      expect(store.get(d)).toBe(5)
    })

    it('recovers via RESET after dependency is fixed', () => {
      const store = createStore()
      const a = atom(0)
      const d = atomWithDefault((get) => {
        const v = get(a)
        if (v < 0) throw new Error('negative')
        return v
      })
      store.sub(d, vi.fn())
      expect(store.get(d)).toBe(0)

      store.set(a, -1)
      expect(() => store.get(d)).toThrow('negative')

      store.set(a, 10)
      store.set(d, RESET)
      expect(store.get(d)).toBe(10)
    })

    it('RESET without fixing dependency still errors', () => {
      const store = createStore()
      const a = atom(0)
      const d = atomWithDefault((get) => {
        const v = get(a)
        if (v < 0) throw new Error('negative')
        return v
      })
      store.sub(d, vi.fn())
      store.set(a, -1)
      store.set(d, RESET)
      expect(() => store.get(d)).toThrow('negative')

      store.set(a, 10)
      expect(store.get(d)).toBe(10)
    })
  })

  it('chained derived atom recovers via safe wrapper', () => {
    const store = createStore()
    const a = atom(0)
    const middle = atom((get) => {
      const v = get(a)
      if (v < 0) throw new Error('negative')
      return v * 2
    })
    const safe = atom((get) => {
      try { return { ok: true as const, value: get(middle) } }
      catch (e: any) { return { ok: false as const, error: e.message } }
    })
    store.sub(safe, vi.fn())

    store.set(a, -1)
    expect(store.get(safe)).toEqual({ ok: false, error: 'negative' })

    store.set(a, 5)
    expect(store.get(safe)).toEqual({ ok: true, value: 10 })
  })
})
