# dsh-chinese-mode

Global Chinese-mode toggle for DeepSeek Harness Web. A small **中** switch next to the permission selector in the input box; when enabled, a Chinese-language requirement is injected into the system prompt of **every** session preset.

> English is provided for international users. The default documentation is Simplified Chinese (see [README.md](README.md)).

## Features

- **Global, persisted** — the switch lives in host-side settings (`dsh-chinese-mode` namespace) and applies to all sessions.
- **Unconditional injection** — when the switch is on, the Chinese requirement is always injected (inserted just before the persona section), no "already has Chinese" detection.
- **Works with every preset**, including complete personas.
- **Anchored-preset aware** — for anchored presets (e.g. `liangshen` / 梁神) the requirement is skipped during the first pre-promotion round, then automatically applied after promotion.
- **Clean toggle-off** — turning the switch off removes the section from subsequent assemblies; it never rewrites history or inserts a visible chat message.

## Installation

From the plugin market (once listed), or:

```bash
dsh plugin --profile web add github:dawnliming/dsh-chinese-mode
```

Restart `dsh web`, then flip the **中** switch next to the permission selector in the input box.

## Settings

| Field | Default | Description |
| --- | --- | --- |
| `enabled` | `false` | Master switch (the **中** toggle). |
| `text` | (Chinese requirement) | The exact prompt text injected into the system prompt. |
| `anchoredPresetKeywords` | `liangshen, 梁神, anchored, 锚定` | Preset-name keywords treated as anchored mode. |
| `skipAnchoredFirstRound` | `true` | Skip injection during the anchored preset's first (pre-promotion) round. |
| `force` / `customKeywords` | — | Kept for backward compatibility; no longer affect injection (injection is unconditional). |

## How it works

The host half wraps `systemPrompt.assemble` and also listens on the official `system-prompt/assemble` waterfall event. After the assembly is built, it inserts the `dsh-chinese-mode:language` section just before the persona (or appends it), so the rendered `system` message sent to the model always carries the Chinese requirement. The client half renders the **中** switch bound to the `dsh-chinese-mode` settings namespace.

## Development

```bash
# host side: lib/index.js
# client side: lib/client.js  (ModuleLoader bundle, requires rebuild after edits)
```

To install the local checkout into a profile as a `file:` dependency:

```bash
cd ~/.dsh/profiles/web
pnpm add file:../../plugins/dsh-chinese-mode
# then add "dsh-chinese-mode" to dsh.profile.bundles in package.json (or let dsh reconcile it)
```

## License

MIT
