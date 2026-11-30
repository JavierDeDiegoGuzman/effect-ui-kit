/**
 * TriggerMenu: a textarea that suggests what to insert when you type a trigger
 * character, like `@` for people or `/` for commands.
 *
 * The pattern for an input with a popup list (see "Layers and focus" in
 * AGENTS.md, pattern D), next to Combobox and Autocomplete and built the same
 * way: the list is anchored under the field, focus never leaves it, and the
 * highlight is announced with `aria-activedescendant`.
 *
 * - Controlled: the app owns the whole text (`value`). Every keystroke and
 *   every insertion sends `Changed({ value })`; the app stores it and passes
 *   it back.
 * - A trigger opens when the text just before the caret is a trigger
 *   character at the start of the text or after whitespace, followed by any
 *   run of non-space characters. That run is the query: it narrows the
 *   trigger's options (ignoring case and accents), the first match is
 *   highlighted, and a query with no match closes the list. A trigger inside
 *   a word (`a@b`) or followed by a space doesn't open.
 * - Keys: ArrowDown/ArrowUp move the highlight, wrapping; Enter or Tab
 *   insert the highlighted option; Escape closes the list. With the list
 *   closed, Enter and Tab keep the browser's own behaviour: a new line and
 *   leaving the field.
 * - Choosing inserts `option.insert ?? char + label` followed by one space,
 *   replacing the trigger and the query, and leaves the caret right after
 *   the insertion. Text after the caret stays where it was. The insertion is
 *   a plain edit: Command+Z / Control+Z undoes it with the browser's own
 *   history.
 * - Pointer: a press on an option inserts it and keeps focus in the field.
 * - Layer: the list is a `popover="manual"` anchored under the textarea; the
 *   component opens and closes it, since focus never leaves the field. It is
 *   anchored under the field, not at the caret.
 * - State: the app owns the text. The component owns what the app never
 *   stores: whether the list is open, which trigger and query opened it, where
 *   the trigger starts, and the highlight.
 * - ARIA: a `textarea` with `role="combobox"`, `aria-autocomplete="list"`,
 *   `aria-multiline`, `aria-expanded`, `aria-controls` and
 *   `aria-activedescendant`; a `listbox` of `option`s named by the trigger's
 *   `label`, such as "People".
 *
 * Limits: a trigger is one character. Escape closes the list but keeps the
 * match, so the next keystroke re-reads the text and can open it again; there
 * is no "dismissed" state. Home, End and the left and right arrows aren't
 * tracked while the list is open.
 *
 * ```ts
 * TriggerMenu(h, {
 *   key: "comment",
 *   props: {
 *     id: "comment",
 *     label: "Comment",
 *     value: model.comment,
 *     triggers: [
 *       { char: "@", label: "People", options: people },
 *       { char: "/", label: "Commands", options: commands }
 *     ]
 *   },
 *   onEmit: { Changed: ({ value }) => Message.UpdatedComment({ value }) }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"
import { normalizeText } from "./Combobox.ts"

export const TriggerMenuOption = Schema.Struct({
  /** Identifies the option and is what `PressedOption` carries. */
  value: Schema.String,
  /** Shown in the list and matched against the query. */
  label: Schema.String,
  /** What replaces the trigger and query, before the trailing space. Defaults to `char + label`. */
  insert: Schema.optional(Schema.String)
})
export type TriggerMenuOption = typeof TriggerMenuOption.Type

export const TriggerMenuTrigger = Schema.Struct({
  /** The single character that opens this list, such as "@" or "/". */
  char: Schema.String,
  /** Names the list for screen readers, such as "People". */
  label: Schema.String,
  options: Schema.Array(TriggerMenuOption)
})
export type TriggerMenuTrigger = typeof TriggerMenuTrigger.Type

export const TriggerMenuProps = Schema.Struct({
  /** The textarea's id; the list and option ids derive from it. Unique on the page. */
  id: Schema.String,
  label: Schema.String,
  /** The whole text. The app owns it and must store every `Changed`. */
  value: Schema.String,
  triggers: Schema.Array(TriggerMenuTrigger),
  placeholder: Schema.optional(Schema.String),
  /** The textarea's visible height in lines. Defaults to 3. */
  rows: Schema.optional(Schema.Number)
})
export type TriggerMenuProps = typeof TriggerMenuProps.Type

export const TriggerMenuMessage = UiSchema.TaggedEnum({
  /** The textarea holds new text, and where the caret is after the edit. */
  TypedText: { value: Schema.String, caret: Schema.Number },
  PressedKey: { key: Schema.String },
  PressedOption: { value: Schema.String },
  HoveredOption: { value: Schema.String },
  BlurredInput: {}
})

