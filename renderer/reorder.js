/**
 * pi.session-reorder — 渲染端注入脚本。
 *
 * PI 原生只允许把会话拖到另一个项目分组（= 移动到别的项目），同一分组内拖动不会
 * 改变显示顺序，顺序始终按「最近 / 最早 / 名称 / 创建时间」排序走。
 *
 * 做法：不改 React 自己的 DOM 顺序，只给侧栏会话行设置 CSS `order`（侧栏容器本身
 * 已是 display:flex; flex-direction:column，所以 order 直接生效），把用户拖出来的
 * 顺序显示出来；DOM 一旦变化就用 MutationObserver 重新套用，并按分组把 id 列表通过
 * plugin.call 存到宿主数据目录（order.json）。
 *
 * 只接管「同一分组内」的拖动；拖到别的项目分组时不拦截，依旧走 PI 原生的「移动
 * 会话到该项目」逻辑。不读取对话内容、不联网、不移动也不删除会话。
 */

const STYLE_ID = 'pi-session-reorder-style'
const ROW_SELECTOR = '[data-sidebar-session-row]'
const LIST_SELECTOR = '.sidebar-session-group-list, .sidebar-session-group-body'
const SIDEBAR_SELECTOR = '.sidebar-session-groups'
const DROP_BEFORE = 'pi-sro-drop-before'
const DROP_AFTER = 'pi-sro-drop-after'
const TAIL_ORDER = 900000
const STEP = 100
const BASE = 50

const STYLE_TEXT = `
${ROW_SELECTOR}[draggable="true"] { cursor: grab; }
${ROW_SELECTOR}[draggable="true"]:active { cursor: grabbing; }
${ROW_SELECTOR}.${DROP_BEFORE} { box-shadow: inset 0 2px 0 0 var(--ds-accent, var(--pi-accent, #4096ff)) !important; }
${ROW_SELECTOR}.${DROP_AFTER} { box-shadow: inset 0 -2px 0 0 var(--ds-accent, var(--pi-accent, #4096ff)) !important; }
`

let api = null
let order = Object.create(null)
let observers = []
let observedSidebar = null
let listeners = []
let styleEl = null
let touched = new Set()
let dragState = null
let dropTarget = null
let indicator = null
let frame = 0
let disposed = false

/** 分组标识：项目分组按 key 区分，其余按分组类型区分。 */
const keyOf = (container) => {
  const group = container.closest('[data-sidebar-project-group]')
  if (group) return `project:${group.getAttribute('data-sidebar-project-group') || ''}`
  for (const name of ['pinned', 'standalone', 'temporary']) {
    if (container.classList.contains(name)) return name
  }
  return 'other'
}

/** 会话行所属的可排序容器。 */
const containerOf = (row) => {
  if (!row) return null
  return row.closest('.sidebar-session-group-list') || row.closest('.sidebar-session-group-body')
}

/** 容器里直属的会话行（排除更深层的容器）。 */
const rowsOf = (container) =>
  Array.from(container.querySelectorAll(ROW_SELECTOR)).filter((row) => containerOf(row) === container)

const remember = (el) => {
  touched.add(el)
  return el
}

const setOrderValue = (el, value) => {
  remember(el)
  const next = String(value)
  if (el.style.order !== next) el.style.order = next
}

const applyContainer = (container) => {
  // .project 是用 grid-template-rows 做折叠动画的容器，行都在里面的 list 中，这里不动它
  if (container.classList.contains('project')) return
  const rows = rowsOf(container)
  if (!rows.length) return
  const saved = Array.isArray(order[keyOf(container)]) ? order[keyOf(container)] : []
  const rank = new Map()
  saved.forEach((id, index) => {
    if (!rank.has(id)) rank.set(id, index)
  })
  let anchor = -1
  for (const row of rows) {
    const id = row.getAttribute('data-sidebar-session-row') || ''
    const known = rank.has(id) ? rank.get(id) : -1
    if (known >= 0) {
      anchor = known
      setOrderValue(row, known * STEP + BASE)
    } else {
      // 没记录过的会话（新建 / 刚移动进来）：跟在它前一个已排序的邻居后面，没有则置顶
      setOrderValue(row, anchor < 0 ? 0 : anchor * STEP + STEP)
    }
  }
  for (const child of Array.from(container.children)) {
    if (child.matches && child.matches(ROW_SELECTOR)) continue
    // 例如「加载更多」按钮：永远排在会话行后面
    setOrderValue(child, TAIL_ORDER)
  }
}

const applyAll = () => {
  if (disposed) return
  for (const container of Array.from(document.querySelectorAll(LIST_SELECTOR))) {
    try {
      applyContainer(container)
    } catch (error) {}
  }
  ensureObserved()
}

const schedule = () => {
  if (disposed || frame) return
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16)
  frame = raf(() => {
    frame = 0
    applyAll()
  })
}

const markIndicator = (row, after) => {
  if (indicator) {
    const previous = indicator
    indicator = null
    if (previous !== row) previous.classList.remove(DROP_BEFORE, DROP_AFTER)
  }
  if (!row) return
  indicator = row
  row.classList.toggle(DROP_BEFORE, !after)
  row.classList.toggle(DROP_AFTER, Boolean(after))
  // 同一个目标反复 dragover 时保证只留一个方向的指示
  if (after) row.classList.remove(DROP_BEFORE)
  else row.classList.remove(DROP_AFTER)
}

const resetDrop = () => {
  dropTarget = null
  markIndicator(null)
}

const rowAt = (target) => {
  const el = target && target.nodeType === 1 ? target : target && target.parentElement
  return el && typeof el.closest === 'function' ? el.closest(ROW_SELECTOR) : null
}

