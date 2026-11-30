/**
 * Preferences: puts the user's preferences on `data-*` attributes so the kit's
 * tokens, and your own styles, follow them in that part of the page.
 *
 * - `theme`: "light" or "dark" forces the tokens' theme (`data-theme`, see
 *   `tokens.css`); "system" follows the operating system.
 * - `motion`: "reduce" turns animations and transitions off (`data-motion`);
 *   "system" follows `prefers-reduced-motion`.
 * - `attributes`: any other preference as `data-<name>`, such as
 *   `{ view: "grid" }` → `data-view="grid"`, for your own CSS.
 *
 * A plain view helper: the app keeps the preferences in its model (and stores
 * them where it likes), and wraps the part of the page they apply to. Wrap
 * the root for the whole app. Layers (dialogs, popovers) opened inside it
 * follow it too, since they inherit from where they sit in the document.
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type PreferenceTheme = "system" | "light" | "dark"
export type PreferenceMotion = "system" | "reduce"

export interface PreferencesProps<Msg, C extends View.Children<Msg>> {
  readonly theme?: PreferenceTheme | undefined
  readonly motion?: PreferenceMotion | undefined
  /** Other preferences, written as `data-<name>="<value>"`. Names are lowercase words joined by `-`. */
  readonly attributes?: Readonly<Record<string, string>> | undefined
  readonly children: C
}

export const Preferences = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: PreferencesProps<Msg, C>) =>
  h.div
    .class("ui-preferences")
    .attr("data-theme", props.theme === undefined || props.theme === "system" ? undefined : props.theme)
    .attr("data-motion", props.motion === "reduce" ? "reduce" : undefined)
    .attrs(Object.fromEntries(Object.entries(props.attributes ?? {}).map(([name, value]) => [`data-${name}`, value])))
    .children(props.children)
