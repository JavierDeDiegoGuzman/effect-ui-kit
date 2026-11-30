/**
 * Listbox: an always-visible list of options, with one or several selected.
 *
 * Like a native `<select size>` but styled and accessible. It follows the
 * roving-focus pattern (see "Layers and focus" in AGENTS.md), as Tabs and Menu
 * do: the options take focus, one holds the tab stop, and the app owns the
 * value.
 *
 * - Controlled: `value` lists the selected values in props, and a choice emits
 *   `Changed({ value })`. The Model keeps the focused option and the anchor a
 *   Shift range starts from, which nobody outside the component stores.
 * - Single: the selection follows the focus. ArrowDown/ArrowUp wrap,
 *   Home/End jump, typing moves to the next option starting with that letter,
 *   and a click picks it. Disabled options are skipped and can't be chosen.
 * - Multiple: the arrows, Home/End and typing only move the focus. Space or a
 *   click toggles the focused option, Shift with an arrow or a click selects
 *   the range from the anchor, and Ctrl/Cmd+A selects every enabled option
 *   (again to clear them).
 * - Focus: one tab stop, on the focused option, else the first selected
 *   enabled one, else the first enabled one. Escape is left to an enclosing
 *   dialog.
 * - ARIA: a `listbox` named by `label`, with
 *   `aria-multiselectable`, `option`s with `aria-selected` and
 *   `aria-disabled`, and `aria-describedby` for an option's description.
 *
 * ```ts
 * Listbox(h, {
 *   props: { id: "toppings", label: "Toppings", options, value: toppings, multiple: true },
 *   onEmit: { Changed: ({ value }) => Message.ChangedToppings({ value }) }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const ListboxOption = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  /** A second line under the label, read by screen readers as the option's description. */
  description: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean)
})
export type ListboxOption = typeof ListboxOption.Type

export const ListboxProps = Schema.Struct({
  /** The listbox element's id. Unique on the page. */
  id: Schema.String,
  /** Names the list for screen readers. */
  label: Schema.String,
  options: Schema.Array(ListboxOption),
  /** The selected options' values, in the options' order. */
  value: Schema.Array(Schema.String),
  /** Several options may be selected at once. Otherwise one at most. */
  multiple: Schema.optional(Schema.Boolean),
  /** The scroll box's height, such as "240px". Defaults to 240px. */
  maxHeight: Schema.optional(Schema.String)
})
export type ListboxProps = typeof ListboxProps.Type

/** The option that has focus, and the option a Shift range starts from. */
const ListboxModel = Schema.Struct({
  /** The option that has focus, and holds the tab stop. */
  focused: Schema.NullOr(Schema.String),
  /** The option a Shift range starts from: the last one chosen. */
  anchor: Schema.NullOr(Schema.String)
})

export const ListboxMessage = UiSchema.TaggedEnum({
  PressedOptionKey: {
    key: Schema.String,
    value: Schema.String,
    shift: Schema.Boolean,
    ctrl: Schema.Boolean,
    meta: Schema.Boolean
  },
  ClickedOption: { value: Schema.String, shift: Schema.Boolean }
})

export const ListboxEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.Array(Schema.String) }
})

/** The option elements, one per value: `ListboxOptionRef.at(value)`. */
export const ListboxOptionRef = Html.ref("Listbox.option", "div")

/** The id of an option's description, for `aria-describedby`. */
export const listboxDescriptionId = (listboxId: string, value: string) => `${listboxId}-${value}-description`

const silent = () => Component.noop

const isLetter = (key: string) => key.length === 1 && key !== " "

/** The key's direction through the enabled options, or null for any other key. */
const direction = (key: string): 1 | -1 | "first" | "last" | null =>
  key === "ArrowDown"
    ? 1
    : key === "ArrowUp"
    ? -1
    : key === "Home"
    ? "first"
    : key === "End"
    ? "last"
    : null

