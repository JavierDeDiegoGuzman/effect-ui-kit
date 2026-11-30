/**
 * Command: a search field over an always-open list of actions.
 *
 * The pattern for a command palette (see "Layers and focus" in AGENTS.md,
 * pattern D), built like Combobox:
 *
 * - Focus stays in the search input. The highlighted command is announced
 *   through `aria-activedescendant`, so nothing moves focus and no focus
 *   commands run.
 * - Keys on the input: typing filters by label and keywords, ignoring case
 *   and accents, and highlights the best match (a label starting with the
 *   text first, then a label that contains it, then a keyword); ArrowDown and
 *   ArrowUp move the highlight across groups, wrapping and skipping disabled
 *   commands; Home and End go to the first and last; Enter runs the highlighted
 *   command; Escape clears the text, and with nothing typed it leaves the key
 *   alone so a surrounding Dialog still closes.
 * - Pointer: a press on a command runs it and keeps focus in the input.
 * - State: the component owns the text and the highlight; the app gets
 *   `Ran({ value })` and performs the action.
 * - ARIA: a `combobox` with `aria-autocomplete="list"` that controls an
 *   always-visible `listbox` of `option`s in named `group`s, the highlighted
 *   one marked with `aria-selected`; an empty message in a `status`.
 */
import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { normalizeText } from "./Combobox.ts"

export const CommandItem = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  /** More words the search matches, such as synonyms. */
  keywords: Schema.optional(Schema.Array(Schema.String)),
  /** The keys shown at the end of the row, e.g. "⌘K". Displayed only. */
  shortcut: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean)
})
export type CommandItem = typeof CommandItem.Type

export const CommandGroup = Schema.Struct({
  heading: Schema.String,
  items: Schema.Array(CommandItem)
})
export type CommandGroup = typeof CommandGroup.Type

export const CommandProps = Schema.Struct({
  /** The input's id; the list, group and option ids derive from it. Unique on the page. */
  id: Schema.String,
  /** Names the input, e.g. "Search commands". The list takes the same name. */
  label: Schema.String,
  placeholder: Schema.optional(Schema.String),
  groups: Schema.Array(CommandGroup),
  /** Shown in the list when nothing matches. Defaults to "No results". */
  emptyText: Schema.optional(Schema.String)
})
export type CommandProps = typeof CommandProps.Type

export const CommandMessage = UiSchema.TaggedEnum({
  TypedQuery: { value: Schema.String },
  PressedKey: { key: Schema.String },
  PressedItem: { value: Schema.String }
})

export const CommandEvents = UiSchema.TaggedEnum({
  /** The user ran a command: Enter or a press on it. */
  Ran: { value: Schema.String }
})

export const CommandModel = Schema.Struct({
  /** The text in the search field. */
  query: Schema.String,
  /** The highlighted command's value, or null when nothing matches. */
  active: Schema.NullOr(Schema.String)
})
export type CommandModel = typeof CommandModel.Type

export const commandListId = (id: string) => `${id}-list`
export const commandGroupHeadingId = (id: string, index: number) => `${id}-group-${index}`
export const commandOptionId = (id: string, value: string) => `${id}-option-${value}`

/** 0: the label starts with the text; 1: it contains it; 2 and 3: a keyword does. Null: no match. */
const scoreOf = (item: CommandItem, query: string): number | null => {
  if (query === "") return 0
  const label = normalizeText(item.label)
  if (label.startsWith(query)) return 0
  if (label.includes(query)) return 1
  const keywords = (item.keywords ?? []).map(normalizeText)
  if (keywords.some((keyword) => keyword.startsWith(query))) return 2
  if (keywords.some((keyword) => keyword.includes(query))) return 3
  return null
}

interface ShownGroup {
  readonly index: number
  readonly heading: string
  readonly items: ReadonlyArray<CommandItem>
}

const shownOf = (props: CommandProps, query: string): ReadonlyArray<ShownGroup> => {
  const needle = normalizeText(query)
  return props.groups.map((group, index) => ({
    index,
    heading: group.heading,
    items: group.items.filter((item) => scoreOf(item, needle) !== null)
  }))
}

const enabledOf = (groups: ReadonlyArray<ShownGroup>) =>
  groups.flatMap((group) => group.items).filter((item) => item.disabled !== true)

/** The best match among the shown commands, skipping disabled ones; the first when nothing is typed. */
const bestOf = (groups: ReadonlyArray<ShownGroup>, query: string): string | null => {
  const needle = normalizeText(query)
  let best: CommandItem | null = null
  let bestScore = Number.POSITIVE_INFINITY
  for (const item of enabledOf(groups)) {
    const score = scoreOf(item, needle)
    if (score !== null && score < bestScore) {
      best = item
      bestScore = score
    }
  }
  return best === null ? null : best.value
}

const step = (groups: ReadonlyArray<ShownGroup>, from: string | null, direction: 1 | -1): string | null => {
  const items = enabledOf(groups)
  if (items.length === 0) return null
  const index = items.findIndex((item) => item.value === from)
  if (index < 0) return direction === 1 ? items[0]!.value : items[items.length - 1]!.value
  return items[(index + direction + items.length) % items.length]!.value
}

