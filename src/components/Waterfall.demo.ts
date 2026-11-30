import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Waterfall, type WaterfallSpan } from "./Waterfall.ts"

const Message = UiSchema.TaggedEnum({
  ChangedPageExpanded: { value: Schema.Array(Schema.String) },
  SelectedPageSpan: { id: Schema.String },
  ChangedApiExpanded: { value: Schema.Array(Schema.String) },
  SelectedApiSpan: { id: Schema.String }
})

export const title = "Waterfall"

/** A page load: the document, the requests it started and a nested script chunk. */
const pageLoad: ReadonlyArray<WaterfallSpan> = [
  {
    id: "document",
    label: "Document",
    start: 0,
    duration: 300,
    children: [
      { id: "styles", label: "styles.css", start: 40, duration: 80 },
      {
        id: "script",
        label: "app.js",
        start: 40,
        duration: 220,
        children: [{ id: "chunk", label: "chunk.js", start: 180, duration: 60 }]
      },
      { id: "fonts", label: "fonts.woff2", start: 130, duration: 70 },
      { id: "hero", label: "hero.jpg", start: 150, duration: 270, status: "error" }
    ]
  }
]

/** A short API trace: one request and the work inside it. */
const apiTrace: ReadonlyArray<WaterfallSpan> = [
  {
    id: "orders",
    label: "GET /api/orders",
    start: 0,
    duration: 400,
    children: [
      { id: "auth", label: "auth.verify", start: 10, duration: 30 },
      { id: "query", label: "db.orders", start: 200, duration: 120, status: "ok" },
      { id: "serialize", label: "serialize", start: 330, duration: 50 }
    ]
  }
]

const label = (spans: ReadonlyArray<WaterfallSpan>, id: string | null): string | undefined => {
  for (const span of spans) {
    if (span.id === id) return span.label
    const found = label(span.children ?? [], id)
    if (found !== undefined) return found
  }
  return undefined
}

const status = (spans: ReadonlyArray<WaterfallSpan>, id: string | null) =>
  id === null ? "No span selected" : `Selected: ${label(spans, id) ?? id}`

export const Demo = Html.component({
  name: "WaterfallDemo",
  model: Schema.Struct({
    pageExpanded: Schema.Array(Schema.String),
    pageSelected: Schema.NullOr(Schema.String),
    apiExpanded: Schema.Array(Schema.String),
    apiSelected: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ pageExpanded: ["document"], pageSelected: null, apiExpanded: ["orders"], apiSelected: null }),
  update: ($, message) =>
    Message.match(message, {
      ChangedPageExpanded: ({ value }) => $.evolve({ pageExpanded: value }),
      SelectedPageSpan: ({ id }) => $.evolve({ pageSelected: id }),
      ChangedApiExpanded: ({ value }) => $.evolve({ apiExpanded: value }),
      SelectedApiSpan: ({ id }) => $.evolve({ apiSelected: id })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "22px" }).children(
      h.div.style({ display: "grid", gap: "6px", minWidth: "0" }).children(
        Waterfall(h, {
          key: "page",
          props: {
            id: "demo-waterfall-page",
            label: "Page load",
            spans: [...pageLoad],
            expanded: model.pageExpanded,
            selected: model.pageSelected
          },
          onEmit: {
            Expanded: ({ value }) => Message.ChangedPageExpanded({ value }),
            Selected: ({ id }) => Message.SelectedPageSpan({ id })
          }
        }),
        h.p.class("demo-note").attr("role", "status").children(status(pageLoad, model.pageSelected))
      ),
      h.div.style({ display: "grid", gap: "6px", minWidth: "0" }).children(
        Waterfall(h, {
          key: "api",
          props: {
            id: "demo-waterfall-api",
            label: "API trace",
            spans: [...apiTrace],
            expanded: model.apiExpanded,
            selected: model.apiSelected
          },
          onEmit: {
            Expanded: ({ value }) => Message.ChangedApiExpanded({ value }),
            Selected: ({ id }) => Message.SelectedApiSpan({ id })
          }
        }),
        h.p.class("demo-note").attr("role", "status").children(status(apiTrace, model.apiSelected))
      )
    )
})
