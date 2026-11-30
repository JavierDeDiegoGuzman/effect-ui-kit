/**
 * Tree: a hierarchy of rows that open, close and are chosen.
 *
 * It follows the WAI-ARIA tree view pattern and the roving-focus pattern of
 * the kit (see "Layers and focus" in AGENTS.md), as Listbox and Tabs do: the
 * rows take focus, one holds the tab stop, and the parent owns which branches
 * are open and what is chosen.
 *
 * - Controlled: `expanded` and `selected` come in props; opening or closing a
 *   branch emits `Expanded({ value })` and choosing a row emits
 *   `Selected({ value })`. The Model keeps the focused row and the anchor a
 *   Shift range starts from, which nobody outside the component stores.
 * - Single: Enter, Space or a click chooses the focused row, alone. The
 *   arrows only move the focus.
 * - Multiple: Space or a click toggles the row, Enter chooses only it, and
 *   Shift with ArrowDown or ArrowUp extends the selection from the anchor.
 * - Keyboard: Down/Up move through the rows that show, Right opens a branch
 *   and then enters it, Left closes it and then goes to its parent,
 *   Home/End jump to the first and last row, `*` opens the focused row's
 *   sibling branches, and typing moves to the next row that starts with the
 *   letter.
 * - Focus: one tab stop, on the focused row, else the first selected row
 *   that shows, else the first row. Disabled rows can be focused but not
 *   chosen, and their click does nothing.
 * - ARIA: a `tree` named by `label`, with `treeitem`s that say their level,
 *   their place among their siblings, whether they are open and whether they
 *   are selected, and a `group` holding the children of an open branch.
 *
 * ```ts
 * Tree(h, {
 *   props: { id: "files", label: "Files", items, expanded, selected },
 *   onEmit: {
 *     Expanded: ({ value }) => Message.ExpandedFiles({ value }),
 *     Selected: ({ value }) => Message.SelectedFile({ value })
 *   }
 * })
 * ```
 */
import { Component, UiSchema } from "@effect/ui"
import type { View } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { Schema } from "effect"

/** A row and, when it's a branch, the rows inside it. */
export interface TreeItem {
  /** Identifies the row in `expanded` and `selected`. Unique in the tree. */
  readonly id: string
  readonly label: string
  /** The rows inside it. Present, and not empty, makes it a branch. */
  readonly children?: ReadonlyArray<TreeItem> | undefined
  /** Focusable, but it can't be opened or chosen. */
  readonly disabled?: boolean | undefined
}

/** The recursive item schema. `TreeItem` types it by hand, since it refers to itself. */
export const TreeItemSchema: Schema.Codec<TreeItem> = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  children: Schema.optional(Schema.Array(Schema.suspend((): Schema.Codec<TreeItem> => TreeItemSchema))),
  disabled: Schema.optional(Schema.Boolean)
})

export const TreeProps = Schema.Struct({
  /** The tree element's id. Unique on the page. */
  id: Schema.String,
  /** Names the tree for screen readers. */
  label: Schema.String,
  items: Schema.Array(TreeItemSchema),
  /** The ids of the open branches, in the items' order. */
  expanded: Schema.Array(Schema.String),
  /** The ids of the chosen rows, in the items' order. */
  selected: Schema.Array(Schema.String),
  /** Several rows may be chosen at once. Otherwise one at most. */
  multiple: Schema.optional(Schema.Boolean)
})
export type TreeProps = typeof TreeProps.Type

/** The row that has focus, and the row a Shift range starts from. */
const TreeModel = Schema.Struct({
  /** The row that has focus, and holds the tab stop. */
  focused: Schema.NullOr(Schema.String),
  /** The row a Shift range starts from: the last one chosen. */
  anchor: Schema.NullOr(Schema.String)
})

export const TreeMessage = UiSchema.TaggedEnum({
  ClickedRow: { id: Schema.String, shift: Schema.Boolean },
  ClickedChevron: { id: Schema.String },
  PressedKey: { id: Schema.String, key: Schema.String, shift: Schema.Boolean }
})
export type TreeMessage = typeof TreeMessage.Type

export const TreeEvents = UiSchema.TaggedEnum({
  Expanded: { value: Schema.Array(Schema.String) },
  Selected: { value: Schema.Array(Schema.String) }
})
export type TreeEvents = typeof TreeEvents.Type

/** The row elements, one per id: `TreeItemRef.at(id)`. */
export const TreeItemRef = Html.ref("Tree.item", "li")

