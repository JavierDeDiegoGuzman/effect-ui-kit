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
6. **Register it** (unless your task says the lead registers it). `src/registry.test.ts` fails if a component lacks its export, its CSS import, its test, its browser test or its demo. Add `@import "./components/Name.css";` to `src/styles.css` and the export to `src/index.ts`.
7. **Test it** in `Name.test.ts` with `HtmlScene` and `HtmlLocator` from `@effect/ui/html/testing`, through a small harness component, like `Switch.test.ts`. Find elements by role and accessible name. Test what a user does (click, type) and what the app receives.
8. **Test it in a browser** in `Name.browser.ts`, like `Tabs.browser.ts`: `useDemo("Name")` opens `demo/?only=Name`. Check the keyboard (Tab, arrows, Enter, Space, Escape where they apply) and where focus ends (`expectFocus(page, role, name)`), roles, names, descriptions and states in Chromium's accessibility tree (`ax(page, role, name)` returns `name`, `description` and `props`), and that a click changes what is shown. Call `settle(page)` after each key or click.
9. **Demo it** in `Name.demo.ts`: export `title` and `Demo` (an `Html.component` with its own model). The demo page loads every `*.demo.ts` on its own. Show every variant and state.

## Themes

`src/tokens.css` follows the system's light or dark mode, and `data-theme="light" | "dark"` on any element (the root included) forces one there; `data-motion="reduce"` sets `--ui-duration` to 0 and stops animations. `Preferences` writes these attributes from the app's model. Components only read tokens, so they follow both with no code.

## Layers and focus

Pick the first pattern that fits. Native first: the browser's own focus handling beats ours.

**A. A native layer: still a view helper.** The browser does the focus work, so no state is needed.
- **Modal** (Dialog, Alert Dialog, Drawer): copy `Dialog.ts`. A `<dialog>` with `.modal(open)`: top layer, backdrop, inert page, Tab kept inside, focus to the first control on open and back to the trigger on close. `cancel` (Escape, backdrop click with `closedby="any"`) and `close` while `open` is still true send `onClose`; the app decides. Put the × last in the DOM so opening focuses the first field.
- **Anchored** (Popover, Hover Card, Select's list, Combobox's list, Menu's list): copy `Popover.ts`. The panel has `.popover("auto", open)` and `.on("toggle", ({ open }) => open === props.open ? undefined : props.onOpenChange(open))`; the trigger has `popovertarget`. The browser opens and closes on click, Enter and Space, light-dismisses on Escape and outside clicks, sets `aria-expanded`, puts the panel next in Tab order and returns focus to the trigger. Place it with CSS anchor positioning: `style({ "--ui-anchor": `--${id}` })` on a wrapper, `anchor-name: var(--ui-anchor)` on the trigger, `position-anchor: var(--ui-anchor)`, `position-area` and `position-try-fallbacks: flip-block, flip-inline` on the panel.
- Body content comes in a `children: C` prop with `C extends View.Children<Msg>` (see `DialogProps`).

**B. Roving focus: an `Html.component`.** When arrow keys must move focus between items (Tabs, Menu items, Listbox options, Toolbar, Radio-like custom widgets), copy `Tabs.ts`:
1. `Html.component` with `props`, `message`, `events`, `restore: false`. The parent owns the value: it comes in `props`, and the component emits a request (`Picked({ value })`, `RequestedClose`). The Model holds only what the parent never stores (typeahead buffer, highlighted item).
2. Export `NameProps`, `NameMessage`, `NameEvents` Schemas and the item Schema. Props are a `Schema.Struct` with `Schema.optional(...)`. Items are data in props, never markup.
3. Refs: `export const NameItem = Html.ref("Name.item", "button")`, `.ref(NameItem.at(key))`, and in `update` `HtmlCommand.focus(NameItem.at(key), () => Component.noop)`.
4. Keys on the focused element: `.on("keydown", ({ key }) => handled(key) ? Message.PressedKey({ key }) : undefined, { preventDefault: true })`.
5. Parts the parent fills stay view helpers next to it (`TabPanel`); shared ids come from exported functions (`tabId`, `panelId`).
6. A parent calls it as `Tabs(h, { key, props: {...}, onEmit: { Picked: ({ value }) => Message.PickedSettingsTab({ value }) } })`.
7. Scene tests run the component itself: `HtmlScene.make(Name, props)`, `.emitted(NameEvents.X(...))` for each event, `.resolve(HtmlCommand.Focus, { found: true })` for each focus. Refs don't compare by value: check the target with `.check(({ pending }) => ...)` on `pending[i].command.args.ref.key`, as `Tabs.test.ts` does.
**C. A popup with roving focus** (Select, Combobox, Autocomplete, Command, Menubar, Navigation Menu, Trigger Menu): copy `Menu.ts`. Pattern B plus the anchored layer of A. The component owns `open` and the active item in its Model (`popover("auto", model.open)`, `toggle` → `ToggledList`), opens and focuses an item on trigger keys (ArrowDown/ArrowUp/Enter/Space), closes and refocuses the trigger after a pick or Escape, closes without moving focus on `focusout` with `within: false` (Tab away). Items are `<button tabindex="-1">` with the item role; disabled items use `aria-disabled` so they stay focusable. The app owns the picked value and gets `Picked({ value })`.

**D. An input with a popup list** (Autocomplete, Command, Token Input, Date Picker, Listbox-in-a-field): copy `Combobox.ts`. Focus never leaves the input: the highlighted option is announced with `aria-activedescendant`, so no focus commands run. The list is `popover("manual", model.open)`, since the component opens and closes it. Options get `pointerdown` with `preventDefault: "always"` so a press keeps focus in the input. The Model holds the typed text while editing (`query: null` shows the picked label), `open` and the highlight; the app owns the picked value (`Picked({ value })`) and can filter remotely from `Searched({ query })`.

- A field that must not send while the user types (commit on blur or Enter, like NumberInput) can't be a pure view helper: the host writes the model's value back after every `input`. Keep the draft text in a small inner `Html.component` (see `NumberInputControl`), keyed by the field's `id`, and keep a view helper as the public API.
- An `Html.component` with both `props` and `slots` doesn't type-check (TS2589, "excessively deep"). Take content as data in props, or keep the markup in a view helper.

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
