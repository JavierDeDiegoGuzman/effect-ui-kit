import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Combobox } from "./Combobox.ts"

const Message = UiSchema.TaggedEnum({ PickedCity: { value: Schema.NullOr(Schema.String) }, PickedFramework: { value: Schema.NullOr(Schema.String) } })

export const title = "Combobox"

const cities = ["Madrid", "Barcelona", "Valencia", "Sevilla", "Málaga", "Bilbao", "Zaragoza", "Murcia", "Palma", "Las Palmas", "A Coruña", "Córdoba"]
  .map((label) => ({ value: label.toLowerCase().replace(/\s+/g, "-"), label }))

export const Demo = Html.component({
  name: "ComboboxDemo",
  model: Schema.Struct({ city: Schema.NullOr(Schema.String), framework: Schema.NullOr(Schema.String) }),
  message: Message
}).make({
  init: () => ({ city: null, framework: "effect-ui" }),
  update: ($, message) =>
    Message.match(message, {
      PickedCity: ({ value }) => $.evolve({ city: value }),
      PickedFramework: ({ value }) => $.evolve({ framework: value })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "18px", maxWidth: "420px" }).children(
      Combobox(h, {
        key: "city",
        props: {
          id: "demo-city",
          label: "City",
          placeholder: "Type a city…",
          description: "Accents don't matter: try \"mala\".",
          options: cities,
          value: model.city,
          clearable: true
        },
        onEmit: { Picked: ({ value }) => Message.PickedCity({ value }), Searched: () => undefined }
      }),
      Combobox(h, {
        key: "framework",
        props: {
          id: "demo-framework",
          label: "Framework",
          options: [
            { value: "effect-ui", label: "Effect UI" },
            { value: "react", label: "React" },
            { value: "vue", label: "Vue", disabled: true },
            { value: "svelte", label: "Svelte" }
          ],
          value: model.framework,
          error: model.framework === null ? "Pick a framework." : undefined
        },
        onEmit: { Picked: ({ value }) => Message.PickedFramework({ value }), Searched: () => undefined }
      }),
      h.p.class("demo-note").attr("role", "status").children(`City: ${model.city ?? "none"} · Framework: ${model.framework ?? "none"}`)
    )
})
