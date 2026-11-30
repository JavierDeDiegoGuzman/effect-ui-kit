import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Field, fieldControlAttributes, Label } from "./Field.ts"

const Message = UiSchema.TaggedEnum({
  PickedDepartment: { value: Schema.String },
  MovedVolume: { value: Schema.String },
  PickedWorkspace: { value: Schema.String },
  PickedPlan: { value: Schema.String },
  ToggledUpdates: { on: Schema.Boolean }
})

export const title = "Field"

export const Demo = Html.component({
  name: "FieldDemo",
  model: Schema.Struct({
    department: Schema.String,
    volume: Schema.String,
    workspace: Schema.String,
    plan: Schema.String,
    updates: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ department: "design", volume: "60", workspace: "", plan: "free", updates: false }),
  update: ($, message) =>
    Message.match(message, {
      PickedDepartment: ({ value }) => $.evolve({ department: value }),
      MovedVolume: ({ value }) => $.evolve({ volume: value }),
      PickedWorkspace: ({ value }) => $.evolve({ workspace: value }),
      PickedPlan: ({ value }) => $.evolve({ plan: value }),
      ToggledUpdates: ({ on }) => $.evolve({ updates: on })
    }),
  view: (h, model) => {
    const workspaceError = model.workspace === "" ? "Pick a workspace to continue." : undefined
    return h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      Field(h, {
        id: "demo-department",
        label: "Department",
        description: "Where you work.",
        children: [
          h.select.class("ui-field-select")
            .attrs(fieldControlAttributes({ id: "demo-department", description: "Where you work." }))
            .value(model.department)
            .on("change", ({ value }) => Message.PickedDepartment({ value }))
            .children(
              h.option.attr("value", "design").children("Design"),
              h.option.attr("value", "engineering").children("Engineering"),
              h.option.attr("value", "research").children("Research")
            )
        ]
      }),
      Field(h, {
        id: "demo-volume",
        label: "Volume",
        description: "Applies to every device.",
        children: [
          h.input.class("ui-field-range")
            .attr("type", "range")
            .attr("min", "0")
            .attr("max", "100")
            .attrs(fieldControlAttributes({ id: "demo-volume", description: "Applies to every device." }))
            .value(model.volume)
            .on("change", ({ value }) => Message.MovedVolume({ value }))
        ]
      }),
      Field(h, {
        id: "demo-workspace",
        label: "Workspace",
        description: "A team space.",
        error: workspaceError,
        children: [
          h.select.class("ui-field-select")
            .attrs(
              fieldControlAttributes({
                id: "demo-workspace",
                description: "A team space.",
                error: workspaceError
              })
            )
            .value(model.workspace)
            .on("change", ({ value }) => Message.PickedWorkspace({ value }))
            .children(
              h.option.attr("value", "").children("Choose…"),
              h.option.attr("value", "acme").children("Acme"),
              h.option.attr("value", "globex").children("Globex")
            )
        ]
      }),
      Field(h, {
        id: "demo-plan",
        label: "Plan",
        required: true,
        description: "You can change it later.",
        children: [
          h.select.class("ui-field-select")
            .attrs(fieldControlAttributes({ id: "demo-plan", description: "You can change it later." }))
            .value(model.plan)
            .on("change", ({ value }) => Message.PickedPlan({ value }))
            .children(
              h.option.attr("value", "free").children("Free"),
              h.option.attr("value", "pro").children("Pro")
            )
        ]
      }),
      h.div.style({ display: "flex", gap: "8px", alignItems: "center" }).children(
        h.input.class("ui-field-checkbox")
          .attr("type", "checkbox")
          .attr("id", "demo-updates")
          .checked(model.updates)
          .on("change", ({ checked }) => Message.ToggledUpdates({ on: checked })),
        Label(h, { htmlFor: "demo-updates", label: "Send me product updates" })
      ),
      h.p.class("demo-note").attr("role", "status").children(
        `${model.department} · ${model.volume} · ${model.workspace || "no workspace"} · ${model.plan} · ${
          model.updates ? "updates on" : "updates off"
        }`
      )
    )
  }
})