/** The enabled option the key moves to from `from`, wrapping at the ends. */
const target = (options: ReadonlyArray<ListboxOption>, from: string, key: string): string | null => {
  const step = direction(key)
  if (step === null) return null
  const enabled = options.filter((option) => option.disabled !== true)
  if (enabled.length === 0) return null
  if (step === "first") return enabled[0]!.value
  if (step === "last") return enabled[enabled.length - 1]!.value
  const index = enabled.findIndex((option) => option.value === from)
  if (index < 0) return enabled[0]!.value
  return enabled[(index + step + enabled.length) % enabled.length]!.value
}

/** The next enabled option that starts with the key, from `from` onwards, or null. */
const typeahead = (options: ReadonlyArray<ListboxOption>, from: string, key: string): string | null => {
  const enabled = options.filter((option) => option.disabled !== true)
  if (enabled.length === 0) return null
  const start = enabled.findIndex((option) => option.value === from)
  for (let n = 1; n <= enabled.length; n++) {
    const option = enabled[(start + n + enabled.length) % enabled.length]!
    if (option.label.toLowerCase().startsWith(key.toLowerCase())) return option.value
  }
  return null
}

/** The enabled values between two options, both included, in the options' order. */
const range = (options: ReadonlyArray<ListboxOption>, from: string, to: string): ReadonlyArray<string> => {
  const start = options.findIndex((option) => option.value === from)
  const end = options.findIndex((option) => option.value === to)
  if (start < 0 || end < 0) return [to]
  const low = Math.min(start, end)
  const high = Math.max(start, end)
  return options
    .slice(low, high + 1)
    .filter((option) => option.disabled !== true)
    .map((option) => option.value)
}

/** The keys the listbox takes, so Escape and other keys stay with the page. */
const handledKey = (key: string, multiple: boolean, ctrl: boolean, meta: boolean) =>
  (!ctrl && !meta && isLetter(key)) ||
  key === "ArrowDown" ||
  key === "ArrowUp" ||
  key === "Home" ||
  key === "End" ||
  (multiple && (key === " " || ((key === "a" || key === "A") && (ctrl || meta))))

interface Change {
  /** The selection to request, when it changes. */
  readonly values?: ReadonlyArray<string>
  /** The option to make the tab stop. */
  readonly focused?: string
  /** The option a later Shift range starts from. */
  readonly anchor?: string
  /** Move focus with a Command. A click leaves it to the browser. */
  readonly moveFocus?: boolean
}

