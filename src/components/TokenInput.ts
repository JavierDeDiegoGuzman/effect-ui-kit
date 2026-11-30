/**
 * TokenInput: a text field that holds tokens as removable chips before the
 * typing area, like a Combobox with several values.
 *
 * The pattern for an input with a popup list (see "Layers and focus" in
 * AGENTS.md, pattern D): focus stays in the input, the highlighted suggestion
 * is announced through `aria-activedescendant`, and the list is a
 * `popover="manual"` the component opens and closes.
 *
 * - Chips: each token shows the suggestion's label when it matches one, else
 *   the raw value. Its × removes it and keeps focus in the input.
 * - Keys on the input: typing filters the suggestions and opens the list;
 *   ArrowDown/ArrowUp move the highlight (wrapping); Enter adds the
 *   highlighted suggestion, or the trimmed text when `allowCustom` (the
 *   default) and no suggestion is highlighted; "," with text adds it and
 *   `preventDefault`s the comma; Backspace in an empty input removes the last
 *   token; Escape closes the list, and a second Escape clears the query.
 *   Leaving the input closes the list.
 * - Duplicates (compared without case or accents) are ignored. `max` stops
 *   adding and the input carries an "Up to N tags" hint.
 * - State: the app owns the tokens and gets `Changed({ value })`. The
 *   component owns what the app never stores: the typed text, whether the
 *   list is open, the highlight and the live announcement.
 * - ARIA: `combobox` with `aria-autocomplete="list"`, `aria-expanded`,
 *   `aria-controls`, `aria-activedescendant`, and `aria-describedby` holding
 *   a hidden summary ("3 tags: a, b, c"), the max hint, the description and
 *   the error; a `listbox` of `option`s; a `status` live region announcing
 *   "Added Design" and "Removed Design".
 */
import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { normalizeText } from "./Combobox.ts"

export const TokenInputSuggestion = Schema.Struct({
  value: Schema.String,
  label: Schema.String
})
export type TokenInputSuggestion = typeof TokenInputSuggestion.Type

export const TokenInputProps = Schema.Struct({
  /** The input's id; the list, option and hint ids derive from it. Unique on the page. */
  id: Schema.String,
  label: Schema.String,
  /** The tokens, as values. A chip shows the matching suggestion's label, else the value. */
  value: Schema.Array(Schema.String),
  /** Options to suggest while typing. Already chosen values are left out. */
  suggestions: Schema.optional(Schema.Array(TokenInputSuggestion)),
  /** Enter or "," adds the trimmed text when no suggestion is highlighted. Defaults to true. */
  allowCustom: Schema.optional(Schema.Boolean),
  placeholder: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  /** The most tokens it holds. Adding past it is ignored and announced. */
  max: Schema.optional(Schema.Number)
})
export type TokenInputProps = typeof TokenInputProps.Type

export const TokenInputMessage = UiSchema.TaggedEnum({
  TypedQuery: { value: Schema.String },
  PressedKey: { key: Schema.String },
  PressedSuggestion: { value: Schema.String },
  HoveredSuggestion: { value: Schema.String },
  ClickedRemove: { value: Schema.String },
  ClickedInput: {},
  BlurredInput: {}
})

export const TokenInputEvents = UiSchema.TaggedEnum({
  /** The tokens changed: a suggestion or text was added, or a chip was removed. */
  Changed: { value: Schema.Array(Schema.String) }
})

export const TokenInputModel = Schema.Struct({
  /** The text being typed; the host writes it back into the input. */
  query: Schema.String,
  open: Schema.Boolean,
  active: Schema.NullOr(Schema.String),
  /** Announced by the visually hidden `status` region. */
  announcement: Schema.String
})
export type TokenInputModel = typeof TokenInputModel.Type

export const tokenInputListId = (id: string) => `${id}-list`
export const tokenInputOptionId = (id: string, value: string) => `${id}-option-${value}`
export const tokenInputMaxHint = (max: number) => max === 1 ? "Up to 1 tag" : `Up to ${max} tags`

const labelOf = (props: TokenInputProps, value: string) =>
  props.suggestions?.find((s) => s.value === value)?.label ?? value

const summaryOf = (props: TokenInputProps) => {
  const count = props.value.length
  if (count === 0) return ""
  return `${count} ${count === 1 ? "tag" : "tags"}: ${props.value.map((value) => labelOf(props, value)).join(", ")}`
}

