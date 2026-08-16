window.__ModuleLoader__.load({
  id: "dsh-chinese-mode",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    const React = require("react");

    const NS = "dsh-chinese-mode";

    const PENDING = Object.freeze({
      status: "loading",
      value: undefined,
      base: undefined,
      user: undefined,
      revision: undefined,
      writable: false,
      mode: "host"
    });

    let binding = null;
    let unsub = null;
    const listeners = [];

    function readScopeSnapshot(scope) {
      try {
        const snapshot = scope.getSnapshot();
        return snapshot !== null && snapshot !== undefined ? snapshot : PENDING;
      } catch {
        return PENDING;
      }
    }

    const store = {
      getSnapshot() {
        return binding;
      },
      subscribe(listener) {
        listeners.push(listener);
        return () => {
          const i = listeners.indexOf(listener);
          if (i >= 0) listeners.splice(i, 1);
        };
      },
      _set(scope) {
        if (unsub !== null) {
          unsub();
          unsub = null;
        }
        binding = scope === null ? null : { scope, snapshot: readScopeSnapshot(scope) };
        if (scope !== null && typeof scope.subscribe === "function") {
          try {
            unsub = scope.subscribe(() => {
              binding = { scope, snapshot: readScopeSnapshot(scope) };
              for (const listener of listeners.slice()) listener();
            });
          } catch {
            // 订阅失败时保持静态显示
          }
        }
        for (const listener of listeners.slice()) listener();
      }
    };

    function useBound() {
      return React.useSyncExternalStore(store.subscribe, store.getSnapshot);
    }

    function readValue(bound) {
      if (bound === null) return null;
      try {
        const snapshot = bound.scope.getSnapshot();
        if (snapshot !== null && snapshot.status === "ready" && snapshot.value !== null && typeof snapshot.value === "object") {
          return snapshot.value;
        }
      } catch {
        // 忽略
      }
      return null;
    }

    function write(bound, field, value) {
      if (bound !== null && bound.scope !== null && typeof bound.scope.set === "function") {
        void bound.scope.set(field, value);
      }
    }

    // 默认文案（与 host 侧保持一致）
    const DEFAULT_TEXT_REPLY = "回复始终使用简体中文。";
    const DEFAULT_TEXT_THINKING = "思考过程使用简体中文。";
    const DEFAULT_TEXT_TOOLS = "工具调用说明、进度更新、界面文案等可见文本尽量使用中文；代码、命令、路径、配置键、工具/API 名称保留原文。";

    // ---------- 小组件 ----------
    function Toggle({ value, onChange, disabled }) {
      const on = value === true;
      return React.createElement(
        "button",
        {
          type: "button",
          "aria-pressed": on,
          disabled: disabled === true,
          onClick: () => {
            if (disabled !== true && typeof onChange === "function") onChange(!on);
          },
          style: {
            position: "relative",
            width: 34,
            height: 20,
            borderRadius: 10,
            border: "1px solid rgba(127,127,127,0.35)",
            cursor: disabled ? "not-allowed" : "pointer",
            flex: "none",
            padding: 0,
            transition: "background 0.15s",
            background: on ? "#2f9e6f" : "rgba(127,127,127,0.45)",
            opacity: disabled ? 0.5 : 1
          }
        },
        React.createElement("span", {
          style: {
            position: "absolute",
            top: 1,
            left: 1,
            width: 16,
            height: 16,
            borderRadius: 8,
            background: "#ffffff",
            transition: "transform 0.15s",
            transform: on ? "translateX(14px)" : "translateX(0px)"
          }
        })
      );
    }

    function Row({ label, hint, children }) {
      return React.createElement(
        "div",
        {
          style: {
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
            justifyContent: "space-between"
          }
        },
        React.createElement(
          "div",
          { style: { flex: 1, minWidth: 0 } },
          React.createElement("div", {
            style: { fontSize: 13, color: "var(--dsw-alias-text-primary, inherit)", lineHeight: 1.4 }
          }, label),
          hint
            ? React.createElement("div", {
                style: { fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", marginTop: 2, lineHeight: 1.4 }
              }, hint)
            : null
        ),
        children
      );
    }

    function FieldLabel({ text }) {
      return React.createElement("div", {
        style: {
          fontSize: 13,
          color: "var(--dsw-alias-text-primary, inherit)",
          margin: "18px 0 8px",
          fontWeight: 600
        }
      }, text);
    }

    function TextArea({ value, onCommit, placeholder, rows, resetDefault }) {
      const [local, setLocal] = React.useState(value);
      const [dirty, setDirty] = React.useState(false);
      React.useEffect(() => {
        setLocal(value);
        setDirty(false);
      }, [value]);
      const commit = () => {
        if (!dirty) return;
        setDirty(false);
        if (typeof onCommit === "function") onCommit(local);
      };
      return React.createElement(
        "div",
        null,
        React.createElement("textarea", {
          value: local,
          rows: rows || 3,
          placeholder: placeholder || "",
          spellCheck: false,
          onChange: (e) => {
            setLocal(e.target.value);
            setDirty(true);
          },
          onBlur: commit,
          style: {
            width: "100%",
            boxSizing: "border-box",
            minHeight: 56,
            background: "rgba(127,127,127,0.08)",
            color: "inherit",
            border: "1px solid rgba(127,127,127,0.22)",
            borderRadius: 6,
            padding: "8px 10px",
            fontSize: 13,
            lineHeight: 1.5,
            fontFamily: "inherit",
            resize: "vertical"
          }
        }),
        React.createElement(
          "div",
          { style: { display: "flex", justifyContent: "flex-end", marginTop: 4 } },
          React.createElement("button", {
            type: "button",
            onClick: () => {
              if (typeof resetDefault === "function") resetDefault();
            },
            style: {
              background: "transparent",
              border: "none",
              cursor: "pointer",
              fontSize: 12,
              color: "var(--dsw-alias-text-tertiary, #888)",
              padding: "2px 6px"
            }
          }, "恢复默认")
        )
      );
    }

    function Field({ value, onCommit, placeholder }) {
      const [local, setLocal] = React.useState(value);
      React.useEffect(() => {
        setLocal(value);
      }, [value]);
      return React.createElement("input", {
        value: local,
        placeholder: placeholder || "",
        spellCheck: false,
        onChange: (e) => setLocal(e.target.value),
        onBlur: () => {
          if (typeof onCommit === "function") onCommit(local);
        },
        style: {
          width: "100%",
          boxSizing: "border-box",
          background: "rgba(127,127,127,0.08)",
          color: "inherit",
          border: "1px solid rgba(127,127,127,0.22)",
          borderRadius: 6,
          padding: "7px 10px",
          fontSize: 13
        }
      });
    }

    // ---------- 输入框开关（showSwitch 控制显隐） ----------
    function ChineseModeSwitch() {
      const bound = useBound();
      const value = readValue(bound);
      if (value === null || value.showSwitch === false) return null;
      const enabled = value.enabled === true;
      const onToggle = () => {
        write(bound, "enabled", !enabled);
      };
      return React.createElement(
        "div",
        {
          title: enabled ? "中文模式已开启" : "中文模式已关闭",
          style: {
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            height: 28,
            padding: "0 6px",
            borderRadius: 6,
            background: "rgba(127,127,127,0.08)",
            border: "1px solid rgba(127,127,127,0.16)",
            flex: "none",
            userSelect: "none"
          }
        },
        React.createElement("span", {
          "aria-hidden": true,
          style: {
            fontSize: 14,
            lineHeight: "20px",
            fontWeight: 600,
            color: enabled ? "var(--dsw-alias-text-primary, inherit)" : "var(--dsw-alias-text-tertiary, #888)",
            flex: "none"
          }
        }, "中"),
        React.createElement(Toggle, { value: enabled, onChange: onToggle })
      );
    }

    // ---------- 设置页（settings.section） ----------
    function ChineseModeSettingsSection() {
      const bound = useBound();
      const value = readValue(bound);
      if (value === null) {
        return React.createElement("div", {
          style: { color: "var(--dsw-alias-text-tertiary, #888)", fontSize: 13, padding: 12 }
        }, "中文模式设置加载中…");
      }
      const set = (field, v) => write(bound, field, v);
      const setKeywords = (raw) => {
        const list = String(raw || "")
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s !== "");
        set("anchoredPresetKeywords", list);
      };
      const keywordsText = Array.isArray(value.anchoredPresetKeywords)
        ? value.anchoredPresetKeywords.join(", ")
        : "";
      return React.createElement(
        "div",
        { style: { padding: "12px 4px" } },
        React.createElement("div", {
          style: { fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", marginBottom: 16, lineHeight: 1.6 }
        }, "开启后向每个会话的 system prompt 注入中文要求。可分别控制回复、思考、工具三个区域的注入，并自由编辑各区域文案。"),
        React.createElement(Row, { label: "总开关", hint: "是否注入中文要求" },
          React.createElement(Toggle, { value: value.enabled === true, onChange: (v) => set("enabled", v) })),
        React.createElement(Row, { label: "显示输入框按钮", hint: "关闭后输入框旁的「中」开关不再显示（仍可在本页配置）" },
          React.createElement(Toggle, { value: value.showSwitch !== false, onChange: (v) => set("showSwitch", v) })),
        React.createElement(FieldLabel, { text: "注入区域" }),
        React.createElement(Row, { label: "回复", hint: "模型回复正文使用中文" },
          React.createElement(Toggle, { value: value.replyChinese !== false, onChange: (v) => set("replyChinese", v) })),
        React.createElement(Row, { label: "思考", hint: "思考过程使用中文" },
          React.createElement(Toggle, { value: value.thinkingChinese !== false, onChange: (v) => set("thinkingChinese", v) })),
        React.createElement(Row, { label: "工具", hint: "工具调用说明、进度更新、界面文案等使用中文" },
          React.createElement(Toggle, { value: value.toolsChinese !== false, onChange: (v) => set("toolsChinese", v) })),
        React.createElement(FieldLabel, { text: "注入文案（各区域独立，可自由编辑）" }),
        React.createElement(TextArea, {
          value: value.textReply,
          onCommit: (t) => set("textReply", t),
          resetDefault: () => set("textReply", DEFAULT_TEXT_REPLY),
          rows: 2
        }),
        React.createElement(TextArea, {
          value: value.textThinking,
          onCommit: (t) => set("textThinking", t),
          resetDefault: () => set("textThinking", DEFAULT_TEXT_THINKING),
          rows: 2
        }),
        React.createElement(TextArea, {
          value: value.textTools,
          onCommit: (t) => set("textTools", t),
          resetDefault: () => set("textTools", DEFAULT_TEXT_TOOLS),
          rows: 3
        }),
        React.createElement(FieldLabel, { text: "锚定模式" }),
        React.createElement(Row, { label: "锚定模式关键词", hint: "逗号分隔；匹配的 preset 视为锚定模式" }, null),
        React.createElement(Field, {
          value: keywordsText,
          onCommit: setKeywords,
          placeholder: "liangshen, 梁神, anchored, 锚定"
        }),
        React.createElement(Row, { label: "锚定首轮跳过注入", hint: "锚定 preset 晋升前不注入，晋升后自动生效" },
          React.createElement(Toggle, { value: value.skipAnchoredFirstRound !== false, onChange: (v) => set("skipAnchoredFirstRound", v) })),
        React.createElement("div", { style: { height: 8 } })
      );
    }

    function apply(ctx) {
      if (ctx !== null && typeof ctx.slots?.inject === "function" && typeof ctx.slots.register === "function") {
        ctx.slots.inject("conversation.input.left", () => ctx.slots.register(
          {
            name: "conversation.input.left",
            id: "dsh-chinese-mode",
            order: 100,
            label: () => "中文模式"
          },
          ChineseModeSwitch
        ));
        ctx.slots.inject("settings.section", () => ctx.slots.register(
          {
            name: "settings.section",
            id: "dsh-chinese-mode",
            order: 900,
            label: () => "中文模式"
          },
          ChineseModeSettingsSection
        ));
      }
      if (typeof ctx.inject === "function") {
        ctx.inject(["settingsScope"], (settingsCtx) => {
          if (settingsCtx === null || settingsCtx === undefined) return;
          const binder = settingsCtx.get("settingsScope");
          if (binder === undefined || binder === null || typeof binder.bind !== "function") return;
          const scope = binder.bind({ namespace: NS });
          store._set(scope);
          settingsCtx.effect(() => () => {
            const current = store.getSnapshot();
            if (current !== null && current.scope === scope) store._set(null);
          }, "dsh-chinese-mode: settings scope");
        });
      }
    }

    // 客户端上下文通过 inject 声明服务；否则访问 ctx.slots 会被 Cordis 拒绝。
    const inject = ["slots", "settingsScope"];
    module.exports = { apply, inject };
    return module.exports;
  }
});
