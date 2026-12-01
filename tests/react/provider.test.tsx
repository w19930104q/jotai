import { StrictMode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Provider, useAtom } from 'jotai/react'
import { useSetAtom } from 'jotai/react'
import { atom, createStore, getDefaultStore } from 'jotai/vanilla'

it('uses initial values from provider', () => {
  const countAtom = atom(1)
  const petAtom = atom('cat')

  const Display = () => {
    const [count] = useAtom(countAtom)
    const [pet] = useAtom(petAtom)

    return (
      <>
        <p>count: {count}</p>
        <p>pet: {pet}</p>
      </>
    )
  }

  const store = createStore()
  store.set(countAtom, 0)
  store.set(petAtom, 'dog')

  render(
    <StrictMode>
      <Provider store={store}>
        <Display />
      </Provider>
    </StrictMode>,
  )

  expect(screen.getByText('count: 0')).toBeInTheDocument()
  expect(screen.getByText('pet: dog')).toBeInTheDocument()
})

it('only uses initial value from provider for specific atom', () => {
  const countAtom = atom(1)
  const petAtom = atom('cat')

  const Display = () => {
    const [count] = useAtom(countAtom)
    const [pet] = useAtom(petAtom)

    return (
      <>
        <p>count: {count}</p>
        <p>pet: {pet}</p>
      </>
    )
  }

  const store = createStore()
  store.set(petAtom, 'dog')

  render(
    <StrictMode>
      <Provider store={store}>
        <Display />
      </Provider>
    </StrictMode>,
  )

  expect(screen.getByText('count: 1')).toBeInTheDocument()
  expect(screen.getByText('pet: dog')).toBeInTheDocument()
})

it('renders correctly without children', () => {
  const { container } = render(
    <StrictMode>
      <Provider />
    </StrictMode>,
  )

  expect(container).toBeInTheDocument()
})