export const TriggerMenuEvents = UiSchema.TaggedEnum({
  /** The text changed: a keystroke, or an insertion. */
  Changed: { value: Schema.String }
})

export const TriggerMenuModel = Schema.Struct({
  open: Schema.Boolean,
  /** The trigger being typed, or null. */
  trigger: Schema.NullOr(Schema.String),
  /** Where the trigger character sits in the text. */
  start: Schema.Number,
  /** The text after the trigger character, up to the caret. */
  query: Schema.String,
  /** The highlighted option's value, or null. */
  active: Schema.NullOr(Schema.String)
})
export type TriggerMenuModel = typeof TriggerMenuModel.Type

/** The field itself: the insertion puts the caret back in it. */
export const TriggerMenuTextarea = Html.ref("TriggerMenu.textarea", "textarea")

const silent = () => Component.noop

export const triggerMenuListId = (id: string) => `${id}-list`
export const triggerMenuOptionId = (id: string, index: number) => `${id}-option-${index}`

const triggerOf = (props: TriggerMenuProps, char: string) => props.triggers.find((t) => t.char === char)

/** The options of `trigger` that the query matches, in the order the app gave them. */
const shownOptions = (trigger: TriggerMenuTrigger, query: string): ReadonlyArray<TriggerMenuOption> => {
  const needle = normalizeText(query)
  return needle === ""
    ? trigger.options
    : trigger.options.filter((option) => normalizeText(option.label).includes(needle))
}

/** The option one step from `from`, wrapping; the first or last when `from` isn't shown. */
const step = (options: ReadonlyArray<TriggerMenuOption>, from: string | null, direction: 1 | -1): string | null => {
  if (options.length === 0) return null
  const index = options.findIndex((option) => option.value === from)
  if (index < 0) return direction === 1 ? options[0]!.value : options[options.length - 1]!.value
  return options[(index + direction + options.length) % options.length]!.value
}

export interface TriggerMenuMatch {
  /** The trigger character. */
  readonly char: string
  /** Where it sits in the text. */
  readonly start: number
  /** The text typed after it, up to the caret. */
  readonly query: string
}

/**
 * The trigger match the text and caret hold, or null: the run of non-space
 * characters that ends at the caret, when its first character is one of
 * `triggers`'s. Its start is the start of the text or follows whitespace.
 */
export const triggerMenuMatch = (props: TriggerMenuProps, value: string, caret: number): TriggerMenuMatch | null => {
  const before = value.slice(0, Math.min(Math.max(caret, 0), value.length))
  let index = before.length - 1
  while (index >= 0 && !/\s/.test(before[index]!)) index--
  const start = index + 1
  const token = before.slice(start)
  const char = token.slice(0, 1)
  if (char === "" || triggerOf(props, char) === undefined) return null
  return { char, start, query: token.slice(char.length) }
}

