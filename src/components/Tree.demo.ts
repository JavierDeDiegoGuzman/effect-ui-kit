import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Tree, type TreeItem } from "./Tree.ts"

const Message = UiSchema.TaggedEnum({
  ExpandedFiles: { value: Schema.Array(Schema.String) },
  SelectedFiles: { value: Schema.Array(Schema.String) },
  ExpandedPermissions: { value: Schema.Array(Schema.String) },
  SelectedPermissions: { value: Schema.Array(Schema.String) }
})

export const title = "Tree"

const files: ReadonlyArray<TreeItem> = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "src/components",
        label: "components",
        children: [
          { id: "src/components/Button.ts", label: "Button.ts" },
          { id: "src/components/Card.ts", label: "Card.ts" },
          { id: "src/components/Switch.ts", label: "Switch.ts", disabled: true }
        ]
      },
      {
        id: "src/lib",
        label: "lib",
        children: [
          { id: "src/lib/format.ts", label: "format.ts" },
          { id: "src/lib/parse.ts", label: "parse.ts" }
        ]
      },
      { id: "src/README.md", label: "README.md" }
    ]
  },
  { id: "package.json", label: "package.json" },
  { id: "tsconfig.json", label: "tsconfig.json" }
]

const permissions: ReadonlyArray<TreeItem> = [
  {
    id: "project",
    label: "Project",
    children: [
      { id: "project-view", label: "View project" },
      { id: "project-edit", label: "Edit project" },
      { id: "project-delete", label: "Delete project", disabled: true }
    ]
  },
  {
    id: "team",
    label: "Team",
    children: [
      { id: "team-view", label: "View team" },
      { id: "team-invite", label: "Invite people" }
    ]
  },
  {
    id: "billing",
    label: "Billing",
    children: [
      { id: "billing-view", label: "View invoices" },
      { id: "billing-manage", label: "Manage plan" }
    ]
  }
]

/** Every row's label, by id, to write the status lines. */
const labels = new Map<string, string>()
const collect = (items: ReadonlyArray<TreeItem>) => {
  for (const item of items) {
    labels.set(item.id, item.label)
    if (item.children !== undefined) collect(item.children)
  }
}
collect([...files, ...permissions])

const names = (ids: ReadonlyArray<string>) =>
  ids.length === 0 ? "nothing" : ids.map((id) => labels.get(id) ?? id).join(", ")

export const Demo = Html.component({
  name: "TreeDemo",
  model: Schema.Struct({
    file: Schema.Array(Schema.String),
    expandedFiles: Schema.Array(Schema.String),
    permissions: Schema.Array(Schema.String),
    expandedPermissions: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({
    file: ["src/components/Button.ts"],
    expandedFiles: ["src", "src/components"],
    permissions: ["project-view"],
    expandedPermissions: ["project", "team", "billing"]
  }),
  update: ($, message) =>
    Message.match(message, {
      ExpandedFiles: ({ value }) => $.evolve({ expandedFiles: value }),
      SelectedFiles: ({ value }) => $.evolve({ file: value }),
      ExpandedPermissions: ({ value }) => $.evolve({ expandedPermissions: value }),
      SelectedPermissions: ({ value }) => $.evolve({ permissions: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "22px", maxWidth: "420px" }).children(
      h.div.style({ display: "grid", gap: "6px" }).children(
        Tree(h, {
          key: "files",
          props: {
            id: "demo-files",
            label: "Project files",
            items: files,
            expanded: model.expandedFiles,
            selected: model.file
          },
          onEmit: {
            Expanded: ({ value }) => Message.ExpandedFiles({ value }),
            Selected: ({ value }) => Message.SelectedFiles({ value })
          }
        }),
        h.p.class("demo-note").attr("role", "status").children(`File: ${model.file[0] ?? "nothing"}`)
      ),
      h.div.style({ display: "grid", gap: "6px" }).children(
        Tree(h, {
          key: "permissions",
          props: {
            id: "demo-permissions",
            label: "Permissions",
            items: permissions,
            expanded: model.expandedPermissions,
            selected: model.permissions,
            multiple: true
          },
          onEmit: {
            Expanded: ({ value }) => Message.ExpandedPermissions({ value }),
            Selected: ({ value }) => Message.SelectedPermissions({ value })
          }
        }),
        h.p.class("demo-note").attr("role", "status").children(`Permissions: ${names(model.permissions)}`)
      )
    )
})
