import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Building } from '../lib/domain'
import type { DataStore } from './DataContext'

export type Operation = 'add' | 'edit' | 'delete' | 'storage' | 'usage'
export const Actions = createContext<{ open: (kind: Operation, site?: Building) => void }>(null!)
export const AuthContext = createContext<{ session: Session | null; loading: boolean }>({
  session: null,
  loading: true,
})
export const Context = createContext<DataStore | null>(null)
export const useAuth = () => useContext(AuthContext)
export const useActions = () => useContext(Actions)
export const useData = () => useContext(Context)!
