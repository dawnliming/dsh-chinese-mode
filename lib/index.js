/**
 * dsh-chinese-mode 宿主半侧
 *
 * 全局中文模式：
 * - 通过官方 systemPrompt.section() 把语言要求注册为 system prompt 的一个 section；
 * - 任意 preset 生效（complete persona 除外，DSH 机制限制）；
 * - 锚定模式开启时，锚定 preset 下思考强制英文，回复/工具仍按设定；
 * - 总开关关闭时 text 返回空串，渲染时自动丢弃，不留下可见聊天消息。
 */

import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const name = 'dsh-chinese-mode'
export const inject = ['settings', 'systemPrompt']

const SETTINGS_NS = 'dsh-chinese-mode'
const PROVIDER_KEY = 'dsh-chinese-mode'
const SECTION_NAME = 'dsh-chinese-mode:language'
// 负数 order：排在 persona（order 0）之前、harness identity（-100）之后。
const SECTION_ORDER = -50
const DEFAULT_TEXT_REPLY = '回复始终使用简体中文。'
const DEFAULT_TEXT_THINKING = '思考过程使用简体中文。'
const DEFAULT_TEXT_TOOLS = '工具调用说明、进度更新、界面文案等可见文本使用中文；代码、命令、路径、配置键、工具/API 名称保留原文。'
const DEFAULT_TEXT_REPLY_EN = '回复使用英文（English）。'
const DEFAULT_TEXT_THINKING_EN = '思考过程使用英文（English reasoning）。'
const DEFAULT_TEXT_TOOLS_EN = '工具调用说明、进度更新、界面文案等可见文本使用英文；代码、命令、路径、配置键、工具/API 名称保留原文。'

const DEFAULT_ANCHORED_KEYWORDS = ['liangshen', '梁神', 'anchored', '锚定']

let schemasteryCache
let schemasteryFailed = false

function dshHome() {
  const override = process.env.DSH_HOME
  if (override === undefined || override.trim() === '') return join(homedir(), '.dsh')
  return override.trim()
}

function argvProfile() {
  const index = process.argv.indexOf('--profile')
  const value = index >= 0 ? process.argv[index + 1] : undefined
  return typeof value === 'string' && value !== '' ? value : 'web'
}

function localProfileDir() {
  return join(dshHome(), 'profiles', argvProfile())
}

function resolvePackageEntry(specifier) {
  const sources = [
    import.meta.url,
    join(localProfileDir(), 'package.json'),
    join(dshHome(), 'profiles', 'node_modules', '@deepseek-ai', 'dsh', 'package.json'),
    join(dshHome(), 'package.json'),
  ]
  for (const from of sources) {
    try {
      let base = from
      try {
        base = realpathSync(from.startsWith('file:') ? fileURLToPath(from) : from)
      } catch {
        // 保留原路径（路径可能不存在，交给 createRequire 报错走下一源）
      }
      return createRequire(base).resolve(specifier)
    } catch {
      // 尝试下一个解析源
    }
  }
  return undefined
}

async function loadSessionPresetResolver() {
  const entry = resolvePackageEntry('@deepseek-ai/dsh-agent-presets')
  if (entry === undefined) return undefined
  try {
    const mod = await import(pathToFileURL(entry).href)
    return typeof mod.resolveSessionPreset === 'function' ? mod.resolveSessionPreset : undefined
  } catch (error) {
    console.warn('[dsh-chinese-mode] 当前 preset 解析器加载失败:', error instanceof Error ? error.message : String(error))
    return undefined
  }
}

const resolveSessionPreset = await loadSessionPresetResolver()

