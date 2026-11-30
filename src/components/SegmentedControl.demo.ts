import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { SegmentedControl } from "./SegmentedControl.ts"

const Message = UiSchema.TaggedEnum({
  PickedPeriod: { value: Schema.String },
  PickedDensity: { value: Schema.String },
  PickedView: { value: Schema.String },
  PickedBilling: { value: Schema.String },
  PickedTheme: { value: Schema.String }
})

export const title = "Segmented control"

export const Demo = Html.component({
  name: "SegmentedControlDemo",
  model: Schema.Struct({
    period: Schema.String,
    density: Schema.String,
    view: Schema.String,
    billing: Schema.String,
    theme: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ period: "week", density: "comfortable", view: "list", billing: "monthly", theme: "system" }),
  update: ($, message) =>
    Message.match(message, {
      PickedPeriod: ({ value }) => $.evolve({ period: value }),
      PickedDensity: ({ value }) => $.evolve({ density: value }),
      PickedView: ({ value }) => $.evolve({ view: value }),
      PickedBilling: ({ value }) => $.evolve({ billing: value }),
      PickedTheme: ({ value }) => $.evolve({ theme: value })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      SegmentedControl(h, {
        name: "period",
        legend: "Period",
        value: model.period,
        options: [
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
          { value: "month", label: "Month" }
        ],
        onChange: (value) => Message.PickedPeriod({ value })
      }),
      SegmentedControl(h, {
        name: "density",
        legend: "Density",
        size: "sm",
        value: model.density,
        options: [
          { value: "compact", label: "Compact" },
          { value: "comfortable", label: "Comfortable" }
        ],
        onChange: (value) => Message.PickedDensity({ value })
      }),
      h.div.class("demo-stack").style({ justifySelf: "stretch" }).children(
        SegmentedControl(h, {
          name: "view",
          legend: "View",
          hideLegend: true,
          fullWidth: true,
          value: model.view,
          options: [
            { value: "list", label: "List" },
            { value: "grid", label: "Grid" },
            { value: "board", label: "Board" }
          ],
          onChange: (value) => Message.PickedView({ value })
        }),
        h.div.style({
          justifySelf: "stretch",
          border: "1px solid var(--ui-border)",
          borderRadius: "var(--ui-radius)",
          padding: "16px",
          color: "var(--ui-muted)",
          background: "var(--ui-surface)"
        }).children(`Showing the ${model.view} view.`)
      ),
      SegmentedControl(h, {
        name: "billing",
        legend: "Billing period",
        value: model.billing,
        options: [
          { value: "monthly", label: "Monthly" },
          { value: "yearly", label: "Yearly" },
          { value: "lifetime", label: "Lifetime", disabled: true }
        ],
        onChange: (value) => Message.PickedBilling({ value })
      }),
      SegmentedControl(h, {
        name: "theme",
        legend: "Theme",
        value: model.theme,
        disabled: true,
        options: [
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
          { value: "system", label: "System" }
        ],
        onChange: (value) => Message.PickedTheme({ value })
      })
    )
})
