import { useEffect, useState } from 'react'
import { EMOTIONS, FIGHTS, MOMENTUM } from './library.js'
import { GENRES } from './genres.js'
import { GOLDENFINGERS } from './goldenfingers.js'
import { VILLAINS } from './villains.js'
import { NAME_GROUPS } from './names.js'

const KEY = 'story-canvas-library'

export const DEFAULT_LIBRARY = {
  emotions: EMOTIONS,
  fights: FIGHTS,
  momentum: MOMENTUM.map(([title, example]) => ({ title, example })),
  genres: GENRES,
  goldenfingers: GOLDENFINGERS,
  villains: VILLAINS,
  names: NAME_GROUPS,
  tags: [
    '谨慎', '嘴硬', '腹黑', '护短', '沉稳', '莽撞', '贪财',
    '重诺', '多疑', '隐忍', '傲慢', '怯懦', '冷漠', '热血',
    '刻板', '狡黠', '懒散', '偏执', '圆滑', '天真', '孤僻', '记仇'
  ]
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_LIBRARY
    const parsed = JSON.parse(raw)
    return {
      emotions: Array.isArray(parsed.emotions) ? parsed.emotions : DEFAULT_LIBRARY.emotions,
      fights: Array.isArray(parsed.fights) ? parsed.fights : DEFAULT_LIBRARY.fights,
      momentum: Array.isArray(parsed.momentum) ? parsed.momentum : DEFAULT_LIBRARY.momentum,
      genres: Array.isArray(parsed.genres) && parsed.genres.length ? parsed.genres : DEFAULT_LIBRARY.genres,
      goldenfingers: Array.isArray(parsed.goldenfingers) && parsed.goldenfingers.length
        ? parsed.goldenfingers
        : DEFAULT_LIBRARY.goldenfingers,
      villains: Array.isArray(parsed.villains) && parsed.villains.length ? parsed.villains : DEFAULT_LIBRARY.villains,
      names: Array.isArray(parsed.names) && parsed.names.length ? parsed.names : DEFAULT_LIBRARY.names,
      tags: Array.isArray(parsed.tags) ? parsed.tags : DEFAULT_LIBRARY.tags
    }
  } catch {
    return DEFAULT_LIBRARY
  }
}

let state = load()
const subs = new Set()

export function getLibrary() {
  return state
}

export function setLibrary(next) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* 存不下就只在内存里生效 */
  }
  subs.forEach((fn) => fn())
}

export function resetLibrary() {
  setLibrary(DEFAULT_LIBRARY)
}

export function useLibrary() {
  const [, force] = useState(0)
  useEffect(() => {
    const fn = () => force((n) => n + 1)
    subs.add(fn)
    return () => subs.delete(fn)
  }, [])
  return state
}
