'use strict'
/**
 * io.github.lumihy.session-reorder — PI-Desktop 插件宿主入口。
 *
 * 渲染端拖拽脚本（renderer/reorder.js）通过 plugin.call 调用这里，按分组保存
 * 用户拖动出来的会话顺序：
 *   order:get    → { ok, order: { [groupKey]: string[] } }
 *   order:set    → { ok, key, count }   参数 { key, ids }
 *   order:reset  → { ok }               清空所有保存的顺序
 *
 * 顺序文件：<dataDir>/plugins/data/pi.session-reorder/order.json
 * （dataDir = PI_DESKTOP_DATA_DIR 或 ~/.pi-desktop）
 */
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const PLUGIN_ID = 'io.github.lumihy.session-reorder'
const MAX_KEY_LENGTH = 512
const MAX_IDS = 5000
const MAX_ID_LENGTH = 256

function dataDir() {
  const override = String(process.env.PI_DESKTOP_DATA_DIR || '').trim()
  const base = override || path.join(os.homedir(), '.pi-desktop')
  return path.join(base, 'plugins', 'data', PLUGIN_ID)
}

function orderFile() {
  return path.join(dataDir(), 'order.json')
}

function normalizeIds(ids) {
  const out = []
  const seen = new Set()
  for (const raw of Array.isArray(ids) ? ids : []) {
    if (typeof raw !== 'string') continue
    const id = raw.trim()
    if (!id || id.length > MAX_ID_LENGTH || seen.has(id)) continue
    seen.add(id)
    out.push(id)
    if (out.length >= MAX_IDS) break
  }
  return out
}

function readOrder() {
  const map = Object.create(null)
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(orderFile(), 'utf8'))
  } catch (error) {
    return map
  }
  const source = parsed && typeof parsed === 'object' && parsed.order && typeof parsed.order === 'object' ? parsed.order : {}
  for (const key of Object.keys(source)) {
    if (!key || key.length > MAX_KEY_LENGTH) continue
    const ids = normalizeIds(source[key])
    if (ids.length) map[key] = ids
  }
  return map
}

function writeOrder(map) {
  const dir = dataDir()
  fs.mkdirSync(dir, { recursive: true })
  const file = orderFile()
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, order: map }, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

async function onLoad() {
  // 首次启用时确保数据目录存在，方便用户找到/备份顺序文件。
  try {
    fs.mkdirSync(dataDir(), { recursive: true })
  } catch (error) {}
}

async function onUnload() {}

async function onRendererCall(method, args) {
  try {
    if (method === 'order:get') {
      return { ok: true, order: readOrder() }
    }
    if (method === 'order:set') {
      const key = args && typeof args.key === 'string' ? args.key.trim() : ''
      if (!key || key.length > MAX_KEY_LENGTH) return { ok: false, error: 'invalid key' }
      const ids = normalizeIds(args && args.ids)
      const map = readOrder()
      if (ids.length) map[key] = ids
      else delete map[key]
      writeOrder(map)
      return { ok: true, key, count: ids.length }
    }
    if (method === 'order:reset') {
      writeOrder({})
      return { ok: true }
    }
    return { ok: false, error: 'unknown method: ' + String(method) }
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
}

module.exports = { onLoad, onUnload, onRendererCall }
