/**
 * dsh-chinese-mode 宿主半侧
 *
 * 全局中文模式：
 * - 在 systemPrompt.assemble 完成后同步中文要求 section；
 * - 任意 preset（含 complete persona）都能生效；
 * - 锚定模式开启时，锚定 preset 下思考强制英文，回复/工具仍按设定；
 * - 开关关闭或文本为空时移除 section，不留下可见聊天消息。
 */

import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-chinese-mode'
export const inject = ['settings', 'systemPrompt']

const SETTINGS_NS = 'dsh-chinese-mode'
const PROVIDER_KEY = 'dsh-chinese-mode'
const SECTION_NAME = 'dsh-chinese-mode:language'
const DEFAULT_TEXT_REPLY = '回复始终使用简体中文。'
const DEFAULT_TEXT_THINKING = '思考过程使用简体中文。'
const DEFAULT_TEXT_TOOLS = '工具调用说明、进度更新、界面文案等可见文本尽量使用中文；代码、命令、路径、配置键、工具/API 名称保留原文。'
const DEFAULT_TEXT_REPLY_EN = '回复使用英文（English）。'
const DEFAULT_TEXT_THINKING_EN = '思考过程使用英文（English reasoning）。'
const DEFAULT_TEXT_TOOLS_EN = '工具调用说明、进度更新、界面文案等可见文本尽量使用英文；代码、命令、路径、配置键、工具/API 名称保留原文。'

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
    anchoredMode: source.anchoredMode !== false,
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

function isAnchoredPreset(context, state) {
  const preset = context?.agent?.session?.header?.agentPreset
  if (typeof preset !== 'string' || preset === '') return false
  const lower = preset.toLowerCase()
  return state.anchoredPresetKeywords.some((keyword) => {
    return typeof keyword === 'string' && keyword !== '' && lower.includes(keyword.toLowerCase())
  })
}

function syncAssemblySection(assembly, context, state) {
  if (assembly === null || typeof assembly !== 'object' || !Array.isArray(assembly.sections)) return
  const index = assembly.sections.findIndex((section) => section?.name === SECTION_NAME)
  if (state.enabled !== true) {
    if (index >= 0) assembly.sections.splice(index, 1)
    return
  }
  const anchoredPreset = isAnchoredPreset(context, state)
  const text = buildInjectionText(state, anchoredPreset)
  if (text === '') {
    if (index >= 0) assembly.sections.splice(index, 1)
    return
  }
  const section = { name: SECTION_NAME, text }
  if (index >= 0) {
    assembly.sections[index] = section
    return
  }
  // 用户决定：不做「已有中文」检测，开关开启就无条件注入。
  const personaIndex = assembly.sections.findIndex((entry) => {
    return entry?.name === 'deployment:persona' || entry?.name === 'persona'
  })
  if (personaIndex >= 0) assembly.sections.splice(personaIndex, 0, section)
  else assembly.sections.push(section)
}

export function apply(ctx, config) {
  void config
  const settings = ctx.get('settings')
  const systemPrompt = ctx.get('systemPrompt')
  if (settings === undefined || settings === null || typeof settings.register !== 'function') {
    console.warn('[dsh-chinese-mode] settings 服务不可用')
    return
  }
  if (systemPrompt === null || typeof systemPrompt?.assemble !== 'function') {
    console.warn('[dsh-chinese-mode] systemPrompt 服务不可用')
    return
  }

  const z = loadSchemastery()
  if (z === null) return

  let scope = null
  try {
    scope = settings.register(SETTINGS_NS, z.object({
      enabled: z.boolean().default(false),
      replyChinese: z.boolean().default(true),
      thinkingChinese: z.boolean().default(true),
      toolsChinese: z.boolean().default(true),
      textReply: z.string().default(DEFAULT_TEXT_REPLY),
      textThinking: z.string().default(DEFAULT_TEXT_THINKING),
      textTools: z.string().default(DEFAULT_TEXT_TOOLS),
      anchoredPresetKeywords: z.array(z.string()).default(DEFAULT_ANCHORED_KEYWORDS),
      anchoredMode: z.boolean().default(true),
    }), { applies: 'live' })
    void scope.get()
  } catch (error) {
    console.warn('[dsh-chinese-mode] settings 注册失败:', error instanceof Error ? error.message : String(error))
    return
  }

  // 官方 waterfall 事件：挂在事件总线上，任何作用域的 assemble 都会被调用，
  // 是比包装方法更可靠的注入点（完整走完 waterall 后再同步 section）。
  const onAssemble = async (assembly, context, next) => {
    const result = await next()
    const current = scope === null ? normalizeState({}) : normalizeState(scope.get())
    syncAssemblySection(result, context, current)
    return result
  }
  ctx.on('system-prompt/assemble', onAssemble, 1000)
  ctx.effect(() => () => {
    ctx.off('system-prompt/assemble', onAssemble)
  }, 'dsh-chinese-mode: system-prompt/assemble waterfall listener')

  const originalAssemble = systemPrompt.assemble
  const patchedAssemble = async function (...args) {
    const assembly = await Reflect.apply(originalAssemble, this, args)
    // 每次组装直接读取最新设置，不依赖 watch 时序（API 写入立即生效）。
    const current = scope === null ? normalizeState({}) : normalizeState(scope.get())
    syncAssemblySection(assembly, args[0], current)
    return assembly
  }
  systemPrompt.assemble = patchedAssemble
  ctx.effect(() => () => {
    if (systemPrompt.assemble === patchedAssemble) systemPrompt.assemble = originalAssemble
  }, 'dsh-chinese-mode: systemPrompt.assemble wrapper')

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
