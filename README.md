# Effect UI Kit

Typed, accessible UI components for [Effect UI](https://github.com/Effect-TS/ui) (`@effect/ui`). Black and white, light and dark.

![Button, Tabs, Switch and Badge in light and dark](docs/preview.png)

- **56 components**, from Button and Switch to Combobox, Date Picker, Dialog and Tree.
- **Native first.** Built on `<button>`, `<input>`, `<dialog>` and the `popover` attribute, so the browser handles keyboard, focus, forms and screen readers wherever it can.
- **Controlled.** Your model owns every value. A component gets it in props and sends a message when the user changes it.
- **Typed.** Every prop is typed, and component props are Effect `Schema`s.
- **Light and dark.** One set of CSS tokens follows the system theme, or a theme you force with `data-theme`.
- **Tested.** Every component has scene tests and a real-browser test in headless Chromium. The browser tests check the keyboard, where focus lands, and the roles and names in the accessibility tree.

## Install

The kit isn't on npm yet. Install it from GitHub:

```sh
pnpm add github:JavierDeDiegoGuzman/effect-ui-kit
```

It ships TypeScript source, so build your app with a bundler that compiles `.ts` files, such as Vite. It depends on `@effect/ui` and `effect` 4.

## Use

Import the styles once, then call components from your views:

```ts
import "effect-ui-kit/styles.css"
import { UiSchema } from "@effect/ui"
import { BrowserHost, Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { Button, Switch, Tabs } from "effect-ui-kit"

const Message = UiSchema.TaggedEnum({
  ToggledSync: { on: Schema.Boolean },
  PickedTab: { value: Schema.String },
  ClickedSave: {}
})

const App = Html.component({
  name: "App",
  model: Schema.Struct({ sync: Schema.Boolean, tab: Schema.String, saved: Schema.Number }),
  message: Message
}).make({
  init: () => ({ sync: true, tab: "account", saved: 0 }),
  update: ($, message) =>
    Message.match(message, {
      ToggledSync: ({ on }) => $.evolve({ sync: on }),
      PickedTab: ({ value }) => $.evolve({ tab: value }),
      ClickedSave: () => $.evolve({ saved: $.model.saved + 1 })
    }),
  view: (h, model) =>
    h.main.children(
      Tabs(h, {
        props: {
          id: "settings",
          label: "Settings",
          value: model.tab,
          tabs: [{ value: "account", label: "Account" }, { value: "billing", label: "Billing" }]
        },
        onEmit: { Picked: ({ value }) => Message.PickedTab({ value }) }
      }),
      Switch(h, { label: "Sync", checked: model.sync, onChange: (on) => Message.ToggledSync({ on }) }),
      Button(h, { label: "Save", variant: "primary", onClick: Message.ClickedSave() })
    )
})

Effect.runFork(Layer.launch(BrowserHost.mount(App, {}, document.getElementById("app")!)))
```

Components come in two shapes:

- **View helpers**, like `Button(h, props)` and `Switch(h, props)`. They have no state and send the messages you pass in props.
- **Components** that move focus, like `Tabs`, `Menu`, `Select` and `Combobox`. You pass their `props` and map their events with `onEmit`.

Each component's file in [`src/components/`](src/components) starts with a comment that explains its behaviour, keys and ARIA. Its `.demo.ts` file shows every variant.

## Theme

`src/tokens.css` follows the system's light or dark mode. To force a theme or reduce motion in part of the page, or in the whole app, wrap it in `Preferences`:

```ts
Preferences(h, { theme: model.theme, motion: model.motion, children: [view] })
```

Components only read `--ui-*` tokens, so you can restyle them by overriding those tokens.

## Components

| Group | Components |
| --- | --- |
| Actions | Button, Toggle, ToggleGroup, SegmentedControl, Toolbar, Menu, Menubar, TriggerMenu, Command |
| Forms | Field, TextField, TextArea, PasswordInput, NumberInput, OtpInput, Checkbox, ChoiceList, RadioGroup, Switch, Slider, RangeSlider, Rating, Select, Listbox, Combobox, Autocomplete, TokenInput, FileInput, ColorPicker |
| Dates | Calendar, DatePicker, DateInput, TimeInput |
| Layers | Dialog, AlertDialog, Drawer, Popover, HoverCard, Tooltip, Toast |
| Navigation | Tabs, Accordion, Collapsible, NavigationMenu, Pagination, Tree |
| Feedback | Alert, Badge, Progress, Meter |
| Layout and media | Avatar, Separator, ScrollArea, Resizable, Carousel, ImageCropper, Timeline, Waterfall |
| App | Preferences |

## Develop

```sh
pnpm install
pnpm demo           # every component on one page
pnpm check          # types
pnpm test           # scene tests
pnpm test:browser   # real-browser tests (needs Playwright's Chromium headless shell)
```

[AGENTS.md](AGENTS.md) explains how components are built: the native-first rules, the patterns for layers and focus, and how to test a new component.
