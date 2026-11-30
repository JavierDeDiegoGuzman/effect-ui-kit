import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Badge } from "./Badge.ts"

export const title = "Badge"

export const Demo = Html.component({
  name: "BadgeDemo",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Badge(h, { label: "Neutral" }),
        Badge(h, { label: "Solid", tone: "solid" }),
        Badge(h, { label: "Outline", tone: "outline" }),
        Badge(h, { label: "Danger", tone: "danger" }),
        Badge(h, { label: "Ok", tone: "ok" }),
        Badge(h, { label: "Warn", tone: "warn" })
      ),
      h.div.class("demo-row").children(
        Badge(h, { label: "Neutral", dot: true }),
        Badge(h, { label: "Solid", tone: "solid", dot: true }),
        Badge(h, { label: "Outline", tone: "outline", dot: true }),
        Badge(h, { label: "Danger", tone: "danger", dot: true }),
        Badge(h, { label: "Ok", tone: "ok", dot: true }),
        Badge(h, { label: "Warn", tone: "warn", dot: true })
      ),
      h.div.class("demo-row").children(
        Badge(h, { label: "Neutral", size: "sm" }),
        Badge(h, { label: "Solid", tone: "solid", size: "sm" }),
        Badge(h, { label: "Outline", tone: "outline", size: "sm" }),
        Badge(h, { label: "Danger", tone: "danger", size: "sm" }),
        Badge(h, { label: "Ok", tone: "ok", size: "sm" }),
        Badge(h, { label: "Warn", tone: "warn", size: "sm" })
      ),
      h.div.class("demo-row").children(
        Badge(h, { label: "Neutral", size: "sm", dot: true }),
        Badge(h, { label: "Solid", tone: "solid", size: "sm", dot: true }),
        Badge(h, { label: "Outline", tone: "outline", size: "sm", dot: true }),
        Badge(h, { label: "Danger", tone: "danger", size: "sm", dot: true }),
        Badge(h, { label: "Ok", tone: "ok", size: "sm", dot: true }),
        Badge(h, { label: "Warn", tone: "warn", size: "sm", dot: true })
      ),
      h.div.class("demo-row").children(
        Badge(h, { label: "3", tone: "solid", ariaLabel: "3 unread" }),
        Badge(h, { label: "3", tone: "neutral", size: "sm", ariaLabel: "3 unread" }),
        Badge(h, { label: "3 new", tone: "ok", dot: true, ariaLabel: "3 new" })
      )
    )
})
