import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Listbox } from "./Listbox.ts"

const Message = UiSchema.TaggedEnum({
  ChangedFruit: { value: Schema.Array(Schema.String) },
  ChangedToppings: { value: Schema.Array(Schema.String) },
  ChangedCity: { value: Schema.Array(Schema.String) }
})

export const title = "Listbox"

const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "cherry", label: "Cherry" },
  { value: "date", label: "Date", disabled: true },
  { value: "elderberry", label: "Elderberry" },
  { value: "fig", label: "Fig" },
  { value: "grape", label: "Grape" },
  { value: "kiwi", label: "Kiwi" }
]

const toppings = [
  { value: "basil", label: "Basil", description: "Fresh leaves, added after baking" },
  { value: "cheese", label: "Extra cheese", description: "Mozzarella and fontina" },
  { value: "mushroom", label: "Mushroom", description: "Sold out today", disabled: true },
  { value: "olive", label: "Olive", description: "Kalamata, pitted" },
  { value: "onion", label: "Onion", description: "Slowly caramelised" },
  { value: "pepper", label: "Pepper", description: "Roasted red pepper" }
]

const cities = [
  "Amsterdam", "Athens", "Bangkok", "Berlin", "Bogotá", "Brussels", "Budapest", "Cairo",
  "Chicago", "Copenhagen", "Delhi", "Dubai", "Dublin", "Edinburgh", "Geneva", "Helsinki",
  "Istanbul", "Jakarta", "Kyiv", "Lima", "Lisbon", "London", "Los Angeles", "Madrid",
  "Mexico City", "Milan", "Montreal", "Moscow", "Mumbai", "Nairobi", "New York", "Oslo",
  "Paris", "Prague", "Rio de Janeiro", "Rome", "Seoul", "Singapore", "Stockholm", "Tokyo"
].map((label) => ({ value: label.toLowerCase().replace(/\s+/g, "-"), label }))

const names = new Map([...fruits, ...toppings, ...cities].map((option) => [option.value, option.label]))

const list = (values: ReadonlyArray<string>) =>
  values.length === 0 ? "nothing" : values.map((value) => names.get(value) ?? value).join(", ")

export const Demo = Html.component({
  name: "ListboxDemo",
  model: Schema.Struct({
    fruit: Schema.Array(Schema.String),
    toppings: Schema.Array(Schema.String),
    city: Schema.Array(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ fruit: ["apple"], toppings: ["cheese", "olive"], city: ["madrid"] }),
  update: ($, message) =>
    Message.match(message, {
      ChangedFruit: ({ value }) => $.evolve({ fruit: value }),
      ChangedToppings: ({ value }) => $.evolve({ toppings: value }),
      ChangedCity: ({ value }) => $.evolve({ city: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "22px", maxWidth: "420px" }).children(
      h.div.style({ display: "grid", gap: "6px" }).children(
        Listbox(h, {
          key: "fruit",
          props: { id: "demo-fruit", label: "Fruit", options: fruits, value: model.fruit, maxHeight: "none" },
          onEmit: { Changed: ({ value }) => Message.ChangedFruit({ value }) }
        }),
        h.p.class("demo-note").attr("role", "status").children(`Fruit: ${list(model.fruit)}`)
      ),
      h.div.style({ display: "grid", gap: "6px" }).children(
        Listbox(h, {
          key: "toppings",
          props: {
            id: "demo-toppings",
            label: "Pizza toppings",
            options: toppings,
            value: model.toppings,
            multiple: true,
            maxHeight: "none"
          },
          onEmit: { Changed: ({ value }) => Message.ChangedToppings({ value }) }
        }),
        h.p.class("demo-note").attr("role", "status").children(`Toppings: ${list(model.toppings)}`)
      ),
      h.div.style({ display: "grid", gap: "6px" }).children(
        Listbox(h, {
          key: "city",
          props: { id: "demo-city-list", label: "City", options: cities, value: model.city, maxHeight: "266px" },
          onEmit: { Changed: ({ value }) => Message.ChangedCity({ value }) }
        }),
        h.p.class("demo-note").attr("role", "status").children(`City: ${list(model.city)}`)
      )
    )
})