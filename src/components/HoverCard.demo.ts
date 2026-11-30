import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { HoverCard, type HoverCardPlacement } from "./HoverCard.ts"

const Message = UiSchema.TaggedEnum({
  RequestedCard: { id: Schema.NullOr(Schema.String) },
  Followed: { name: Schema.String }
})

export const title = "HoverCard"

interface Person {
  readonly id: string
  readonly handle: string
  readonly name: string
  readonly initials: string
  readonly bio: string
}

const people: ReadonlyArray<Person> = [
  {
    id: "demo-ada",
    handle: "ada",
    name: "Ada Lovelace",
    initials: "AL",
    bio: "Mathematician who wrote the first published algorithm."
  },
  {
    id: "demo-grace",
    handle: "grace",
    name: "Grace Hopper",
    initials: "GH",
    bio: "Computer scientist and rear admiral."
  }
]

const placements: ReadonlyArray<{ id: string; label: string; placement: HoverCardPlacement; text: string }> = [
  { id: "demo-above", label: "above", placement: "top", text: "This card opens above the link." },
  { id: "demo-right", label: "to the right", placement: "right", text: "This card opens to the right of the link." },
  { id: "demo-left", label: "to the left", placement: "left", text: "This card opens to the left of the link." }
]

export const Demo = Html.component({
  name: "HoverCardDemo",
  model: Schema.Struct({ open: Schema.NullOr(Schema.String), followed: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ open: null, followed: [] }),
  update: ($, message) =>
    Message.match(message, {
      RequestedCard: ({ id }) => $.evolve({ open: id }),
      Followed: ({ name }) =>
        $.evolve({ followed: (followed) => followed.includes(name) ? followed : [...followed, name] })
    }),
  view: (h, model) => {
    const opened = (id: string) => (open: boolean) => Message.RequestedCard({ id: open ? id : null })
    const card = (person: Person) => {
      const followed = model.followed.includes(person.name)
      return HoverCard(h, {
        id: person.id,
        href: `#${person.handle}`,
        label: `@${person.handle}`,
        open: model.open === person.id,
        onOpenChange: opened(person.id),
        children: [
          h.div.style({ display: "flex", alignItems: "flex-start", gap: "12px" }).children(
            h.span
              .style({
                display: "grid",
                flex: "none",
                placeItems: "center",
                width: "40px",
                height: "40px",
                border: "1px solid var(--ui-border)",
                borderRadius: "var(--ui-radius-full)",
                background: "var(--ui-subtle)",
                font: "600 var(--ui-text-sm)/1 var(--ui-font)"
              })
              .attr("aria-hidden", "true")
              .children(person.initials),
            h.div
              .style({ display: "grid", minWidth: "0", justifyItems: "start", gap: "4px" })
              .children(
                h.p.style({ margin: "0", font: "600 var(--ui-text)/1.3 var(--ui-font)" }).children(person.name),
                h.p
                  .style({ margin: "0", color: "var(--ui-muted)", fontSize: "var(--ui-text-sm)" })
                  .children(person.bio),
                Button(h, {
                  label: followed ? "Following" : "Follow",
                  size: "sm",
                  disabled: followed,
                  onClick: Message.Followed({ name: person.name })
                })
              )
          )
        ]
      })
    }
    const placementCard = (id: string, label: string, placement: HoverCardPlacement, text: string) =>
      HoverCard(h, {
        id,
        href: `#${id}`,
        label,
        open: model.open === id,
        onOpenChange: opened(id),
        placement,
        children: [h.p.style({ margin: "0" }).children(text)]
      })
    return h.div.class("demo-stack").children(
      h.div.style({ maxWidth: "520px" }).children(
        "These notes are by ",
        card(people[0]!),
        " and ",
        card(people[1]!),
        "."
      ),
      h.p.class("demo-note").attr("role", "status").children(
        model.followed.length === 0
          ? "Nobody followed yet."
          : `Following ${model.followed.join(", ")}.`
      ),
      h.div.class("demo-note").children(
        "Placement: ",
        placementCard(placements[0]!.id, placements[0]!.label, placements[0]!.placement, placements[0]!.text),
        ", ",
        placementCard(placements[1]!.id, placements[1]!.label, placements[1]!.placement, placements[1]!.text),
        ", ",
        placementCard(placements[2]!.id, placements[2]!.label, placements[2]!.placement, placements[2]!.text),
        "."
      )
    )
  }
})
