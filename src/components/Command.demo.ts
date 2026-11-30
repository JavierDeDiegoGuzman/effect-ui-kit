import { UiSchema } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Command } from "./Command.ts"
import { Dialog } from "./Dialog.ts"

const Message = UiSchema.TaggedEnum({
  RanCommand: { value: Schema.String },
  RanPalette: { value: Schema.String },
  ClickedOpenPalette: {},
  RequestedClosePalette: {}
})

export const title = "Command"

const groups = [
  {
    heading: "Suggestions",
    items: [
      { value: "new-note", label: "New note", keywords: ["create", "write"] },
      { value: "search-notes", label: "Search notes", keywords: ["find"] },
      { value: "dashboard", label: "Open dashboard" },
      { value: "archive-note", label: "Archive note", keywords: ["trash"], disabled: true }
    ]
  },
  {
    heading: "Settings",
    items: [
      { value: "settings", label: "Open settings", keywords: ["preferences", "config"], shortcut: "⌘," },
      { value: "theme", label: "Change theme", keywords: ["dark", "light", "appearance"], shortcut: "⌘T" },
      { value: "billing", label: "Manage billing", keywords: ["plan", "invoice"], shortcut: "⌘B" }
    ]
  },
  {
    heading: "Help",
    items: [
      { value: "shortcuts", label: "Keyboard shortcuts", keywords: ["hotkeys", "keys"], shortcut: "?" },
      { value: "support", label: "Contact support", keywords: ["email", "help"] },
      { value: "updates", label: "Check for updates", keywords: ["version"] }
    ]
  }
]

export const Demo = Html.component({
  name: "CommandDemo",
  model: Schema.Struct({ last: Schema.String, paletteOpen: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ last: "", paletteOpen: false }),
  update: ($, message) =>
    Message.match(message, {
      RanCommand: ({ value }) => $.evolve({ last: value }),
      RanPalette: ({ value }) => $.evolve({ last: value, paletteOpen: false }),
      ClickedOpenPalette: () => $.model.paletteOpen ? $.model : $.evolve({ paletteOpen: true }),
      RequestedClosePalette: () => $.evolve({ paletteOpen: false })
    }),
  subscriptions: ({ model }) => [
    HtmlSubscription.onDocument("keydown", ({ key, ctrl, meta, defaultPrevented }) =>
      !defaultPrevented && !model.paletteOpen && key.toLowerCase() === "k" && (ctrl || meta)
        ? Message.ClickedOpenPalette()
        : undefined, { preventDefault: true })
  ],
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", width: "100%", maxWidth: "420px" }).children(
      Command(h, {
        key: "inline",
        props: {
          id: "demo-command",
          label: "Search commands",
          placeholder: "Type a command…",
          groups,
          emptyText: "No commands match."
        },
        onEmit: { Ran: ({ value }) => Message.RanCommand({ value }) }
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Ran: ${model.last === "" ? "nothing yet" : model.last}`
      ),
      h.div.class("demo-row").children(
        Button(h, { label: "Open palette", onClick: Message.ClickedOpenPalette() }),
        h.span.class("demo-note").children("or press ⌘K / Ctrl+K")
      ),
      Dialog(h, {
        id: "demo-palette",
        open: model.paletteOpen,
        title: "Command palette",
        description: "Search every command and run it.",
        onClose: Message.RequestedClosePalette(),
        children: [
          model.paletteOpen &&
            Command(h, {
              key: "palette",
              props: {
                id: "demo-palette-command",
                label: "Search the palette",
                placeholder: "Type a command…",
                groups
              },
              onEmit: { Ran: ({ value }) => Message.RanPalette({ value }) }
            })
        ]
      })
    )
})