function loadSchemastery() {
  if (schemasteryCache !== undefined) return schemasteryCache
  if (schemasteryFailed) return null
  // 解析源：插件自身（schemastery 是我们声明的 dependencies，ESM 下
  // import.meta.url 是真实路径，能命中虚拟 store 里的依赖链接）→ profile →
  // dsh 核心 → DSH 根，多源兜底更稳。
  const sources = [
    import.meta.url,
    join(localProfileDir(), 'package.json'),
    join(dshHome(), 'profiles', 'node_modules', '@deepseek-ai', 'dsh', 'package.json'),
    join(dshHome(), 'package.json'),
  ]
  for (const from of sources) {
    try {
      // 显式 realpath：Windows junction 下 createRequire 不自动解析符号链接，
      // 从 junction 路径解析会漏掉虚拟 store 里的依赖链接。
      let base = from
      try {
        base = realpathSync(from.startsWith('file:') ? fileURLToPath(from) : from)
      } catch {
        // 保留原路径（路径可能不存在，交给 createRequire 报错走下一源）
      }
      const requireFrom = createRequire(base)
      const mod = requireFrom('@deepseek-ai/schemastery')
      if (mod !== null && mod !== undefined) {
        schemasteryCache = mod.default !== undefined ? mod.default : mod
        return schemasteryCache
      }
    } catch {
      // 尝试下一个解析源
    }
  }
  schemasteryFailed = true
  console.warn('[dsh-chinese-mode] schemastery 加载失败（已尝试 profile / dsh 核心 / DSH 根 解析源）')
  return null
}

function normalizeState(value) {
  const source = value !== null && typeof value === 'object' ? value : {}
  const anchored = Array.isArray(source.anchoredPresetKeywords)
    ? source.anchoredPresetKeywords.filter((item) => typeof item === 'string')
    : [...DEFAULT_ANCHORED_KEYWORDS]
  // 旧版单 text 字段兼容：无 textReply 时回退到旧 text，再回退到默认文案。
  const legacyText = typeof source.text === 'string' && source.text.trim() !== ''
    ? source.text
    : undefined
  return {
    enabled: source.enabled === true,
    showInputSwitch: source.showInputSwitch !== false,
    replyChinese: source.replyChinese !== false,
    thinkingChinese: source.thinkingChinese !== false,
    toolsChinese: source.toolsChinese !== false,
    textReply: typeof source.textReply === 'string' && source.textReply.trim() !== ''
      ? source.textReply
      : (legacyText !== undefined ? legacyText : DEFAULT_TEXT_REPLY),
    textThinking: typeof source.textThinking === 'string' && source.textThinking.trim() !== ''
      ? source.textThinking
      : DEFAULT_TEXT_THINKING,
    textTools: typeof source.textTools === 'string' && source.textTools.trim() !== ''
      ? source.textTools
      : DEFAULT_TEXT_TOOLS,
    anchoredPresetKeywords: anchored.length > 0 ? anchored : [...DEFAULT_ANCHORED_KEYWORDS],
    anchoredMode: source.anchoredMode === true,
  }
}

function buildInjectionText(state, anchoredPreset) {
  const parts = []
  // 区域开关：ON=中文文案，OFF=英文正向指令
  parts.push(state.replyChinese ? state.textReply : DEFAULT_TEXT_REPLY_EN)
  // 锚定模式开启且为锚定 preset：思考强制英文；否则按 thinkingChinese 设定
  if (anchoredPreset && state.anchoredMode === true) parts.push(DEFAULT_TEXT_THINKING_EN)
  else parts.push(state.thinkingChinese ? state.textThinking : DEFAULT_TEXT_THINKING_EN)
  parts.push(state.toolsChinese ? state.textTools : DEFAULT_TEXT_TOOLS_EN)
  return parts.filter((item) => typeof item === 'string' && item.trim() !== '').join('\n')
}

function fallbackSessionPreset(session) {
  const events = Array.isArray(session?.events) ? session.events : []
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event?.type === 'agent-preset/selected') return event.data?.agentPreset
  }
  return session?.header?.agentPreset
}

function currentPreset(context) {
  const session = context?.agent?.session
  if (session === null || session === undefined) return undefined
  if (typeof resolveSessionPreset === 'function') {
    try {
      return resolveSessionPreset(session)
    } catch {
      // 测试上下文可能不含完整事件结构，使用与 DSH 相同的回退规则。
    }
  }
  return fallbackSessionPreset(session)
}

