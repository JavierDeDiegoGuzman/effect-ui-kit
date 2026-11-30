/**
 * Toolbar: a row (or a column) of buttons, toggles and separators with one tab stop.
 *
 * A view helper can't move focus between items, so `Toolbar` is an
 * `Html.component` (see "Layers and focus" in AGENTS.md), the same roving
 * focus as ToggleGroup with mixed items.
 *
 * - Controlled: `pressed` comes in each toggle's props, and a press emits
 *   `Toggled({ value, pressed })`; a button emits `Pressed({ value })`. The
 *   parent owns every value. The Model only holds `focused`, the item holding
 *   the tab stop, which no app stores.
 * - Focus: one tab stop. Tab enters on the item focused last, else the first
 *   enabled one. ArrowRight/ArrowLeft (horizontal) or ArrowDown/ArrowUp
 *   (vertical) wrap, Home/End jump, and disabled items are reachable, since
 *   they are not skipped. Separators are never focused. The arrows only move
 *   focus; they never press.
 * - Disabled: items use `aria-disabled` instead of the `disabled` attribute,
 *   so they keep their place in the focus order, say they are disabled and
 *   ignore presses. A disabled toolbar keeps its one tab stop.
 * - ARIA: `role="toolbar"` named by `label`, with an orientation; native
 *   `button`s with `aria-pressed` on toggles and `aria-label` when icon-only;
 *   `role="separator"` running across the toolbar.
 *
 * ```ts
 * Toolbar(h, {
 *   props: { id: "formatting", label: "Text formatting", items, orientation: "horizontal" },
 *   onEmit: {
 *     Pressed: ({ value }) => Message.PressedToolbarItem({ value }),
 *     Toggled: ({ value, pressed }) => Message.ToggledToolbarItem({ value, pressed })
 *   }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

/** The built-in icons, drawn as inline SVG. */
export const ToolbarIcon = Schema.Literals([
  "bold",
  "italic",
  "underline",
  "link",
  "undo",
  "redo",
  "align-left",
  "align-center",
  "align-right"
])
export type ToolbarIcon = typeof ToolbarIcon.Type

/** The path of each icon, on a 16×16 box, drawn with a 1.5px stroke. */
const iconPaths: Readonly<Record<ToolbarIcon, string>> = {
  "bold": "M5 2.5h4a2.75 2.75 0 0 1 0 5.5H5zM5 8h4.75a2.75 2.75 0 0 1 0 5.5H5z",
  "italic": "M9.5 2.5h4M2.5 13.5h4M10 2.5 6 13.5",
  "underline": "M4 2.5v5a4 4 0 0 0 8 0v-5M3 13.5h10",
  "link": "M6.5 9.5a3 3 0 0 0 4.24 0l2-2a3 3 0 0 0-4.24-4.24l-1 1M9.5 6.5a3 3 0 0 0-4.24 0l-2 2a3 3 0 0 0 4.24 4.24l1-1",
  "undo": "M3 7h7a3.5 3.5 0 0 1 0 7H6M3 7l3-3M3 7l3 3",
  "redo": "M13 7H6a3.5 3.5 0 0 0 0 7h4M13 7 10 4M13 7l-3 3",
  "align-left": "M2 3h12M2 6.5h8M2 10h12M2 13.5h8",
  "align-center": "M2 3h12M4 6.5h8M2 10h12M4 13.5h8",
  "align-right": "M2 3h12M6 6.5h8M2 10h12M6 13.5h8"
}

const ToolbarButtonItem = Schema.TaggedStruct("Button", {
  value: Schema.String,
  label: Schema.String,
  icon: Schema.optional(ToolbarIcon),
  /** Shows only the icon; `label` still names the button. */
  iconOnly: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean)
})

const ToolbarToggleItem = Schema.TaggedStruct("Toggle", {
  value: Schema.String,
  label: Schema.String,
  icon: Schema.optional(ToolbarIcon),
  /** Shows only the icon; `label` still names the toggle. */
  iconOnly: Schema.optional(Schema.Boolean),
  pressed: Schema.Boolean,
  disabled: Schema.optional(Schema.Boolean)
})

const ToolbarSeparatorItem = Schema.TaggedStruct("Separator", {
  /** A stable id for the line. Unique in the toolbar. */
  key: Schema.String
})

export const ToolbarItem = Schema.Union([ToolbarButtonItem, ToolbarToggleItem, ToolbarSeparatorItem])
export type ToolbarItem = typeof ToolbarItem.Type
type ToolbarControl = Exclude<ToolbarItem, { readonly _tag: "Separator" }>

const isControl = (item: ToolbarItem): item is ToolbarControl => item._tag !== "Separator"

export const ToolbarProps = Schema.Struct({
  /** The toolbar element's id. Unique on the page. */
  id: Schema.String,
  /** Names the toolbar for screen readers. */
  label: Schema.String,
  /** Which arrows move focus: left and right, or up and down. */
  orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
  items: Schema.Array(ToolbarItem),
  /** Disables every item; the toolbar keeps its one tab stop. */
  disabled: Schema.optional(Schema.Boolean)
})
export type ToolbarProps = typeof ToolbarProps.Type

export const ToolbarMessage = UiSchema.TaggedEnum({
  ClickedItem: { value: Schema.String },
  FocusedItem: { value: Schema.String },
  PressedKey: { key: Schema.String, from: Schema.String }
})

export const ToolbarEvents = UiSchema.TaggedEnum({
  Pressed: { value: Schema.String },
  Toggled: { value: Schema.String, pressed: Schema.Boolean }
})

