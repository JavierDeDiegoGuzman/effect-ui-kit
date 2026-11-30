/**
 * Pagination: moves through a long list, a page at a time.
 *
 * There is no WAI-ARIA pattern for pagination, so it follows the common
 * practice: a `nav` named by `label` holding a `ul` of `li`, and
 * `aria-current="page"` on the current page. Each page is a native `button`,
 * or an `a` when `href` is given, so Enter, Space, focus and screen readers
 * work with no script. Previous, Next, First and Last carry a chevron and
 * their text; at the end they have nowhere to go, so they say they are
 * disabled and send nothing but keep their focus, which is why they are never
 * `disabled`. A gap of pages is an ellipsis, hidden from screen readers; a
 * gap of one page shows that page instead. Controlled: `page` comes from the
 * model and every change goes out as `onChange`.
 *
 * ```ts
 * Pagination(h, { page, pageCount, onChange: (page) => Message.WentToPage({ page }) })
 * ```
 */
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

export type PaginationRangeItem = number | "ellipsis"

/**
 * The pages to show, with an `"ellipsis"` for each run of hidden pages. A run
 * of one page is shown instead, so an ellipsis never stands for a single
 * page. The current page is always shown, and `page` and `pageCount` are
 * clamped to the range: 0 pages give `[]`, 1 page gives `[1]`.
 *
 * **Example** (1 to 10, on page 5, one sibling and one boundary)
 *
 * ```ts
 * paginationRange(5, 10, 1, 1) // [1, "ellipsis", 4, 5, 6, "ellipsis", 10]
 * ```
 */
export const paginationRange = (
  page: number,
  pageCount: number,
  siblings: number,
  boundaries: number
): ReadonlyArray<PaginationRangeItem> => {
  const total = Math.floor(pageCount)
  if (!Number.isFinite(total) || total <= 0) return []
  const current = Math.min(Math.max(Math.floor(page) || 1, 1), total)
  const siblingCount = Number.isFinite(siblings) ? Math.max(0, Math.floor(siblings)) : 0
  const boundaryCount = Number.isFinite(boundaries) ? Math.max(0, Math.floor(boundaries)) : 0
  const shown = new Set<number>()
  for (let n = 1; n <= Math.min(boundaryCount, total); n++) shown.add(n)
  for (let n = Math.max(1, total - boundaryCount + 1); n <= total; n++) shown.add(n)
  for (let n = current - siblingCount; n <= current + siblingCount; n++) {
    if (n >= 1 && n <= total) shown.add(n)
  }
  const items: Array<PaginationRangeItem> = []
  // The first page of the run of hidden pages, while one is open.
  let hidden: number | undefined = undefined
  for (let n = 1; n <= total; n++) {
    if (!shown.has(n)) {
      hidden ??= n
      continue
    }
    if (hidden !== undefined) {
      items.push(n - hidden === 1 ? hidden : "ellipsis")
      hidden = undefined
    }
    items.push(n)
  }
  return items
}

export interface PaginationProps<Msg> {
  /** The current page, from 1. Clamped to `pageCount`. */
  readonly page: number
  /** How many pages there are. 0 shows no pages. */
  readonly pageCount: number
  /** The message to send with the page to go to. */
  readonly onChange: (page: number) => Msg
  /** Names the navigation landmark. Defaults to "Pagination". */
  readonly label?: string | undefined
  /** Pages shown on each side of the current one. Defaults to 1. */
  readonly siblings?: number | undefined
  /** Pages shown at each end. Defaults to 1. */
  readonly boundaries?: number | undefined
  /** A page's URL. With it, pages and steps are links instead of buttons. */
  readonly href?: ((page: number) => string) | undefined
  /** Show First and Last beside Previous and Next. */
  readonly showFirstLast?: boolean | undefined
  readonly previousLabel?: string | undefined
  readonly nextLabel?: string | undefined
  readonly firstLabel?: string | undefined
  readonly lastLabel?: string | undefined
  /** A page's accessible name. Defaults to `Page ${page}`. */
  readonly pageLabel?: ((page: number) => string) | undefined
}

interface ControlOptions {
  readonly className: string
  readonly label: string
  readonly current?: boolean | undefined
  readonly disabled?: boolean | undefined
  /** The page's URL. Undefined at an end, where the link has no `href`. */
  readonly href?: string | undefined
  /** Render an `a` even without an `href`, so link mode keeps its role and focus. */
  readonly link: boolean
}

/**
 * A step or page control: a `button`, or an `a` in link mode. A disabled
 * control keeps its focus, says it is disabled and sends nothing; a link at
 * an end has no `href`, so it goes nowhere and leaves the tab order. A
 * modified press on a link is left to the browser, which opens it elsewhere
 * without changing the page.
 */