const shownSuggestions = (props: TokenInputProps, query: string): ReadonlyArray<TokenInputSuggestion> => {
  const chosen = new Set(props.value.map(normalizeText))
  const available = (props.suggestions ?? []).filter((s) => !chosen.has(normalizeText(s.value)))
  if (query.trim() === "") return available
  const needle = normalizeText(query)
  return available.filter((s) => normalizeText(s.label).includes(needle) || normalizeText(s.value).includes(needle))
}

const step = (suggestions: ReadonlyArray<TokenInputSuggestion>, from: string | null, direction: 1 | -1): string | null => {
  if (suggestions.length === 0) return null
  const index = suggestions.findIndex((s) => s.value === from)
  if (index < 0) return direction === 1 ? suggestions[0]!.value : suggestions[suggestions.length - 1]!.value
  return suggestions[(index + direction + suggestions.length) % suggestions.length]!.value
}

const handlesKey = (key: string, model: TokenInputModel, props: TokenInputProps) =>
  key === "ArrowDown" ||
  key === "ArrowUp" ||
  (key === "Enter" && (model.open || model.query.trim() !== "")) ||
  (key === "," && props.allowCustom !== false && model.query.trim() !== "") ||
  (key === "Backspace" && model.query === "") ||
  (key === "Escape" && (model.open || model.query !== ""))

