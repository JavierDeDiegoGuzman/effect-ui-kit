import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Select } from "./Select.ts"

const Message = UiSchema.TaggedEnum({
  PickedPlan: { value: Schema.String },
  PickedFont: { value: Schema.String },
  PickedWorkspace: { value: Schema.String },
  PickedSort: { value: Schema.String }
})

export const title = "Select"

export const Demo = Html.component({
  name: "SelectDemo",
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
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      Select(h, {
        id: "demo-plan",
        label: "Plan",
        value: model.plan,
        placeholder: "Select a plan",
        description: "Change or cancel at any time.",
        name: "plan",
        options: [
          { value: "free", label: "Free" },
          { value: "starter", label: "Starter" },
          { value: "pro", label: "Pro" },
          { value: "team", label: "Team" },
          { value: "enterprise", label: "Enterprise", disabled: true }
        ],
        onChange: (value) => Message.PickedPlan({ value })
      }),
      Select(h, {
        id: "demo-font",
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
            options: [
              { value: "source-serif", label: "Source Serif" },
              { value: "lora", label: "Lora" }
            ]
          },
          {
            label: "Monospace",
            options: [
              { value: "geist-mono", label: "Geist Mono" },
              { value: "jetbrains-mono", label: "JetBrains Mono" }
            ]
          }
        ],
        onChange: (value) => Message.PickedFont({ value })
      }),
      Select(h, {
        id: "demo-workspace",
        label: "Workspace",
        value: model.workspace,
        placeholder: "Choose…",
        required: true,
        description: "A team space.",
        error: model.workspace === null ? "Pick a workspace." : undefined,
        name: "workspace",
        options: [
          { value: "acme", label: "Acme" },
          { value: "globex", label: "Globex" }
        ],
        onChange: (value) => Message.PickedWorkspace({ value })
      }),
      Select(h, {
        id: "demo-region",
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
        id: "demo-sort",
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
      h.p.class("demo-note").attr("role", "status").children(
        `${model.plan ?? "none"} · ${model.font} · ${model.workspace ?? "none"} · ${model.sort}`
      )
    )
})