function isAnchoredPreset(context, state) {
  const preset = currentPreset(context)
  if (typeof preset !== 'string' || preset === '') return false
  const lower = preset.toLowerCase()
  return state.anchoredPresetKeywords.some((keyword) => {
    return typeof keyword === 'string' && keyword !== '' && lower.includes(keyword.toLowerCase())
  })
}

// 首次组装时打一条调试日志，用来确认 section 的 text 函数能拿到当前 agentPreset。
let debugFirstAssembleLogged = false
function debugFirstAssemble(context, anchored) {
  if (debugFirstAssembleLogged) return
  debugFirstAssembleLogged = true
  const preset = currentPreset(context)
  console.log(`[dsh-chinese-mode] 首次组装：preset=${JSON.stringify(preset ?? null)} anchored=${anchored}`)
}

export function apply(ctx, config) {
  void config
  const settings = ctx.get('settings')
  const systemPrompt = ctx.get('systemPrompt')
  if (settings === undefined || settings === null || typeof settings.register !== 'function') {
    console.warn('[dsh-chinese-mode] settings 服务不可用')
    return
  }
  if (systemPrompt === null || typeof systemPrompt?.section !== 'function') {
    console.warn('[dsh-chinese-mode] systemPrompt.section 服务不可用')
    return
  }

  const z = loadSchemastery()
  if (z === null) return

  let scope = null
  try {
    scope = settings.register(SETTINGS_NS, z.object({
      enabled: z.boolean().default(false),
      showInputSwitch: z.boolean().default(true),
      replyChinese: z.boolean().default(true),
      thinkingChinese: z.boolean().default(true),
      toolsChinese: z.boolean().default(true),
      textReply: z.string().default(DEFAULT_TEXT_REPLY),
      textThinking: z.string().default(DEFAULT_TEXT_THINKING),
      textTools: z.string().default(DEFAULT_TEXT_TOOLS),
      anchoredPresetKeywords: z.array(z.string()).default(DEFAULT_ANCHORED_KEYWORDS),
      anchoredMode: z.boolean().default(false),
    }), { applies: 'live' })
    void scope.get()
  } catch (error) {
    console.warn('[dsh-chinese-mode] settings 注册失败:', error instanceof Error ? error.message : String(error))
    return
  }

  // 官方接缝：把语言要求注册为 system prompt 的一个 section。
  // - text 是函数：每次组装实时读设置，总开关关闭时返回空串（渲染时自动丢弃）；
  // - order 负数：排在 persona 之前；
  // - 锚定 preset 首轮由 tool-bootstrap 按 section 名过滤，晋升后自动恢复，天然兼容；
  // - 注意：complete persona 会在 waterfall 后被系统强制恢复成唯一 section，
  //   因此本 section 对 complete persona 不生效（DSH 机制限制，README 已说明）。
  const buildLanguageText = (context) => {
    try {
      const current = scope === null ? normalizeState({}) : normalizeState(scope.get())
      if (current.enabled !== true) return ''
      const anchored = isAnchoredPreset(context, current)
      debugFirstAssemble(context, anchored)
      return buildInjectionText(current, anchored)
    } catch (error) {
      console.warn('[dsh-chinese-mode] 语言 section 计算失败，本轮跳过注入:', error instanceof Error ? error.message : String(error))
      return ''
    }
  }
  ctx.effect(() => systemPrompt.section({
    name: SECTION_NAME,
    order: SECTION_ORDER,
    text: buildLanguageText,
  }), 'dsh-chinese-mode: systemPrompt.section()')

  try {
    const llm = ctx.get('llm')
    if (llm !== undefined && llm !== null
      && typeof llm.registerConfigurableProviders === 'function'
      && typeof llm.listConfigurableProviders === 'function') {
      const exists = llm.listConfigurableProviders().some((entry) => entry?.provider === PROVIDER_KEY)
      if (!exists) {
        llm.registerConfigurableProviders([{
          provider: PROVIDER_KEY,
          displayName: '中文模式（dsh-chinese-mode）',
          settingsNs: SETTINGS_NS,
          settingsPath: [],
        }])
      }
    }
  } catch (error) {
    console.warn('[dsh-chinese-mode] 设置暴露失败:', error instanceof Error ? error.message : String(error))
  }
}
