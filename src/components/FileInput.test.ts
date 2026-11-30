import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Locator } from "@effect/ui/testing"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"
import { checkFiles, FileInput } from "./FileInput.ts"

const Rejection = Schema.Struct({
  name: Schema.String,
  reasons: Schema.Array(Schema.Literals(["type", "size", "count"] as const))
})

const Message = UiSchema.TaggedEnum({
  ChoseFiles: { files: Schema.Array(Schema.instanceOf(File)), rejected: Schema.Array(Rejection) },
  Dragged: { dragging: Schema.Boolean }
})

const Harness = Html.component({
  name: "FileInputHarness",
  model: Schema.Struct({
    names: Schema.Array(Schema.String),
    rejected: Schema.Array(Rejection),
    dragging: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ names: [], rejected: [], dragging: false }),
  update: ($, message) =>
    Message.match(message, {
      ChoseFiles: ({ files, rejected }) =>
        $.evolve({
          names: (names) => [...names, ...files.map((file) => file.name)],
          rejected
        }),
      Dragged: ({ dragging }) => $.evolve({ dragging })
    }),
  view: (h, model) =>
    h.div(
      FileInput(h, {
        id: "photos",
        label: "Photos",
        accept: "image/*",
        multiple: true,
        maxFiles: 3,
        maxSize: 2_000_000,
        currentCount: model.names.length,
        dragging: model.dragging,
        onDraggingChange: (dragging) => Message.Dragged({ dragging }),
        onFiles: (files, rejected) => Message.ChoseFiles({ files, rejected }),
        description: "PNG or JPG, up to 2 MB.",
        buttonLabel: "Choose photos"
      }),
      h.p.attr("role", "status").children(
        [
          model.names.length === 0 ? "none" : model.names.join(", "),
          model.rejected.length === 0
            ? ""
            : model.rejected.map((rejection) => `${rejection.name}:${rejection.reasons.join("+")}`).join(", "),
          model.dragging ? "dragging" : "idle"
        ].filter((part) => part !== "").join(" | ")
      )
    )
})

const input = Locator.attr("id", "photos")

const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type })

describe("checkFiles", () => {
  it("matches a wildcard MIME type without case", () => {
    const result = checkFiles(
      [{ name: "a.png", type: "IMAGE/PNG", size: 10 }, { name: "b.txt", type: "text/plain", size: 10 }],
      { accept: "image/*" }
    )
    expect(result.accepted.map((entry) => entry.name)).toEqual(["a.png"])
    expect(result.rejected).toEqual([{ name: "b.txt", reasons: ["type"] }])
  })

  it("matches an exact MIME type without case, and a list of rules", () => {
    const result = checkFiles(
      [
        { name: "a.pdf", type: "application/pdf", size: 10 },
        { name: "b.png", type: "image/png", size: 10 },
        { name: "c.txt", type: "text/plain", size: 10 }
      ],
      { accept: "Application/PDF, .PNG", multiple: true }
    )
    expect(result.accepted.map((entry) => entry.name)).toEqual(["a.pdf", "b.png"])
    expect(result.rejected).toEqual([{ name: "c.txt", reasons: ["type"] }])
  })

  it("matches an extension from the filename, even when the type is empty", () => {
    const result = checkFiles(
      [{ name: "Report.PDF", type: "", size: 10 }, { name: "report.pdf.txt", type: "", size: 10 }],
      { accept: ".pdf" }
    )
    expect(result.accepted.map((entry) => entry.name)).toEqual(["Report.PDF"])
    expect(result.rejected).toEqual([{ name: "report.pdf.txt", reasons: ["type"] }])
  })

  it("accepts every file without accept, and every reason that applies", () => {
    const result = checkFiles(
      [{ name: "a.txt", type: "text/plain", size: 11 }, { name: "b.txt", type: "text/plain", size: 10 }],
      { accept: "image/*", maxSize: 10 }
    )
    expect(result.accepted).toEqual([])
    expect(result.rejected).toEqual([{ name: "a.txt", reasons: ["type", "size"] }, { name: "b.txt", reasons: ["type"] }])
    expect(checkFiles([{ name: "c.txt", type: "", size: 99 }], {}).accepted.map((entry) => entry.name)).toEqual(["c.txt"])
  })

  it("counts the files the app holds against maxFiles, and a rejected file takes no place", () => {
    const result = checkFiles(
      [
        { name: "bad.txt", type: "text/plain", size: 10 },
        { name: "a.png", type: "image/png", size: 10 },
        { name: "b.png", type: "image/png", size: 10 }
      ],
      { accept: "image/*", maxFiles: 2, current: 1, multiple: true }
    )
    expect(result.accepted.map((entry) => entry.name)).toEqual(["a.png"])
    expect(result.rejected).toEqual([
      { name: "bad.txt", reasons: ["type"] },
      { name: "b.png", reasons: ["count"] }
    ])
  })

  it("accepts only the first file without multiple", () => {
    const result = checkFiles(
      [{ name: "a.png", type: "image/png", size: 10 }, { name: "b.png", type: "image/png", size: 10 }],
      { accept: "image/*" }
    )
    expect(result.accepted.map((entry) => entry.name)).toEqual(["a.png"])
    expect(result.rejected).toEqual([{ name: "b.png", reasons: ["count"] }])
  })
})

describe("FileInput", () => {
  it("names the input by its label, not by the button, and links its description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(Locator.attr("aria-labelledby", "photos-label")).toExist()
        .expect(Locator.attr("aria-describedby", "photos-description")).toExist()
      s.expect(input).toExist()
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports the accepted files a pick holds", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.expect(HtmlLocator.role("status")).toHaveText("none | idle")
        .change(input, { files: [file("a.png", "image/png"), file("b.png", "image/png")] })
        .expect(HtmlLocator.role("status")).toHaveText("a.png, b.png | idle")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports a rejected type with its reason", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.change(input, { files: [file("notes.txt", "text/plain")] })
        .expect(HtmlLocator.role("status")).toHaveText("none | notes.txt:type | idle")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports a mixed pick in one message: the accepted files and the rejected ones with reasons", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.change(input, { files: [file("a.png", "image/png"), file("notes.txt", "text/plain")] })
        .expect(HtmlLocator.role("status")).toHaveText("a.png | notes.txt:type | idle")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports a rejected size and a full list", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.change(input, { files: [file("big.png", "image/png", 2_000_001)] })
        .expect(HtmlLocator.role("status")).toHaveText("none | big.png:size | idle")
        .change(input, { files: [file("a.png", "image/png"), file("b.png", "image/png"), file("c.png", "image/png")] })
        .expect(HtmlLocator.role("status")).toHaveText("a.png, b.png, c.png | idle")
        .change(input, { files: [file("d.png", "image/png")] })
        .expect(HtmlLocator.role("status")).toHaveText("a.png, b.png, c.png | d.png:count | idle")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports a dropped file", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.drop(input, { files: [file("a.png", "image/png")] })
        .expect(HtmlLocator.role("status")).toHaveText("a.png | idle")
    }).pipe(Effect.scoped, Effect.runSync))

  it("reports a drag entering and leaving the zone", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Harness, {})
      s.fire(input, "dragenter")
        .expect(HtmlLocator.role("status")).toHaveText("none | dragging")
        .fire(input, "dragleave")
        .expect(HtmlLocator.role("status")).toHaveText("none | idle")
    }).pipe(Effect.scoped, Effect.runSync))
})
