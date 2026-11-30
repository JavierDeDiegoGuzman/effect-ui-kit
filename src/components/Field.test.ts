import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Field, fieldControlAttributes, Label } from "./Field.ts"

const Message = UiSchema.TaggedEnum({
  PickedDepartment: { value: Schema.String },
  MovedVolume: { value: Schema.String },
  PickedWorkspace: { value: Schema.String },
  ToggledUpdates: { on: Schema.Boolean }
})

const Harness = Html.component({
  name: "FieldHarness",
  model: Schema.Struct({
    department: Schema.String,
    volume: Schema.String,
    workspace: Schema.String,
    updates: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ department: "design", volume: "60", workspace: "", updates: false }),
  update: ($, message) =>
    Message.match(message, {
      PickedDepartment: ({ value }) => $.evolve({ department: value }),
      MovedVolume: ({ value }) => $.evolve({ volume: value }),
      PickedWorkspace: ({ value }) => $.evolve({ workspace: value }),
      ToggledUpdates: ({ on }) => $.evolve({ updates: on })
    }),
  view: (h, model) =>
    h.div(
      Field(h, {
        id: "department",
        label: "Department",
        description: "Where you work.",
        children: [
          h.select.class("ui-field-select")
            .attrs(fieldControlAttributes({ id: "department", description: "Where you work." }))
            .value(model.department)
            .on("change", ({ value }) => Message.PickedDepartment({ value }))
            .children(
              h.option.attr("value", "design").children("Design"),
              h.option.attr("value", "engineering").children("Engineering")
            )
        ]
      }),
      Field(h, {
        id: "volume",
        label: "Volume",
        description: "Applies to every device.",
        children: [
          h.input.class("ui-field-range")
            .attr("type", "range")
            .attr("min", "0")
            .attr("max", "100")
            .attrs(fieldControlAttributes({ id: "volume", description: "Applies to every device." }))
            .value(model.volume)
            .on("change", ({ value }) => Message.MovedVolume({ value }))
        ]
      }),
      Field(h, {
        id: "workspace",
        label: "Workspace",
        description: "A team space.",
        error: model.workspace === "" ? "Pick a workspace." : undefined,
        children: [
          h.select.class("ui-field-select")
            .attrs(
              fieldControlAttributes({
                id: "workspace",
                description: "A team space.",
                error: model.workspace === "" ? "Pick a workspace." : undefined
              })
            )
            .value(model.workspace)
            .on("change", ({ value }) => Message.PickedWorkspace({ value }))
            .children(
              h.option.attr("value", "").children("Choose…"),
              h.option.attr("value", "acme").children("Acme")
            )
        ]
      }),
      Field(h, {
        id: "plan",
        label: "Plan",
        required: true,
        children: [
          h.select.class("ui-field-select")
            .attrs(fieldControlAttributes({ id: "plan" }))
            .value("free")
            .children(
              h.option.attr("value", "free").children("Free"),
              h.option.attr("value", "pro").children("Pro")
            )
        ]
      }),
      h.div(
        h.input.class("ui-field-checkbox")
          .attr("type", "checkbox")
          .attr("id", "updates")
          .checked(model.updates)
          .on("change", ({ checked }) => Message.ToggledUpdates({ on: checked })),
        Label(h, { htmlFor: "updates", label: "Send updates", required: true })
      ),
      h.p.attr("role", "status").children(
        `${model.department}|${model.volume}|${model.workspace}|${model.updates}`
      )
    )
})

describe("Field", () => {
  it("names a select with its label, and choosing sends onChange", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("combobox", { name: "Department" })).toHaveValue("design")
        .change(HtmlLocator.role("combobox", { name: "Department" }), "engineering")
        .expect(HtmlLocator.role("status")).toHaveText("engineering|60||false")
        .expect(HtmlLocator.role("combobox", { name: "Department" })).toHaveValue("engineering")
    }).pipe(Effect.scoped, Effect.runSync))

  it("names a range with its label and describes it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("slider", { name: "Volume" }))
        .toHaveAttribute("aria-describedby", "volume-description")
        .change(HtmlLocator.role("slider", { name: "Volume" }), "80")
        .expect(HtmlLocator.role("status")).toHaveText("design|80||false")
    }).pipe(Effect.scoped, Effect.runSync))

  it("links the description and the error, marks the control invalid, and clears both when fixed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("combobox", { name: "Workspace" }))
        .toHaveAttribute("aria-describedby", "workspace-description workspace-error")
        .expect(HtmlLocator.role("combobox", { name: "Workspace" })).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "workspace-error")).toHaveText("Pick a workspace.")
        .change(HtmlLocator.role("combobox", { name: "Workspace" }), "acme")
        .expect(HtmlLocator.role("combobox", { name: "Workspace" })).toHaveAttribute("aria-invalid", false)
        .expect(Locator.attr("id", "workspace-error")).toBeAbsent()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a required field shows a star that is not in the accessible name", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("combobox", { name: "Plan" })).toExist()
        .expect(Locator.className("ui-field-required")).toHaveText("*")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a bare Label names a checkbox and clicking it checks the box", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("checkbox", { name: "Send updates" })).toBeChecked(false)
        .click(Locator.text("Send updates"))
        .expect(HtmlLocator.role("checkbox", { name: "Send updates" })).toBeChecked()
        .expect(HtmlLocator.role("status")).toHaveText("design|60||true")
        .expect(Locator.className("ui-label-required")).toHaveText("*")
    }).pipe(Effect.scoped, Effect.runSync))
})
