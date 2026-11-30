/**
 * Menu: a button that opens a list of actions ("More", "⋯").
 *
 * The pattern for a popup with roving focus (see "Layers and focus" in
 * AGENTS.md): Select, Combobox, Menubar and Navigation Menu build on it.
 *
 * - Layer: the list is a `popover="auto"` anchored to the trigger with CSS
 *   anchor positioning, like Popover. The trigger has `popovertarget`, so a
 *   click opens and closes it, and Escape or a click outside closes it.
 * - Focus: a component, because focus moves. Opening focuses the first
 *   item (the last with ArrowUp). ArrowUp/ArrowDown wrap, Home/End jump, a
 *   letter moves to the next item that starts with it. Disabled items can
 *   be focused but do nothing. Enter, Space or a click runs an item, closes
 *   the menu and returns focus to the trigger; Escape does the same without
 *   running anything; Tab closes it and moves on.
 * - State: the menu owns `open` and the focused item, since no app stores
 *   them. Running an item emits `Picked({ value })`; a checkbox item emits
 *   `Picked` too and stays open, and the app owns its `checked`.
 * - ARIA: `aria-haspopup="menu"` and `aria-expanded` on the trigger, `menu`
 *   named by the trigger, `menuitem` / `menuitemcheckbox`, `separator`.
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const MenuItem = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean),
  /** Red text, for an action that destroys something. */
  danger: Schema.optional(Schema.Boolean),
  /** Makes it a `menuitemcheckbox`: picking it keeps the menu open. */
  checked: Schema.optional(Schema.Boolean),
  /** A key hint drawn at the right, such as "⌘D". Also set as `aria-keyshortcuts` when `keyshortcuts` is given. */
  shortcut: Schema.optional(Schema.String),
  keyshortcuts: Schema.optional(Schema.String),
  /** Draws a separator above this item. */
  separatorBefore: Schema.optional(Schema.Boolean)
})
export type MenuItem = typeof MenuItem.Type

export const MenuProps = Schema.Struct({
  /** The list's id and anchor name. Unique on the page. */
  id: Schema.String,
  /** The trigger's text; it also names the menu. */
  label: Schema.String,
  /** Hide the trigger's text and show "⋯"; `label` still names it. */
  iconOnly: Schema.optional(Schema.Boolean),
  triggerVariant: Schema.optional(Schema.Literals(["primary", "secondary", "ghost"])),
  placement: Schema.optional(Schema.Literals(["bottom-start", "bottom-end", "top-start", "top-end"])),
  items: Schema.Array(MenuItem),
  disabled: Schema.optional(Schema.Boolean)
})
export type MenuProps = typeof MenuProps.Type

export const MenuMessage = UiSchema.TaggedEnum({
  ToggledList: { open: Schema.Boolean },
  PressedTriggerKey: { key: Schema.String },
  PressedItemKey: { key: Schema.String, value: Schema.String },
  ClickedItem: { value: Schema.String },
  HoveredItem: { value: Schema.String },
  MovedFocusOut: {}
})

export const MenuEvents = UiSchema.TaggedEnum({
  Picked: { value: Schema.String }
})

/** The trigger and the items, for focus: `MenuItemRef.at(value)`. */
export const MenuTrigger = Html.ref("Menu.trigger", "button")
export const MenuItemRef = Html.ref("Menu.item", "button")

const silent = () => Component.noop

const step = (items: ReadonlyArray<MenuItem>, from: string | null, direction: 1 | -1): string | null => {
  if (items.length === 0) return null
  const index = items.findIndex((i) => i.value === from)
  if (index < 0) return direction === 1 ? items[0]!.value : items[items.length - 1]!.value
  return items[(index + direction + items.length) % items.length]!.value
}

const typeahead = (items: ReadonlyArray<MenuItem>, from: string | null, key: string): string | null => {
  const start = items.findIndex((i) => i.value === from)
  for (let n = 1; n <= items.length; n++) {
    const item = items[(start + n + items.length) % items.length]!
    if (item.label.toLowerCase().startsWith(key.toLowerCase())) return item.value
  }
  return null
}

const triggerKeys = ["ArrowDown", "ArrowUp", "Enter", " "]
const itemKeys = ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"]
const isLetter = (key: string) => key.length === 1 && key !== " "

