import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Timeline, type TimelineProps } from "./Timeline.ts"

export const title = "Timeline"

const order: TimelineProps = {
  id: "demo-order",
  label: "Order status",
  events: [
    {
      id: "placed",
      title: "Order placed",
      time: "2026-11-01T09:10:00Z",
      timeLabel: "1 Nov, 09:10",
      description: "We received your order.",
      status: "done"
    },
    {
      id: "packed",
      title: "Packed",
      time: "2026-11-02T11:40:00Z",
      timeLabel: "2 Nov, 11:40",
      description: "Your items left the shelf.",
      status: "done"
    },
    {
      id: "shipped",
      title: "Shipped",
      time: "2026-11-03T10:15:00Z",
      timeLabel: "3 Nov, 10:15",
      description: "On its way with the carrier.",
      status: "current",
      href: "#demo-track",
      linkLabel: "Track package"
    },
    {
      id: "delivered",
      title: "Delivered",
      time: "2026-11-05T12:00:00Z",
      timeLabel: "5 Nov, expected",
      description: "Expected by Thursday.",
      status: "upcoming"
    }
  ]
}

const activity: TimelineProps = {
  id: "demo-activity",
  label: "Activity",
  events: [
    {
      id: "declined",
      title: "Payment failed",
      time: "2026-11-29T18:40:00Z",
      timeLabel: "29 Nov, 18:40",
      description: "Your card was declined. We will try again tomorrow.",
      status: "error",
      href: "#demo-card",
      linkLabel: "Update card"
    },
    {
      id: "retried",
      title: "Payment retried",
      time: "2026-11-29T18:42:00Z",
      timeLabel: "29 Nov, 18:42",
      description: "The second attempt went through."
    },
    {
      id: "email",
      title: "Receipt sent",
      time: "2026-11-29T18:43:00Z",
      timeLabel: "29 Nov, 18:43",
      description: "We emailed the receipt to ada@example.com.",
      status: "done"
    }
  ]
}

const releases: TimelineProps = {
  id: "demo-releases",
  label: "Release milestones",
  orientation: "horizontal",
  events: [
    { id: "design", title: "Design review", time: "2026-03-04", timeLabel: "March", status: "done" },
    { id: "beta", title: "Beta", time: "2026-06-18", timeLabel: "June", status: "done" },
    {
      id: "launch",
      title: "Launch",
      time: "2026-09-30",
      timeLabel: "September",
      description: "Public release in every region.",
      status: "current"
    }
  ]
}

export const Demo = Html.component({
  name: "TimelineDemo",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.style({ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "28px", width: "100%" }).children(
      h.div.children(
        h.h3.style({ margin: "0 0 10px", font: "560 16px/1.2 var(--ui-font)" }).children("Order status"),
        Timeline(h, { key: "order", props: order })
      ),
      h.div.children(
        h.h3.style({ margin: "0 0 10px", font: "560 16px/1.2 var(--ui-font)" }).children("Activity"),
        Timeline(h, { key: "activity", props: activity })
      ),
      h.div.children(
        h.h3.style({ margin: "0 0 10px", font: "560 16px/1.2 var(--ui-font)" }).children("Release milestones"),
        Timeline(h, { key: "releases", props: releases })
      )
    )
})
