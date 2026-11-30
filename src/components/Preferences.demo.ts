import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Badge } from "./Badge.ts"
import { Button } from "./Button.ts"
import { Preferences } from "./Preferences.ts"
import { SegmentedControl } from "./SegmentedControl.ts"
import { Switch } from "./Switch.ts"

const Theme = Schema.Literals(["system", "light", "dark"])

const Message = UiSchema.TaggedEnum({
  PickedTheme: { value: Schema.String },
  ToggledReduceMotion: { on: Schema.Boolean },
  PickedView: { value: Schema.String }
})

export const title = "Preferences"

const files = ["Q3 roadmap.pdf", "Launch checklist.md", "Offsite photos", "Brand assets.zip"]

export const Demo = Html.component({
  name: "PreferencesDemo",
  model: Schema.Struct({ theme: Theme, reduceMotion: Schema.Boolean, view: Schema.String }),
  message: Message
}).make({
  init: () => ({ theme: "dark" as const, reduceMotion: false, view: "list" }),
  update: ($, message) =>
    Message.match(message, {
      PickedTheme: ({ value }) => $.evolve({ theme: value === "light" || value === "dark" ? value : "system" }),
      ToggledReduceMotion: ({ on }) => $.evolve({ reduceMotion: on }),
      PickedView: ({ value }) => $.evolve({ view: value })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        SegmentedControl(h, {
          name: "demo-pref-theme",
          legend: "Theme",
          value: model.theme,
          size: "sm",
          options: [{ value: "system", label: "System" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }],
          onChange: (value) => Message.PickedTheme({ value })
        }),
        SegmentedControl(h, {
          name: "demo-pref-view",
          legend: "View",
          value: model.view,
          size: "sm",
          options: [{ value: "list", label: "List" }, { value: "grid", label: "Grid" }],
          onChange: (value) => Message.PickedView({ value })
        })
      ),
      Switch(h, { label: "Reduce motion", checked: model.reduceMotion, onChange: (on) => Message.ToggledReduceMotion({ on }) }),
      Preferences(h, {
        theme: model.theme,
        motion: model.reduceMotion ? "reduce" : "system",
        attributes: { view: model.view },
        children: [
          h.div.class("demo-pref-area").attr("data-testid", "pref-area").children(
            h.div.class("demo-row").children(
              Button(h, { label: "Primary", variant: "primary", onClick: Message.PickedView({ value: model.view }) }),
              Button(h, { label: "Secondary", onClick: Message.PickedView({ value: model.view }) }),
              Badge(h, { label: "Beta", tone: "outline" })
            ),
            h.ul.class("demo-pref-files").attr("aria-label", "Files").children(files.map((name) => h.li.children(name)))
          )
        ]
      })
    )
})
