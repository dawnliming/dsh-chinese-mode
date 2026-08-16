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

    // ---------- 输入框快捷开关（enabled 关闭时隐藏） ----------
    function ChineseModeSwitch() {
      const bound = useBound();
      const value = readValue(bound);
      if (value === null || value.enabled !== true) return null;
      const onToggle = () => {
        write(bound, "enabled", false);
      };
      return React.createElement(
        "div",
        {
          title: "中文模式已开启（点击关闭）",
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
            color: "var(--dsw-alias-text-primary, inherit)",
            flex: "none"
          }
        }, "中"),
        React.createElement(Toggle, { value: true, onChange: onToggle })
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
        }, "向每个会话的 system prompt 注入语言要求。区域开关：开启=中文，关闭=英文。"),
        React.createElement(Row, { label: "总开关", hint: "关闭后完全不注入，输入框按钮隐藏" },
          React.createElement(Toggle, { value: value.enabled === true, onChange: (v) => set("enabled", v) })),
        React.createElement(FieldLabel, { text: "注入区域" }),
        React.createElement(Row, { label: "回复", hint: "开启=中文回复，关闭=英文回复" },
          React.createElement(Toggle, { value: value.replyChinese !== false, onChange: (v) => set("replyChinese", v) })),
        React.createElement(Row, { label: "思考", hint: "开启=中文思考，关闭=英文思考" },
          React.createElement(Toggle, { value: value.thinkingChinese !== false, onChange: (v) => set("thinkingChinese", v) })),
        React.createElement(Row, { label: "工具", hint: "开启=工具/界面中文，关闭=英文" },
          React.createElement(Toggle, { value: value.toolsChinese !== false, onChange: (v) => set("toolsChinese", v) })),
        React.createElement(FieldLabel, { text: "锚定模式" }),
        React.createElement(Row, { label: "锚定模式", hint: "开启=锚定 preset 下思考用英文，回复/工具按设定；关闭=无视锚定，按常规" },
          React.createElement(Toggle, { value: value.anchoredMode !== false, onChange: (v) => set("anchoredMode", v) })),
        React.createElement(Row, { label: "锚定模式关键词", hint: "逗号分隔；匹配的 preset 视为锚定模式" }, null),
        React.createElement(Field, {
          value: keywordsText,
          onCommit: setKeywords,
          placeholder: "liangshen, 梁神, anchored, 锚定"
        }),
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
