import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { NavigationMenu, type NavigationMenuProps } from "./NavigationMenu.ts"

export const title = "NavigationMenu"

const site: NavigationMenuProps = {
  id: "demo-site-nav",
  items: [
    { _tag: "Link", value: "home", label: "Home", href: "#home", current: true },
    {
      _tag: "Panel",
      value: "products",
      label: "Products",
      links: [
        { label: "Analytics", href: "#analytics", description: "Traffic, funnels and retention in one place." },
        { label: "Reports", href: "#reports", description: "Scheduled summaries for every team." },
        { label: "Dashboards", href: "#dashboards", description: "Share live boards with your customers." },
        { label: "Integrations", href: "#integrations", description: "Connect the tools you already use." }
      ]
    },
    {
      _tag: "Panel",
      value: "resources",
      label: "Resources",
      links: [
        { label: "Guides", href: "#guides" },
        { label: "Blog", href: "#blog" },
        { label: "Changelog", href: "#changelog" }
      ]
    },
    { _tag: "Link", value: "pricing", label: "Pricing", href: "#pricing" }
  ]
}

export const Demo = Html.component({
  name: "NavigationMenuDemo",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("demo-stack").children(
      NavigationMenu(h, { key: "site", props: site }),
      h.p.class("demo-note").children(
        "Home is the current page. Rest the pointer on a trigger, or press Enter, to open its panel."
      )
    )
})
