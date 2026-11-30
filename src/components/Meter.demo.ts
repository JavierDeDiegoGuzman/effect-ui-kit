import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Meter } from "./Meter.ts"

export const title = "Meter"

export const Demo = Html.component({
  name: "MeterDemo",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("demo-stack").children(
      Meter(h, {
        id: "demo-meter-fine",
        label: "Storage: plenty free",
        value: 30,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "demo-meter-warn",
        label: "Storage: filling up",
        value: 75,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "demo-meter-danger",
        label: "Storage: almost full",
        value: 95,
        low: 50,
        high: 80,
        optimum: 0,
        showValue: true
      }),
      Meter(h, {
        id: "demo-meter-battery",
        label: "Battery level",
        value: 95,
        low: 20,
        high: 40,
        optimum: 100,
        showValue: true
      }),
      Meter(h, {
        id: "demo-meter-seats",
        label: "Seats used",
        value: 18,
        max: 25,
        size: "sm",
        showValue: true
      })
    )
})
