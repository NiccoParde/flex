import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'

export type Tab = 'oggi' | 'allena' | 'cibo' | 'corpo' | 'profilo'

interface Screen {
  id: number
  el: ReactNode
}

interface Nav {
  push: (el: ReactNode) => void
  pop: () => void
  popAll: () => void
  tab: Tab
  setTab: (t: Tab) => void
  onBack: (h: () => boolean) => () => void
  depth: number
}

const Ctx = createContext<Nav | null>(null)
export const useNav = () => useContext(Ctx)!

let SEQ = 1

export function NavProvider({ children }: { children: (stack: Screen[]) => ReactNode }) {
  const [stack, setStack] = useState<Screen[]>([])
  const [tab, setTabState] = useState<Tab>('oggi')
  const handlers = useRef<(() => boolean)[]>([])
  const stackRef = useRef(stack)
  stackRef.current = stack
  const tabRef = useRef(tab)
  tabRef.current = tab

  const push = useCallback((el: ReactNode) => setStack((s) => [...s, { id: SEQ++, el }]), [])
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), [])
  const popAll = useCallback(() => setStack([]), [])
  const setTab = useCallback((t: Tab) => {
    setStack([])
    setTabState(t)
  }, [])
  const onBack = useCallback((h: () => boolean) => {
    handlers.current.push(h)
    return () => {
      handlers.current = handlers.current.filter((x) => x !== h)
    }
  }, [])

  const back = useCallback(() => {
    const hs = handlers.current
    for (let i = hs.length - 1; i >= 0; i--) if (hs[i]()) return true
    if (stackRef.current.length) {
      pop()
      return true
    }
    if (tabRef.current !== 'oggi') {
      setTabState('oggi')
      return true
    }
    return false
  }, [pop])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const k = (e: KeyboardEvent) => e.key === 'Escape' && back()
      window.addEventListener('keydown', k)
      return () => window.removeEventListener('keydown', k)
    }
    const sub = CapApp.addListener('backButton', () => {
      if (!back()) CapApp.minimizeApp()
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [back])

  const value = useMemo(
    () => ({ push, pop, popAll, tab, setTab, onBack, depth: stack.length }),
    [push, pop, popAll, tab, setTab, onBack, stack.length],
  )
  return <Ctx.Provider value={value}>{children(stack)}</Ctx.Provider>
}