const activeOf = (props: CommandProps, model: CommandModel): string | null => {
  const groups = shownOf(props, model.query)
  return enabledOf(groups).some((item) => item.value === model.active) ? model.active : bestOf(groups, model.query)
}

const handledKeys = ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"]

export const Command = Html.component({
  name: "Command",
  props: CommandProps,
  model: CommandModel,
  message: CommandMessage,
  events: CommandEvents,
  restore: false
}).make({
  init: ($) => $.set({ query: "", active: bestOf(shownOf($.props, ""), "") }),
  update: ($, message) => {
    const props = $.props
    const active = activeOf(props, $.model)
    const shown = shownOf(props, $.model.query)
    const run = (value: string | null) => {
      const item = enabledOf(shown).find((entry) => entry.value === value)
      return item === undefined ? $.model : $.evolve({ active: value }).emit(CommandEvents.Ran({ value: item.value }))
    }
    return CommandMessage.match(message, {
      TypedQuery: ({ value }) => $.evolve({ query: value, active: bestOf(shownOf(props, value), value) }),
      PressedKey: ({ key }) => {
        switch (key) {
          case "ArrowDown":
            return $.evolve({ active: step(shown, active, 1) })
          case "ArrowUp":
            return $.evolve({ active: step(shown, active, -1) })
          case "Home":
            return $.evolve({ active: step(shown, null, 1) })
          case "End":
            return $.evolve({ active: step(shown, null, -1) })
          case "Enter":
            return run(active)
          case "Escape":
            return $.model.query === ""
              ? $.model
              : $.evolve({ query: "", active: bestOf(shownOf(props, ""), "") })
          default:
            return $.model
        }
      },
      PressedItem: ({ value }) => run(value)
    })
  },
  view: (h, model) => {
    const props = h.props
    const groups = shownOf(props, model.query)
    const active = activeOf(props, model)
    return h.div.class("ui-command").children(
      h.div.class("ui-command-row").children(
        h.svg.class("ui-command-icon").attr("viewBox", "0 0 16 16").attr("aria-hidden", "true").children(
          h.circle.attr("cx", "7").attr("cy", "7").attr("r", "4.5").attr("fill", "none").attr("stroke", "currentColor")
            .attr("stroke-width", "1.5"),
          h.path.attr("d", "M10.5 10.5L14 14").attr("stroke", "currentColor").attr("stroke-width", "1.5")
            .attr("stroke-linecap", "round")
        ),
        h.input
          .class("ui-command-input")
          .attr("id", props.id)
          .attr("type", "text")
          .attr("role", "combobox")
          .attr("autocomplete", "off")
          .attr("spellcheck", "false")
          .attr("aria-expanded", "true")
          .attr("aria-controls", commandListId(props.id))
          .attr("aria-autocomplete", "list")
          .attr("aria-activedescendant", active === null ? undefined : commandOptionId(props.id, active))
          .attr("aria-label", props.label)
          .attr("placeholder", props.placeholder)
          .value(model.query)
          .on("input", ({ value, composing }) => composing ? undefined : CommandMessage.TypedQuery({ value }))
          .on("keydown", ({ key, composing }) =>
            !composing && handledKeys.includes(key) && (key !== "Escape" || model.query !== "")
              ? CommandMessage.PressedKey({ key })
              : undefined, { preventDefault: true })
      ),
      h.div
        .class("ui-command-list")
        .attr("id", commandListId(props.id))
        .attr("role", "listbox")
        .attr("aria-label", props.label)
        .children(
          groups.map((group) =>
            group.items.length > 0 &&
            h.div
              .class("ui-command-group")
              .attr("role", "group")
              .attr("aria-labelledby", commandGroupHeadingId(props.id, group.index))
              .children(
                h.div
                  .class("ui-command-group-heading")
                  .attr("id", commandGroupHeadingId(props.id, group.index))
                  .children(group.heading),
                group.items.map((item) =>
                  h.div
                    .class("ui-command-item", item.value === active && "is-active")
                    .attr("id", commandOptionId(props.id, item.value))
                    .attr("role", "option")
                    .attr("aria-selected", item.value === active ? "true" : "false")
                    .attr("aria-disabled", item.disabled === true ? "true" : undefined)
                    // Keep focus in the input on a press.
                    .on("pointerdown", () => undefined, { preventDefault: "always" })
                    .on("click", CommandMessage.PressedItem({ value: item.value }))
                    .children(
                      h.span.class("ui-command-item-label").children(item.label),
                      item.shortcut !== undefined &&
                        h.span.class("ui-command-shortcut").attr("aria-hidden", "true").children(item.shortcut)
                    )
                )
              )
          )
        ),
      groups.every((group) => group.items.length === 0) &&
        h.div.class("ui-command-empty").attr("role", "status").children(props.emptyText ?? "No results")
    )
  }
})