const silent = () => Component.noop

const isLetter = (key: string) => key.length === 1 && key !== " " && key !== "*"

/** The keys the tree takes, so Escape and the rest stay with the page. */
const handledKey = (key: string) =>
  key === "ArrowDown" ||
  key === "ArrowUp" ||
  key === "ArrowLeft" ||
  key === "ArrowRight" ||
  key === "Home" ||
  key === "End" ||
  key === "*" ||
  key === "Enter" ||
  key === " " ||
  isLetter(key)

/** A row that shows, with the shape its ARIA needs. */
interface TreeRow {
  readonly item: TreeItem
  /** 1 at the top level. */
  readonly level: number
  /** The branch it sits in, or null at the top level. */
  readonly parent: TreeItem | null
  /** The rows it sits beside, in order. */
  readonly siblings: ReadonlyArray<TreeItem>
  /** Its place among its siblings, from 1. */
  readonly posinset: number
  /** How many rows share its parent. */
  readonly setsize: number
}

const isBranch = (item: TreeItem): item is TreeItem & { readonly children: ReadonlyArray<TreeItem> } =>
  item.children !== undefined && item.children.length > 0

/**
 * The rows in tree order. Only the children of open branches are included,
 * unless `expanded` is null, which visits the whole hierarchy for ordering.
 */
const rowsOf = (
  items: ReadonlyArray<TreeItem>,
  expanded: ReadonlySet<string> | null
): ReadonlyArray<TreeRow> => {
  const rows: Array<TreeRow> = []
  const walk = (siblings: ReadonlyArray<TreeItem>, level: number, parent: TreeItem | null) => {
    siblings.forEach((item, index) => {
      rows.push({ item, level, parent, siblings, posinset: index + 1, setsize: siblings.length })
      if (isBranch(item) && (expanded === null || expanded.has(item.id))) {
        walk(item.children, level + 1, item)
      }
    })
  }
  walk(items, 1, null)
  return rows
}

/** The row the key moves to from `from` in the rows that show, wrapping for typing only. */
const typeahead = (rows: ReadonlyArray<TreeRow>, from: string, key: string): string | null => {
  const start = rows.findIndex((row) => row.item.id === from)
  for (let n = 1; n <= rows.length; n++) {
    const row = rows[(start + n + rows.length) % rows.length]!
    if (row.item.label.toLowerCase().startsWith(key.toLowerCase())) return row.item.id
  }
  return null
}

/** The enabled ids between two rows, both included, in the rows' order. */
const range = (rows: ReadonlyArray<TreeRow>, from: string, to: string): ReadonlyArray<string> => {
  const start = rows.findIndex((row) => row.item.id === from)
  const end = rows.findIndex((row) => row.item.id === to)
  if (start < 0 || end < 0) return [to]
  return rows
    .slice(Math.min(start, end), Math.max(start, end) + 1)
    .filter((row) => row.item.disabled !== true)
    .map((row) => row.item.id)
}

interface Change {
  /** The selection to request, when it changes. */
  readonly values?: ReadonlyArray<string>
  /** The open branches to request, when they change. */
  readonly expanded?: ReadonlyArray<string>
  /** The row to make the tab stop. */
  readonly focused?: string | undefined
  /** The row a later Shift range starts from. */
  readonly anchor?: string | undefined
  /** Move focus with a Command. A click leaves it to the browser. */
  readonly moveFocus?: boolean
}

/** The chevron of a branch, and the space a leaf leaves where it would be. */
const TreeChevron = (h: Html.H<TreeMessage>, item: TreeItem) =>
  isBranch(item)
    ? h.span
      .class("ui-tree-chevron")
      .attr("aria-hidden", "true")
      .attr("data-tree-toggle", item.id)
      .on("click", TreeMessage.ClickedChevron({ id: item.id }))
      .children(
        h.svg
          .attrs({
            viewBox: "0 0 16 16",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "1.5",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true"
          })
          .children(h.path.attr("d", "M6 3.5l4.5 4.5L6 12.5"))
      )
    : h.span.class("ui-tree-chevron", "is-spacer").attr("aria-hidden", "true")

