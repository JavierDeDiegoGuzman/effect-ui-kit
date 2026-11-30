import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, it } from "vitest"
import { Select } from "./Select.ts"

const Message = UiSchema.TaggedEnum({
  PickedPlan: { value: Schema.String },
  PickedFont: { value: Schema.String },
  PickedWorkspace: { value: Schema.String },
  PickedSort: { value: Schema.String }
})

const Harness = Html.component({
  name: "SelectHarness",
  model: Schema.Struct({
    plan: Schema.NullOr(Schema.String),
    font: Schema.String,
    workspace: Schema.NullOr(Schema.String),
    sort: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ plan: null, font: "geist", workspace: null, sort: "newest" }),
  update: ($, message) =>
    Message.match(message, {
      PickedPlan: ({ value }) => $.evolve({ plan: value }),
      PickedFont: ({ value }) => $.evolve({ font: value }),
      PickedWorkspace: ({ value }) => $.evolve({ workspace: value }),
      PickedSort: ({ value }) => $.evolve({ sort: value })
    }),
  view: (h, model) =>
    h.div(
      Select(h, {
        id: "plan",
        label: "Plan",
        description: "Change or cancel at any time.",
        value: model.plan,
        placeholder: "Select a plan",
        name: "plan",
        options: [
          { value: "free", label: "Free" },
          { value: "pro", label: "Pro" },
          { value: "team", label: "Team" },
          { value: "enterprise", label: "Enterprise", disabled: true }
        ],
        onChange: (value) => Message.PickedPlan({ value })
      }),
      Select(h, {
        id: "font",
        label: "Font",
        value: model.font,
        groups: [
          {
            label: "Sans serif",
            options: [
              { value: "inter", label: "Inter" },
              { value: "geist", label: "Geist" }
            ]
          },
          {
            label: "Serif",
            options: [{ value: "lora", label: "Lora" }]
          }
        ],
        onChange: (value) => Message.PickedFont({ value })
      }),
      Select(h, {
        id: "workspace",
        label: "Workspace",
        description: "A team space.",
        error: model.workspace === null ? "Pick a workspace." : undefined,
        value: model.workspace,
        placeholder: "Choose…",
        required: true,
        name: "workspace",
        options: [
          { value: "acme", label: "Acme" },
          { value: "globex", label: "Globex" }
        ],
        onChange: (value) => Message.PickedWorkspace({ value })
      }),
      Select(h, {
        id: "region",
        label: "Region",
        value: "eu",
        description: "Set by your organisation.",
        disabled: true,
        options: [
          { value: "eu", label: "Europe" },
          { value: "us", label: "United States" }
        ],
        onChange: (value) => Message.PickedWorkspace({ value })
      }),
      Select(h, {
        id: "sort",
        label: "Sort",
        hideLabel: true,
        size: "sm",
        value: model.sort,
        options: [
          { value: "newest", label: "Newest first" },
          { value: "oldest", label: "Oldest first" }
        ],
        onChange: (value) => Message.PickedSort({ value })
      }),
      h.p.attr("role", "status").children(
        `${model.plan ?? "none"}|${model.font}|${model.workspace ?? "none"}|${model.sort}`
      )
    )
})

const select = (name: string) => HtmlLocator.role("combobox", { name })

describe("Select", () => {
  it("is a combobox named by its label, shows the placeholder, and choosing sends onChange", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(select("Plan")).toHaveValue("")
        .expect(select("Plan")).toHaveAttribute("name", "plan")
        // The placeholder is the disabled first option, so it can't be picked again.
        .expect(Locator.inside(select("Plan"), Locator.attr("value", ""))).toBeDisabled()
        .change(select("Plan"), "pro")
        .expect(HtmlLocator.role("status")).toHaveText("pro|geist|none|newest")
        .expect(select("Plan")).toHaveValue("pro")
    }).pipe(Effect.scoped, Effect.runSync))

  it("draws groups as optgroups, and picking one sends its value", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("label", "Serif")).toExist()
        .expect(select("Font")).toHaveValue("geist")
        .change(select("Font"), "lora")
        .expect(select("Font")).toHaveValue("lora")
        .expect(HtmlLocator.role("status")).toHaveText("none|lora|none|newest")
    }).pipe(Effect.scoped, Effect.runSync))

  it("links the description and the error, marks it invalid, and clears both when fixed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(select("Workspace")).toHaveValue("")
        .expect(select("Workspace")).toHaveAttribute("aria-describedby", "workspace-description workspace-error")
        .expect(select("Workspace")).toHaveAttribute("aria-invalid", "true")
        .expect(Locator.attr("id", "workspace-description")).toHaveText("A team space.")
        .expect(Locator.attr("id", "workspace-error")).toHaveText("Pick a workspace.")
        .change(select("Workspace"), "acme")
        .expect(select("Workspace")).toHaveAttribute("aria-invalid", false)
        .expect(select("Workspace")).toHaveAttribute("aria-describedby", "workspace-description")
        .expect(Locator.attr("id", "workspace-error")).toBeAbsent()
        .expect(HtmlLocator.role("status")).toHaveText("none|geist|acme|newest")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a required select carries required and marks its label with a star", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(select("Workspace")).toHaveAttribute("required", "")
        .expect(Locator.className("ui-field-required")).toHaveText("*")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled select is disabled, and a disabled option is marked as one", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(select("Region")).toBeDisabled()
        .expect(select("Region")).toHaveValue("eu")
        .expect(HtmlLocator.role("option", { name: "Enterprise" })).toBeDisabled()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a small select hides its label visually but keeps its name", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(select("Sort")).toHaveAccessibleName("Sort")
        .expect(Locator.and(Locator.tag("label"), Locator.className("ui-visually-hidden"))).toExist()
        .expect(Locator.and(Locator.tag("select"), Locator.className("is-sm"))).toExist()
        .change(select("Sort"), "oldest")
        .expect(HtmlLocator.role("status")).toHaveText("none|geist|none|oldest")
    }).pipe(Effect.scoped, Effect.runSync))
})
