/**
 * Combobox: a text field that filters a list of options and picks one.
 *
 * The pattern for an input with a popup list (see "Layers and focus" in
 * AGENTS.md, pattern D): Autocomplete, Command, Token Input and Date Picker
 * build on it.
 *
 * - Focus stays in the input. The highlighted option is announced through
 *   `aria-activedescendant`, so nothing moves focus and no focus commands run.
 * - Keys on the input: typing filters and opens the list with the first match
 *   highlighted; ArrowDown/ArrowUp open it and move the highlight (wrapping,
 *   skipping disabled options); Enter picks the highlighted option; Escape
 *   closes the list, and a second Escape puts the picked option's label back.
 *   Leaving the input closes the list; leaving it empty clears the value.
 * - Pointer: a press on an option picks it and keeps focus in the input.
 * - Layer: the list is a `popover="manual"` anchored under the input; the
 *   component opens and closes it, since focus never leaves the input.
 * - State: the app owns the picked `value` and gets `Picked({ value })`
 *   (`null` when cleared). The component owns what the app never stores: the
 *   typed text while editing, whether the list is open, the highlight.
 * - ARIA: `combobox` with `aria-autocomplete="list"`, `aria-expanded`,
 *   `aria-controls`; a `listbox` of `option`s with `aria-selected` on the
 *   picked one; an empty message in a `status` when nothing matches.
 */
import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

export const ComboboxOption = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean)
})
export type ComboboxOption = typeof ComboboxOption.Type

export const ComboboxProps = Schema.Struct({
  /** The input's id; the list and option ids derive from it. Unique on the page. */
  id: Schema.String,
  label: Schema.String,
  hideLabel: Schema.optional(Schema.Boolean),
  options: Schema.Array(ComboboxOption),
  /** The picked option's value, or null. */
  value: Schema.NullOr(Schema.String),
  placeholder: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  /** Submitted under this name, as a hidden input holding the value. */
  name: Schema.optional(Schema.String),
  /** Shown in the list when nothing matches. Defaults to "No results". */
  emptyText: Schema.optional(Schema.String),
  /** `contains` (default) filters by the typed text, ignoring case and accents. `none` shows `options` as given, for an app that filters them itself from `Searched`. */
  filter: Schema.optional(Schema.Literals(["contains", "none"])),
  /** Show a × button that clears the value. */
  clearable: Schema.optional(Schema.Boolean)
})
export type ComboboxProps = typeof ComboboxProps.Type

export const ComboboxMessage = UiSchema.TaggedEnum({
  TypedQuery: { value: Schema.String },
  PressedKey: { key: Schema.String, alt: Schema.Boolean },
  PressedOption: { value: Schema.String },
  HoveredOption: { value: Schema.String },
  BlurredInput: {},
  ClickedInput: {},
  ClickedClear: {}
})

export const ComboboxEvents = UiSchema.TaggedEnum({
  /** The user picked an option, or cleared the value (`null`). */
  Picked: { value: Schema.NullOr(Schema.String) },
  /** The typed text changed: an app with `filter: "none"` loads options for it. */
  Searched: { query: Schema.String }
})

export const ComboboxModel = Schema.Struct({
  /** The text being typed, or null when the input shows the picked label. */
  query: Schema.NullOr(Schema.String),
  open: Schema.Boolean,
  active: Schema.NullOr(Schema.String)
})
export type ComboboxModel = typeof ComboboxModel.Type

/** Lowercase without accents, for matching "Málaga" with "mala". */
export const normalizeText = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

export const comboboxListId = (id: string) => `${id}-list`
export const comboboxOptionId = (id: string, value: string) => `${id}-option-${value}`

const shownOptions = (props: ComboboxProps, query: string | null): ReadonlyArray<ComboboxOption> =>
  query === null || query === "" || props.filter === "none"
    ? props.options
    : props.options.filter((o) => normalizeText(o.label).includes(normalizeText(query)))

const enabled = (options: ReadonlyArray<ComboboxOption>) => options.filter((o) => o.disabled !== true)

const step = (options: ReadonlyArray<ComboboxOption>, from: string | null, direction: 1 | -1): string | null => {
  const list = enabled(options)
  if (list.length === 0) return null
  const index = list.findIndex((o) => o.value === from)
  if (index < 0) return direction === 1 ? list[0]!.value : list[list.length - 1]!.value
  return list[(index + direction + list.length) % list.length]!.value
}

const labelOf = (props: ComboboxProps, value: string | null) =>
  value === null ? "" : props.options.find((o) => o.value === value)?.label ?? ""

const handledKeys = ["ArrowDown", "ArrowUp", "Enter", "Escape", "Home", "End"]

