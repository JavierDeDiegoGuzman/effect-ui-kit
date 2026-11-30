import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Rating } from "./Rating.ts"

const Message = UiSchema.TaggedEnum({
  RatedStay: { value: Schema.NullOr(Schema.Number) },
  RatedApp: { value: Schema.NullOr(Schema.Number) },
  RatedAverage: { value: Schema.NullOr(Schema.Number) },
  RatedCheckout: { value: Schema.NullOr(Schema.Number) },
  RatedLarge: { value: Schema.NullOr(Schema.Number) }
})

export const title = "Rating"

export const Demo = Html.component({
  name: "RatingDemo",
  model: Schema.Struct({
    stay: Schema.NullOr(Schema.Number),
    app: Schema.NullOr(Schema.Number),
    average: Schema.NullOr(Schema.Number),
    checkout: Schema.NullOr(Schema.Number),
    large: Schema.NullOr(Schema.Number)
  }),
  message: Message
}).make({
  init: () => ({ stay: 3, app: 3.5, average: 4.5, checkout: 4, large: null }),
  update: ($, message) =>
    Message.match(message, {
      RatedStay: ({ value }) => $.evolve({ stay: value }),
      RatedApp: ({ value }) => $.evolve({ app: value }),
      RatedAverage: ({ value }) => $.evolve({ average: value }),
      RatedCheckout: ({ value }) => $.evolve({ checkout: value }),
      RatedLarge: ({ value }) => $.evolve({ large: value })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      Rating(h, {
        name: "demo-stay",
        legend: "Rate your stay",
        value: model.stay,
        onChange: (value) => Message.RatedStay({ value })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        model.stay === null ? "No score yet" : `You rated your stay ${model.stay} out of 5`
      ),
      Rating(h, {
        name: "demo-app",
        legend: "Rate the app",
        half: true,
        value: model.app,
        onChange: (value) => Message.RatedApp({ value })
      }),
      Rating(h, {
        name: "demo-average",
        legend: "Average rating",
        size: "sm",
        readonly: true,
        value: model.average,
        onChange: (value) => Message.RatedAverage({ value })
      }),
      Rating(h, {
        name: "demo-checkout",
        legend: "How was the checkout?",
        deselectable: true,
        value: model.checkout,
        onChange: (value) => Message.RatedCheckout({ value })
      }),
      Rating(h, {
        name: "demo-disabled",
        legend: "Disabled rating",
        disabled: true,
        value: 2,
        onChange: (value) => Message.RatedAverage({ value })
      }),
      Rating(h, {
        name: "demo-large",
        legend: "Large rating",
        size: "lg",
        value: model.large,
        onChange: (value) => Message.RatedLarge({ value })
      })
    )
})
