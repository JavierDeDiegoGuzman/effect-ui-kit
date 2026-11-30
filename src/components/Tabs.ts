/**
 * Tabs: a row of tabs, one selected, each showing the panel with its value.
 *
 * The first focus-owning component of the kit, and the pattern for the rest
 * (see "Components that move focus" in AGENTS.md). A view helper can't move
 * focus, so `Tabs` is an `Html.component`: it owns the keyboard and focus,
 * and the parent still owns the value.
 *
 * - Controlled: `value` comes in props, and a press or an arrow key emits
 *   `Picked({ value })`. The Model is empty.
 * - Focus: one tab stop (roving `tabindex`). ArrowLeft/ArrowRight wrap,
 *   Home/End jump, disabled tabs are skipped. The arrow picks the tab
 *   (automatic activation) and `HtmlCommand.focus` moves focus to it.
 * - ARIA: `tablist` named by `label`, `tab`s with `aria-selected` and
 *   `aria-controls`, and `TabPanel` renders the matching `tabpanel`.
 *
 * ```ts
 * Tabs(h, { props: { id: "settings", label: "Settings", value, tabs }, onEmit: { Picked: ({ value }) => Message.PickedSettingsTab({ value }) } })
 * TabPanel(h, { tabsId: "settings", value: "account", selected: value }).children(...)
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

export const TabsItem = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  disabled: Schema.optional(Schema.Boolean)
})
export type TabsItem = typeof TabsItem.Type

export const TabsProps = Schema.Struct({
  /** Prefix for the tab and panel ids. Unique on the page; pass the same to `TabPanel`. */
  id: Schema.String,
  /** Names the tab list for screen readers. */
  label: Schema.String,
  /** The selected tab's value. */
  value: Schema.String,
  tabs: Schema.Array(TabsItem),
  size: Schema.optional(Schema.Literals(["sm", "md"])),
  /** Stretch the tabs to fill the row. */
  fullWidth: Schema.optional(Schema.Boolean)
})
export type TabsProps = typeof TabsProps.Type

export const TabsMessage = UiSchema.TaggedEnum({
  ClickedTab: { value: Schema.String },
  PressedKey: { key: Schema.String }
})

export const TabsEvents = UiSchema.TaggedEnum({
  Picked: { value: Schema.String }
})

/** The tab buttons, one per value: `TabsTab.at(value)`. */
export const TabsTab = Html.ref("Tabs.tab", "button")

const silent = () => Component.noop

export const tabId = (tabsId: string, value: string) => `${tabsId}-tab-${value}`
export const panelId = (tabsId: string, value: string) => `${tabsId}-panel-${value}`

/** The enabled tab the key moves to from `from`, or undefined for any other key. */
const target = (tabs: ReadonlyArray<TabsItem>, from: string, key: string): string | undefined => {
  const enabled = tabs.filter((t) => t.disabled !== true)
  if (enabled.length === 0) return undefined
  const index = enabled.findIndex((t) => t.value === from)
  switch (key) {
    case "ArrowRight":
      return enabled[(index + 1) % enabled.length]!.value
    case "ArrowLeft":
      return enabled[(index - 1 + enabled.length) % enabled.length]!.value
    case "Home":
      return enabled[0]!.value
    case "End":
      return enabled[enabled.length - 1]!.value
    default:
      return undefined
  }
}

const isNavKey = (key: string) => key === "ArrowRight" || key === "ArrowLeft" || key === "Home" || key === "End"

export const Tabs = Html.component({
  name: "Tabs",
  props: TabsProps,
  model: Schema.Struct({}),
  message: TabsMessage,
  events: TabsEvents,
  restore: false
}).make({
  init: () => ({}),
  update: ($, message) =>
    TabsMessage.match(message, {
      ClickedTab: ({ value }) => value === $.props.value ? $.model : $.emit(TabsEvents.Picked({ value })),
      PressedKey: ({ key }) => {
        const next = target($.props.tabs, $.props.value, key)
        if (next === undefined || next === $.props.value) return $.model
        return $.emit(TabsEvents.Picked({ value: next })).run(HtmlCommand.focus(TabsTab.at(next), silent))
      }
    }),
  view: (h) => {
    const props = h.props
    // The selected tab is the tab stop; if it's missing or disabled, the first enabled one is.
    const stop = props.tabs.find((t) => t.value === props.value && t.disabled !== true)?.value ??
      props.tabs.find((t) => t.disabled !== true)?.value
    return h.div
      .class("ui-tabs", props.size === "sm" && "is-sm", props.fullWidth === true && "is-full")
      .attr("role", "tablist")
      .attr("aria-label", props.label)
      .attr("aria-orientation", "horizontal")
      .children(
        props.tabs.map((tab) => {
          const selected = tab.value === props.value
          return h.button
            .ref(TabsTab.at(tab.value))
            .class("ui-tabs-tab", selected && "is-selected")
            .attr("type", "button")
            .attr("role", "tab")
            .attr("id", tabId(props.id, tab.value))
            .attr("aria-selected", selected ? "true" : "false")
            .attr("aria-controls", panelId(props.id, tab.value))
            .attr("tabindex", tab.value === stop ? "0" : "-1")
            .disabled(tab.disabled === true)
            .on("click", TabsMessage.ClickedTab({ value: tab.value }))
            .on("keydown", ({ key }) => isNavKey(key) ? TabsMessage.PressedKey({ key }) : undefined, {
              preventDefault: true
            })
            .children(tab.label)
        })
      )
  }
})

export interface TabPanelProps {
  /** The `id` given to `Tabs`. */
  readonly tabsId: string
  /** This panel's tab value. */
  readonly value: string
  /** The selected value; the panel is hidden unless it matches. */
  readonly selected: string
}

/** The panel of one tab. Returns the builder: add its content with `.children(...)`. */
export const TabPanel = <Msg>(h: Html.H<Msg>, props: TabPanelProps) =>
  h.div
    .class("ui-tabs-panel")
    .attr("role", "tabpanel")
    .attr("id", panelId(props.tabsId, props.value))
    .attr("aria-labelledby", tabId(props.tabsId, props.value))
    .attr("tabindex", "0")
    .attr("hidden", props.value === props.selected ? undefined : "")
