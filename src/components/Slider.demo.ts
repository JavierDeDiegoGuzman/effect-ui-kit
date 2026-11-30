import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { RangeSlider, Slider } from "./Slider.ts"

const Message = UiSchema.TaggedEnum({
  MovedVolume: { value: Schema.Number },
  PickedStars: { value: Schema.Number },
  MovedPrice: { low: Schema.Number, high: Schema.Number },
  MovedBoost: { value: Schema.Number }
})

export const title = "Slider"

export const Demo = Html.component({
  name: "SliderDemo",
  model: Schema.Struct({
    volume: Schema.Number,
    stars: Schema.Number,
    price: Schema.Tuple([Schema.Number, Schema.Number]),
    boost: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ volume: 40, stars: 3, price: [40, 160], boost: 95 }),
  update: ($, message) =>
    Message.match(message, {
      MovedVolume: ({ value }) => $.evolve({ volume: value }),
      PickedStars: ({ value }) => $.evolve({ stars: value }),
      MovedPrice: ({ low, high }) => $.evolve({ price: [low, high] }),
      MovedBoost: ({ value }) => $.evolve({ boost: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "24px", width: "100%", maxWidth: "460px" }).children(
      Slider(h, {
        id: "demo-slider-volume",
        label: "Volume",
        value: model.volume,
        showValue: true,
        valueLabel: (value) => `${value} %`,
        description: "How loud notifications play.",
        onChange: (value) => Message.MovedVolume({ value })
      }),
      Slider(h, {
        id: "demo-slider-stars",
        label: "Rating",
        value: model.stars,
        min: 0,
        max: 10,
        showValue: true,
        valueLabel: (value) => `${value} of 10`,
        marks: [
          { value: 0, label: "0" },
          { value: 5, label: "5" },
          { value: 10, label: "10" }
        ],
        onChange: (value) => Message.PickedStars({ value })
      }),
      RangeSlider(h, {
        id: "demo-slider-price",
        label: "Price",
        values: model.price,
        labels: ["Minimum price", "Maximum price"],
        min: 0,
        max: 200,
        step: 10,
        showValue: true,
        valueLabel: (value) => `${value} €`,
        description: "Both ends stay in order.",
        onChange: (values) => Message.MovedPrice({ low: values[0], high: values[1] })
      }),
      Slider(h, {
        id: "demo-slider-disabled",
        label: "Brightness",
        value: 60,
        showValue: true,
        valueLabel: (value) => `${value} %`,
        disabled: true,
        description: "Managed by your organization.",
        onChange: (value) => Message.MovedVolume({ value })
      }),
      Slider(h, {
        id: "demo-slider-error",
        label: "Boost",
        value: model.boost,
        showValue: true,
        valueLabel: (value) => `${value} %`,
        error: model.boost > 90 ? "Keep it under 90 % for long sessions." : undefined,
        onChange: (value) => Message.MovedBoost({ value })
      })
    )
})