export const Menu = Html.component({
  name: "Menu",
  props: MenuProps,
  model: Schema.Struct({ open: Schema.Boolean, active: Schema.NullOr(Schema.String) }),
  message: MenuMessage,
  events: MenuEvents,
  restore: false
}).make({
  init: () => ({ open: false, active: null }),
  update: ($, message) => {
    const items = $.props.items
    const focusItem = (value: string | null) =>
      value === null ? $.evolve({ open: true, active: null }) : $.evolve({ open: true, active: value }).run(HtmlCommand.focus(MenuItemRef.at(value), silent))
    const close = () => $.evolve({ open: false, active: null }).run(HtmlCommand.focus(MenuTrigger, silent))
    const pick = (value: string) => {
      const item = items.find((i) => i.value === value)
      if (item === undefined || item.disabled === true) return $.model
      if (item.checked !== undefined) return $.emit(MenuEvents.Picked({ value }))
      return close().emit(MenuEvents.Picked({ value }))
    }
    return MenuMessage.match(message, {
      // The browser opened or closed the list (click on the trigger, Escape, click outside, Tab away).
      ToggledList: ({ open }) =>
        open === $.model.open ? $.model : open ? focusItem($.model.active ?? step(items, null, 1)) : $.evolve({ open: false, active: null }),
      PressedTriggerKey: ({ key }) => focusItem(step(items, null, key === "ArrowUp" ? -1 : 1)),
      PressedItemKey: ({ key, value }) => {
        switch (key) {
          case "ArrowDown":
            return focusItem(step(items, value, 1))
          case "ArrowUp":
            return focusItem(step(items, value, -1))
          case "Home":
            return focusItem(step(items, null, 1))
          case "End":
            return focusItem(step(items, null, -1))
          case "Escape":
            return close()
          case "Enter":
          case " ":
            return pick(value)
          default:
            return isLetter(key) ? focusItem(typeahead(items, value, key) ?? value) : $.model
        }
      },
      ClickedItem: ({ value }) => pick(value),
      HoveredItem: ({ value }) => value === $.model.active ? $.model : focusItem(value),
      // Tab, or a click on something focusable outside: close without moving focus.
      MovedFocusOut: () => $.model.open ? $.evolve({ open: false, active: null }) : $.model
    })
  },
  view: (h, model) => {
    const props = h.props
    return h.span.class("ui-menu-root").style({ "--ui-anchor": `--${props.id}` }).children(
      h.button
        .ref(MenuTrigger)
        .class("ui-button", `ui-button-${props.triggerVariant ?? "secondary"}`, "ui-menu-trigger", props.iconOnly === true && "is-icon")
        .attr("type", "button")
        .attr("popovertarget", props.id)
        .attr("aria-haspopup", "menu")
        .attr("aria-label", props.iconOnly === true ? props.label : undefined)
        .disabled(props.disabled === true)
        .on("keydown", ({ key }) => triggerKeys.includes(key) ? MenuMessage.PressedTriggerKey({ key }) : undefined, {
          preventDefault: true
        })
        .children(props.iconOnly === true ? h.span.attr("aria-hidden", "true").children("⋯") : props.label),
      h.div
        .class("ui-menu", `ui-menu-${props.placement ?? "bottom-start"}`)
        .attr("id", props.id)
        .attr("role", "menu")
        .attr("aria-label", props.label)
        .popover("auto", model.open)
        .on("toggle", ({ open }) => MenuMessage.ToggledList({ open }))
        .on("focusout", ({ within }) => within ? undefined : MenuMessage.MovedFocusOut())
        .children(
          props.items.flatMap((item) => [
            item.separatorBefore === true && h.div.class("ui-menu-separator").attr("role", "separator"),
            h.button
              .ref(MenuItemRef.at(item.value))
              .class("ui-menu-item", item.danger === true && "is-danger", item.value === model.active && "is-active")
              .attr("type", "button")
              .attr("role", item.checked === undefined ? "menuitem" : "menuitemcheckbox")
              .attr("aria-checked", item.checked === undefined ? undefined : item.checked ? "true" : "false")
              .attr("aria-disabled", item.disabled === true ? "true" : undefined)
              .attr("aria-keyshortcuts", item.keyshortcuts)
              .attr("tabindex", "-1")
              .on("click", MenuMessage.ClickedItem({ value: item.value }))
              .on("pointermove", MenuMessage.HoveredItem({ value: item.value }))
              .on(
                "keydown",
                ({ key, composing }) =>
                  !composing && (itemKeys.includes(key) || isLetter(key)) ? MenuMessage.PressedItemKey({ key, value: item.value }) : undefined,
                { preventDefault: true }
              )
              .children(
                item.checked !== undefined && h.span.class("ui-menu-check").attr("aria-hidden", "true").children(item.checked ? "✓" : ""),
                h.span.class("ui-menu-label").children(item.label),
                item.shortcut !== undefined && h.span.class("ui-menu-shortcut").attr("aria-hidden", "true").children(item.shortcut)
              )
          ])
        )
    )
  }
})
