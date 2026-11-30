import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { TabPanel, Tabs } from "./Tabs.ts"

const Message = UiSchema.TaggedEnum({
  PickedSettingsTab: { value: Schema.String },
  PickedViewTab: { value: Schema.String }
})

export const title = "Tabs"

const settings = [
  { value: "account", label: "Account" },
  { value: "password", label: "Password" },
  { value: "billing", label: "Billing", disabled: true },
  { value: "team", label: "Team" }
]

const panels: Record<string, string> = {
  account: "Manage your name, email and profile picture.",
  password: "Change your password. Use at least 12 characters.",
  billing: "Billing is not available yet.",
  team: "Invite people and choose what they can see."
}

export const Demo = Html.component({
  name: "TabsDemo",
  model: Schema.Struct({ settings: Schema.String, view: Schema.String }),
  message: Message
}).make({
  init: () => ({ settings: "account", view: "preview" }),
  update: ($, message) =>
    Message.match(message, {
      PickedSettingsTab: ({ value }) => $.evolve({ settings: value }),
      PickedViewTab: ({ value }) => $.evolve({ view: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "24px" }).children(
      h.div.children(
        Tabs(h, {
          key: "settings",
          props: { id: "demo-settings", label: "Settings", value: model.settings, tabs: settings },
          onEmit: { Picked: ({ value }) => Message.PickedSettingsTab({ value }) }
        }),
        settings.map((tab) =>
          TabPanel(h, { tabsId: "demo-settings", value: tab.value, selected: model.settings }).children(panels[tab.value] ?? "")
        )
      ),
      h.div.children(
        Tabs(h, {
          key: "view",
          props: {
            id: "demo-view",
            label: "View",
            value: model.view,
            size: "sm",
            fullWidth: true,
            tabs: [{ value: "preview", label: "Preview" }, { value: "source", label: "Source" }]
          },
          onEmit: { Picked: ({ value }) => Message.PickedViewTab({ value }) }
        }),
        TabPanel(h, { tabsId: "demo-view", value: "preview", selected: model.view }).children("The rendered page."),
        TabPanel(h, { tabsId: "demo-view", value: "source", selected: model.view }).children("<p>The rendered page.</p>")
      )
    )
})
