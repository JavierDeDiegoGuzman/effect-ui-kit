/**
 * Menubar: a bar of menus with one tab stop, like an app's File / Edit / View.
 *
 * It is the pattern for a popup with roving focus (see "Layers and focus" in
 * AGENTS.md) applied to several menus at once: Menu's trigger and list repeated
 * inside a `menubar`.
 *
 * - One tab stop: `focusedMenu` picks the trigger with `tabindex="0"`; the rest
 *   are `-1`. ArrowLeft/ArrowRight (and Home/End, and a letter) move it, and
 *   Tab leaves the bar. Tab comes back to the trigger used last.
 * - Each list is a `popover="auto"` anchored under its own trigger with CSS
 *   anchor positioning, like Menu. Only one is open, and `open` in the Model
 *   says which. Clicking a trigger opens or closes it; hover another while one
 *   is open switches. The browser's light dismiss (Escape, a click outside)
 *   comes back as `toggle` and the Model follows.
 * - Focus: opening moves focus to the first (or, with ArrowUp, the last)
 *   enabled item. Arrows and letters move between items, wrapping. ArrowRight
 *   and ArrowLeft inside a list close it and open the next or previous menu at
 *   its first item. Escape closes and focuses the trigger.
 * - State: the bar owns `open`, `active` and `focusedMenu`, since no app stores
 *   them. `openedByHover` keeps a click on a trigger that pointing opened from
 *   closing it, as the WAI-ARIA menubar asks. Picking an action emits
 *   `Picked({ menu, value })`, closes and focuses the trigger; a checkbox item
 *   emits and stays open, and the app owns its `checked`.
 * - ARIA: `menubar` named by `label`, each trigger `menuitem` with
 *   `aria-haspopup` and `aria-expanded`, each list a `menu` named by its
 *   trigger, and Menu's `menuitem` / `menuitemcheckbox` and `separator`.
 *
 * ```ts
 * Menubar(h, {
 *   key: "app",
 *   props: { id: "app", label: "Application", menus: [{ value: "file", label: "File", items }] },
 *   onEmit: { Picked: ({ menu, value }) => Message.PickedMenuAction({ menu, value }) }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"
import { MenuItem } from "./Menu.ts"

export const MenubarMenu = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  items: Schema.Array(MenuItem)
})
export type MenubarMenu = typeof MenubarMenu.Type

export const MenubarProps = Schema.Struct({
  /** Prefix for the lists' ids and anchor names. Unique on the page. */
  id: Schema.String,
  /** Names the bar for screen readers. */
  label: Schema.String,
  menus: Schema.Array(MenubarMenu)
})
export type MenubarProps = typeof MenubarProps.Type

export const MenubarMessage = UiSchema.TaggedEnum({
  ToggledList: { menu: Schema.String, open: Schema.Boolean },
  ClickedTrigger: { menu: Schema.String },
  PressedTriggerKey: { menu: Schema.String, key: Schema.String },
  PressedItemKey: { menu: Schema.String, key: Schema.String, value: Schema.String },
  ClickedItem: { menu: Schema.String, value: Schema.String },
  HoveredItem: { menu: Schema.String, value: Schema.String },
  HoveredTrigger: { menu: Schema.String },
  MovedFocusOut: {}
})

export const MenubarEvents = UiSchema.TaggedEnum({
  Picked: { menu: Schema.String, value: Schema.String }
})

/** The triggers, one per menu: `MenubarTriggerRef.at(menu)`. */
export const MenubarTriggerRef = Html.ref("Menubar.trigger", "button")
/** The items: `MenubarItemRef.at(`${menu}/${value}`)`. */
export const MenubarItemRef = Html.ref("Menubar.item", "button")

const silent = () => Component.noop

const itemsOf = (menus: ReadonlyArray<MenubarMenu>, menu: string): ReadonlyArray<MenuItem> =>
  menus.find((m) => m.value === menu)?.items ?? []

/** The previous or next menu, wrapping; the first or last when there is no current one. */
const stepMenu = (menus: ReadonlyArray<MenubarMenu>, from: string | null, direction: 1 | -1): string | null => {
  if (menus.length === 0) return null
  const index = menus.findIndex((m) => m.value === from)
  if (index < 0) return direction === 1 ? menus[0]!.value : menus[menus.length - 1]!.value
  return menus[(index + direction + menus.length) % menus.length]!.value
}

const typeaheadMenu = (menus: ReadonlyArray<MenubarMenu>, from: string | null, key: string): string | null => {
  const start = menus.findIndex((m) => m.value === from)
  for (let n = 1; n <= menus.length; n++) {
    const menu = menus[(start + n + menus.length) % menus.length]!
    if (menu.label.toLowerCase().startsWith(key.toLowerCase())) return menu.value
  }
  return null
}

/** The first (or last) item that can be picked; a disabled first item doesn't block opening. */
const openAtItem = (items: ReadonlyArray<MenuItem>, direction: 1 | -1): string | null => {
  const ordered = direction === 1 ? items : [...items].reverse()
  return (ordered.find((i) => i.disabled !== true) ?? ordered[0])?.value ?? null
}

