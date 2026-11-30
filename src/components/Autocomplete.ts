/**
 * Autocomplete: a text field that suggests while you type, without limiting
 * what you can enter.
 *
 * The pattern for an input with a popup list (see "Layers and focus" in
 * AGENTS.md, pattern D), next to Combobox and built the same way: the same
 * anchored list, but any text is a valid value. The app owns the text
 * (`value`); every keystroke and every pick sends `Changed({ value })`, and
 * Enter with nothing highlighted sends `Submitted({ value })`, so the app
 * decides what a search does.
 *
 * - Focus stays in the input. The highlighted suggestion is announced through
 *   `aria-activedescendant`, so nothing moves focus and no focus commands run.
 * - Keys: typing filters and opens the list with nothing highlighted, so Enter
 *   submits the typed text; ArrowDown/ArrowUp open it and move the highlight
 *   (wrapping); Enter on a highlighted suggestion fills it in and closes;
 *   Escape closes the list, and a second Escape clears the text. Leaving the
 *   input closes the list and keeps the text.
 * - Nothing matches: the list stays closed, with no empty message.
 * - Suggestions are strings; matching ignores case and accents, and the
 *   matched part of each suggestion is bold in the list.
 * - Pointer: a press on a suggestion fills it in and keeps focus in the input.
 * - Layer: the list is a `popover="manual"` anchored under the input; the
 *   component opens and closes it, since focus never leaves the input.
 * - State: the app owns `value`, the text. The component owns only whether the
 *   list is open and the highlight.
 * - ARIA: `combobox` with `aria-autocomplete="list"`, `aria-expanded`,
 *   `aria-controls` and `aria-activedescendant`; a `listbox` of `option`s.
 *
 * ```ts
 * Autocomplete(h, {
 *   key: "search",
 *   props: {
 *     id: "search",
 *     label: "Search",
 *     value: model.query,
 *     suggestions: recent
 *   },
 *   onEmit: {
 *     Changed: ({ value }) => Message.UpdatedQuery({ value }),
 *     Submitted: ({ value }) => Message.SubmittedQuery({ value })
 *   }
 * })
 * ```
 */
import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { normalizeText } from "./Combobox.ts"

export const AutocompleteProps = Schema.Struct({
  /** The input's id; the list and suggestion ids derive from it. Unique on the page. */
  id: Schema.String,
  label: Schema.String,
  hideLabel: Schema.optional(Schema.Boolean),
  /** The text in the field. The app owns it and must store every `Changed`. */
  value: Schema.String,
  /** The suggestions to offer. Any text, matching one or not, is a valid value. */
  suggestions: Schema.Array(Schema.String),
  placeholder: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  /** Submitted under this name: the visible input is the form control. */
  name: Schema.optional(Schema.String),
  /**
   * How typing narrows `suggestions`, ignoring case and accents: `contains`
   * (default) matches anywhere in a suggestion, `startsWith` only at its start,
   * and `none` keeps them as given, for an app that filters them itself.
   */
  filter: Schema.optional(Schema.Literals(["startsWith", "contains", "none"]))
})
export type AutocompleteProps = typeof AutocompleteProps.Type

export const AutocompleteMessage = UiSchema.TaggedEnum({
  TypedValue: { value: Schema.String },
  PressedKey: { key: Schema.String },
  PressedSuggestion: { value: Schema.String },
  HoveredSuggestion: { value: Schema.String },
  BlurredInput: {},
  ClickedInput: {}
})

export const AutocompleteEvents = UiSchema.TaggedEnum({
  /** The text changed: a keystroke, a pick, or the second Escape clearing it. */
  Changed: { value: Schema.String },
  /** Enter with no suggestion highlighted: search for or send the typed text. */
  Submitted: { value: Schema.String }
})

export const AutocompleteModel = Schema.Struct({
  open: Schema.Boolean,
  /** The highlighted suggestion, or null. Typing leaves it null. */
  active: Schema.NullOr(Schema.String)
})
export type AutocompleteModel = typeof AutocompleteModel.Type

export const autocompleteListId = (id: string) => `${id}-list`
export const autocompleteSuggestionId = (id: string, index: number) => `${id}-suggestion-${index}`

