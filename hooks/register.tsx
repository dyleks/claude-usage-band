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
    // Before the first session.measure (fresh start), ask the engine directly.
    const u: Usage | null =
      (await read($, usage)) ??
      (await $.session
        .usage()
        .then(s => ({ tokens: s.context.tokens, window: s.context.window, limits: s.rateLimits }))
        .catch(() => null))
    const { Box, Text } = $.ui.resolve(e)
    if (u === null) return next(e)

    // Flat Text runs inside a row Box, the shape ponytail's band draws on every surface.
    const items = []
    if (u.tokens !== undefined) items.push(<Text key="ctx" dimColor>Context: {k(u.tokens)}/{k(u.window)}</Text>)
    for (const r of u.limits) {
      if (items.length) items.push(<Text key={`sep-${r.kind}`} dimColor>|</Text>)
      items.push(<Text key={`label-${r.kind}`} dimColor>{LABELS[r.kind] ?? r.kind}:</Text>)
      items.push(<Text key={`pct-${r.kind}`} bold color={limitColor(r.percentUsed)}>{r.percentUsed}%</Text>)
      if (r.resetsAt) items.push(<Text key={`reset-${r.kind}`} dimColor>· reset {resetText(r.resetsAt, r.kind === 'seven_day')}</Text>)
    }
    if (!items.length) return next(e)

    return <Box flexDirection="row" alignItems="center" gap={1}>{items}</Box>
  })

  // The band stacks one row per plugin in load order; keep ours last so it sits under ponytail's.
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) =>
    next({
      ...e,
      props: {
        ...e.props,
        rows: [...e.props.rows.filter(r => r.plugin !== 'usage-band'), ...e.props.rows.filter(r => r.plugin === 'usage-band')],
      },
    }),
  )
}