const control = <Msg>(
  h: Html.H<Msg>,
  options: ControlOptions,
  onPress: () => Msg | undefined,
  children: View.Children<Msg>
) => {
  const disabled = options.disabled === true
  const href = disabled ? undefined : options.href
  const classes = [
    "ui-pagination-control",
    options.className,
    disabled && "is-disabled",
    options.current === true && "is-current"
  ] as const
  if (!options.link) {
    return h.button
      .class(...classes)
      .attr("type", "button")
      .attr("aria-label", options.label)
      .attr("aria-current", options.current === true ? "page" : undefined)
      .attr("aria-disabled", disabled ? "true" : undefined)
      .on("click", () => onPress())
      .children(children)
  }
  return h.a
    .class(...classes)
    .attr("href", href)
    .attr("aria-label", options.label)
    .attr("aria-current", options.current === true ? "page" : undefined)
    .attr("aria-disabled", disabled ? "true" : undefined)
    .on("click", ({ button, shift, ctrl, alt, meta }) =>
      button !== 0 || shift || ctrl || alt || meta ? undefined : onPress())
    .children(children)
}

const chevron = <Msg>(h: Html.H<Msg>, direction: "start" | "end", double: boolean) => {
  const paths = direction === "start"
    ? double ? ["M8 4L4 8l4 4", "M13 4l-4 4 4 4"] : ["M10 4L6 8l4 4"]
    : double ? ["M3 4l4 4-4 4", "M8 4l4 4-4 4"] : ["M6 4l4 4-4 4"]
  return h.svg
    .class("ui-pagination-icon")
    .attr("viewBox", "0 0 16 16")
    .attr("aria-hidden", "true")
    .attr("fill", "none")
    .attr("stroke", "currentColor")
    .attr("stroke-width", "1.5")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .children(paths.map((d) => h.path.attr("d", d)))
}

export const Pagination = <Msg>(h: Html.H<Msg>, props: PaginationProps<Msg>) => {
  const pageLabel = props.pageLabel ?? ((page: number) => `Page ${page}`)
  const pageCount = Number.isFinite(props.pageCount) ? Math.max(0, Math.floor(props.pageCount)) : 0
  const current = Math.min(Math.max(Math.floor(props.page) || 1, 1), Math.max(1, pageCount))
  const atStart = current <= 1
  const atEnd = current >= pageCount
  const range = paginationRange(current, pageCount, props.siblings ?? 1, props.boundaries ?? 1)
  const link = props.href !== undefined

  const pageItem = (page: number) =>
    h.li.key(`page-${page}`).class("ui-pagination-item").children(
      control(h, {
        className: "ui-pagination-page",
        label: pageLabel(page),
        current: page === current,
        href: props.href?.(page),
        link
      }, () => page === current ? undefined : props.onChange(page), [String(page)])
    )

  const stepItem = (
    name: "first" | "previous" | "next" | "last",
    label: string,
    target: number,
    disabled: boolean,
    iconFirst: boolean
  ) =>
    h.li.key(name).class("ui-pagination-item").children(
      control(h, {
        className: "ui-pagination-step",
        label,
        disabled,
        href: props.href?.(target),
        link
      }, () => disabled ? undefined : props.onChange(target), [
        iconFirst && chevron(h, "start", name === "first"),
        h.span.class("ui-pagination-label").children(label),
        !iconFirst && chevron(h, "end", name === "last")
      ])
    )

  return h.nav
    .class("ui-pagination")
    .attr("aria-label", props.label ?? "Pagination")
    .children(
      h.ul.class("ui-pagination-list")
        // A Safari list styled without bullets drops its `list` role; the
        // explicit role keeps it.
        .attr("role", "list")
        .children(
          props.showFirstLast === true &&
            stepItem("first", props.firstLabel ?? "First", 1, atStart, true),
          stepItem("previous", props.previousLabel ?? "Previous", current - 1, atStart, true),
          range.map((item, index) =>
            typeof item === "number"
              ? pageItem(item)
              : h.li.key(`ellipsis-${String(range[index + 1])}`).class("ui-pagination-item")
                .attr("aria-hidden", "true").children(
                  h.span.class("ui-pagination-ellipsis").children("…")
                )
          ),
          stepItem("next", props.nextLabel ?? "Next", current + 1, atEnd, false),
          props.showFirstLast === true &&
            stepItem("last", props.lastLabel ?? "Last", pageCount, atEnd, false)
        )
    )
}
