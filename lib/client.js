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
            // 订阅失败时开关保持静态显示
          }
        }
        for (const listener of listeners.slice()) listener();
      }
    };

    const trackStyle = (on, disabled) => ({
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
    });

    const knobStyle = (on) => ({
      position: "absolute",
      top: 1,
      left: 1,
      width: 16,
      height: 16,
      borderRadius: 8,
      background: "#ffffff",
      transition: "transform 0.15s",
      transform: on ? "translateX(14px)" : "translateX(0px)"
    });

    function ChineseModeSwitch() {
      const bound = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      let enabled = false;
      let ready = false;
      if (bound !== null) {
        try {
          const snapshot = bound.scope.getSnapshot();
          ready = snapshot !== null && snapshot.status === "ready" && snapshot.value !== null && typeof snapshot.value === "object";
          enabled = ready && snapshot.value.enabled === true;
        } catch {
          ready = false;
        }
      }
      const onToggle = () => {
        if (bound !== null && bound.scope !== null && typeof bound.scope.set === "function" && ready) {
          void bound.scope.set("enabled", !enabled);
        }
      };
      return React.createElement(
        "div",
        {
          title: ready ? (enabled ? "中文模式已开启" : "中文模式已关闭") : "中文模式设置加载中",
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
        React.createElement(
          "span",
          {
            "aria-hidden": true,
            style: {
              fontSize: 14,
              lineHeight: "20px",
              fontWeight: 600,
              color: enabled ? "var(--dsw-alias-text-primary, inherit)" : "var(--dsw-alias-text-tertiary, #888)",
              flex: "none"
            }
          },
          "中"
        ),
        React.createElement(
          "button",
          {
            type: "button",
            "aria-pressed": enabled,
            "aria-label": enabled ? "关闭中文模式" : "开启中文模式",
            disabled: !ready,
            onClick: onToggle,
            style: trackStyle(enabled, !ready)
          },
          React.createElement("span", { style: knobStyle(enabled) })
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
