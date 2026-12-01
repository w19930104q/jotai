import { atom } from '../../vanilla.js'
import type { WritableAtom } from '../../vanilla.js'
import { RESET } from './constants.js'

type Read<Value, Args extends unknown[], Result> = WritableAtom<
  Value,
  Args,
  Result
>['read']

type DefaultSetStateAction<Value> =
  Value | typeof RESET | ((prev: Value) => Value | typeof RESET)

export function atomWithDefault<Value>(
  getDefault: Read<Value, [DefaultSetStateAction<Value>], void>,
): WritableAtom<Value, [DefaultSetStateAction<Value>], void> {
  const EMPTY = Symbol()
  const overwrittenAtom = atom<Value | typeof EMPTY>(EMPTY)
  const resetVersionAtom = atom(0)

  if (process.env.NODE_ENV !== 'production') {
    overwrittenAtom.debugPrivate = true
  }

  const anAtom: WritableAtom<Value, [DefaultSetStateAction<Value>], void> =
    atom(
      (get, options) => {
        get(resetVersionAtom)
        const overwritten = get(overwrittenAtom)
        if (overwritten !== EMPTY) {
          return overwritten
        }
        return getDefault(get, options)
      },
      (get, set, update) => {
        const resolvedValue =
          typeof update === 'function'
            ? (update as (prev: Value) => Value)(get(anAtom))
            : update
        if (resolvedValue === RESET) {
          set(overwrittenAtom, EMPTY)
          set(resetVersionAtom, (c) => c + 1)
        } else {
          set(overwrittenAtom, resolvedValue)
        }
      },
    )
  return anAtom
}
