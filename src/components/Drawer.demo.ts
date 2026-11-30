import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Drawer } from "./Drawer.ts"
import { Switch } from "./Switch.ts"

const Message = UiSchema.TaggedEnum({
  ClickedFilters: {},
  ClickedMenu: {},
  ClickedSheet: {},
  RequestedCloseFilters: {},
  RequestedCloseMenu: {},
  RequestedCloseSheet: {},
  ToggledStock: { on: Schema.Boolean },
  ToggledShipping: { on: Schema.Boolean },
  ToggledPrice: { on: Schema.Boolean },
  ClickedResetFilters: {},
  ClickedApplyFilters: {}
})

const releases = [
  "Drawers slide in from the edge they are given.",
  "The body scrolls on its own, so the title and the actions stay put.",
  "A bottom sheet keeps its rounded top corners against the screen edge.",
  "Escape, the backdrop and the × all ask the app to close.",
  "Focus goes to the first field and comes back to the trigger.",
  "Tab never leaves the sheet while it is open.",
  "The page behind it is inert, so nothing under it takes a key or a click.",
  "A right drawer is a panel; a bottom sheet is a tray.",
  "The grab bar is decoration: no drag, no snap points, no resize.",
  "Light and dark share the same tokens.",
  "The sheet is full width on a phone and a fixed width on a laptop.",
  "Long text scrolls; the header and the footer do not move.",
  "The close button comes last in the Tab order.",
  "Reduced motion swaps the slide for a fade.",
  "Sizes: sm, md and lg for the width or the max height.",
  "The backdrop dims the page and closes on a press."
]

export const title = "Drawer"

export const Demo = Html.component({
  name: "DrawerDemo",
  model: Schema.Struct({
    filters: Schema.Boolean,
    menu: Schema.Boolean,
    sheet: Schema.Boolean,
    stock: Schema.Boolean,
    shipping: Schema.Boolean,
    price: Schema.Boolean,
    last: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ filters: false, menu: false, sheet: false, stock: true, shipping: false, price: false, last: "" }),
  update: ($, message) =>
    Message.match(message, {
      ClickedFilters: () => $.evolve({ filters: true }),
      ClickedMenu: () => $.evolve({ menu: true }),
      ClickedSheet: () => $.evolve({ sheet: true }),
      RequestedCloseFilters: () => $.evolve({ filters: false, last: "Filters closed." }),
      RequestedCloseMenu: () => $.evolve({ menu: false, last: "Menu closed." }),
      RequestedCloseSheet: () => $.evolve({ sheet: false, last: "Sheet closed." }),
      ToggledStock: ({ on }) => $.evolve({ stock: on }),
      ToggledShipping: ({ on }) => $.evolve({ shipping: on }),
      ToggledPrice: ({ on }) => $.evolve({ price: on }),
      ClickedResetFilters: () =>
        $.evolve({ stock: true, shipping: false, price: false, last: "Filters reset." }),
      ClickedApplyFilters: () => $.evolve({ filters: false, last: "Filters applied." })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Button(h, { label: "Open filters", onClick: Message.ClickedFilters() }),
        Button(h, { label: "Open menu", onClick: Message.ClickedMenu() }),
        Button(h, { label: "Open sheet", onClick: Message.ClickedSheet() })
      ),
      h.p.class("demo-note").attr("role", "status").children(model.last),
      Drawer(h, {
        id: "demo-filters",
        open: model.filters,
        side: "right",
        size: "md",
        title: "Filters",
        description: "Narrow down the results.",
        onClose: Message.RequestedCloseFilters(),
        children: [
          Switch(h, {
            label: "In stock",
            description: "Hide what is sold out.",
            checked: model.stock,
            onChange: (on) => Message.ToggledStock({ on })
          }),
          Switch(h, {
            label: "Free shipping",
            description: "Only offers that ship for free.",
            checked: model.shipping,
            onChange: (on) => Message.ToggledShipping({ on })
          }),
          Switch(h, {
            label: "Price under 50",
            description: "The cheaper half of the catalogue.",
            checked: model.price,
            onChange: (on) => Message.ToggledPrice({ on })
          })
        ],
        footer: [
          Button(h, { label: "Reset", onClick: Message.ClickedResetFilters() }),
          Button(h, { label: "Apply", variant: "primary", onClick: Message.ClickedApplyFilters() })
        ]
      }),
      Drawer(h, {
        id: "demo-menu",
        open: model.menu,
        side: "left",
        size: "sm",
        title: "Menu",
        description: "Jump to a section.",
        onClose: Message.RequestedCloseMenu(),
        children: [
          h.nav.attr("aria-label", "Sections").children(
            h.ul.class("demo-drawer-menu").children(
              ...[
                ["Overview", "#overview"],
                ["Components", "#components"],
                ["Patterns", "#patterns"],
                ["Tokens", "#tokens"],
                ["Changelog", "#changelog"]
              ].map(([label, href]) =>
                h.li.children(h.a.class("demo-drawer-link").attr("href", href).children(label))
              )
            )
          )
        ]
      }),
      Drawer(h, {
        id: "demo-sheet",
        open: model.sheet,
        side: "bottom",
        size: "md",
        title: "Release notes",
        description: "Everything new in the sheet.",
        onClose: Message.RequestedCloseSheet(),
        children: [
          h.p.class("demo-note").children(
            "The list scrolls on its own; the title above and the footer below stay where they are."
          ),
          h.ol.class("demo-stack").children(
            ...releases.map((release) => h.li.children(release))
          )
        ],
        footer: [
          Button(h, { label: "Done", onClick: Message.RequestedCloseSheet() })
        ]
      })
    )
})
