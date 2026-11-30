import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Progress } from "./Progress.ts"

const Message = UiSchema.TaggedEnum({ Advanced: {} })

export const title = "Progress"

export const Demo = Html.component({
  name: "ProgressDemo",
  model: Schema.Struct({ step: Schema.Number }),
  message: Message
}).make({
  init: () => ({ step: 40 }),
  update: ($, message) =>
    Message.match(message, {
      Advanced: () => $.evolve({ step: (step) => step >= 100 ? 0 : step + 20 })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      Progress(h, { id: "demo-progress-queued", label: "Import queued", value: 0, showValue: true }),
      Progress(h, { id: "demo-progress-upload", label: "Uploading photos", value: model.step, showValue: true }),
      Progress(h, { id: "demo-progress-done", label: "Export complete", value: 100, showValue: true }),
      Progress(h, { id: "demo-progress-waiting", label: "Connecting to server", value: null }),
      Progress(h, {
        id: "demo-progress-steps",
        label: "Account setup",
        value: 3,
        max: 12,
        valueLabel: "Step 3 of 12",
        showValue: true
      }),
      Progress(h, {
        id: "demo-progress-sync",
        label: "Background sync",
        value: 60,
        hideLabel: true,
        showValue: true
      }),
      Progress(h, { id: "demo-progress-small", label: "Small bar", value: 60, size: "sm", showValue: true }),
      h.p.class("demo-note").children(
        "Uploading photos starts at 40%. The bar above with only a value hides its label; screen readers still read it."
      ),
      Button(h, { label: "Advance", onClick: Message.Advanced() })
    )
})
