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
    function Toggle({ value, onChange, disabled, ariaLabel }) {
      const on = value === true;
      const [focused, setFocused] = React.useState(false);
      return React.createElement(
        "button",
        {
          type: "button",
          "aria-label": ariaLabel,
          "aria-pressed": on,
          disabled: disabled === true,
          onClick: () => {
            if (disabled !== true && typeof onChange === "function") onChange(!on);
          },
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          style: {
            position: "relative",
            width: 40,
            height: 23,
            borderRadius: 999,
            border: on ? "1px solid rgba(49,94,251,0.56)" : "1px solid rgba(127,127,127,0.28)",
            cursor: disabled ? "not-allowed" : "pointer",
            flex: "none",
            padding: 0,
            transition: "background 0.16s, border-color 0.16s, box-shadow 0.16s",
            background: on ? "var(--dsw-alias-brand-primary, #315efb)" : "rgba(127,127,127,0.25)",
            boxShadow: focused ? "0 0 0 3px rgba(49,94,251,0.24)" : "inset 0 1px 1px rgba(20,37,70,0.12)",
            opacity: disabled ? 0.5 : 1
          }
        },
        React.createElement("span", {
          "aria-hidden": true,
          style: {
            position: "absolute",
            top: 3,
            left: 3,
            width: 15,
            height: 15,
            borderRadius: 999,
            background: "#ffffff",
            boxShadow: "0 1px 3px rgba(20,37,70,0.25)",
            transition: "transform 0.16s",
            transform: on ? "translateX(17px)" : "translateX(0px)"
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
            gap: 16,
            minHeight: 52,
            padding: "10px 0",
            borderBottom: "1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,0.16))",
            justifyContent: "space-between"
          }
        },
        React.createElement(
          "div",
          { style: { flex: 1, minWidth: 0 } },
          React.createElement("div", {
            style: { fontSize: 13, fontWeight: 600, color: "var(--dsw-alias-text-primary, inherit)", lineHeight: 1.4 }
          }, label),
          hint
            ? React.createElement("div", {
                style: { fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", marginTop: 3, lineHeight: 1.45 }
              }, hint)
            : null
        ),
        children
      );
    }

    function SettingsGroup({ title, hint, children }) {
      return React.createElement(
        "section",
        { style: { marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--dsw-alias-border-secondary, rgba(127,127,127,0.18))" } },
        React.createElement("div", {
          style: { fontSize: 13, fontWeight: 700, color: "var(--dsw-alias-text-primary, inherit)", lineHeight: 1.4 }
        }, title),
        hint
          ? React.createElement("div", {
              style: { marginTop: 3, fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", lineHeight: 1.45 }
            }, hint)
          : null,
        React.createElement("div", { style: { marginTop: 8 } }, children)
      );
    }

    function Field({ value, onCommit, placeholder, ariaLabel }) {
      const [local, setLocal] = React.useState(value);
      const [focused, setFocused] = React.useState(false);
      React.useEffect(() => {
        setLocal(value);
      }, [value]);
      return React.createElement("input", {
        "aria-label": ariaLabel,
        value: local,
        placeholder: placeholder || "",
        spellCheck: false,
        onChange: (e) => setLocal(e.target.value),
        onFocus: () => setFocused(true),
        onBlur: () => {
          setFocused(false);
          if (typeof onCommit === "function") onCommit(local);
        },
        style: {
          width: "100%",
          boxSizing: "border-box",
          background: "var(--dsw-alias-background-input, rgba(127,127,127,0.08))",
          color: "inherit",
          border: focused ? "1px solid var(--dsw-alias-brand-primary, #315efb)" : "1px solid rgba(127,127,127,0.22)",
          borderRadius: 6,
          boxShadow: focused ? "0 0 0 3px rgba(49,94,251,0.18)" : "none",
          padding: "8px 10px",
          fontSize: 13,
          transition: "border-color 0.16s, box-shadow 0.16s"
        }
      });
    }

    // ---------- 输入框中文模式开关 ----------
    function ChineseModeSwitch() {
      const bound = useBound();
      const value = readValue(bound);
      const [focused, setFocused] = React.useState(false);
      if (value === null || value.showInputSwitch === false) return null;
      const enabled = value.enabled === true;
      const label = enabled ? "中文模式已开启，点击关闭" : "中文模式已关闭，点击开启";
      return React.createElement(
        "button",
        {
          type: "button",
          title: label,
          "aria-label": label,
          "aria-pressed": enabled,
          onClick: () => write(bound, "enabled", !enabled),
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          style: {
            height: 26,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            flex: "none",
            padding: "0 7px",
            borderRadius: 6,
            border: enabled ? "1px solid rgba(49,94,251,0.26)" : "1px solid rgba(127,127,127,0.18)",
            color: enabled ? "var(--dsw-alias-brand-primary, #315efb)" : "var(--dsw-alias-text-secondary, #7f8a99)",
            background: enabled ? "rgba(49,94,251,0.10)" : "rgba(127,127,127,0.06)",
            boxShadow: focused ? "0 0 0 3px rgba(49,94,251,0.20)" : "none",
            cursor: "pointer",
            userSelect: "none",
            fontSize: 12,
            fontWeight: 400,
            lineHeight: 1,
            whiteSpace: "nowrap",
            transition: "background 0.16s, border-color 0.16s, color 0.16s, box-shadow 0.16s"
          }
        },
        React.createElement(
          "span",
          {
            "aria-hidden": true,
            style: {
              position: "relative",
              width: 18,
              height: 12,
              flex: "none",
              borderRadius: 999,
              background: enabled ? "var(--dsw-alias-brand-primary, #315efb)" : "rgba(127,127,127,0.42)",
              transition: "background 0.16s"
            }
          },
          React.createElement("span", {
            style: {
              position: "absolute",
              top: 2,
              left: 2,
              width: 8,
              height: 8,
              borderRadius: 999,
              background: "#ffffff",
              boxShadow: "0 1px 2px rgba(20,37,70,0.22)",
              transform: enabled ? "translateX(6px)" : "translateX(0)",
              transition: "transform 0.16s"
            }
          })
        ),
        React.createElement("span", null, "中文")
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
        { style: { maxWidth: 620, padding: "14px 4px 24px" } },
        React.createElement("div", {
          style: { fontSize: 15, fontWeight: 700, color: "var(--dsw-alias-text-primary, inherit)", lineHeight: 1.4 }
        }, "中文模式"),
        React.createElement("div", {
          style: { marginTop: 4, fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", lineHeight: 1.5 }
        }, "设置输入框快捷入口与语言输出规则。"),
        React.createElement(
          SettingsGroup,
          { title: "快捷入口", hint: "输入框状态键与语言注入开关相互独立。" },
          React.createElement(Row, { label: "启用中文模式", hint: "关闭后不再向后续对话注入语言要求。" },
            React.createElement(Toggle, { value: value.enabled === true, onChange: (v) => set("enabled", v), ariaLabel: "启用中文模式" })),
          React.createElement(Row, { label: "显示输入框中文模式开关", hint: "关闭后隐藏输入框左侧的中文模式开关，不影响当前语言模式。" },
            React.createElement(Toggle, { value: value.showInputSwitch !== false, onChange: (v) => set("showInputSwitch", v), ariaLabel: "显示输入框中文状态键" }))
        ),
        React.createElement(
          SettingsGroup,
          { title: "语言输出", hint: "开启为中文，关闭为英文。" },
          React.createElement(Row, { label: "回复", hint: "控制模型最终回复的语言。" },
            React.createElement(Toggle, { value: value.replyChinese !== false, onChange: (v) => set("replyChinese", v), ariaLabel: "回复使用中文" })),
          React.createElement(Row, { label: "思考", hint: "控制思考过程与推理说明的语言。" },
            React.createElement(Toggle, { value: value.thinkingChinese !== false, onChange: (v) => set("thinkingChinese", v), ariaLabel: "思考使用中文" })),
          React.createElement(Row, { label: "工具与界面文案", hint: "控制可见的工具调用说明与界面文案。" },
            React.createElement(Toggle, { value: value.toolsChinese !== false, onChange: (v) => set("toolsChinese", v), ariaLabel: "工具与界面文案使用中文" }))
        ),
        React.createElement(
          SettingsGroup,
          { title: "锚定兼容", hint: "默认关闭；启用后，匹配的 preset 会强制使用英文思考，回复和工具仍按上方设置。" },
          React.createElement(Row, { label: "启用锚定兼容", hint: "关闭后所有 preset 都遵循常规语言设置。" },
            React.createElement(Toggle, { value: value.anchoredMode === true, onChange: (v) => set("anchoredMode", v), ariaLabel: "启用锚定兼容" })),
          React.createElement(
            "div",
            { style: { padding: "12px 0 4px" } },
            React.createElement("div", {
              style: { fontSize: 13, fontWeight: 600, color: "var(--dsw-alias-text-primary, inherit)", lineHeight: 1.4 }
            }, "锚定 preset 关键词"),
            React.createElement("div", {
              style: { marginTop: 3, marginBottom: 8, fontSize: 12, color: "var(--dsw-alias-text-tertiary, #888)", lineHeight: 1.45 }
            }, "用逗号分隔；名称包含任一关键词时视为锚定模式。"),
            React.createElement(Field, {
              value: keywordsText,
              onCommit: setKeywords,
              placeholder: "liangshen, 梁神, anchored, 锚定",
              ariaLabel: "锚定 preset 关键词"
            })
          )
        )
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
      if (ctx !== null && typeof ctx.settingsScope?.bind === "function") {
        const scope = ctx.settingsScope.bind({ namespace: NS });
        store._set(scope);
        ctx.effect(() => () => {
          const current = store.getSnapshot();
          if (current !== null && current.scope === scope) store._set(null);
        }, "dsh-chinese-mode: settings scope");
      }
    }

    // 客户端上下文通过 inject 声明服务；否则访问 ctx.slots / ctx.settingsScope 会被 Cordis 拒绝。
    // connection / remote 是 settingsScope.bind 内部传输需要的服务。
    const inject = ["slots", "settingsScope", "connection", "remote"];
    module.exports = { apply, inject };
    return module.exports;
  }
});
