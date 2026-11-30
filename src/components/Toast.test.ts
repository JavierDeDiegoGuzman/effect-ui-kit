import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect } from "effect"
import { assert, describe, it } from "vitest"
import { Toast, ToastEvents, ToastMessage, WaitBeforeDismissal } from "./Toast.ts"

const toast = { id: "t", text: "Your changes are saved." }
const status = () => HtmlLocator.role("status")

describe("Toast", () => {
  it("is a status with its title and text, and its timer is pending until it elapses", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, { ...toast, title: "Saved" })
      s.expect(status()).toHaveText(/Saved/)
        .expect(status()).toHaveText(/Your changes are saved\./)
        .expect(status()).toHaveAttribute("id", "ui-toast-t")
        .expectHas(WaitBeforeDismissal)
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("the timer lasts the duration it is given, five seconds by default", () =>
    Effect.gen(function*() {
      const short = yield* HtmlScene.make(Toast, { ...toast, duration: 2000 })
      short.check(({ pending }) => assert.deepStrictEqual(pending[0]!.command.args, { ms: 2000 }))
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        .emitted(ToastEvents.Dismissed())
      const standard = yield* HtmlScene.make(Toast, toast)
      standard.check(({ pending }) => assert.deepStrictEqual(pending[0]!.command.args, { ms: 5000 }))
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("duration 0 starts no timer: it stays until dismissed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, { ...toast, duration: 0 })
      s.expectNone()
        .click(HtmlLocator.role("button", { name: "Dismiss" }))
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("a danger toast is an alert, and its action emits Acted without dismissing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, {
        id: "t",
        tone: "danger",
        title: "Couldn't save",
        text: "Check your connection and try again.",
        actionLabel: "Retry",
        duration: 0
      })
      s.expect(HtmlLocator.role("alert")).toHaveText(/Couldn't save/)
        .click(HtmlLocator.role("button", { name: "Retry" }))
        .emitted(ToastEvents.Acted())
        .expect(HtmlLocator.role("alert")).toHaveCount(1)
        .click(HtmlLocator.role("button", { name: "Dismiss" }))
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("hovering pauses the timer, and leaving after it ran out dismisses it once", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, toast)
      s.keepPending(WaitBeforeDismissal)
        .fire(status(), "pointerenter")
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        // It ran out while paused: still there, and nothing emitted yet.
        .expectNone()
        .expect(status()).toHaveCount(1)
        .fire(status(), "pointerleave")
        .emitted(ToastEvents.Dismissed())
        // Once, not on every later leave: the end check fails on a second `Dismissed`.
        .fire(status(), "pointerleave")
    }).pipe(Effect.scoped, Effect.runSync))

  it("focus inside pauses it, focus moving to another control stays inside, and the action works", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, { ...toast, duration: 0, actionLabel: "Retry" })
      s.fire(status(), "focusin", { within: true })
        // Focus moved to another control of the toast: it's still inside.
        .fire(status(), "focusout", { within: true })
        .expectIgnored()
        .click(HtmlLocator.role("button", { name: "Retry" }))
        .emitted(ToastEvents.Acted())
        .click(HtmlLocator.role("button", { name: "Dismiss" }))
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("a paused timer that runs out dismisses when focus leaves", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, toast)
      s.keepPending(WaitBeforeDismissal)
        .fire(status(), "focusin", { within: true })
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        .expectNone()
        .fire(status(), "focusout", { within: false })
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))

  it("the pointer leaving while focus is still inside keeps it; it goes when focus leaves too", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Toast, toast)
      s.keepPending(WaitBeforeDismissal)
        .fire(status(), "focusin", { within: true })
        .fire(status(), "pointerenter")
        .resolve(WaitBeforeDismissal, ToastMessage.Elapsed())
        .fire(status(), "pointerleave")
        .expectNone()
        .fire(status(), "focusout", { within: false })
        .emitted(ToastEvents.Dismissed())
    }).pipe(Effect.scoped, Effect.runSync))
})