const arrowOf = (key: string): 1 | -1 | null =>
  key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : null

/** The suggestions the app's text matches, in the order it gave them. */
const shownSuggestions = (props: AutocompleteProps, text: string): ReadonlyArray<string> => {
  const needle = normalizeText(text)
  if (needle === "" || props.filter === "none") return props.suggestions
  return props.suggestions.filter((suggestion) => {
    const normalized = normalizeText(suggestion)
    return props.filter === "startsWith" ? normalized.startsWith(needle) : normalized.includes(needle)
  })
}

/** `active` when it is still a shown suggestion, else null. */
const keptActive = (suggestions: ReadonlyArray<string>, active: string | null): string | null =>
  active !== null && suggestions.includes(active) ? active : null

/** The suggestion one step from `from`, wrapping; the first or last when `from` isn't shown. */
const step = (suggestions: ReadonlyArray<string>, from: string | null, direction: 1 | -1): string | null => {
  if (suggestions.length === 0) return null
  const index = suggestions.findIndex((suggestion) => suggestion === from)
  if (index < 0) return direction === 1 ? suggestions[0]! : suggestions[suggestions.length - 1]!
  return suggestions[(index + direction + suggestions.length) % suggestions.length]!
}

/**
 * Each original index of `text`'s normalized form. "Málaga" normalizes to
 * "malaga", so a match found in the normalized text maps back to the letters
 * as written, accents and all.
 */
const normalizeWithOffsets = (text: string) => {
  let normalized = ""
  const offsets: Array<number> = []
  let position = 0
  for (const char of text) {
    const piece = normalizeText(char)
    for (let index = 0; index < piece.length; index++) offsets.push(position)
    normalized += piece
    position += char.length
  }
  offsets.push(position)
  return { normalized, offsets }
}

/** Where `text` matches in `suggestion`, ignoring case and accents, or null. */
export const matchRange = (suggestion: string, text: string): readonly [number, number] | null => {
  const needle = normalizeText(text)
  if (needle === "") return null
  const { normalized, offsets } = normalizeWithOffsets(suggestion)
  const at = normalized.indexOf(needle)
  return at < 0 ? null : [offsets[at]!, offsets[at + needle.length]!]
}

/** A suggestion with its matched part in a `mark`, keeping its own spelling. */
const SuggestionText = <Msg>(h: Html.H<Msg>, suggestion: string, text: string) => {
  const range = matchRange(suggestion, text)
  return range === null
    ? [suggestion]
    : [
        suggestion.slice(0, range[0]),
        h.mark.class("ui-autocomplete-match").children(suggestion.slice(range[0], range[1])),
        suggestion.slice(range[1])
      ]
}