/** A folder for a branch and a page for a leaf. */
const TreeIcon = (h: Html.H<TreeMessage>, item: TreeItem) =>
  h.svg
    .class("ui-tree-icon")
    .attrs({
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.25",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    })
    .children(
      isBranch(item)
        ? h.path.attr("d", "M2 4.5h3.2l1.5 1.7H14v6.3H2z")
        : [
          h.path.attr("d", "M4 2.5h5l3 3v8H4z"),
          h.path.attr("d", "M9 2.5v3h3")
        ]
    )

interface TreeRowsInput {
  readonly items: ReadonlyArray<TreeItem>
  readonly expanded: ReadonlyArray<string>
  readonly selected: ReadonlyArray<string>
  /** The id of the row that holds the tab stop. */
  readonly stop: string | undefined
  readonly level: number
}

/** Every row, nested in the open branches, as markup. */
const TreeRows = (
  h: Html.H<TreeMessage>,
  input: TreeRowsInput
): ReadonlyArray<View.Content<TreeMessage>> => {
  const expanded = new Set(input.expanded)
  const selected = new Set(input.selected)
  const rows = (siblings: ReadonlyArray<TreeItem>, level: number): ReadonlyArray<View.Content<TreeMessage>> =>
    siblings.map((item, index) => {
      const branch = isBranch(item)
      const open = branch && expanded.has(item.id)
      const chosen = selected.has(item.id)
      const disabled = item.disabled === true
      return h.li
        .ref(TreeItemRef.at(item.id))
        .class(
          "ui-tree-item",
          branch && "is-branch",
          open && "is-expanded",
          chosen && "is-selected",
          disabled && "is-disabled"
        )
        .attr("role", "treeitem")
        .attr("aria-label", item.label)
        .attr("aria-level", String(level))
        .attr("aria-setsize", String(siblings.length))
        .attr("aria-posinset", String(index + 1))
        .attr("aria-expanded", branch ? (open ? "true" : "false") : undefined)
        .attr("aria-selected", chosen ? "true" : "false")
        .attr("aria-disabled", disabled ? "true" : undefined)
        .attr("tabindex", item.id === input.stop ? "0" : "-1")
        .on(
          "keydown",
          ({ key, shift, ctrl, meta, alt, composing }) =>
            composing || alt || ctrl || meta || !handledKey(key)
              ? undefined
              : TreeMessage.PressedKey({ id: item.id, key, shift }),
          { preventDefault: true }
        )
        .children(
          h.div
            .class("ui-tree-row")
            .style({ paddingInlineStart: `${level * 16}px` })
            .on("click", ({ shift }) => TreeMessage.ClickedRow({ id: item.id, shift }))
            .children(
              TreeChevron(h, item),
              TreeIcon(h, item),
              h.span.class("ui-tree-label").children(item.label)
            ),
          open
            ? h.ul
              .class("ui-tree-group")
              .attr("role", "group")
              .children(rows(item.children, level + 1))
            : undefined
        )
    })
  return rows(input.items, input.level)
}

export const Tree = Html.component({
  name: "Tree",
  props: TreeProps,
  model: TreeModel,
  message: TreeMessage,
  events: TreeEvents,
  restore: false
}).make({
  init: () => ({ focused: null, anchor: null }),
  update: ($, message) => {
    const props = $.props
    const multiple = props.multiple === true
    const expandedSet = new Set(props.expanded)
    const visible = rowsOf(props.items, expandedSet)
    const all = rowsOf(props.items, null)
    // The value is always in the items' order.
    const ordered = (rows: ReadonlyArray<TreeRow>, values: Iterable<string>, onlyBranches = false) => {
      const wanted = new Set(values)
      return rows
        .filter((row) => wanted.has(row.item.id) && (!onlyBranches || isBranch(row.item)))
        .map((row) => row.item.id)
    }
    const sameList = (values: ReadonlyArray<string>, previous: ReadonlyArray<string>) =>
      values.length === previous.length && values.every((value) => previous.includes(value))
    const withExpanded = (adds: Iterable<string>, removes: ReadonlyArray<string>) => {
      const next = new Set(props.expanded)
      for (const id of removes) next.delete(id)
      for (const id of adds) next.add(id)
      return ordered(all, next, true)
    }
    const apply = ({ values, expanded, focused, anchor, moveFocus }: Change) => {
      const step = $.evolve({
        focused: focused === undefined ? $.model.focused : focused,
        anchor: anchor === undefined ? $.model.anchor : anchor
      })
      const moved = focused === undefined || moveFocus === false
        ? step
        : step.run(HtmlCommand.focus(TreeItemRef.at(focused), silent))
      const expandedStep = expanded === undefined || sameList(expanded, props.expanded)
        ? moved
        : moved.emit(TreeEvents.Expanded({ value: expanded }))
      if (values === undefined) return expandedStep
      const next = ordered(all, values)
      return sameList(next, props.selected) ? expandedStep : expandedStep.emit(TreeEvents.Selected({ value: next }))
    }
    const rowOf = (id: string) => visible.find((row) => row.item.id === id)
    const itemOf = (id: string) => all.find((row) => row.item.id === id)?.item
    const anchorFrom = (id: string) => $.model.anchor ?? id
    const select = (id: string) => apply({ values: [id], focused: id, anchor: id, moveFocus: false })
    const toggle = (id: string) => {
      const values = new Set(props.selected)
      if (values.has(id)) values.delete(id)
      else values.add(id)
      return apply({ values: [...values], focused: id, anchor: id, moveFocus: false })
    }

    return TreeMessage.match(message, {
      ClickedRow: ({ id, shift }) => {
        const item = itemOf(id)
        if (item === undefined || item.disabled === true) return $.model
        if (!multiple) return select(id)
        // A Shift click starts at the last row chosen, or at the one pressed.
        if (!shift) return toggle(id)
        const from = anchorFrom(id)
        return apply({
          values: [...props.selected, ...range(visible, from, id)],
          focused: id,
          anchor: from,
          moveFocus: false
        })
      },
      ClickedChevron: ({ id }) => {
        const row = rowOf(id)
        if (row === undefined || row.item.disabled === true || !isBranch(row.item)) return $.model
        return expandedSet.has(id)
          ? apply({ expanded: withExpanded([], [id]) })
          : apply({ expanded: withExpanded([id], []) })
      },
      PressedKey: ({ id, key, shift }) => {
        const row = rowOf(id)
        if (row === undefined) return $.model
        const index = visible.indexOf(row)
        const item = row.item
        if (isLetter(key)) {
          const found = typeahead(visible, id, key)
          return found === null || found === id ? $.model : apply({ focused: found })
        }
        if (key === "Home" || key === "End") {
          const target = key === "Home" ? visible[0] : visible[visible.length - 1]
          return target === undefined || target.item.id === id ? $.model : apply({ focused: target.item.id })
        }
        if (key === "ArrowDown" || key === "ArrowUp") {
          const next = visible[index + (key === "ArrowDown" ? 1 : -1)]
          if (next === undefined) return $.model
          if (!multiple || !shift) return apply({ focused: next.item.id })
          // A Shift range extends the selection from the anchor, and never wraps.
          const from = anchorFrom(id)
          return apply({
            values: [...props.selected, ...range(visible, from, next.item.id)],
            focused: next.item.id,
            anchor: from
          })
        }
        if (key === "ArrowRight") {
          if (!isBranch(item) || item.disabled === true) return $.model
          if (!expandedSet.has(id)) return apply({ expanded: withExpanded([id], []) })
          return apply({ focused: item.children[0]!.id })
        }
        if (key === "ArrowLeft") {
          if (isBranch(item) && expandedSet.has(id)) return apply({ expanded: withExpanded([], [id]) })
          return row.parent === null ? $.model : apply({ focused: row.parent.id })
        }
        if (key === "*") {
          const adds = row.siblings
            .filter((sibling) => isBranch(sibling) && sibling.disabled !== true && !expandedSet.has(sibling.id))
            .map((sibling) => sibling.id)
          return adds.length === 0 ? $.model : apply({ expanded: withExpanded(adds, []) })
        }
        if (key === " " || key === "Enter") {
          if (item.disabled === true) return $.model
          if (key === " " && multiple) return toggle(id)
          return select(id)
        }
        return $.model
      }
    })
  },
  view: (h, model) => {
    const props = h.props
    const multiple = props.multiple === true
    const visible = rowsOf(props.items, new Set(props.expanded))
    const isSelected = (id: string) => props.selected.includes(id)
    // The focused row holds the tab stop; if it can't, the first selected row
    // that shows does, else the first row.
    const focusedStop = visible.find((row) => row.item.id === model.focused)
    const selectedStop = visible.find((row) => isSelected(row.item.id) && row.item.disabled !== true)
    const stop = (focusedStop ?? selectedStop ?? visible[0])?.item.id
    return h.ul
      .class("ui-tree")
      .attr("id", props.id)
      .attr("role", "tree")
      .attr("aria-label", props.label)
      .attr("aria-multiselectable", multiple ? "true" : undefined)
      .children(
        TreeRows(h, {
          items: props.items,
          expanded: props.expanded,
          selected: props.selected,
          stop,
          level: 1
        })
      )
  }
})
