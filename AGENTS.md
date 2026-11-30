# Effect UI Kit

Typed UI components for [Effect UI](https://github.com/Effect-TS/ui) (`@effect/ui`), black and white, light and dark. Made for Acus, usable by any Effect UI app.

## Commands

- `pnpm check`: types (`tsc --noEmit`). Must pass with no errors.
- `pnpm test`: tests (`vitest run`). Must pass.
- `pnpm test:browser`: the real-browser suite (headless Chromium, Playwright). Must pass.
- `scripts/shot.sh <dir> [port]`: screenshots of the demo page, light and dark (`SHOT_HEIGHT` sets the height, default 3400). Look at both PNGs.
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
8. **Test it in a browser** in `Name.browser.ts`, like `Tabs.browser.ts`: `useDemo("Name")` opens `demo/?only=Name`. Check the keyboard (Tab, arrows, Enter, Space, Escape where they apply) and where focus ends (`expectFocus(page, role, name)`), roles, names and states in Chromium's accessibility tree (`ax(page, role, name)`), and that a click changes what is shown. Call `settle(page)` after each key or click.
9. **Demo it** in `Name.demo.ts`: export `title` and `Demo` (an `Html.component` with its own model). The demo page loads every `*.demo.ts` on its own. Show every variant and state.

## Components that move focus

A view helper can't move focus. When a component has to (roving focus in Tabs, Menu, Listbox; focus into and out of a Dialog, Popover, Combobox), copy `src/components/Tabs.ts` and `Tabs.test.ts`:

1. **An `Html.component` with `props`, `message` and `events`.** The parent still owns the value: it comes in `props` (`value`, `open`), and the component emits a request (`Picked({ value })`, `RequestedOpen`, `RequestedClose`) that the parent's `onEmit` maps to its own message. The Model holds only what the parent would never store (a typeahead buffer, the highlighted row). Set `restore: false`.
2. **Export the Schemas** as `NameProps`, `NameMessage`, `NameEvents`, and the item Schema (`TabsItem`). Props are a `Schema.Struct`, with `Schema.optional(...)` for optional ones.
3. **Focus with refs.** Declare `export const NameThing = Html.ref("Name.thing", "button")`, attach with `.ref(NameThing.at(key))`, and in `update` run `HtmlCommand.focus(NameThing.at(key), () => Component.noop)`.
4. **Keys on the focused element**, with `.on("keydown", ({ key }) => handled(key) ? Message.PressedKey({ key }) : undefined, { preventDefault: true })`, so only the keys you handle are cancelled.
5. **Parts the parent fills stay view helpers** next to the component (`TabPanel` returns the builder; the parent adds `.children(...)`). Shared ids come from exported functions (`tabId`, `panelId`).
6. **Called from a parent** as `Tabs(h, { key, props: {...}, onEmit: { Picked: ({ value }) => Message.PickedSettingsTab({ value }) } })`. A key is needed when the parent renders two of the same component.
7. **Layers come native first**: `<dialog>` with `.modal(open)` for modals, the `popover` attribute with `.popover("manual", open)` for a controlled popup, `popovertarget` and CSS anchor positioning to place it. Report Escape and an outside press as `RequestedClose`; the parent decides.
8. **Test the component itself** with `HtmlScene.make(Name, props)`: `.emitted(NameEvents.X(...))` acknowledges each event, and `.resolve(HtmlCommand.Focus, { found: true })` settles each focus. Refs don't compare by value, so assert the focus target with `.check(({ pending }) => ...)` on `pending[i].command.args.ref.key`, as `Tabs.test.ts` does.

## Testing notes

- `toHaveText` compares trimmed text.
- An interaction that sends no message (a click on a pending button, an ignored key) must be followed by `.expectIgnored()`.
- Locators beyond roles: `Locator.text`, `Locator.attr("id", "x")` from `@effect/ui/testing`. Attributes: `.toHaveAttribute(name, value)`.
- Break the feature on purpose once and see the test fail before you trust it.

## Effect UI notes

- Elements: `h.div.class("a", cond && "b").attr("name", "v").children(...)`. `false`, `null` and `undefined` children are skipped.
- Events: `.on("click", Message.X())`, `.on("input", ({ value }) => ...)`, `.on("change", ({ checked, value }) => ...)`, `.on("keydown", ({ key }) => key === "Enter" ? Msg : undefined, { preventDefault: true })`.
- Properties: `.value(v)`, `.checked(b)`, `.disabled(b)`.
- The API source is in `node_modules/@effect/ui/src/html/Html.ts` and its tests helpers in `node_modules/@effect/ui/src/html/testing/`. Read it instead of guessing.

## Reference

`node_modules/@ui-sdk/web/docs/components/*.md` describes how each kind of component should behave: keyboard, ARIA and states. Use it as a behaviour reference only. Don't import `@ui-sdk`.
