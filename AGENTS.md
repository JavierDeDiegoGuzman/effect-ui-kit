# Effect UI Kit

Typed UI components for [Effect UI](https://github.com/Effect-TS/ui) (`@effect/ui`), black and white, light and dark. Made for Acus, usable by any Effect UI app.

## Commands

- `pnpm check`: types (`tsc --noEmit`). Must pass with no errors.
- `pnpm test`: tests (`vitest run`). Must pass.
- `scripts/shot.sh <dir>`: screenshots of the demo page, light and dark. Look at both PNGs.
- `pnpm demo`: the demo page in a dev server.

## How a component is built

Copy the Switch: `src/components/Switch.ts`, `Switch.css`, `Switch.test.ts`, `Switch.demo.ts`.

1. **A view helper, not a stateful component.** Export `const Name = <Msg>(h: Html.H<Msg>, props: NameProps<Msg>) => ...` that returns one element. The app's model owns the state.
2. **Controlled.** Values come in props (`checked`, `value`). Changes go out as a message: props like `onChange: (value) => Msg`. Never keep state in the DOM.
3. **Native elements first.** Build on `button`, `input` (checkbox, radio, text), `textarea`, `label`, `fieldset`/`legend`. They give keyboard, focus, forms and screen readers for free. Use ARIA only where no native element fits. Radio groups share a `name` so arrow keys move between options.
4. **Typed props.** Export `interface NameProps<Msg>`. Optional props are `readonly x?: T | undefined` (the repo uses `exactOptionalPropertyTypes`). No `any`.
5. **CSS.** Class names start with `ui-` and the component name: `.ui-switch`, `.ui-switch-track`. States are classes `is-...` or native pseudo-classes (`:checked`, `:disabled`, `:focus-visible`). Use only the tokens in `src/tokens.css` (`var(--ui-...)`), never fixed colours. Every focusable part shows a `:focus-visible` ring with `--ui-ring`.
6. **Register it** (unless your task says the lead registers it). Add `@import "./components/Name.css";` to `src/styles.css` and the export to `src/index.ts`.
7. **Test it** in `Name.test.ts` with `HtmlScene` and `HtmlLocator` from `@effect/ui/html/testing`, through a small harness component, like `Switch.test.ts`. Find elements by role and accessible name. Test what a user does (click, type) and what the app receives.
8. **Demo it** in `Name.demo.ts`: export `title` and `Demo` (an `Html.component` with its own model). The demo page loads every `*.demo.ts` on its own. Show every variant and state.

## Effect UI notes

- Elements: `h.div.class("a", cond && "b").attr("name", "v").children(...)`. `false`, `null` and `undefined` children are skipped.
- Events: `.on("click", Message.X())`, `.on("input", ({ value }) => ...)`, `.on("change", ({ checked, value }) => ...)`, `.on("keydown", ({ key }) => key === "Enter" ? Msg : undefined, { preventDefault: true })`.
- Properties: `.value(v)`, `.checked(b)`, `.disabled(b)`.
- The API source is in `node_modules/@effect/ui/src/html/Html.ts` and its tests helpers in `node_modules/@effect/ui/src/html/testing/`. Read it instead of guessing.

## Reference

`node_modules/@ui-sdk/web/docs/components/*.md` describes how each kind of component should behave: keyboard, ARIA and states. Use it as a behaviour reference only. Don't import `@ui-sdk`.
