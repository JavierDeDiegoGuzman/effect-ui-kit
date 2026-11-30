/**
 * NavigationMenu: a site's main navigation, a row of links and triggers, each
 * trigger opening a panel of links under it.
 *
 * It is navigation, not an application menu (see "Layers and focus" in
 * AGENTS.md): a `nav` landmark holding a list of ordinary links and
 * disclosure buttons, never `role="menu"`. The component owns which panel is
 * open and moves focus, so it is an `Html.component`. Links navigate on their
 * own, so it emits no events.
 *
 * - Layer: each panel is a `popover="manual"` anchored under its trigger with
 *   CSS anchor positioning, like Popover. Manual, because the component
 *   decides when a panel closes, including on hover.
 * - Pointer: a click toggles a trigger's panel. The pointer resting on a
 *   trigger opens its panel and leaving it closes it; the panel sits inside
 *   the `li`, so moving into it keeps it open, as in HoverCard. A click that
 *   follows a hover keeps the panel open, and the next click closes it.
 * - Focus: Tab goes from a trigger into its panel and on to the next item.
 *   ArrowDown opens a panel and moves to its first link; ArrowUp/ArrowDown
 *   (and ArrowLeft/ArrowRight) move between its links, Home/End jump, and
 *   Escape closes the panel and returns focus to the trigger. ArrowLeft and
 *   ArrowRight (and Home/End) move between the top-level items without
 *   wrapping, and keys pressed with a modifier are left to the browser.
 *   Focus leaving an item closes its panel.
 * - ARIA: `aria-expanded` and `aria-controls` on each trigger,
 *   `aria-current="page"` on the current link, and a chevron that screen
 *   readers skip.
 *
 * ```ts
 * NavigationMenu(h, {
 *   key: "main",
 *   props: {
 *     id: "site-nav",
 *     items: [
 *       { _tag: "Link", value: "home", label: "Home", href: "/", current: true },
 *       { _tag: "Panel", value: "products", label: "Products", links: [
 *         { label: "Analytics", href: "/analytics", description: "Traffic and funnels." }
 *       ] }
 *     ]
 *   }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

/** A link inside a panel. `description` shows under its title. */
export const NavigationMenuLink = Schema.Struct({
  label: Schema.String,
  href: Schema.String,
  description: Schema.optional(Schema.String)
})
export type NavigationMenuLink = typeof NavigationMenuLink.Type

const NavigationMenuLinkItem = Schema.TaggedStruct("Link", {
  /** Identifies the item, for focus and for its panel. Unique in the menu. */
  value: Schema.String,
  label: Schema.String,
  href: Schema.String,
  /** Marks the page the user is on: `aria-current="page"`. */
  current: Schema.optional(Schema.Boolean)
})

const NavigationMenuPanelItem = Schema.TaggedStruct("Panel", {
  /** Identifies the item, for focus and for its panel. Unique in the menu. */
  value: Schema.String,
  /** The trigger's text, and the panel's name through `aria-controls`. */
  label: Schema.String,
  links: Schema.Array(NavigationMenuLink)
})

/** A top-level item: a plain link, or a trigger that opens a panel. */
export const NavigationMenuItem = Schema.Union([NavigationMenuLinkItem, NavigationMenuPanelItem])
export type NavigationMenuItem = typeof NavigationMenuItem.Type
type NavigationMenuPanel = Extract<NavigationMenuItem, { readonly _tag: "Panel" }>

export const NavigationMenuProps = Schema.Struct({
  /** The panel ids' prefix, and their anchor names'. Unique on the page. */
  id: Schema.String,
  /** Names the navigation landmark. Defaults to "Main". */
  label: Schema.optional(Schema.String),
  items: Schema.Array(NavigationMenuItem)
})
export type NavigationMenuProps = typeof NavigationMenuProps.Type

export const NavigationMenuMessage = UiSchema.TaggedEnum({
  ClickedTrigger: { value: Schema.String },
  /** The pointer came onto an item, which opens its panel. */
  EnteredItem: { value: Schema.String },
  /** The pointer left an item, which closes its panel. */
  LeftItem: { value: Schema.String },
  PressedItemKey: { key: Schema.String, value: Schema.String },
  PressedLinkKey: { key: Schema.String, value: Schema.String, index: Schema.Number },
  /** Focus left an item, which closes its panel. */
  MovedFocusOut: { value: Schema.String }
})