export const TokenInput = Html.component({
  name: "TokenInput",
  props: TokenInputProps,
  model: TokenInputModel,
  message: TokenInputMessage,
  events: TokenInputEvents,
  restore: false
}).make({
  init: () => ({ query: "", open: false, active: null, announcement: "" }),
  update: ($, message) => {
    const props = $.props
    const shown = shownSuggestions(props, $.model.query)
    const active = shown.some((s) => s.value === $.model.active) ? $.model.active : null
    const add = (value: string, label: string) => {
      if (props.value.some((token) => normalizeText(token) === normalizeText(value))) {
        return $.evolve({ query: "", open: false, active: null, announcement: `Already added ${label}` })
      }
      if (props.max !== undefined && props.value.length >= props.max) {
        return $.evolve({ query: "", open: false, active: null, announcement: tokenInputMaxHint(props.max) })
      }
      return $.evolve({ query: "", open: false, active: null, announcement: `Added ${label}` })
        .emit(TokenInputEvents.Changed({ value: [...props.value, value] }))
    }
    const remove = (value: string) => {
      const index = props.value.indexOf(value)
      if (index < 0) return $.model
      return $.evolve({ active: null, announcement: `Removed ${labelOf(props, value)}` })
        .emit(TokenInputEvents.Changed({ value: props.value.filter((_, at) => at !== index) }))
    }
    return TokenInputMessage.match(message, {
      TypedQuery: ({ value }) =>
        $.evolve({ query: value, open: true, active: step(shownSuggestions(props, value), null, 1) }),
      PressedKey: ({ key }) => {
        switch (key) {
          case "ArrowDown":
          case "ArrowUp": {
            if (!$.model.open) {
              const start = step(shown, null, key === "ArrowDown" ? 1 : -1)
              return start === null ? $.model : $.evolve({ open: true, active: start })
            }
            return $.evolve({ active: step(shown, active, key === "ArrowDown" ? 1 : -1) })
          }
          case "Enter": {
            const suggestion = active === null ? undefined : shown.find((s) => s.value === active)
            if (suggestion !== undefined) return add(suggestion.value, suggestion.label)
            const text = $.model.query.trim()
            return text === "" || props.allowCustom === false ? $.model : add(text, text)
          }
          case ",": {
            const text = $.model.query.trim()
            return text === "" || props.allowCustom === false ? $.model : add(text, text)
          }
          case "Backspace": {
            const last = props.value[props.value.length - 1]
            return $.model.query === "" && last !== undefined ? remove(last) : $.model
          }
          case "Escape":
            // First Escape closes the list; the next one clears the typed text.
            return $.model.open ? $.evolve({ open: false, active: null }) : $.evolve({ query: "" })
          default:
            return $.model
        }
      },
      PressedSuggestion: ({ value }) => {
        const suggestion = shown.find((s) => s.value === value)
        return suggestion === undefined ? $.model : add(suggestion.value, suggestion.label)
      },
      HoveredSuggestion: ({ value }) =>
        value === $.model.active || !shown.some((s) => s.value === value) ? $.model : $.evolve({ active: value }),
      ClickedRemove: ({ value }) => remove(value),
      ClickedInput: () => $.model.open || (props.suggestions ?? []).length === 0 ? $.model : $.evolve({ open: true }),
      BlurredInput: () => $.evolve({ open: false, active: null })
    })
  },
  view: (h, model) => {
    const props = h.props
    const shown = shownSuggestions(props, model.query)
    const active = shown.some((s) => s.value === model.active) ? model.active : null
    const allowCustom = props.allowCustom !== false
    const summary = summaryOf(props)
    const maxHint = props.max === undefined ? undefined : tokenInputMaxHint(props.max)
    const describedBy = [
      summary === "" ? undefined : `${props.id}-summary`,
      maxHint === undefined ? undefined : `${props.id}-max`,
      props.description === undefined ? undefined : `${props.id}-description`,
      props.error === undefined ? undefined : `${props.id}-error`
    ].filter((id): id is string => id !== undefined)
    return h.div
      .class("ui-tokeninput", props.error !== undefined && "is-error", props.disabled === true && "is-disabled")
      .children(
        h.label.class("ui-tokeninput-label").attr("for", props.id).children(props.label),
        h.div.class("ui-tokeninput-box").style({ "--ui-anchor": `--${props.id}` }).children(
          h.ul.class("ui-tokeninput-chips").children(
            props.value.map((value) => {
              const label = labelOf(props, value)
              return h.li.class("ui-tokeninput-chip").children(
                h.span.class("ui-tokeninput-chip-label").children(label),
                h.button
                  .class("ui-tokeninput-chip-remove")
                  .attr("type", "button")
                  .attr("tabindex", "-1")
                  .attr("aria-label", `Remove ${label}`)
                  .disabled(props.disabled === true)
                  // Keep focus in the input on a press.
                  .on("pointerdown", () => undefined, { preventDefault: "always" })
                  .on("click", TokenInputMessage.ClickedRemove({ value }))
                  .children("×")
              )
            })
          ),
          h.input
            .class("ui-tokeninput-field")
            .attr("id", props.id)
            .attr("type", "text")
            .attr("role", "combobox")
            .attr("autocomplete", "off")
            .attr("spellcheck", "false")
            .attr("aria-autocomplete", "list")
            .attr("aria-expanded", model.open ? "true" : "false")
            .attr("aria-controls", tokenInputListId(props.id))
            .attr("aria-activedescendant", model.open && active !== null ? tokenInputOptionId(props.id, active) : undefined)
            .attr("aria-describedby", describedBy.length === 0 ? undefined : describedBy.join(" "))
            .attr("aria-invalid", props.error === undefined ? undefined : "true")
            .attr("placeholder", props.placeholder)
            .value(model.query)
            .disabled(props.disabled === true)
            .on("input", ({ value, composing }) => composing ? undefined : TokenInputMessage.TypedQuery({ value }))
            .on("keydown", ({ key, composing }) =>
              !composing && handlesKey(key, model, props) ? TokenInputMessage.PressedKey({ key }) : undefined, { preventDefault: true })
            .on("click", TokenInputMessage.ClickedInput())
            .on("blur", TokenInputMessage.BlurredInput()),
          h.div
            .class("ui-tokeninput-list")
            .attr("id", tokenInputListId(props.id))
            .attr("role", "listbox")
            .attr("aria-label", props.label)
            .popover("manual", model.open)
            .children(
              shown.map((suggestion) =>
                h.div
                  .class("ui-tokeninput-option", suggestion.value === active && "is-active")
                  .attr("id", tokenInputOptionId(props.id, suggestion.value))
                  .attr("role", "option")
                  .attr("aria-selected", "false")
                  // Keep focus in the input on a press.
                  .on("pointerdown", () => undefined, { preventDefault: "always" })
                  .on("click", TokenInputMessage.PressedSuggestion({ value: suggestion.value }))
                  .on("pointermove", TokenInputMessage.HoveredSuggestion({ value: suggestion.value }))
                  .children(h.span.class("ui-tokeninput-option-label").children(suggestion.label))
              ),
              shown.length === 0 &&
                h.div.class("ui-tokeninput-empty").children(
                  allowCustom && model.query.trim() !== "" ? `Press Enter to add "${model.query.trim()}"` : "No matches"
                )
            )
        ),
        summary !== "" && h.span.class("ui-visually-hidden").attr("id", `${props.id}-summary`).children(summary),
        maxHint !== undefined && h.span.class("ui-visually-hidden").attr("id", `${props.id}-max`).children(maxHint),
        h.span
          .class("ui-visually-hidden")
          .attr("id", `${props.id}-announcement`)
          .attr("role", "status")
          .attr("aria-atomic", "true")
          .children(model.announcement),
        props.description !== undefined &&
          h.p.class("ui-tokeninput-description").attr("id", `${props.id}-description`).children(props.description),
        props.error !== undefined && h.p.class("ui-tokeninput-error").attr("id", `${props.id}-error`).children(props.error)
      )
  }
})
