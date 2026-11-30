import { HtmlCommand } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Tree, TreeEvents, TreeItemRef } from "./Tree.ts"

const files = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "components",
        label: "components",
        children: [
          { id: "button", label: "Button.ts" },
          { id: "card", label: "Card.ts", disabled: true },
          { id: "switch", label: "Switch.ts" }
        ]
      },
      { id: "lib", label: "lib", children: [{ id: "format", label: "format.ts" }] },
      { id: "readme", label: "README.md" }
    ]
  },
  { id: "package", label: "package.json" }
]

const base = {
  id: "files",
  label: "Files",
  items: files,
  expanded: ["src", "components"],
  selected: ["button"]
}

const permissions = [
  {
    id: "project",
    label: "Project",
    children: [
      { id: "project-view", label: "View project" },
      { id: "project-edit", label: "Edit project" },
      { id: "project-delete", label: "Delete project", disabled: true }
    ]
  },
  { id: "team", label: "Team", children: [{ id: "team-view", label: "View team" }] }
]

const multiple = {
  id: "permissions",
  label: "Permissions",
  items: permissions,
  expanded: ["project", "team"],
  selected: ["project-view"],
  multiple: true
}

const item = (name: string) => HtmlLocator.role("treeitem", { name })

/** The chevron of a branch, which is the only part that toggles it. */
const chevron = (id: string) => Locator.attr("data-tree-toggle", id)

const row = (name: string) => Locator.text(name)