export const Listbox = Html.component({
  name: "Listbox",
  props: ListboxProps,
  model: ListboxModel,
  message: ListboxMessage,
  events: ListboxEvents,
  restore: false
}).make({
  init: () => ({ focused: null, anchor: null }),
  update: ($, message) => {
    const props = $.props
    const multiple = props.multiple === true
    // The value is always in the options' order.
    const ordered = (values: Iterable<string>) => {
      const wanted = new Set(values)
      return props.options.filter((option) => wanted.has(option.value)).map((option) => option.value)
    }
    const sameValue = (values: ReadonlyArray<string>) =>
      values.length === props.value.length && values.every((value, index) => value === props.value[index])
    const apply = ({ values, focused, anchor, moveFocus }: Change) => {
      const step = $.evolve({
        focused: focused ?? $.model.focused,
        anchor: anchor ?? $.model.anchor
      })
      const focusedStep = focused === undefined || moveFocus === false
        ? step
        : step.run(HtmlCommand.focus(ListboxOptionRef.at(focused), silent))
      if (values === undefined) return focusedStep
      const next = ordered(values)
      return sameValue(next) ? focusedStep : focusedStep.emit(ListboxEvents.Changed({ value: next }))
    }
    // Single: choosing is focusing, so the selection follows the focus.
    const pick = (value: string) => apply({ values: [value], focused: value, anchor: value })
    const enabledValues = () => props.options.filter((option) => option.disabled !== true).map((option) => option.value)
    const item = (value: string) => props.options.find((option) => option.value === value)
    // A Shift range starts at the last option chosen, or at the one the user is on.
    const rangeFrom = (value: string) => $.model.anchor ?? value

    return ListboxMessage.match(message, {
      ClickedOption: ({ value, shift }) => {
        const option = item(value)
        if (option === undefined || option.disabled === true) return $.model
        if (!multiple) return apply({ values: [value], focused: value, anchor: value, moveFocus: false })
        if (!shift) {
          const values = new Set(props.value)
          if (values.has(value)) values.delete(value)
          else values.add(value)
          return apply({ values: [...values], focused: value, anchor: value, moveFocus: false })
        }
        const from = rangeFrom(value)
        return apply({
          values: [...props.value, ...range(props.options, from, value)],
          focused: value,
          anchor: from,
          moveFocus: false
        })
      },
      PressedOptionKey: ({ key, value, shift, ctrl, meta }) => {
        const option = item(value)
        if (option === undefined || option.disabled === true) return $.model
        if (!multiple) {
          const next = target(props.options, value, key) ?? (isLetter(key) ? typeahead(props.options, value, key) : null)
          return next === null ? $.model : pick(next)
        }
        if (key === " ") {
          const values = new Set(props.value)
          if (values.has(value)) values.delete(value)
          else values.add(value)
          return apply({ values: [...values], focused: value, anchor: value })
        }
        if ((key === "a" || key === "A") && (ctrl || meta)) {
          const all = enabledValues()
          const selected = all.length > 0 && all.every((candidate) => props.value.includes(candidate))
          return apply({ values: selected ? [] : all })
        }
        const next = target(props.options, value, key)
        if (next !== null) {
          if (!shift) return apply({ focused: next })
          // A Shift range extends the selection from the anchor, and never wraps.
          const from = rangeFrom(value)
          return apply({
            values: [...props.value, ...range(props.options, from, next)],
            focused: next,
            anchor: from
          })
        }
        if (!isLetter(key)) return $.model
        const found = typeahead(props.options, value, key)
        return found === null ? $.model : apply({ focused: found })
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const multiple = props.multiple === true
    const isSelected = (value: string) => props.value.includes(value)
    // The focused option holds the tab stop; if it can't, the first selected
    // enabled option does, else the first enabled one.
    const focusedStop = props.options.find((option) => option.value === model.focused && option.disabled !== true)
    const selectedStop = props.options.find((option) => option.disabled !== true && isSelected(option.value))
    const stop = (focusedStop ?? selectedStop ?? props.options.find((option) => option.disabled !== true))?.value
    return h.div
      .class("ui-listbox")
      .attr("id", props.id)
      .attr("role", "listbox")
      .attr("aria-label", props.label)
      .attr("aria-multiselectable", multiple ? "true" : undefined)
      .style({ maxHeight: props.maxHeight ?? "240px" })
      .children(
        props.options.map((option) => {
          const selected = isSelected(option.value)
          const descriptionId = option.description === undefined ? undefined : listboxDescriptionId(props.id, option.value)
          return h.div
            .ref(ListboxOptionRef.at(option.value))
            .class("ui-listbox-option", selected && "is-selected", option.disabled === true && "is-disabled")
            .attr("role", "option")
            .attr("aria-label", option.label)
            .attr("aria-selected", selected ? "true" : "false")
            .attr("aria-disabled", option.disabled === true ? "true" : undefined)
            .attr("aria-describedby", descriptionId)
            .attr("tabindex", option.value === stop && option.disabled !== true ? "0" : "-1")
            .on("click", ({ shift }) => ListboxMessage.ClickedOption({ value: option.value, shift }))
            .on(
              "keydown",
              ({ key, shift, ctrl, meta, alt, composing }) =>
                composing || alt || !handledKey(key, multiple, ctrl, meta)
                  ? undefined
                  : ListboxMessage.PressedOptionKey({ key, value: option.value, shift, ctrl, meta }),
              { preventDefault: true }
            )
            .children(
              h.span.class("ui-listbox-check").attr("aria-hidden", "true").children(selected ? "✓" : ""),
              h.span.class("ui-listbox-text").children(
                h.span.class("ui-listbox-label").children(option.label),
                option.description !== undefined &&
                  h.span
                    .class("ui-listbox-description")
                    .attr("id", descriptionId)
                    .children(option.description)
              )
            )
        })
      )
  }
})