const onDragStart = (event) => {
  resetDrop()
  const row = rowAt(event.target)
  const container = row ? containerOf(row) : null
  if (!row || !container) {
    dragState = null
    return
  }
  dragState = { id: row.getAttribute('data-sidebar-session-row') || '', container }
}

const onDragOver = (event) => {
  if (!dragState || disposed) return
  const el = event.target && event.target.nodeType === 1 ? event.target : null
  if (!el || typeof el.closest !== 'function') return
  let row = rowAt(el)
  let container = row ? containerOf(row) : null
  if (!container) {
    const list = el.closest(LIST_SELECTOR)
    if (list && list === dragState.container) {
      container = list
      row = null
    }
  }
  // 不是同一个分组：不接管，交给 PI 原生逻辑（拖到别的项目 = 移动会话到该项目）
  if (!container || container !== dragState.container) {
    resetDrop()
    return
  }
  if (row && (row.getAttribute('data-sidebar-session-row') || '') === dragState.id) {
    resetDrop()
    return
  }
  // 同一分组内：自己接管（PI 原生在这里不会 preventDefault，因此原本拖不出顺序）
  event.preventDefault()
  try {
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  } catch (error) {}
  if (!row) {
    // 分组空白处：放到该分组末尾
    dropTarget = { rowId: null, after: true }
    markIndicator(null)
    return
  }
  const rect = row.getBoundingClientRect()
  const after = event.clientY > rect.top + rect.height / 2
  dropTarget = { rowId: row.getAttribute('data-sidebar-session-row') || '', after }
  markIndicator(row, after)
}

const onDrop = (event) => {
  if (!dragState || !dropTarget) return
  const state = dragState
  const target = dropTarget
  dragState = null
  dropTarget = null
  // 拦在自己这里：不再让 PI 的 onDrop 走「移动会话到该项目」
  event.preventDefault()
  event.stopPropagation()
  markIndicator(null)
  const key = keyOf(state.container)
  const ordered = rowsOf(state.container)
    .map((row, index) => ({
      id: row.getAttribute('data-sidebar-session-row') || '',
      index,
      weight: Number(row.style.order) || 0,
    }))
    .sort((a, b) => (a.weight === b.weight ? a.index - b.index : a.weight - b.weight))
    .map((entry) => entry.id)
    .filter(Boolean)
  const next = ordered.filter((id) => id !== state.id)
  if (!state.id) return
  if (target.rowId) {
    const at = next.indexOf(target.rowId)
    if (at < 0) next.push(state.id)
    else next.splice(target.after ? at + 1 : at, 0, state.id)
  } else {
    next.push(state.id)
  }
  if (!next.length) return
  order[key] = next
  applyContainer(state.container)
  void persist(key, next)
}

const onDragEnd = () => {
  dragState = null
  resetDrop()
}

const listen = (type, handler) => {
  window.addEventListener(type, handler, true)
  listeners.push([type, handler])
}

const unwrap = (result) => (result && typeof result === 'object' && 'data' in result ? result.data : result)

const callHost = async (method, args) => unwrap(await api.dispatch('plugin.call', { method, args: args || {} }))

const persist = async (key, ids) => {
  try {
    await callHost('order:set', { key, ids })
  } catch (error) {}
}

const loadOrder = async () => {
  try {
    const data = await callHost('order:get')
    if (!data || !data.ok || !data.order || typeof data.order !== 'object' || Array.isArray(data.order)) return
    order = Object.create(null)
    for (const key of Object.keys(data.order)) {
      const ids = data.order[key]
      if (!Array.isArray(ids)) continue
      const list = ids.filter((id) => typeof id === 'string')
      if (list.length) order[key] = list
    }
  } catch (error) {}
}

const installStyle = () => {
  if (document.getElementById(STYLE_ID)) return
  styleEl = document.createElement('style')
  styleEl.id = STYLE_ID
  styleEl.textContent = STYLE_TEXT
  ;(document.head || document.documentElement).appendChild(styleEl)
}

/** 监听界面变化：侧栏结构变化、或 React 重写了行内 style 时重新套用顺序。 */
const ensureObserved = () => {
  if (disposed || typeof MutationObserver !== 'function' || !document.body) return
  if (!observers.length) {
    const structure = new MutationObserver(() => schedule())
    structure.observe(document.body, { childList: true, subtree: true })
    observers.push(structure)
    const attrs = new MutationObserver(() => schedule())
    observers.push(attrs)
    observedSidebar = null
  }
  const sidebar = document.querySelector(SIDEBAR_SELECTOR)
  if (!sidebar || sidebar === observedSidebar) return
  observedSidebar = sidebar
  try {
    observers[1].observe(sidebar, { attributes: true, attributeFilter: ['style'], subtree: true })
  } catch (error) {}
}

const teardown = () => {
  for (const [type, handler] of listeners) window.removeEventListener(type, handler, true)
  listeners = []
  for (const observer of observers) {
    try {
      observer.disconnect()
    } catch (error) {}
  }
  observers = []
  observedSidebar = null
  if (frame) {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
    frame = 0
  }
  markIndicator(null)
  if (styleEl) styleEl.remove()
  styleEl = null
  for (const el of touched) {
    try {
      el.style.removeProperty('order')
      el.classList.remove(DROP_BEFORE, DROP_AFTER)
    } catch (error) {}
  }
  touched = new Set()
}

export async function onLoad(pi) {
  api = pi
  disposed = false
  installStyle()
  await loadOrder()
  listen('dragstart', onDragStart)
  listen('dragover', onDragOver)
  listen('drop', onDrop)
  listen('dragend', onDragEnd)
  ensureObserved()
  applyAll()
}

export function onUnload() {
  disposed = true
  dragState = null
  dropTarget = null
  teardown()
}