/** A panel's trigger, for focus: `NavigationMenuTriggerRef.at(value)`. */
export const NavigationMenuTriggerRef = Html.ref("NavigationMenu.trigger", "button")
/** A panel's links, for focus: `NavigationMenuLinkRef.at(`${value}/${index}`)`. */
export const NavigationMenuLinkRef = Html.ref("NavigationMenu.link", "a")
/** A top-level link, for focus: `NavigationMenuTopLinkRef.at(value)`. */
export const NavigationMenuTopLinkRef = Html.ref("NavigationMenu.topLink", "a")

/** A panel's id, shared by its trigger's `aria-controls` and the panel. */
export const navigationMenuPanelId = (menuId: string, value: string) => `${menuId}-panel-${value}`

const linkKey = (value: string, index: number) => `${value}/${index}`

const silent = () => Component.noop

const isPanel = (item: NavigationMenuItem): item is NavigationMenuPanel => item._tag === "Panel"

const focusItem = (item: NavigationMenuItem) =>
  isPanel(item)
    ? HtmlCommand.focus(NavigationMenuTriggerRef.at(item.value), silent)
    : HtmlCommand.focus(NavigationMenuTopLinkRef.at(item.value), silent)

/** The top-level item the key moves to from `from`. Nothing wraps. */
const neighbour = (
  items: ReadonlyArray<NavigationMenuItem>,
  from: string,
  key: string
): NavigationMenuItem | undefined => {
  const index = items.findIndex((item) => item.value === from)
  if (index < 0) return undefined
  switch (key) {
    case "ArrowRight":
      return items[index + 1]
    case "ArrowLeft":
      return items[index - 1]
    case "Home":
      return items[0]
    case "End":
      return items[items.length - 1]
    default:
      return undefined
  }
}

/** The index the key moves to from `index` in a panel's links. Nothing wraps. */
const linkIndex = (count: number, index: number, key: string): number | undefined => {
  const last = count - 1
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return index < last ? index + 1 : undefined
    case "ArrowUp":
    case "ArrowLeft":
      return index > 0 ? index - 1 : undefined
    case "Home":
      return 0
    case "End":
      return last
    default:
      return undefined
  }
}

const topKeys = ["ArrowRight", "ArrowLeft", "Home", "End"]
const triggerKeys = [...topKeys, "ArrowDown", "Escape"]
const linkKeys = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Escape"]

const chevron = <Msg>(h: Html.H<Msg>, open: boolean) =>
  h.svg
    .class("ui-navmenu-chevron", open && "is-open")
    .attr("viewBox", "0 0 16 16")
    .attr("aria-hidden", "true")
    .attr("fill", "none")
    .attr("stroke", "currentColor")
    .attr("stroke-width", "1.5")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .children(h.path.attr("d", "M4 6l4 4 4-4"))