/** The item buttons, one per control: `ToolbarItemRef.at(value)`. */
export const ToolbarItemRef = Html.ref("Toolbar.item", "button")

const silent = () => Component.noop

/** The control the key moves to from `from`, or undefined for any other key. */
const target = (
  items: ReadonlyArray<ToolbarItem>,
  orientation: "horizontal" | "vertical",
  from: string,
  key: string
): string | undefined => {
  // Separators are not focusable; everything else is, disabled or not.
  const controls = items.filter(isControl)
  if (controls.length === 0) return undefined
  const index = controls.findIndex((item) => item.value === from)
  if (index === -1) return undefined
  const forward = orientation === "vertical" ? "ArrowDown" : "ArrowRight"
  const backward = orientation === "vertical" ? "ArrowUp" : "ArrowLeft"
  if (key === forward) return controls[(index + 1) % controls.length]!.value
  if (key === backward) return controls[(index - 1 + controls.length) % controls.length]!.value
  if (key === "Home") return controls[0]!.value
  if (key === "End") return controls[controls.length - 1]!.value
  return undefined
}

const isNavKey = (key: string, orientation: "horizontal" | "vertical") =>
  key === "Home" || key === "End" ||
  key === (orientation === "vertical" ? "ArrowDown" : "ArrowRight") ||
  key === (orientation === "vertical" ? "ArrowUp" : "ArrowLeft")

const toolbarIcon = <Msg>(h: Html.H<Msg>, icon: ToolbarIcon) =>
  h.svg
    .class("ui-toolbar-icon")
    .attr("viewBox", "0 0 16 16")
    .attr("aria-hidden", "true")
    .attr("fill", "none")
    .attr("stroke", "currentColor")
    .attr("stroke-width", "1.5")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .children(h.path.attr("d", iconPaths[icon]))

export const Toolbar = Html.component({
  name: "Toolbar",
  props: ToolbarProps,
  model: Schema.Struct({ focused: Schema.NullOr(Schema.String) }),
  message: ToolbarMessage,
  events: ToolbarEvents,
  restore: false
}).make({
  init: () => ({ focused: null }),
  update: ($, message) =>
    ToolbarMessage.match(message, {
      ClickedItem: ({ value }) => {
        const item = $.props.items.find(
          (candidate): candidate is ToolbarControl => isControl(candidate) && candidate.value === value
        )
        if (item === undefined || item.disabled === true || $.props.disabled === true) return $.model
        return item._tag === "Toggle"
          ? $.emit(ToolbarEvents.Toggled({ value, pressed: !item.pressed }))
          : $.emit(ToolbarEvents.Pressed({ value }))
      },
      FocusedItem: ({ value }) => value === $.model.focused ? $.model : $.evolve({ focused: value }),
      PressedKey: ({ key, from }) => {
        const next = target($.props.items, $.props.orientation ?? "horizontal", from, key)
        if (next === undefined || next === from) return $.model
        return $.evolve({ focused: next }).run(HtmlCommand.focus(ToolbarItemRef.at(next), silent))
      }
    }),
  view: (h, model) => {
    const props = h.props
    const orientation = props.orientation ?? "horizontal"
    const controls = props.items.filter(isControl)
    // The tab stop is the item focused last; otherwise the first enabled one,
    // or the first one when the whole toolbar is disabled.
    const stop = controls.find((item) => item.value === model.focused)?.value ??
      controls.find((item) => item.disabled !== true && props.disabled !== true)?.value ??
      controls[0]?.value
    return h.div
      .class(
        "ui-toolbar",
        orientation === "vertical" && "is-vertical",
        props.disabled === true && "is-disabled"
      )
      .attr("id", props.id)
      .attr("role", "toolbar")
      .attr("aria-label", props.label)
      .attr("aria-orientation", orientation)
      .children(
        props.items.map((item) => {
          if (item._tag === "Separator") {
            return h.div
              .class("ui-toolbar-separator")
              .attr("id", `${props.id}-${item.key}`)
              .attr("role", "separator")
              .attr("aria-orientation", orientation === "vertical" ? "horizontal" : "vertical")
          }
          const disabled = props.disabled === true || item.disabled === true
          const pressed = item._tag === "Toggle" ? item.pressed : undefined
          return h.button
            .ref(ToolbarItemRef.at(item.value))
            .class(
              "ui-toolbar-item",
              item._tag === "Toggle" ? "ui-toolbar-toggle" : "ui-toolbar-button",
              item.iconOnly === true && "is-icon",
              pressed === true && "is-pressed",
              disabled && "is-disabled"
            )
            .attr("type", "button")
            .attr("aria-label", item.iconOnly === true ? item.label : undefined)
            .attr("aria-pressed", pressed === undefined ? undefined : pressed ? "true" : "false")
            .attr("aria-disabled", disabled ? "true" : undefined)
            .attr("tabindex", item.value === stop ? "0" : "-1")
            // A disabled item still takes focus, but a press sends nothing.
            .on("click", () => disabled ? undefined : ToolbarMessage.ClickedItem({ value: item.value }))
            .on("focus", ToolbarMessage.FocusedItem({ value: item.value }))
            .on(
              "keydown",
              ({ key, alt, ctrl, meta, shift }) =>
                !alt && !ctrl && !meta && !shift && isNavKey(key, orientation)
                  ? ToolbarMessage.PressedKey({ key, from: item.value })
                  : undefined,
              { preventDefault: true }
            )
            .children(
              item.icon !== undefined && toolbarIcon(h, item.icon),
              item.iconOnly !== true && item.label
            )
        })
      )
  }
})