export const TriggerMenu = Html.component({
  name: "TriggerMenu",
  props: TriggerMenuProps,
  model: TriggerMenuModel,
  message: TriggerMenuMessage,
  events: TriggerMenuEvents,
  restore: false
}).make({
  init: () => ({ open: false, trigger: null, start: 0, query: "", active: null }),
  update: ($, message) => {
    const props = $.props
    // What the keys act on: the match the last edit left.
    const trigger = $.model.trigger === null ? undefined : triggerOf(props, $.model.trigger)
    const shown = trigger === undefined ? [] : shownOptions(trigger, $.model.query)
    const active = $.model.active !== null && shown.some((option) => option.value === $.model.active) ? $.model.active : null
    /**
     * Replaces the trigger and query with what the option inserts plus a
     * space, sends the whole new text and puts the caret right after it.
     */
    const pick = (value: string) => {
      const option = trigger?.options.find((option) => option.value === value)
      if (trigger === undefined || option === undefined) return $.model
      const inserted = `${option.insert ?? `${trigger.char}${option.label}`} `
      const end = $.model.start + trigger.char.length + $.model.query.length
      const next = `${props.value.slice(0, $.model.start)}${inserted}${props.value.slice(end)}`
      return $.evolve({ open: false, trigger: null, start: 0, query: "", active: null })
        .emit(TriggerMenuEvents.Changed({ value: next }))
        .run(HtmlCommand.select(TriggerMenuTextarea, silent, { start: $.model.start + inserted.length }))
    }
    return TriggerMenuMessage.match(message, {
      TypedText: ({ value, caret }) => {
        const match = triggerMenuMatch(props, value, caret)
        const matched = match === null ? undefined : triggerOf(props, match.char)
        const options = matched === undefined || match === null ? [] : shownOptions(matched, match.query)
        const next: TriggerMenuModel = match === null || matched === undefined
          ? { open: false, trigger: null, start: 0, query: "", active: null }
          : {
            open: options.length > 0,
            trigger: match.char,
            start: match.start,
            query: match.query,
            active: options[0]?.value ?? null
          }
        return $.evolve(next).emit(TriggerMenuEvents.Changed({ value }))
      },
      PressedKey: ({ key }) => {
        switch (key) {
          case "ArrowDown":
          case "ArrowUp":
            return !$.model.open || shown.length === 0
              ? $.model
              : $.evolve({ active: step(shown, active, key === "ArrowDown" ? 1 : -1) })
          case "Enter":
          case "Tab":
            return $.model.open && active !== null ? pick(active) : $.model
          case "Escape":
            // Closes the list only; the text stays as the app has it.
            return $.model.open ? $.evolve({ open: false, active: null }) : $.model
          default:
            return $.model
        }
      },
      PressedOption: ({ value }) => pick(value),
      HoveredOption: ({ value }) =>
        value === $.model.active || !shown.some((option) => option.value === value) ? $.model : $.evolve({ active: value }),
      // Leaving the field closes the list; the text stays.
      BlurredInput: () => $.model.open ? $.evolve({ open: false, active: null }) : $.model
    })
  },
  view: (h, model) => {
    const props = h.props
    const trigger = model.trigger === null ? undefined : triggerOf(props, model.trigger)
    const shown = trigger === undefined ? [] : shownOptions(trigger, model.query)
    const open = model.open && shown.length > 0
    const active = open && model.active !== null && shown.some((option) => option.value === model.active) ? model.active : null
    const activeIndex = active === null ? -1 : shown.findIndex((option) => option.value === active)
    return h.div.class("ui-triggermenu").children(
      h.label.class("ui-triggermenu-label").attr("for", props.id).children(props.label),
      h.div.class("ui-triggermenu-control").style({ "--ui-anchor": `--${props.id}` }).children(
        h.textarea
          .ref(TriggerMenuTextarea)
          .class("ui-triggermenu-input")
          .attr("id", props.id)
          .attr("role", "combobox")
          .attr("aria-autocomplete", "list")
          .attr("aria-multiline", "true")
          .attr("aria-expanded", open ? "true" : "false")
          .attr("aria-controls", triggerMenuListId(props.id))
          .attr("aria-activedescendant", activeIndex < 0 ? undefined : triggerMenuOptionId(props.id, activeIndex))
          .attr("placeholder", props.placeholder)
          .attr("rows", `${props.rows ?? 3}`)
          .value(props.value)
          .on(
            "input",
            ({ value, selectionStart, composing }) =>
              composing
                ? undefined
                : TriggerMenuMessage.TypedText({ value, caret: selectionStart ?? value.length })
          )
          .on(
            "keydown",
            ({ key, shift, alt, ctrl, meta, composing }) => {
              if (composing || ctrl || meta) return undefined
              // Shift+Enter is a new line, and Shift+Tab moves focus back.
              if (shift && (key === "Enter" || key === "Tab")) return undefined
              const handled = key === "Escape"
                ? open
                : key === "Enter" || key === "Tab"
                ? open && active !== null
                : key === "ArrowDown" || key === "ArrowUp"
                ? open && !alt
                : false
              return handled ? TriggerMenuMessage.PressedKey({ key }) : undefined
            },
            { preventDefault: true }
          )
          .on("blur", TriggerMenuMessage.BlurredInput()),
        h.div
          .class("ui-triggermenu-list")
          .attr("id", triggerMenuListId(props.id))
          .attr("role", "listbox")
          .attr("aria-label", trigger?.label ?? props.label)
          .popover("manual", open)
          .children(
            shown.map((option, index) =>
              h.div
                .class("ui-triggermenu-option", index === activeIndex && "is-active")
                .attr("id", triggerMenuOptionId(props.id, index))
                .attr("role", "option")
                .attr("aria-selected", index === activeIndex ? "true" : "false")
                // Keep focus in the field on a press.
                .on("pointerdown", () => undefined, { preventDefault: "always" })
                .on("click", TriggerMenuMessage.PressedOption({ value: option.value }))
                .on("pointermove", TriggerMenuMessage.HoveredOption({ value: option.value }))
                .children(option.label)
            )
          )
      )
    )
  }
})
