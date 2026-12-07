import { useCallback, useMemo, useState } from 'react'
import type { Slot } from '../lib/availability'
import { shareKey, type ShareItem } from '../lib/shareText'

export interface ShareBasket {
  /** Basket contents in time order. */
  items: ShareItem[]
  has: (slot: Slot) => boolean
  /** Add the slot, or remove it when it's already in the basket. */
  toggle: (slot: Slot, mutual?: boolean) => void
  /** Add several slots at once (e.g. "share these picks"); existing keys are replaced. */
  addAll: (slots: Slot[], mutual?: boolean) => void
  remove: (key: string) => void
  clear: () => void
}

/**
 * Session-scoped share basket for the B-18 composer, one entry per day +
 * window. Holds slot snapshots: a basket built before a refresh keeps the
 * times it was built from, which is what the user is looking at.
 */
export function useShareBasket(): ShareBasket {
  const [map, setMap] = useState<Map<string, ShareItem>>(() => new Map())

  const items = useMemo(
    () => [...map.values()].sort((a, b) => a.slot.freeFrom.getTime() - b.slot.freeFrom.getTime()),
    [map],
  )
  const has = useCallback((slot: Slot) => map.has(shareKey(slot)), [map])
  const toggle = useCallback((slot: Slot, mutual = false) => {
    setMap((prev) => {
      const next = new Map(prev)
      const key = shareKey(slot)
      if (next.has(key)) next.delete(key)
      else next.set(key, { slot, mutual })
      return next
    })
  }, [])
  const addAll = useCallback((slots: Slot[], mutual = false) => {
    setMap((prev) => {
      const next = new Map(prev)
      for (const slot of slots) next.set(shareKey(slot), { slot, mutual })
      return next
    })
  }, [])
  const remove = useCallback((key: string) => {
    setMap((prev) => {
      const next = new Map(prev)
      next.delete(key)
      return next
    })
  }, [])
  const clear = useCallback(() => setMap(new Map()), [])

  return { items, has, toggle, addAll, remove, clear }
}
