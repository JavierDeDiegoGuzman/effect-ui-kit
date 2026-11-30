import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import type { View } from "@effect/ui"
import { Schema } from "effect"
import { collapse, expand, Resizable } from "./Resizable.ts"

const Message = UiSchema.TaggedEnum({
  ResizedSidebar: { sizes: Schema.Array(Schema.Number) },
  ResizedSplit: { sizes: Schema.Array(Schema.Number) },
  ResizedMail: { sizes: Schema.Array(Schema.Number) },
  ToggledSidebar: {}
})

export const title = "Resizable"

const panelHeading = <Msg>(h: Html.H<Msg>, text: string) =>
  h.p.style({ margin: "0 0 8px", fontWeight: "600" }).children(text)

const lineStyle = { margin: "0", color: "var(--ui-muted)", fontSize: "var(--ui-text-sm)" }

const lines = <Msg>(h: Html.H<Msg>, text: ReadonlyArray<string>) =>
  h.div.style({ display: "grid", gap: "4px", alignContent: "start" }).children(
    text.map((line) => h.p.style(lineStyle).children(line))
  )

const status = <Msg>(h: Html.H<Msg>, label: string, sizes: ReadonlyArray<number>) =>
  h.p
    .attr("role", "status")
    .style({ margin: "0", color: "var(--ui-muted)", fontSize: "var(--ui-text-sm)" })
    .children(`${label}: ${sizes.map((size) => size === 0 ? "collapsed" : `${size}%`).join(" · ")}`)

const block = <Msg>(h: Html.H<Msg>, label: string, sizes: ReadonlyArray<number>, group: View.Input<Msg>) =>
  h.div.style({ display: "grid", gap: "6px" }).children(
    h.div.style({ display: "grid", gridTemplateRows: "minmax(0, 1fr)", height: "220px" }).children(group),
    status(h, label, sizes)
  )

export const Demo = Html.component({
  name: "ResizableDemo",
  model: Schema.Struct({
    sidebar: Schema.Array(Schema.Number),
    sidebarBefore: Schema.Number,
    split: Schema.Array(Schema.Number),
    mail: Schema.Array(Schema.Number)
  }),
  message: Message
}).make({
  init: () => ({ sidebar: [30, 70], sidebarBefore: 30, split: [60, 40], mail: [25, 35, 40] }),
  update: ($, message) =>
    Message.match(message, {
      ResizedSidebar: ({ sizes }) => $.evolve({ sidebar: sizes }),
      ResizedSplit: ({ sizes }) => $.evolve({ split: sizes }),
      ResizedMail: ({ sizes }) => $.evolve({ mail: sizes }),
      ToggledSidebar: () =>
        $.model.sidebar[0] === 0
          ? $.evolve({ sidebar: expand($.model.sidebar, 0, $.model.sidebarBefore) })
          : $.evolve({ sidebar: collapse($.model.sidebar, 0), sidebarBefore: $.model.sidebar[0] ?? 30 })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "28px" }).children(
      block(
        h,
        "Sidebar and editor",
        model.sidebar,
        Resizable(h, {
          id: "demo-sidebar",
          direction: "horizontal",
          sizes: model.sidebar,
          collapsed: model.sidebar[0] === 0 ? [0] : [],
          onResize: (sizes) => Message.ResizedSidebar({ sizes }),
          onToggleCollapse: () => Message.ToggledSidebar(),
          panels: [
            {
              id: "demo-files",
              label: "Files",
              min: 15,
              max: 50,
              collapsible: true,
              content: h.div.children(
                panelHeading(h, "Files"),
                lines(h, ["app.ts", "layout.ts", "page.ts", "styles.css"])
              )
            },
            {
              id: "demo-editor",
              label: "Editor",
              content: h.div.children(
                panelHeading(h, "page.ts"),
                lines(h, [
                  "export default function Page() {",
                  "  return <Layout />",
                  "}",
                  "Saved just now."
                ])
              )
            }
          ]
        })
      ),
      block(
        h,
        "Editor and terminal",
        model.split,
        Resizable(h, {
          id: "demo-split",
          direction: "vertical",
          sizes: model.split,
          onResize: (sizes) => Message.ResizedSplit({ sizes }),
          panels: [
            {
              id: "demo-code",
              label: "Editor",
              min: 20,
              content: h.div.children(
                panelHeading(h, "page.ts"),
                lines(h, ["export default function Page() {", "  return <Layout />", "}"])
              )
            },
            {
              id: "demo-terminal",
              label: "Terminal",
              min: 20,
              content: h.div.children(
                panelHeading(h, "Terminal"),
                lines(h, ["$ pnpm dev", "Ready on port 3000"])
              )
            }
          ]
        })
      ),
      block(
        h,
        "Mail",
        model.mail,
        Resizable(h, {
          id: "demo-mail",
          direction: "horizontal",
          sizes: model.mail,
          onResize: (sizes) => Message.ResizedMail({ sizes }),
          panels: [
            {
              id: "demo-folders",
              label: "Folders",
              min: 15,
              content: h.div.children(panelHeading(h, "Folders"), lines(h, ["Inbox", "Drafts", "Sent"]))
            },
            {
              id: "demo-inbox",
              label: "Inbox",
              min: 15,
              content: h.div.children(
                panelHeading(h, "Inbox"),
                lines(h, ["Hollis Grant", "Inès Moreau", "Kofi Mensah"])
              )
            },
            {
              id: "demo-message",
              label: "Message",
              min: 15,
              content: h.div.children(
                panelHeading(h, "Quarterly report"),
                lines(h, ["From Hollis Grant", "The numbers are ready for review."])
              )
            }
          ]
        })
      )
    )
})