describe('multi-provider isolation', () => {
  it('two providers with separate stores have isolated values', () => {
    const countAtom = atom(0)

    const Counter = ({ label }: { label: string }) => {
      const [count] = useAtom(countAtom)
      return <p>{label}: {count}</p>
    }

    const storeA = createStore()
    const storeB = createStore()
    storeA.set(countAtom, 10)
    storeB.set(countAtom, 20)

    render(
      <StrictMode>
        <>
          <Provider store={storeA}>
            <Counter label="tenantA" />
          </Provider>
          <Provider store={storeB}>
            <Counter label="tenantB" />
          </Provider>
        </>
      </StrictMode>,
    )

    expect(screen.getByText('tenantA: 10')).toBeInTheDocument()
    expect(screen.getByText('tenantB: 20')).toBeInTheDocument()
  })

  it('writing in one provider does not affect the other provider', () => {
    const filterAtom = atom('')

    const FilterDisplay = ({ label }: { label: string }) => {
      const [filter] = useAtom(filterAtom)
      const setFilter = useSetAtom(filterAtom)
      return (
        <>
          <p>{label}: {filter || '(empty)'}</p>
          <button onClick={() => setFilter(`${label}-active`)}>
            filter-{label}
          </button>
        </>
      )
    }

    const storeA = createStore()
    const storeB = createStore()

    render(
      <StrictMode>
        <>
          <Provider store={storeA}>
            <FilterDisplay label="tenantA" />
          </Provider>
          <Provider store={storeB}>
            <FilterDisplay label="tenantB" />
          </Provider>
        </>
      </StrictMode>,
    )

    expect(screen.getByText('tenantA: (empty)')).toBeInTheDocument()
    expect(screen.getByText('tenantB: (empty)')).toBeInTheDocument()

    fireEvent.click(screen.getByText('filter-tenantA'))

    expect(screen.getByText('tenantA: tenantA-active')).toBeInTheDocument()
    expect(screen.getByText('tenantB: (empty)')).toBeInTheDocument()

    fireEvent.click(screen.getByText('filter-tenantB'))

    expect(screen.getByText('tenantA: tenantA-active')).toBeInTheDocument()
    expect(screen.getByText('tenantB: tenantB-active')).toBeInTheDocument()
  })

  it('subscriptions are independent between providers', () => {
    const countAtom = atom(0)

    const storeA = createStore()
    const storeB = createStore()

    const listenerA = vi.fn()
    const listenerB = vi.fn()

    const unsubA = storeA.sub(countAtom, listenerA)
    const unsubB = storeB.sub(countAtom, listenerB)

    storeA.set(countAtom, 1)
    expect(listenerA).toHaveBeenCalledTimes(1)
    expect(listenerB).toHaveBeenCalledTimes(0)

    storeB.set(countAtom, 2)
    expect(listenerA).toHaveBeenCalledTimes(1)
    expect(listenerB).toHaveBeenCalledTimes(1)

    unsubA()
    storeA.set(countAtom, 3)
    expect(listenerA).toHaveBeenCalledTimes(1)

    unsubB()
    storeB.set(countAtom, 4)
    expect(listenerB).toHaveBeenCalledTimes(1)
  })

  it('unmounting one provider does not affect the other', () => {
    const countAtom = atom(0)

    const Counter = ({ label }: { label: string }) => {
      const [count] = useAtom(countAtom)
      return <p>{label}: {count}</p>
    }

    const storeA = createStore()
    const storeB = createStore()
    storeA.set(countAtom, 42)
    storeB.set(countAtom, 99)

    const { rerender } = render(
      <StrictMode>
        <>
          <Provider store={storeA}>
            <Counter label="tenantA" />
          </Provider>
          <Provider store={storeB}>
            <Counter label="tenantB" />
          </Provider>
        </>
      </StrictMode>,
    )

    expect(screen.getByText('tenantA: 42')).toBeInTheDocument()
    expect(screen.getByText('tenantB: 99')).toBeInTheDocument()

    // unmount provider A by removing it from the tree
    rerender(
      <StrictMode>
        <Provider store={storeB}>
          <Counter label="tenantB" />
        </Provider>
      </StrictMode>,
    )

    expect(screen.queryByText('tenantA: 42')).not.toBeInTheDocument()
    expect(screen.getByText('tenantB: 99')).toBeInTheDocument()

    // provider B still works: write through storeB
    act(() => {
      storeB.set(countAtom, 100)
    })
    expect(screen.getByText('tenantB: 100')).toBeInTheDocument()
  })

  it('default entry without provider maintains original behavior', () => {
    const countAtom = atom(0)

    const Counter = () => {
      const [count] = useAtom(countAtom)
      return <p>count: {count}</p>
    }

    const defaultStore = getDefaultStore()
    defaultStore.set(countAtom, 5)

    render(
      <StrictMode>
        <Counter />
      </StrictMode>,
    )

    expect(screen.getByText('count: 5')).toBeInTheDocument()
  })

  it('cross-operations between tenants: each reads own filtered values', () => {
    const filterAtom = atom('')
    const itemsAtom = atom<string[]>([])

    const filteredItemsAtom = atom((get) => {
      const filter = get(filterAtom)
      const items = get(itemsAtom)
      if (!filter) return items
      return items.filter((item) => item.includes(filter))
    })

    const TenantView = ({ label }: { label: string }) => {
      const [filter, setFilter] = useAtom(filterAtom)
      const [items, setItems] = useAtom(itemsAtom)
      const [filteredItems] = useAtom(filteredItemsAtom)

      return (
        <div>
          <p data-testid={`${label}-filter`}>{filter || '(all)'}</p>
          <p data-testid={`${label}-items`}>{items.join(',') || '(none)'}</p>
          <p data-testid={`${label}-filtered`}>
            {filteredItems.join(',') || '(none)'}
          </p>
          <button
            onClick={() => setItems([`${label}-apple`, `${label}-banana`, 'shared-cherry'])}
          >
            {label}-init-items
          </button>
          <button onClick={() => setFilter(`${label}-`)}>
            {label}-filter
          </button>
        </div>
      )
    }

    const storeA = createStore()
    const storeB = createStore()

    render(
      <StrictMode>
        <>
          <Provider store={storeA}>
            <TenantView label="a" />
          </Provider>
          <Provider store={storeB}>
            <TenantView label="b" />
          </Provider>
        </>
      </StrictMode>,
    )

    // Both start empty
    expect(screen.getByTestId('a-filter').textContent).toBe('(all)')
    expect(screen.getByTestId('b-filter').textContent).toBe('(all)')

    // Tenant A initializes items and filters
    fireEvent.click(screen.getByText('a-init-items'))
    fireEvent.click(screen.getByText('a-filter'))

    expect(screen.getByTestId('a-filter').textContent).toBe('a-')
    expect(screen.getByTestId('a-filtered').textContent).toBe('a-apple,a-banana')

    // Tenant B still has separate state
    expect(screen.getByTestId('b-filter').textContent).toBe('(all)')
    expect(screen.getByTestId('b-items').textContent).toBe('(none)')

    // Tenant B initializes its own items
    fireEvent.click(screen.getByText('b-init-items'))
    fireEvent.click(screen.getByText('b-filter'))

    expect(screen.getByTestId('b-filter').textContent).toBe('b-')
    expect(screen.getByTestId('b-filtered').textContent).toBe('b-apple,b-banana')

    // Tenant A's values remain unchanged after B's operations
    expect(screen.getByTestId('a-filter').textContent).toBe('a-')
    expect(screen.getByTestId('a-filtered').textContent).toBe('a-apple,a-banana')
  })
})
