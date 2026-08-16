# dsh-chinese-mode

A global Simplified-Chinese mode plugin for DeepSeek Harness Web: a **中** switch next to the permission selector in the input box, which injects language requirements into the system prompt of **any preset** when enabled.

> Simplified Chinese is the default documentation language. English version: [README.en.md](README.en.md).

## Features

- **Global and persistent**: the switch lives in host-side settings (the `dsh-chinese-mode` namespace) and applies to every session.
- **Unconditional injection**: injecting when enabled, with no "already has Chinese" detection; inserted before the persona.
- **Per-region language switches**: reply / thinking / tools can each be toggled — ON = Chinese, OFF = English (positive instructions, verified effective).
- **Settings page**: a "Chinese Mode" config page in dsh settings (master switch, region switches, anchored keywords & behavior). Wording is managed by built-in defaults to avoid polluting the system prompt via manual editing.
- **Input-box shortcut switch**: the **中** switch beside the input box turns the feature off in one click; the button hides when the master switch is off, and the settings page is the only entry to re-enable.
- **Applies to any preset**, including the complete persona.
- **Anchored mode**: when enabled, anchored presets get English thinking while reply/tools follow the settings; when off, anchored presets are ignored and regular settings apply.
- **Removal on disable**: turning the master switch off removes the section from later assemblies; it never translates history or inserts visible chat content.

## Install

Install from the plugin marketplace, or via CLI:

```bash
dsh plugin --profile web add github:dawnliming/dsh-chinese-mode
```

Restart `dsh web`, then flip the **中** switch next to the permission selector in the input box.

## Settings

| Field | Default | Description |
| --- | --- | --- |
| `enabled` | `false` | Master switch; when off, nothing is injected and the input-box button is hidden. |
| `replyChinese` | `true` | Reply language: ON = Chinese, OFF = English. |
| `thinkingChinese` | `true` | Thinking language: ON = Chinese, OFF = English. |
| `toolsChinese` | `true` | Tools/UI wording: ON = Chinese, OFF = English. |
| `textReply` / `textThinking` / `textTools` | per-region default Chinese wording | Built-in Chinese wording (English wording is built in as the OFF counterpart); not editable in the settings page to avoid pollution. |
| `anchoredPresetKeywords` | `liangshen, 梁神, anchored, 锚定` | Preset-name keywords treated as anchored mode (comma-separated; editable in the settings page). |
| `anchoredMode` | `true` | Anchored presets get English thinking while reply/tools follow the settings; off ignores anchored mode. |

> A legacy single `text` field is kept as the reply wording after upgrade.

## How it works

The host half wraps `systemPrompt.assemble` and also listens on the official `system-prompt/assemble` waterfall event. After the assembly is built, it inserts the `dsh-chinese-mode:language` section just before the persona (or appends it at the end), so the rendered `system` message sent to the model always carries the language requirements. The client half renders the **中** switch bound to the `dsh-chinese-mode` settings namespace.

## Development

- Host side: `lib/index.js`
- Client side: `lib/client.js` (ModuleLoader bundle, requires rebuild after edits)

To install the local checkout into a profile as a `file:` dependency:

```bash
cd ~/.dsh/profiles/web
pnpm add file:../../plugins/dsh-chinese-mode
# also add "dsh-chinese-mode" to dsh.profile.bundles in package.json (or let dsh reconcile)
```

## License

MIT
