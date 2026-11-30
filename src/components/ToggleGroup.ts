/**
 * ToggleGroup: a row of toggles that share one value, moved with arrow keys.
 *
 * A view helper can't move focus between items, so `ToggleGroup` is an
 * `Html.component` (see "Components that move focus" in AGENTS.md). It
 * follows the toolbar keyboard: one tab stop, arrow keys move focus, and
 * Enter, Space or a click presses the focused toggle.
 *
 * - Controlled: `value` lists the pressed values in props, and a press emits
 *   `Changed({ value })`. The Model is empty.
 * - Single by default: pressing one toggle unpresses the others, and pressing
 *   the pressed one unpresses it. With `multiple`, several may stay pressed.
 * - Focus: the tab stop is the first pressed enabled item, else the first
 *   enabled one. ArrowRight/ArrowLeft (horizontal) or ArrowDown/ArrowUp
 *   (vertical) wrap, Home/End jump, and disabled items are skipped. The
 *   arrows only move focus; they never press.
 * - ARIA: `role="group"` named by `label`, with a native `button` and
 *   `aria-pressed` per item.
 *
 * ```ts
 * ToggleGroup(h, {
 *   props: { id: "formatting", label: "Text formatting", multiple: true, value: formatting, items },
 *   onEmit: { Changed: ({ value }) => Message.ChangedFormatting({ value }) }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const ToggleGroupItem = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean)
})
export type ToggleGroupItem = typeof ToggleGroupItem.Type

export const ToggleGroupProps = Schema.Struct({
  /** The group element's id. Unique on the page. */
  id: Schema.String,
  /** Names the group for screen readers. */
  label: Schema.String,
  items: Schema.Array(ToggleGroupItem),
  /** The pressed items' values, in the items' order. */
  value: Schema.Array(Schema.String),
  /** Several items may be pressed at once. Otherwise one at most. */
  multiple: Schema.optional(Schema.Boolean),
  /** Which arrows move focus: left and right, or up and down. */
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  size: Schema.optional(Schema.Literals(["sm", "md"]))
})
export type ToggleGroupProps = typeof ToggleGroupProps.Type

export const ToggleGroupMessage = UiSchema.TaggedEnum({
  ClickedItem: { value: Schema.String },
  PressedKey: { key: Schema.String, from: Schema.String }
})

export const ToggleGroupEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.Array(Schema.String) }
})

/** The item buttons, one per value: `ToggleGroupItemRef.at(value)`. */
export const ToggleGroupItemRef = Html.ref("ToggleGroup.item", "button")

const silent = () => Component.noop

/** The value after pressing `value`: it flips, and single mode clears the rest. */
const pressed = (
  items: ReadonlyArray<ToggleGroupItem>,
  value: ReadonlyArray<string>,
  pressedValue: string,
  multiple: boolean | undefined
): ReadonlyArray<string> => {
  const next = new Set(value)
  if (next.has(pressedValue)) next.delete(pressedValue)
  else {
    if (multiple !== true) next.clear()
    next.add(pressedValue)
  }
  // The group's value is always in the items' document order.
  return items.filter((item) => next.has(item.value)).map((item) => item.value)
}

/** The enabled item the key moves to from `from`, or undefined for any other key. */
const target = (
  items: ReadonlyArray<ToggleGroupItem>,
  orientation: "horizontal" | "vertical",
  from: string,
  key: string
): string | undefined => {
  const enabled = items.filter((item) => item.disabled !== true)
  if (enabled.length === 0) return undefined
  const index = enabled.findIndex((item) => item.value === from)
  if (index === -1) return undefined
  const forward = orientation === "vertical" ? "ArrowDown" : "ArrowRight"
  const backward = orientation === "vertical" ? "ArrowUp" : "ArrowLeft"
  if (key === forward) return enabled[(index + 1) % enabled.length]!.value
  if (key === backward) return enabled[(index - 1 + enabled.length) % enabled.length]!.value
  if (key === "Home") return enabled[0]!.value
  if (key === "End") return enabled[enabled.length - 1]!.value
  return undefined
}

const isNavKey = (key: string, orientation: "horizontal" | "vertical") =>
  key === "Home" || key === "End" ||
  key === (orientation === "vertical" ? "ArrowDown" : "ArrowRight") ||
  key === (orientation === "vertical" ? "ArrowUp" : "ArrowLeft")

export const ToggleGroup = Html.component({
  name: "ToggleGroup",
  props: ToggleGroupProps,
  model: Schema.Struct({}),
  message: ToggleGroupMessage,
  events: ToggleGroupEvents,
  restore: false
}).make({
  init: () => ({}),
  update: ($, message) =>
    ToggleGroupMessage.match(message, {
      ClickedItem: ({ value }) => {
        const item = $.props.items.find((candidate) => candidate.value === value)
        if (item === undefined || item.disabled === true) return $.model
        return $.emit(ToggleGroupEvents.Changed({
          value: pressed($.props.items, $.props.value, value, $.props.multiple)
        }))
      },
      PressedKey: ({ key, from }) => {
        const next = target($.props.items, $.props.orientation ?? "horizontal", from, key)
        if (next === undefined || next === from) return $.model
        return $.run(HtmlCommand.focus(ToggleGroupItemRef.at(next), silent))
      }
    }),
  view: (h) => {
    const props = h.props
    const orientation = props.orientation ?? "horizontal"
    // The pressed item is the tab stop; if none is, the first enabled one is.
    const enabled = props.items.filter((item) => item.disabled !== true)
    const stop = enabled.find((item) => props.value.includes(item.value))?.value ?? enabled[0]?.value
    return h.div
      .class(
        "ui-toggle-group",
        props.size === "sm" && "is-sm",
        orientation === "vertical" && "is-vertical"
      )
      .attr("id", props.id)
      .attr("role", "group")
      .attr("aria-label", props.label)
      .children(
        props.items.map((item) => {
          const itemPressed = props.value.includes(item.value)
          return h.button
            .ref(ToggleGroupItemRef.at(item.value))
            .class("ui-toggle", "ui-toggle-group-item", itemPressed && "is-pressed")
            .attr("type", "button")
            .attr("aria-pressed", itemPressed ? "true" : "false")
            .attr("tabindex", item.value === stop ? "0" : "-1")
            .disabled(item.disabled === true)
            .on("click", ToggleGroupMessage.ClickedItem({ value: item.value }))
            .on(
              "keydown",
              ({ key, alt, ctrl, meta, shift }) =>
                !alt && !ctrl && !meta && !shift && isNavKey(key, orientation)
                  ? ToggleGroupMessage.PressedKey({ key, from: item.value })
                  : undefined,
              { preventDefault: true }
            )
            .children(item.label)
        })
      )
  }
})