export const NavigationMenu = Html.component({
  name: "NavigationMenu",
  props: NavigationMenuProps,
  // `hovered` is the panel a hover opened, so the click that follows keeps it
  // open and the next click closes it. No app stores it.
  model: Schema.Struct({ open: Schema.NullOr(Schema.String), hovered: Schema.NullOr(Schema.String) }),
  message: NavigationMenuMessage,
  restore: false
}).make({
  init: () => ({ open: null, hovered: null }),
  update: ($, message) =>
    NavigationMenuMessage.match(message, {
      ClickedTrigger: ({ value }) => {
        const item = $.props.items.find((candidate) => candidate.value === value)
        if (item === undefined || !isPanel(item)) return $.model
        if ($.model.open !== value) return $.evolve({ open: value, hovered: null })
        if ($.model.hovered === value) return $.evolve({ hovered: null })
        return $.evolve({ open: null, hovered: null })
      },
      EnteredItem: ({ value }) => {
        const item = $.props.items.find((candidate) => candidate.value === value)
        if (item === undefined || !isPanel(item) || $.model.open === value) return $.model
        return $.evolve({ open: value, hovered: value })
      },
      LeftItem: ({ value }) =>
        $.model.open === value ? $.evolve({ open: null, hovered: null }) : $.model,
      PressedItemKey: ({ key, value }) => {
        const item = $.props.items.find((candidate) => candidate.value === value)
        if (item === undefined) return $.model
        if (key === "Escape") {
          return isPanel(item) && $.model.open === value
            ? $.evolve({ open: null, hovered: null }).run(HtmlCommand.focus(NavigationMenuTriggerRef.at(value), silent))
            : $.model
        }
        if (key === "ArrowDown") {
          if (!isPanel(item) || item.links.length === 0) return $.model
          return $.evolve({ open: value, hovered: null }).run(
            HtmlCommand.focus(NavigationMenuLinkRef.at(linkKey(value, 0)), silent)
          )
        }
        const next = neighbour($.props.items, value, key)
        if (next === undefined || next.value === value) return $.model
        return $.evolve({ open: null, hovered: null }).run(focusItem(next))
      },
      PressedLinkKey: ({ key, value, index }) => {
        const item = $.props.items.find((candidate) => candidate.value === value)
        if (item === undefined || !isPanel(item)) return $.model
        if (key === "Escape") {
          return $.evolve({ open: null, hovered: null }).run(
            HtmlCommand.focus(NavigationMenuTriggerRef.at(value), silent)
          )
        }
        const next = linkIndex(item.links.length, index, key)
        if (next === undefined || next === index) return $.model
        return $.run(HtmlCommand.focus(NavigationMenuLinkRef.at(linkKey(value, next)), silent))
      },
      MovedFocusOut: ({ value }) =>
        $.model.open === value ? $.evolve({ open: null, hovered: null }) : $.model
    }),
  view: (h, model) => {
    const props = h.props
    return h.nav
      .class("ui-navmenu")
      .attr("aria-label", props.label ?? "Main")
      .children(
        h.ul
          .class("ui-navmenu-list")
          // A Safari list styled without bullets drops its `list` role; the
          // explicit role keeps it.
          .attr("role", "list")
          .children(
            props.items.map((item) => {
              const open = isPanel(item) && model.open === item.value
              return h.li
                .key(item.value)
                .class("ui-navmenu-item", open && "is-open")
                .style({ "--ui-anchor": `--${props.id}-${item.value}` })
                .on("pointerenter", ({ pointerType }) =>
                  pointerType === "touch" ? undefined : NavigationMenuMessage.EnteredItem({ value: item.value }))
                .on("pointerleave", ({ pointerType }) =>
                  pointerType === "touch" ? undefined : NavigationMenuMessage.LeftItem({ value: item.value }))
                .on("focusout", ({ within }) =>
                  within ? undefined : NavigationMenuMessage.MovedFocusOut({ value: item.value }))
                .children(
                  item._tag === "Link"
                    ? h.a
                      .ref(NavigationMenuTopLinkRef.at(item.value))
                      .class("ui-navmenu-link", item.current === true && "is-current")
                      .attr("href", item.href)
                      .attr("aria-current", item.current === true ? "page" : undefined)
                      .on(
                        "keydown",
                        ({ key, alt, ctrl, meta }) =>
                          !alt && !ctrl && !meta && topKeys.includes(key)
                            ? NavigationMenuMessage.PressedItemKey({ key, value: item.value })
                            : undefined,
                        { preventDefault: true }
                      )
                      .children(item.label)
                    : [
                      h.button
                        .ref(NavigationMenuTriggerRef.at(item.value))
                        .class("ui-navmenu-trigger", open && "is-open")
                        .attr("type", "button")
                        .attr("aria-expanded", open ? "true" : "false")
                        .attr("aria-controls", navigationMenuPanelId(props.id, item.value))
                        .on("click", NavigationMenuMessage.ClickedTrigger({ value: item.value }))
                        .on(
                          "keydown",
                          ({ key, alt, ctrl, meta }) =>
                            !alt && !ctrl && !meta && triggerKeys.includes(key)
                              ? NavigationMenuMessage.PressedItemKey({ key, value: item.value })
                              : undefined,
                          { preventDefault: true }
                        )
                        .children(
                          h.span.class("ui-navmenu-label").children(item.label),
                          chevron(h, open)
                        ),
                      h.div
                        .class("ui-navmenu-panel")
                        .attr("id", navigationMenuPanelId(props.id, item.value))
                        .popover("manual", open)
                        .children(
                          h.ul
                            .class("ui-navmenu-panel-list")
                            .attr("role", "list")
                            .children(
                              item.links.map((link, index) =>
                                h.li
                                  .key(linkKey(item.value, index))
                                  .class("ui-navmenu-panel-item")
                                  .children(
                                    h.a
                                      .ref(NavigationMenuLinkRef.at(linkKey(item.value, index)))
                                      .class("ui-navmenu-panel-link")
                                      .attr("href", link.href)
                                      .on(
                                        "keydown",
                                        ({ key, alt, ctrl, meta }) =>
                                          !alt && !ctrl && !meta && linkKeys.includes(key)
                                            ? NavigationMenuMessage.PressedLinkKey({ key, value: item.value, index })
                                            : undefined,
                                        { preventDefault: true }
                                      )
                                      .children(
                                        h.span.class("ui-navmenu-panel-label").children(link.label),
                                        link.description !== undefined &&
                                          h.span.class("ui-navmenu-panel-description").children(link.description)
                                      )
                                  )
                              )
                            )
                        )
                    ]
                )
            })
          )
      )
  }
})
