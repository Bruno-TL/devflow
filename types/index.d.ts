export type Flow = {
  stage: string | null
  prev: string | null
  skill: string | null
  visited: string[]
  changedAt: number
}

export type Modes = { caveman: boolean; ponytail: boolean }

export type Role = { current: 'dev' | 'po' | 'qa'; configured: ('dev' | 'po' | 'qa')[]; paths: string[]; localDocs: string[]; noSend: string[]; qa: { prodHosts: string[]; safeHosts: string[]; testRoots: string[] } }

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Meter = {
  ctxTokens?: number
  ctxWindow: number
  ctxPct?: number
  limits: Limit[]
  usd?: number
}

declare module 'claude-code' {
  interface PluginState {
    devflow: {
      flow: Shaped<Flow>
      modes: Shaped<Modes>
      meter: Shaped<Meter | null>
      projects: Shaped<string | null>
      role: Shaped<Role>
      prodTab: Shaped<boolean>
    }
  }
}