export const Autocomplete = Html.component({
  name: "Autocomplete",
  props: AutocompleteProps,
  model: AutocompleteModel,
  message: AutocompleteMessage,
  events: AutocompleteEvents,
  restore: false
}).make({
  init: () => ({ open: false, active: null }),
  update: ($, message) => {
    const props = $.props
    // The typed text lives in props, so it is always what the app last stored.
    const shown = shownSuggestions(props, props.value)
    const active = keptActive(shown, $.model.active)
    const pick = (value: string) =>
      $.evolve({ open: false, active: null }).emit(AutocompleteEvents.Changed({ value }))
    return AutocompleteMessage.match(message, {
      TypedValue: ({ value }) =>
        $.evolve({ open: shownSuggestions(props, value).length > 0, active: null })
          .emit(AutocompleteEvents.Changed({ value })),
      PressedKey: ({ key }) => {
        const direction = arrowOf(key)
        if (direction !== null) {
          if (shown.length === 0) return $.model
          return $.evolve({ open: true, active: step(shown, $.model.open ? active : null, direction) })
        }
        switch (key) {
          case "Enter":
            // A highlight picks; otherwise Enter submits the text as typed.
            return $.model.open && active !== null
              ? pick(active)
              : $.evolve({ open: false, active: null }).emit(AutocompleteEvents.Submitted({ value: props.value }))
          case "Escape":
            // First Escape closes the list; the next one clears the text.
            return $.model.open
              ? $.evolve({ open: false, active: null })
              : $.evolve({ active: null }).emit(AutocompleteEvents.Changed({ value: "" }))
          default:
            return $.model
        }
      },
      PressedSuggestion: ({ value }) => pick(value),
      HoveredSuggestion: ({ value }) =>
        value === $.model.active || !shown.includes(value) ? $.model : $.evolve({ active: value }),
      // Leaving closes the list; the text stays as the app has it.
      BlurredInput: () => $.evolve({ open: false, active: null }),
      ClickedInput: () =>
        $.model.open || shown.length === 0 ? $.model : $.evolve({ open: true, active: null })
    })
  },
  view: (h, model) => {
    const props = h.props
    const shown = shownSuggestions(props, props.value)
    const open = model.open && shown.length > 0
    const active = open ? keptActive(shown, model.active) : null
    const describedBy = [
      props.description === undefined ? undefined : `${props.id}-description`,
      props.error === undefined ? undefined : `${props.id}-error`
    ].filter((id): id is string => id !== undefined)
    return h.div.class("ui-autocomplete", props.error !== undefined && "is-error", props.disabled === true && "is-disabled").children(
      h.label.class("ui-autocomplete-label", props.hideLabel === true && "ui-visually-hidden").attr("for", props.id).children(props.label),
      h.div.class("ui-autocomplete-control").style({ "--ui-anchor": `--${props.id}` }).children(
        h.input
          .class("ui-autocomplete-input")
          .attr("id", props.id)
          .attr("type", "text")
          .attr("role", "combobox")
          .attr("autocomplete", "off")
          .attr("spellcheck", "false")
          .attr("aria-autocomplete", "list")
          .attr("aria-expanded", open ? "true" : "false")
          .attr("aria-controls", autocompleteListId(props.id))
          .attr("aria-activedescendant", active === null ? undefined : autocompleteSuggestionId(props.id, shown.indexOf(active)))
          .attr("aria-describedby", describedBy.length === 0 ? undefined : describedBy.join(" "))
          .attr("aria-invalid", props.error === undefined ? undefined : "true")
          .attr("name", props.name)
          .attr("required", props.required === true ? "" : undefined)
          .attr("placeholder", props.placeholder)
          .value(props.value)
          .disabled(props.disabled === true)
          .on("input", ({ value, composing }) => composing ? undefined : AutocompleteMessage.TypedValue({ value }))
          .on("keydown", ({ key, alt, composing }) => {
            const arrow = arrowOf(key) !== null
            const handled = key === "Enter" ||
              (arrow && !alt) ||
              (key === "Escape" && (open || props.value !== ""))
            return composing || !handled ? undefined : AutocompleteMessage.PressedKey({ key })
          }, { preventDefault: true })
          .on("blur", AutocompleteMessage.BlurredInput())
          .on("click", AutocompleteMessage.ClickedInput()),
        h.div
          .class("ui-autocomplete-list")
          .attr("id", autocompleteListId(props.id))
          .attr("role", "listbox")
          .attr("aria-label", props.label)
          .popover("manual", open)
          .children(
            shown.map((suggestion, index) =>
              h.div
                .class("ui-autocomplete-suggestion", suggestion === active && "is-active")
                .attr("id", autocompleteSuggestionId(props.id, index))
                .attr("role", "option")
                // The bolded match splits the text, which a reader would read with gaps.
                .attr("aria-label", suggestion)
                .attr("aria-selected", suggestion === active ? "true" : "false")
                // Keep focus in the input on a press.
                .on("pointerdown", () => undefined, { preventDefault: "always" })
                .on("click", AutocompleteMessage.PressedSuggestion({ value: suggestion }))
                .on("pointermove", AutocompleteMessage.HoveredSuggestion({ value: suggestion }))
                .children(SuggestionText(h, suggestion, props.value))
            )
          )
      ),
      props.description !== undefined && h.p.class("ui-autocomplete-description").attr("id", `${props.id}-description`).children(props.description),
      props.error !== undefined && h.p.class("ui-autocomplete-error").attr("id", `${props.id}-error`).children(props.error)
    )
  }
})