export const Combobox = Html.component({
  name: "Combobox",
  props: ComboboxProps,
  model: ComboboxModel,
  message: ComboboxMessage,
  events: ComboboxEvents,
  restore: false
}).make({
  init: () => ({ query: null, open: false, active: null }),
  update: ($, message) => {
    const props = $.props
    const shown = shownOptions(props, $.model.query)
    // The highlight, if it is still shown and enabled.
    const active = enabled(shown).some((o) => o.value === $.model.active) ? $.model.active : null
    const pick = (value: string) => {
      const option = props.options.find((o) => o.value === value)
      if (option === undefined || option.disabled === true) return $.model
      return $.evolve({ query: null, open: false, active: null }).emit(ComboboxEvents.Picked({ value }))
    }
    return ComboboxMessage.match(message, {
      TypedQuery: ({ value }) =>
        $.evolve({ query: value, open: true, active: step(shownOptions(props, value), null, 1) })
          .emit(ComboboxEvents.Searched({ query: value })),
      PressedKey: ({ key, alt }) => {
        switch (key) {
          case "ArrowDown":
          case "ArrowUp": {
            if (!$.model.open) {
              // Open on the picked option, or the first (last for ArrowUp).
              const start = enabled(shown).some((o) => o.value === props.value) ? props.value : step(shown, null, key === "ArrowDown" ? 1 : -1)
              return $.evolve({ open: true, active: start })
            }
            if (alt) return $.model
            return $.evolve({ active: step(shown, active, key === "ArrowDown" ? 1 : -1) })
          }
          case "Home":
          case "End":
            return $.model.open ? $.evolve({ active: step(shown, null, key === "Home" ? 1 : -1) }) : $.model
          case "Enter":
            return $.model.open && active !== null ? pick(active) : $.model
          case "Escape":
            // First Escape closes the list; the next one restores the picked label.
            return $.model.open ? $.evolve({ open: false, active: null }) : $.evolve({ query: null })
          default:
            return $.model
        }
      },
      PressedOption: ({ value }) => pick(value),
      HoveredOption: ({ value }) =>
        value === $.model.active || !enabled(shown).some((o) => o.value === value) ? $.model : $.evolve({ active: value }),
      // Leaving: close; an emptied input clears the value, any other text goes back to the label.
      BlurredInput: () => {
        const closed = $.evolve({ query: null, open: false, active: null })
        return $.model.query === "" && props.value !== null ? closed.emit(ComboboxEvents.Picked({ value: null })) : closed
      },
      ClickedInput: () => $.model.open ? $.model : $.evolve({ open: true, active: props.value }),
      ClickedClear: () => $.evolve({ query: null, open: false, active: null }).emit(ComboboxEvents.Picked({ value: null }))
    })
  },
  view: (h, model) => {
    const props = h.props
    const shown = shownOptions(props, model.query)
    const active = enabled(shown).some((o) => o.value === model.active) ? model.active : null
    const describedBy = [
      props.description === undefined ? undefined : `${props.id}-description`,
      props.error === undefined ? undefined : `${props.id}-error`
    ].filter((id): id is string => id !== undefined)
    return h.div.class("ui-combobox", props.error !== undefined && "is-error", props.disabled === true && "is-disabled").children(
      h.label.class("ui-combobox-label", props.hideLabel === true && "ui-visually-hidden").attr("for", props.id).children(props.label),
      h.div.class("ui-combobox-control").style({ "--ui-anchor": `--${props.id}` }).children(
        h.input
          .class("ui-combobox-input")
          .attr("id", props.id)
          .attr("type", "text")
          .attr("role", "combobox")
          .attr("autocomplete", "off")
          .attr("spellcheck", "false")
          .attr("aria-autocomplete", "list")
          .attr("aria-expanded", model.open ? "true" : "false")
          .attr("aria-controls", comboboxListId(props.id))
          .attr("aria-activedescendant", model.open && active !== null ? comboboxOptionId(props.id, active) : undefined)
          .attr("aria-describedby", describedBy.length === 0 ? undefined : describedBy.join(" "))
          .attr("aria-invalid", props.error === undefined ? undefined : "true")
          .attr("aria-required", props.required === true ? "true" : undefined)
          .attr("placeholder", props.placeholder)
          .value(model.query ?? labelOf(props, props.value))
          .disabled(props.disabled === true)
          .on("input", ({ value, composing }) => composing ? undefined : ComboboxMessage.TypedQuery({ value }))
          .on("keydown", ({ key, alt, composing }) =>
            !composing && handledKeys.includes(key) && (key !== "Enter" || model.open) && (key !== "Escape" || model.open || model.query !== null)
              ? ComboboxMessage.PressedKey({ key, alt })
              : undefined, { preventDefault: true })
          .on("blur", ComboboxMessage.BlurredInput())
          .on("click", ComboboxMessage.ClickedInput()),
        props.clearable === true && props.value !== null && props.disabled !== true &&
          h.button.class("ui-combobox-clear").attr("type", "button").attr("aria-label", `Clear ${props.label}`)
            .attr("tabindex", "-1")
            .on("pointerdown", () => undefined, { preventDefault: "always" })
            .on("click", ComboboxMessage.ClickedClear())
            .children("×"),
        h.span.class("ui-combobox-chevron").attr("aria-hidden", "true"),
        props.name !== undefined && h.input.attr("type", "hidden").attr("name", props.name).value(props.value ?? ""),
        h.div
          .class("ui-combobox-list")
          .attr("id", comboboxListId(props.id))
          .attr("role", "listbox")
          .attr("aria-label", props.label)
          .popover("manual", model.open)
          .children(
            shown.map((option) =>
              h.div
                .class("ui-combobox-option", option.value === active && "is-active")
                .attr("id", comboboxOptionId(props.id, option.value))
                .attr("role", "option")
                .attr("aria-selected", option.value === props.value ? "true" : "false")
                .attr("aria-disabled", option.disabled === true ? "true" : undefined)
                // Keep focus in the input on a press.
                .on("pointerdown", () => undefined, { preventDefault: "always" })
                .on("click", ComboboxMessage.PressedOption({ value: option.value }))
                .on("pointermove", ComboboxMessage.HoveredOption({ value: option.value }))
                .children(
                  h.span.class("ui-combobox-option-label").children(option.label),
                  option.value === props.value && h.span.class("ui-combobox-check").attr("aria-hidden", "true").children("✓")
                )
            ),
            shown.length === 0 && h.div.class("ui-combobox-empty").attr("role", "status").children(props.emptyText ?? "No results")
          )
      ),
      props.description !== undefined && h.p.class("ui-combobox-description").attr("id", `${props.id}-description`).children(props.description),
      props.error !== undefined && h.p.class("ui-combobox-error").attr("id", `${props.id}-error`).children(props.error)
    )
  }
})
