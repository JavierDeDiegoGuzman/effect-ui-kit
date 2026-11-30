import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { NumberInput } from "./NumberInput.ts"

const Message = UiSchema.TaggedEnum({
  UpdatedQuantity: { value: Schema.NullOr(Schema.Number) },
  UpdatedPrice: { value: Schema.NullOr(Schema.Number) },
  UpdatedTenths: { value: Schema.NullOr(Schema.Number) },
  UpdatedGuests: { value: Schema.NullOr(Schema.Number) },
  UpdatedExtra: { value: Schema.NullOr(Schema.Number) }
})

export const title = "NumberInput"

export const Demo = Html.component({
  name: "NumberInputDemo",
  model: Schema.Struct({
    quantity: Schema.NullOr(Schema.Number),
    price: Schema.NullOr(Schema.Number),
    tenths: Schema.NullOr(Schema.Number),
    guests: Schema.NullOr(Schema.Number),
    extra: Schema.NullOr(Schema.Number)
  }),
  message: Message
}).make({
  init: () => ({ quantity: 2, price: 19.99, tenths: 0.1, guests: 12, extra: null }),
  update: ($, message) =>
    Message.match(message, {
      UpdatedQuantity: ({ value }) => $.evolve({ quantity: value }),
      UpdatedPrice: ({ value }) => $.evolve({ price: value }),
      UpdatedTenths: ({ value }) => $.evolve({ tenths: value }),
      UpdatedGuests: ({ value }) => $.evolve({ guests: value }),
      UpdatedExtra: ({ value }) => $.evolve({ extra: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", width: "100%", maxWidth: "420px" }).children(
      NumberInput(h, {
        id: "demo-numberinput-quantity",
        label: "Quantity",
        value: model.quantity,
        min: 1,
        max: 10,
        description: "Between 1 and 10. The buttons stop at the bounds.",
        onChange: (value) => Message.UpdatedQuantity({ value })
      }),
      NumberInput(h, {
        id: "demo-numberinput-price",
        label: "Price",
        value: model.price,
        min: 0,
        step: 0.01,
        format: (value) => `${value.toFixed(2)} €`,
        description: "Cents are exact. Type a comma or a dot.",
        onChange: (value) => Message.UpdatedPrice({ value })
      }),
      NumberInput(h, {
        id: "demo-numberinput-tenths",
        label: "Tenths",
        value: model.tenths,
        min: 0,
        max: 1,
        step: 0.1,
        description: "Step 0.1, so 0.1 + 0.2 is 0.3.",
        onChange: (value) => Message.UpdatedTenths({ value })
      }),
      NumberInput(h, {
        id: "demo-numberinput-guests",
        label: "Guests",
        value: model.guests,
        min: 0,
        max: 20,
        error: model.guests !== null && model.guests > 8 ? "Tables seat at most 8 guests." : undefined,
        onChange: (value) => Message.UpdatedGuests({ value })
      }),
      NumberInput(h, {
        id: "demo-numberinput-disabled",
        label: "Seats",
        value: 4,
        disabled: true,
        description: "Set by your plan.",
        onChange: (value) => Message.UpdatedGuests({ value })
      }),
      NumberInput(h, {
        id: "demo-numberinput-extra",
        label: "Extra units",
        value: model.extra,
        min: 0,
        description: "Optional. Leave it empty for none.",
        onChange: (value) => Message.UpdatedExtra({ value })
      }),
      h.p.class("demo-note").attr("role", "status").children(
        `Quantity ${model.quantity ?? "empty"} · Price ${
          model.price === null ? "empty" : `${model.price.toFixed(2)} €`
        } · Tenths ${model.tenths ?? "empty"} · Guests ${model.guests ?? "empty"} · Extra ${
          model.extra ?? "empty"
        }`
      )
    )
})
