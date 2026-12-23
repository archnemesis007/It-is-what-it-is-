import type { Ratio } from '@/core/types'

export const RATIO_OPTIONS: { value: Ratio; label: string }[] = [
  { value: '4:5', label: '4:5 Portrait' },
  { value: '3:4', label: '3:4 Tall' },
  { value: '1:1', label: '1:1 Square' },
  { value: '9:16', label: '9:16 Story' },
]
