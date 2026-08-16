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

    // 与 DSH 设计体系一致的开关样式：颜色全部走 --dsw-* 设计变量，
    // 自动适配浅色 / 深色主题；hover / focus-visible 反馈由下方注入的 CSS 提供。
    const SWITCH_CSS = [
      ".dcm-root{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 6px;border-radius:6px;background:transparent;cursor:pointer;user-select:none;flex:none;transition:background-color .15s ease}",
      ".dcm-root:hover{background:var(--dsw-alias-interactive-bg-hover, rgba(38,49,72,0.06))}",
      ".dcm-root[data-disabled='true']{cursor:not-allowed;opacity:.55}",
      ".dcm-root[data-disabled='true']:hover{background:transparent}",
      ".dcm-label{font-size:13px;line-height:20px;font-weight:500;flex:none;transition:color .15s ease}",
      ".dcm-track{position:relative;width:32px;height:18px;border-radius:9px;padding:0;border:0;flex:none;cursor:inherit;transition:background-color .15s ease, box-shadow .15s ease;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l3, rgba(0,0,0,0.12))}",
      ".dcm-track:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary, rgb(65,118,230));outline-offset:1px}",
      ".dcm-root:hover .dcm-track{box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary, rgb(65,118,230))}",
      ".dcm-root[data-on='true'] .dcm-track{box-shadow:inset 0 0 0 1px transparent}",
      ".dcm-root[data-on='true']:hover .dcm-track{box-shadow:inset 0 0 0 1px transparent}",
      ".dcm-root[data-disabled='true'] .dcm-track{cursor:not-allowed}",
      ".dcm-knob{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:7px;background:var(--dsw-static-neutral-00, rgb(255,255,255));box-shadow:0 1px 2px rgba(0,0,0,0.25);transition:transform .15s ease}"
    ].join("\n");

    let switchCssInjected = false;
    function ensureSwitchCss() {
      if (switchCssInjected || typeof document === "undefined" || document.head === null) return;
      if (document.querySelector("style[data-dsh-chinese-mode]") !== null) {
        switchCssInjected = true;
        return;
      }
      const styleEl = document.createElement("style");
      styleEl.setAttribute("data-dsh-chinese-mode", "true");
      styleEl.textContent = SWITCH_CSS;
      document.head.appendChild(styleEl);
      switchCssInjected = true;
    }

    const trackStyle = (on) => ({
      background: on
        ? "var(--dsw-alias-state-business-primary, rgb(65,118,230))"
        : "var(--dsw-alias-interactive-bg-active, rgba(38,49,72,0.1))"
    });

    const knobStyle = (on) => ({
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
          className: "dcm-root",
          "data-on": enabled ? "true" : "false",
          "data-disabled": ready ? "false" : "true",
          title: ready ? (enabled ? "中文模式已开启" : "中文模式已关闭") : "中文模式设置加载中"
        },
        React.createElement(
          "span",
          {
            className: "dcm-label",
            "aria-hidden": true,
            onClick: onToggle,
            style: {
              color: enabled
                ? "var(--dsw-alias-label-primary, inherit)"
                : "var(--dsw-alias-label-tertiary, rgb(129,133,140))"
            }
          },
          "中"
        ),
        React.createElement(
          "button",
          {
            type: "button",
            className: "dcm-track",
            "aria-pressed": enabled,
            "aria-label": enabled ? "关闭中文模式" : "开启中文模式",
            disabled: !ready,
            onClick: onToggle,
            style: trackStyle(enabled)
          },
          React.createElement("span", { className: "dcm-knob", style: knobStyle(enabled) })
        )
      );
    }

    function apply(ctx) {
      ensureSwitchCss();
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