const focusOn = (id: string) => ({ pending }: { pending: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(
    pending.map((p) => (p as { readonly command: { readonly args: { readonly ref: { readonly key: string } } } }).command.args.ref.key),
    [TreeItemRef.at(id).key]
  )

const nothingEmitted = ({ emitted }: { readonly emitted: ReadonlyArray<unknown> }) =>
  assert.deepStrictEqual(emitted, [])

describe("Tree", () => {
  it("is a named tree with levels, positions and the open and selected states", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.expect(HtmlLocator.role("tree", { name: "Files" })).toHaveCount(1)
        .expect(HtmlLocator.role("tree", { name: "Files" })).toHaveAttribute("id", "files")
        .expect(HtmlLocator.role("tree", { name: "Files" })).toHaveAttribute("aria-multiselectable", false)
        .expect(item("src")).toHaveAttribute("aria-level", "1")
        .expect(item("src")).toHaveAttribute("aria-setsize", "2")
        .expect(item("src")).toHaveAttribute("aria-posinset", "1")
        .expect(item("src")).toHaveAttribute("aria-expanded", "true")
        .expect(item("src")).toHaveAttribute("aria-selected", "false")
        .expect(item("package.json")).toHaveAttribute("aria-posinset", "2")
        .expect(item("package.json")).toHaveAttribute("aria-expanded", false)
        .expect(item("components")).toHaveAttribute("aria-level", "2")
        .expect(item("Button.ts")).toHaveAttribute("aria-level", "3")
        .expect(item("Button.ts")).toHaveAttribute("aria-setsize", "3")
        .expect(item("Button.ts")).toHaveAttribute("aria-posinset", "1")
        .expect(item("Card.ts")).toHaveAttribute("aria-posinset", "2")
        .expect(item("Button.ts")).toHaveAttribute("aria-selected", "true")
        .expect(item("Button.ts")).toHaveAttribute("tabindex", "0")
        .expect(item("src")).toHaveAttribute("tabindex", "-1")
        .expect(item("Card.ts")).toHaveAttribute("aria-disabled", "true")
        .expect(item("Card.ts")).toHaveAttribute("tabindex", "-1")
    }).pipe(Effect.scoped, Effect.runSync))

  it("renders only the children of the open branches", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.expect(item("lib")).toHaveAttribute("aria-expanded", "false")
        .expect(item("format.ts")).toHaveCount(0)
      const open = yield* HtmlScene.make(Tree, { ...base, expanded: ["src", "components", "lib"] })
      open.expect(item("lib")).toHaveAttribute("aria-expanded", "true")
        .expect(item("format.ts")).toHaveAttribute("aria-level", "3")
    }).pipe(Effect.scoped, Effect.runSync))

  it("is a multi-selectable tree when multiple", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, multiple)
      s.expect(HtmlLocator.role("tree", { name: "Permissions" })).toHaveAttribute("aria-multiselectable", "true")
    }).pipe(Effect.scoped, Effect.runSync))

  it("has one tab stop: the selected row that shows, else the first row", () =>
    Effect.gen(function*() {
      const selected = yield* HtmlScene.make(Tree, { ...base, selected: ["readme"] })
      selected.expect(item("README.md")).toHaveAttribute("tabindex", "0")
        .expect(Locator.attr("tabindex", "0")).toHaveCount(1)
      // The selected row is inside a closed branch, so the first row takes it.
      const hidden = yield* HtmlScene.make(Tree, { ...base, selected: ["format"] })
      hidden.expect(item("src")).toHaveAttribute("tabindex", "0")
        .expect(Locator.attr("tabindex", "0")).toHaveCount(1)
      const none = yield* HtmlScene.make(Tree, { ...base, selected: [] })
      none.expect(item("src")).toHaveAttribute("tabindex", "0")
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on a row selects it and makes it the tab stop, without moving focus", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.click(row("Switch.ts"))
        .emitted(TreeEvents.Selected({ value: ["switch"] }))
        .expectNone()
        .expect(item("Switch.ts")).toHaveAttribute("tabindex", "0")
        .expect(item("Button.ts")).toHaveAttribute("tabindex", "-1")
      // Clicking a branch selects it without opening it.
      s.click(row("package.json")).emitted(TreeEvents.Selected({ value: ["package"] })).expectNone()
        .expect(item("package.json")).toHaveAttribute("aria-expanded", false)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on a disabled row does nothing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.click(row("Card.ts")).check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click on a chevron opens and closes the branch without selecting it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.click(chevron("lib"))
        .emitted(TreeEvents.Expanded({ value: ["src", "components", "lib"] }))
        .check(nothingEmitted)
        .props({ ...base, expanded: ["src", "components", "lib"] })
        .expect(item("format.ts")).toHaveCount(1)
        .click(chevron("lib"))
        .emitted(TreeEvents.Expanded({ value: ["src", "components"] }))
        .props({ ...base, expanded: ["src", "components"] })
        .expect(item("format.ts")).toHaveCount(0)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Down and Up move through the rows that show, disabled ones included", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("Button.ts"), "ArrowDown")
        .check(focusOn("card"))
        .resolve(HtmlCommand.Focus, { found: true })
        .check(nothingEmitted)
        .keydown(item("Card.ts"), "ArrowDown")
        .check(focusOn("switch"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Switch.ts"), "ArrowUp")
        .check(focusOn("card"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Button.ts"), "ArrowUp")
        .check(focusOn("components"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Down on the last row and Up on the first stay put", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, { ...base, expanded: ["src", "components"] })
      s.keydown(item("package.json"), "ArrowDown").expectNone().check(nothingEmitted)
        .keydown(item("src"), "ArrowUp").expectNone().check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Right opens a closed branch, then enters its first child, and does nothing on a leaf", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("lib"), "ArrowRight")
        .emitted(TreeEvents.Expanded({ value: ["src", "components", "lib"] }))
        .expectNone()
        .props({ ...base, expanded: ["src", "components", "lib"] })
        .keydown(item("lib"), "ArrowRight")
        .check(focusOn("format"))
        .resolve(HtmlCommand.Focus, { found: true })
      const leaf = yield* HtmlScene.make(Tree, base)
      leaf.keydown(item("README.md"), "ArrowRight").expectNone().check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Left closes an open branch, else goes to the parent", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("components"), "ArrowLeft")
        .emitted(TreeEvents.Expanded({ value: ["src"] }))
        .expectNone()
        .props({ ...base, expanded: ["src"] })
        .keydown(item("components"), "ArrowLeft")
        .check(focusOn("src"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("README.md"), "ArrowLeft")
        .check(focusOn("src"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("package.json"), "ArrowLeft")
        .expectNone()
        .check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Home and End go to the first and last row that show", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("Button.ts"), "Home")
        .check(focusOn("src"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("src"), "End")
        .check(focusOn("package"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("* opens every branch beside the focused row", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      // The siblings of components are lib, a closed branch, and README.md, a leaf.
      s.keydown(item("components"), "*")
        .emitted(TreeEvents.Expanded({ value: ["src", "components", "lib"] }))
        .expectNone()
      // src's siblings are leaves, so there is nothing to open.
      s.keydown(item("src"), "*").expectNone().check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("typing moves to the next row that starts with the letter", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("Button.ts"), "s")
        .check(focusOn("switch"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("Switch.ts"), "p")
        .check(focusOn("package"))
        .resolve(HtmlCommand.Focus, { found: true })
        .keydown(item("src"), "S")
        .check(focusOn("switch"))
        .resolve(HtmlCommand.Focus, { found: true })
    }).pipe(Effect.scoped, Effect.runSync))

  it("Space and Enter select the focused row in a single tree", () =>
    Effect.gen(function*() {
      const space = yield* HtmlScene.make(Tree, base)
      space.keydown(item("Switch.ts"), " ")
        .emitted(TreeEvents.Selected({ value: ["switch"] }))
        .expectNone()
        .expect(item("Switch.ts")).toHaveAttribute("tabindex", "0")
      const enter = yield* HtmlScene.make(Tree, base)
      enter.keydown(item("README.md"), "Enter")
        .emitted(TreeEvents.Selected({ value: ["readme"] }))
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("a disabled row can take focus but can't be selected", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("Card.ts"), "Enter").expectNone().check(nothingEmitted)
        .keydown(item("Card.ts"), " ").expectNone().check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("Space toggles in a multiple tree, and Enter selects only the focused row", () =>
    Effect.gen(function*() {
      const off = yield* HtmlScene.make(Tree, multiple)
      off.keydown(item("View project"), " ")
        .emitted(TreeEvents.Selected({ value: [] }))
        .expectNone()
      const on = yield* HtmlScene.make(Tree, multiple)
      on.keydown(item("Edit project"), " ")
        .emitted(TreeEvents.Selected({ value: ["project-view", "project-edit"] }))
        .expectNone()
      const enter = yield* HtmlScene.make(Tree, multiple)
      enter.keydown(item("View team"), "Enter")
        .emitted(TreeEvents.Selected({ value: ["team-view"] }))
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("Shift+Down and Shift+Up extend the selection from the anchor, skipping disabled rows", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, multiple)
      s.keydown(item("View project"), "ArrowDown", { shift: true })
        .emitted(TreeEvents.Selected({ value: ["project-view", "project-edit"] }))
        .check(focusOn("project-edit"))
        .resolve(HtmlCommand.Focus, { found: true })
        .props({ ...multiple, selected: ["project-view", "project-edit"] })
        // Delete project is disabled, so it takes the focus but joins no range.
        .keydown(item("Edit project"), "ArrowDown", { shift: true })
        .check(focusOn("project-delete"))
        .resolve(HtmlCommand.Focus, { found: true })
        .check(nothingEmitted)
        .keydown(item("Delete project"), "ArrowUp", { shift: true })
        .check(focusOn("project-edit"))
        .resolve(HtmlCommand.Focus, { found: true })
        .check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a Shift range starts at the anchor, not at the focused row", () =>
    Effect.gen(function*() {
      // Choosing a row sets the anchor; a plain arrow moves the focus and
      // leaves the anchor, so a later Shift range starts at the chosen row.
      const s = yield* HtmlScene.make(Tree, multiple)
      s.keydown(item("Edit project"), "Enter")
        .emitted(TreeEvents.Selected({ value: ["project-edit"] }))
        .props({ ...multiple, selected: ["project-edit"] })
        .keydown(item("Edit project"), "ArrowUp")
        .check(focusOn("project-view"))
        .resolve(HtmlCommand.Focus, { found: true })
        // The range runs from Edit project (the anchor) to itself, so it adds
        // nothing, though a range from the focused View project would.
        .keydown(item("View project"), "ArrowDown", { shift: true })
        .check(focusOn("project-edit"))
        .resolve(HtmlCommand.Focus, { found: true })
        .check(nothingEmitted)
    }).pipe(Effect.scoped, Effect.runSync))

  it("a click toggles in a multiple tree, and a Shift click extends from the anchor", () =>
    Effect.gen(function*() {
      const toggled = yield* HtmlScene.make(Tree, multiple)
      toggled.click(row("View project"))
        .emitted(TreeEvents.Selected({ value: [] }))
        .expectNone()
      const extended = yield* HtmlScene.make(Tree, multiple)
      extended.fire(row("View team"), "click", { shift: true })
        .emitted(TreeEvents.Selected({ value: ["project-view", "team-view"] }))
        .expectNone()
    }).pipe(Effect.scoped, Effect.runSync))

  it("leaves Escape, modified letters and Alt+Arrow to the browser", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Tree, base)
      s.keydown(item("Button.ts"), "Escape").expectIgnored()
        .keydown(item("Button.ts"), "a", { ctrl: true }).expectIgnored()
        .keydown(item("Button.ts"), "a", { meta: true }).expectIgnored()
        .keydown(item("Button.ts"), "ArrowRight", { alt: true }).expectIgnored()
    }).pipe(Effect.scoped, Effect.runSync))
})
