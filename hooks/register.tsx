import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Usage } from '../types'

const usage = atom({ plugin: 'usage-band', key: 'usage' } as const, null)

const LABELS: Record<string, string> = { five_hour: '5h limit', seven_day: 'Weekly limit' }
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const k = (n: number) => `${Math.round(n / 1000)}k`
const pad = (n: number) => String(n).padStart(2, '0')

export function limitColor(percent: number) {
  if (percent <= 50) return '#22c55e' // green
  if (percent <= 75) return '#eab308' // yellow
  if (percent <= 90) return '#f97316' // orange
  return '#ef4444' // red
}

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
    if (e.props.hasSurvey) return next(e)
    // Draw other mods' rows below ours instead of replacing them; next(e) rejects when nothing is beneath.
    const below = await next(e).catch(() => undefined)
    // Before the first session.measure (fresh start), ask the engine directly.
    const u: Usage | null =
      (await read($, usage)) ??
      (await $.session
        .usage()
        .then(s => ({ tokens: s.context.tokens, window: s.context.window, limits: s.rateLimits }))
        .catch(() => null))
    const { Box, Text } = $.ui.resolve(e)
    if (u === null) return below ?? <Box />

    const parts = u.tokens === undefined ? [] : [<Text key="ctx">Context: {k(u.tokens)}/{k(u.window)}</Text>]
    for (const r of u.limits) {
      const reset = r.resetsAt ? ` · reset ${resetText(r.resetsAt, r.kind === 'seven_day')}` : ''
      parts.push(
        <Text key={r.kind}>
          {LABELS[r.kind] ?? r.kind}:{' '}
          <Text bold color={limitColor(r.percentUsed)}>{r.percentUsed}%</Text>
          {reset}
        </Text>,
      )
    }

    const mine = <Text dimColor>{parts.flatMap((p, i) => (i ? ['   |   ', p] : [p]))}</Text>
    return below ? <Box flexDirection="column">{mine}{below}</Box> : mine
  })
}
