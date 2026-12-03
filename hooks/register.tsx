import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Usage } from '../types'

const usage = atom({ plugin: 'usage-band', key: 'usage' } as const, null)

const LABELS: Record<string, string> = { five_hour: '5h limit', seven_day: 'Weekly limit' }
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const k = (n: number) => `${Math.round(n / 1000)}k`
const pad = (n: number) => String(n).padStart(2, '0')

// Weekly reset is days away, so it also shows the weekday.
function resetText(iso: string, withDay: boolean) {
  const d = new Date(iso)
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return withDay ? `on ${DAYS[d.getDay()]} ${time}` : `at ${time}`
}

export const register: Register = on => {
  on('session.measure', async ($, e, next) => {
    await update($, usage, (): Usage => ({
      tokens: e.context.tokens,
      window: e.context.window,
      limits: e.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt })),
    }))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const u = await read($, usage)
    if (e.props.hasSurvey || u === null) return next(e)

    const { Text } = $.ui.resolve(e)
    const parts = [u.tokens === undefined ? null : `Context: ${k(u.tokens)}/${k(u.window)}`]
    for (const r of u.limits) {
      const reset = r.resetsAt ? ` · reset ${resetText(r.resetsAt, r.kind === 'seven_day')}` : ''
      parts.push(`${LABELS[r.kind] ?? r.kind}: ${r.percentUsed}%${reset}`)
    }

    return <Text dimColor>{parts.filter(Boolean).join('   |   ')}</Text>
  })
}
