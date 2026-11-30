import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Carousel, type CarouselSlide } from "./Carousel.ts"

const Message = UiSchema.TaggedEnum({
  ChangedFeatured: { index: Schema.Number },
  ChangedPair: { index: Schema.Number },
  ChangedLooping: { index: Schema.Number }
})

type Message = typeof Message.Type

export const title = "Carousel"

const featured: ReadonlyArray<CarouselSlide> = [
  {
    id: "one-place",
    title: "Everything in one place",
    description: "Notes, sources and lessons sit together, so nothing gets lost between them."
  },
  {
    id: "plan",
    title: "A plan for the week",
    description: "A short list each morning, and what you didn't finish moves to the next day."
  },
  {
    id: "practice",
    title: "Practice under pressure",
    description: "Timed runs that look like the real thing, with the answers afterwards."
  },
  {
    id: "ask",
    title: "Ask when you're stuck",
    description: "The assistant answers from your own material, and says where it found it."
  },
  {
    id: "share",
    title: "Share what works",
    description: "Send a folder to a classmate, or publish a set for everyone."
  }
]

const pair: ReadonlyArray<CarouselSlide> = [
  { id: "folders", title: "Folders", description: "Group by subject." },
  { id: "lessons", title: "Lessons", description: "Short reads." },
  { id: "questions", title: "Questions", description: "From past exams." },
  { id: "answers", title: "Answers", description: "Checked by hand." },
  { id: "progress", title: "Progress", description: "Week by week." },
  { id: "export", title: "Export", description: "To PDF or Word." }
]

const looping: ReadonlyArray<CarouselSlide> = [
  { id: "first", title: "First", description: "Previous goes round to the last." },
  { id: "second", title: "Second", description: "A swipe back from here reaches the first." },
  { id: "third", title: "Third", description: "Next on the last page goes back to the first." }
]

const caption = <Msg>(h: Html.H<Msg>, text: string) =>
  h.p.style({ margin: "0", color: "var(--ui-muted)", font: "500 var(--ui-text-sm)/1.4 var(--ui-font)" }).children(text)

const status = <Msg>(h: Html.H<Msg>, id: string, index: number, count: number) =>
  h.p
    .attr("data-carousel-status", id)
    .style({ margin: "0", color: "var(--ui-muted)", font: "400 var(--ui-text-sm)/1.4 var(--ui-font)" })
    .children(`Slide ${index + 1} of ${count}`)

export const Demo = Html.component({
  name: "CarouselDemo",
  model: Schema.Struct({
    featured: Schema.Number,
    pair: Schema.Number,
    looping: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ featured: 0, pair: 0, looping: 0 }),
  update: ($, message) =>
    Message.match(message, {
      ChangedFeatured: ({ index }) => $.evolve({ featured: index }),
      ChangedPair: ({ index }) => $.evolve({ pair: index }),
      ChangedLooping: ({ index }) => $.evolve({ looping: index })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "28px" }).children(
      h.div.style({ display: "grid", gap: "10px" }).children(
        caption(h, "One slide at a time, with the arrow buttons and the indicators"),
        Carousel(h, {
          key: "featured",
          props: { id: "carousel-featured", label: "Featured", slides: featured },
          onEmit: { Changed: ({ index }) => Message.ChangedFeatured({ index }) }
        }),
        status(h, "carousel-featured", model.featured, featured.length)
      ),
      h.div.style({ display: "grid", gap: "10px" }).children(
        caption(h, "Two slides to a view, which becomes one on a phone"),
        Carousel(h, {
          key: "pair",
          props: { id: "carousel-pair", label: "Two at a time", slides: pair, perView: 2 },
          onEmit: { Changed: ({ index }) => Message.ChangedPair({ index }) }
        }),
        status(h, "carousel-pair", model.pair, pair.length)
      ),
      h.div.style({ display: "grid", gap: "10px" }).children(
        caption(h, "Looping: Previous on the first page goes to the last"),
        Carousel(h, {
          key: "looping",
          props: { id: "carousel-looping", label: "Looping", slides: looping, loop: true },
          onEmit: { Changed: ({ index }) => Message.ChangedLooping({ index }) }
        }),
        status(h, "carousel-looping", model.looping, looping.length)
      )
    )
})