const stepItem = (items: ReadonlyArray<MenuItem>, from: string | null, direction: 1 | -1): string | null => {
  if (items.length === 0) return null
  const index = items.findIndex((i) => i.value === from)
  if (index < 0) return direction === 1 ? items[0]!.value : items[items.length - 1]!.value
  return items[(index + direction + items.length) % items.length]!.value
}

const typeaheadItem = (items: ReadonlyArray<MenuItem>, from: string | null, key: string): string | null => {
  const start = items.findIndex((i) => i.value === from)
  for (let n = 1; n <= items.length; n++) {
    const item = items[(start + n + items.length) % items.length]!
    if (item.label.toLowerCase().startsWith(key.toLowerCase())) return item.value
  }
  return null
}

const triggerKeys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"]
const itemKeys = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " ", "Escape"]
const isLetter = (key: string) => key.length === 1 && key !== " "

export const Menubar = Html.component({
  name: "Menubar",
  props: MenubarProps,
  model: Schema.Struct({
    /** The open menu's value, or null. */
    open: Schema.NullOr(Schema.String),
    /** The focused item's value in the open menu, or null. */
    active: Schema.NullOr(Schema.String),
    /** The trigger that holds the bar's tab stop. */
    focusedMenu: Schema.NullOr(Schema.String),
    /** The open menu was opened by pointing at its trigger, so a press keeps it open. */
    openedByHover: Schema.Boolean
  }),
  message: MenubarMessage,
  events: MenubarEvents,
  restore: false
}).make({
  init: () => ({ open: null, active: null, focusedMenu: null, openedByHover: false }),
  update: ($, message) => {
    const menus = $.props.menus
    const focusItem = (menu: string, value: string | null) =>
      value === null
        ? $.evolve({ open: menu, active: null, focusedMenu: menu, openedByHover: false })
        : $.evolve({ open: menu, active: value, focusedMenu: menu, openedByHover: false })
          .run(HtmlCommand.focus(MenubarItemRef.at(`${menu}/${value}`), silent))
    const openMenu = (menu: string, direction: 1 | -1) => focusItem(menu, openAtItem(itemsOf(menus, menu), direction))
    const focusTrigger = (menu: string) =>
      $.evolve({ open: null, active: null, focusedMenu: menu, openedByHover: false })
        .run(HtmlCommand.focus(MenubarTriggerRef.at(menu), silent))
    const pick = (menu: string, value: string) => {
      const item = itemsOf(menus, menu).find((i) => i.value === value)
      if (item === undefined || item.disabled === true) return $.model
      if (item.checked !== undefined) return $.emit(MenubarEvents.Picked({ menu, value }))
      return focusTrigger(menu).emit(MenubarEvents.Picked({ menu, value }))
    }
    /** Home, End and a letter: move the trigger, or open its menu when one is open. */
    const goToMenu = (menu: string) =>
      $.model.open === null
        ? $.evolve({ focusedMenu: menu }).run(HtmlCommand.focus(MenubarTriggerRef.at(menu), silent))
        : openMenu(menu, 1)
    const moveMenu = (menu: string, direction: 1 | -1) => {
      const next = stepMenu(menus, menu, direction)
      if (next === null || next === menu) return $.model
      return $.model.open === null
        ? $.evolve({ focusedMenu: next }).run(HtmlCommand.focus(MenubarTriggerRef.at(next), silent))
        : openMenu(next, 1)
    }
    return MenubarMessage.match(message, {
      // The browser opened or closed the list (Escape, a click outside, another popover).
      ToggledList: ({ menu, open }) =>
        open
          ? $.model.open === menu ? $.model : openMenu(menu, 1)
          : $.model.open === menu ? $.evolve({ open: null, active: null, openedByHover: false }) : $.model,
      ClickedTrigger: ({ menu }) => {
        if ($.model.open !== menu) return openMenu(menu, 1)
        // Pointing opened it: the press keeps it open and puts focus back in the list.
        if ($.model.openedByHover) return focusItem(menu, $.model.active ?? openAtItem(itemsOf(menus, menu), 1))
        return focusTrigger(menu)
      },
      HoveredTrigger: ({ menu }) =>
        $.model.open === null || $.model.open === menu ? $.model : openMenu(menu, 1).evolve({ openedByHover: true }),
      PressedTriggerKey: ({ menu, key }) => {
        switch (key) {
          case "ArrowRight":
            return moveMenu(menu, 1)
          case "ArrowLeft":
            return moveMenu(menu, -1)
          case "ArrowDown":
          case "Enter":
          case " ":
            return openMenu(menu, 1)
          case "ArrowUp":
            return openMenu(menu, -1)
          case "Home":
            return goToMenu(menus[0]?.value ?? menu)
          case "End":
            return goToMenu(menus[menus.length - 1]?.value ?? menu)
          default: {
            const next = isLetter(key) ? typeaheadMenu(menus, menu, key) : null
            return next === null ? $.model : goToMenu(next)
          }
        }
      },
      PressedItemKey: ({ menu, key, value }) => {
        const items = itemsOf(menus, menu)
        switch (key) {
          case "ArrowDown":
            return focusItem(menu, stepItem(items, value, 1) ?? value)
          case "ArrowUp":
            return focusItem(menu, stepItem(items, value, -1) ?? value)
          case "Home":
            return focusItem(menu, stepItem(items, null, 1) ?? value)
          case "End":
            return focusItem(menu, stepItem(items, null, -1) ?? value)
          case "ArrowRight": {
            const next = stepMenu(menus, menu, 1)
            return next === null || next === menu ? $.model : openMenu(next, 1)
          }
          case "ArrowLeft": {
            const next = stepMenu(menus, menu, -1)
            return next === null || next === menu ? $.model : openMenu(next, 1)
          }
          case "Escape":
            return focusTrigger(menu)
          case "Enter":
          case " ":
            return pick(menu, value)
          default:
            return isLetter(key) ? focusItem(menu, typeaheadItem(items, value, key) ?? value) : $.model
        }
      },
      ClickedItem: ({ menu, value }) => pick(menu, value),
      HoveredItem: ({ menu, value }) =>
        $.model.open !== menu || value === $.model.active ? $.model : focusItem(menu, value),
      // Tab, or a click on something focusable outside: close without moving focus.
      MovedFocusOut: () => $.model.open === null ? $.model : $.evolve({ open: null, active: null, openedByHover: false })
    })
  },
  view: (h, model) => {
    const props = h.props
    // The last trigger used holds the tab stop; the first one until then.
    const stop = props.menus.find((m) => m.value === model.focusedMenu)?.value ?? props.menus[0]?.value
    return h.div
      .class("ui-menubar")
      .attr("role", "menubar")
      .attr("aria-label", props.label)
      .attr("aria-orientation", "horizontal")
      .on("focusout", ({ within }) => within ? undefined : MenubarMessage.MovedFocusOut())
      .children(
        props.menus.map((menu) => {
          const open = model.open === menu.value
          return h.span
            .class("ui-menubar-menu")
            .style({ "--ui-anchor": `--${props.id}-${menu.value}` })
            .children(
              h.button
                .ref(MenubarTriggerRef.at(menu.value))
                .class("ui-menubar-trigger", open && "is-open")
                .attr("type", "button")
                .attr("role", "menuitem")
                .attr("aria-haspopup", "menu")
                .attr("aria-expanded", open ? "true" : "false")
                .attr("popovertarget", `${props.id}-${menu.value}`)
                .attr("tabindex", menu.value === stop ? "0" : "-1")
                .on("pointerdown", ({ button, pointerType }) =>
                  button !== 0 || pointerType === "touch"
                    ? undefined
                    : MenubarMessage.ClickedTrigger({ menu: menu.value }), { preventDefault: true })
                .on(
                  "click",
                  ({ pointerType }) =>
                    pointerType === "mouse" || pointerType === "pen"
                      ? undefined
                      : MenubarMessage.ClickedTrigger({ menu: menu.value }),
                  // The press is handled on pointerdown; keep the browser from toggling the popover too.
                  { preventDefault: "always" }
                )
                .on("pointerenter", ({ pointerType }) =>
                  pointerType === "touch" ? undefined : MenubarMessage.HoveredTrigger({ menu: menu.value }))
                .on(
                  "keydown",
                  ({ key, composing }) =>
                    !composing && (triggerKeys.includes(key) || isLetter(key))
                      ? MenubarMessage.PressedTriggerKey({ menu: menu.value, key })
                      : undefined,
                  { preventDefault: true }
                )
                .children(menu.label),
              h.div
                .class("ui-menu", "ui-menu-bottom-start")
                .attr("id", `${props.id}-${menu.value}`)
                .attr("role", "menu")
                .attr("aria-label", menu.label)
                .popover("auto", open)
                .on("toggle", ({ open: isOpen }) => MenubarMessage.ToggledList({ menu: menu.value, open: isOpen }))
                .children(
                  menu.items.flatMap((item) => [
                    item.separatorBefore === true && h.div.class("ui-menu-separator").attr("role", "separator"),
                    h.button
                      .ref(MenubarItemRef.at(`${menu.value}/${item.value}`))
                      .class("ui-menu-item", item.danger === true && "is-danger", item.value === model.active && "is-active")
                      .attr("type", "button")
                      .attr("role", item.checked === undefined ? "menuitem" : "menuitemcheckbox")
                      .attr("aria-checked", item.checked === undefined ? undefined : item.checked ? "true" : "false")
                      .attr("aria-disabled", item.disabled === true ? "true" : undefined)
                      .attr("aria-keyshortcuts", item.keyshortcuts)
                      .attr("tabindex", "-1")
                      .on("click", MenubarMessage.ClickedItem({ menu: menu.value, value: item.value }))
                      .on("pointermove", MenubarMessage.HoveredItem({ menu: menu.value, value: item.value }))
                      .on(
                        "keydown",
                        ({ key, composing }) =>
                          !composing && (itemKeys.includes(key) || isLetter(key))
                            ? MenubarMessage.PressedItemKey({ menu: menu.value, key, value: item.value })
                            : undefined,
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
        })
      )
  }
})
