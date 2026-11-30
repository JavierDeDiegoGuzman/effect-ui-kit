import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Pagination } from "./Pagination.ts"

const Message = UiSchema.TaggedEnum({
  WentToPage: { page: Schema.Number },
  WentToLongPage: { page: Schema.Number },
  WentToSinglePage: { page: Schema.Number },
  WentToLinkPage: { page: Schema.Number },
  WentToWidePage: { page: Schema.Number }
})

export const title = "Pagination"

export const Demo = Html.component({
  name: "PaginationDemo",
  model: Schema.Struct({
    page: Schema.Number,
    long: Schema.Number,
    single: Schema.Number,
    links: Schema.Number,
    wide: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ page: 1, long: 25, single: 1, links: 1, wide: 5 }),
  update: ($, message) =>
    Message.match(message, {
      WentToPage: ({ page }) => $.evolve({ page }),
      WentToLongPage: ({ page }) => $.evolve({ long: page }),
      WentToSinglePage: ({ page }) => $.evolve({ single: page }),
      WentToLinkPage: ({ page }) => $.evolve({ links: page }),
      WentToWidePage: ({ page }) => $.evolve({ wide: page })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-stack").style({ gap: "8px" }).children(
        Pagination(h, {
          page: model.page,
          pageCount: 10,
          onChange: (page) => Message.WentToPage({ page })
        }),
        h.p.class("demo-note").attr("role", "status").attr("data-case", "main").children(`Page ${model.page} of 10`)
      ),
      h.div.class("demo-stack").style({ gap: "8px" }).children(
        Pagination(h, {
          label: "Search results",
          page: model.long,
          pageCount: 50,
          onChange: (page) => Message.WentToLongPage({ page })
        }),
        h.p.class("demo-note").attr("role", "status").attr("data-case", "long").children(`Page ${model.long} of 50`)
      ),
      h.div.class("demo-stack").style({ gap: "8px" }).children(
        Pagination(h, {
          label: "Single page",
          page: model.single,
          pageCount: 1,
          onChange: (page) => Message.WentToSinglePage({ page })
        }),
        h.p.class("demo-note").attr("role", "status").attr("data-case", "single").children(`Page ${model.single} of 1`)
      ),
      h.div.class("demo-stack").style({ gap: "8px" }).children(
        Pagination(h, {
          label: "Links",
          page: model.links,
          pageCount: 10,
          href: (page) => `#page-${page}`,
          showFirstLast: true,
          onChange: (page) => Message.WentToLinkPage({ page })
        }),
        h.p.class("demo-note").attr("role", "status").attr("data-case", "links").children(`Page ${model.links} of 10 (links)`)
      ),
      h.div.class("demo-stack").style({ gap: "8px" }).children(
        Pagination(h, {
          label: "Wide range",
          page: model.wide,
          pageCount: 20,
          siblings: 2,
          boundaries: 2,
          onChange: (page) => Message.WentToWidePage({ page })
        }),
        h.p.class("demo-note").attr("role", "status").attr("data-case", "wide").children(`Page ${model.wide} of 20 (siblings 2, boundaries 2)`)
      )
    )
})
