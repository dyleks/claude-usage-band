import { expect, test } from 'claude-code/testing'

import { limitColor } from './register'

test('limit colour thresholds', () => {
  expect([0, 50, 50.1, 75, 75.1, 90, 90.1, 100].map(limitColor)).toEqual([
    '#22c55e', '#22c55e', '#eab308', '#eab308', '#f97316', '#f97316', '#ef4444', '#ef4444',
  ])
})
