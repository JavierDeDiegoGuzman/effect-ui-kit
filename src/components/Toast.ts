/**
 * Toast: a short notification in a corner that goes away by itself.
 *
 * The app owns the list; `Toaster` is only where it shows: one
 * `section.ui-toaster` in the top layer (`.popover("manual", true)`), so
 * notifications stay above modal dialogs, stacked newest last.
 *
 * - `Toast` is a component, because each one owns its own timer. It pauses
 *   while the pointer or focus is inside (WCAG 2.2.1) and, when the timer
 *   had already run out, dismisses on the way out.
 * - Controlled: the app decides what is shown. `Dismissed` (the × or the
 *   timer) and `Acted` (the action button) are requests; the app removes the
 *   toast, so nothing in the DOM is the truth.
 * - ARIA: `role="status"` politely, `role="alert"` for `danger`. `ok` and
 *   `warn` add a small colour-coded dot, so colour only carries meaning
 *   where there is one.
 *
 * ```ts
 * Toaster(h, {
 *   children: toasts.map((toast) =>
 *     Toast(h, {
 *       key: toast.id,
 *       props: { id: toast.id, text: toast.text, tone: toast.tone },
 *       onEmit: {
 *         Dismissed: () => Message.DismissedToast({ id: toast.id }),
 *         Acted: () => Message.ActedToast({ id: toast.id })
 *       }
 *     })
 *   )
 * })
 * ```
 */
import { Command, UiSchema } from "@effect/ui"
import type { View } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"

export interface ToasterProps<Msg, C extends View.Children<Msg>> {
  /** Names the region for screen readers. Defaults to "Notifications". */
  readonly label?: string | undefined
  /** The toasts, in order: the newest last, so it sits at the bottom of the stack. */
  readonly children: C
}

export const ToastProps = Schema.Struct({
  /** Unique among the toasts on screen; also the child's key and the element's id (`ui-toast-<id>`). */
  id: Schema.String,
  /** A bold first line. Optional. */
  title: Schema.optional(Schema.String),
  /** The message itself. */
  text: Schema.String,
  /** The meaning of the message. Defaults to "neutral". */
  tone: Schema.optional(Schema.Literals(["neutral", "danger", "ok", "warn"])),
  /** How long it shows, in ms, while nothing pauses it. Defaults to 5000; `0` keeps it until dismissed. Read when it mounts. */
  duration: Schema.optional(Schema.Number),
  /** A small button next to the message, such as "Retry". Emits `Acted`. */
  actionLabel: Schema.optional(Schema.String)
})
export type ToastProps = typeof ToastProps.Type

export const ToastMessage = UiSchema.TaggedEnum({
  /** The timer ran out. */
  Elapsed: {},
  PointerEntered: {},
  PointerLeft: {},
  FocusEntered: {},
  FocusLeft: {},
  ClickedAction: {},
  ClickedDismiss: {}
})

export const ToastEvents = UiSchema.TaggedEnum({
  /** The app should remove the toast: the timer ran out, or the × was pressed. */
  Dismissed: {},
  /** The action button was pressed. */
  Acted: {}
})

export const ToastModel = Schema.Struct({
  /** The pointer is over the toast: the timer is paused. */
  pointer: Schema.Boolean,
  /** Focus is inside the toast: the timer is paused. */
  focus: Schema.Boolean,
  /** The timer ran out while paused: the toast goes once neither holds it. */
  expired: Schema.Boolean
})
export type ToastModel = typeof ToastModel.Type

/** Waits out the toast's duration, then sends `Elapsed`. */
export const WaitBeforeDismissal = Command.make(
  "Toast/WaitBeforeDismissal",
  { args: { ms: Schema.Number } },
  ({ ms }) => Effect.sleep(ms).pipe(Effect.as(ToastMessage.Elapsed()))
)

/**
 * The corner notifications sit in: a landmark named by `label`, in the top
 * layer, so a modal dialog can't cover it. Fixed bottom-right, bottom-centre
 * on a narrow screen; newest last, so it stacks up from the bottom.
 */
export const Toaster = <Msg, C extends View.Children<Msg>>(h: Html.H<Msg>, props: ToasterProps<Msg, C>) =>
  h.section
    .class("ui-toaster")
    .attr("role", "region")
    .attr("aria-label", props.label ?? "Notifications")
    .popover("manual", true)
    .children(props.children)

export const Toast = Html.component({
  name: "Toast",
  props: ToastProps,
  model: ToastModel,
  message: ToastMessage,
  events: ToastEvents,
  restore: false
}).make({
  init: ($) => {
    const step = $.set({ pointer: false, focus: false, expired: false })
    const duration = $.props.duration ?? 5000
    return duration > 0 ? step.run(WaitBeforeDismissal.make({ ms: duration })) : step
  },
  update: ($, message) => {
    // Pointer and focus pause it separately: leaving with the pointer while focus is
    // still inside keeps it. `expired` is cleared so it can't be dismissed twice.
    const release = (field: "pointer" | "focus") => {
      const other = field === "pointer" ? $.model.focus : $.model.pointer
      return $.model.expired && !other
        ? $.evolve({ [field]: false, expired: false }).emit(ToastEvents.Dismissed())
        : $.evolve({ [field]: false })
    }
    const hold = (field: "pointer" | "focus") => $.model[field] ? $.model : $.evolve({ [field]: true })
    return ToastMessage.match(message, {
      // Paused: remember it ran out, so leaving dismisses. Otherwise it goes now.
      Elapsed: () => $.model.pointer || $.model.focus ? $.evolve({ expired: true }) : $.emit(ToastEvents.Dismissed()),
      PointerEntered: () => hold("pointer"),
      PointerLeft: () => release("pointer"),
      FocusEntered: () => hold("focus"),
      FocusLeft: () => release("focus"),
      ClickedAction: () => $.emit(ToastEvents.Acted()),
      ClickedDismiss: () => $.emit(ToastEvents.Dismissed())
    })
  },
  view: (h) => {
    const props = h.props
    const tone = props.tone ?? "neutral"
    const showDot = tone === "ok" || tone === "warn"
    return h.div
      .class("ui-toast", `ui-toast-${tone}`)
      .attr("id", `ui-toast-${props.id}`)
      .attr("role", tone === "danger" ? "alert" : "status")
      .on("pointerenter", ToastMessage.PointerEntered())
      .on("pointerleave", ToastMessage.PointerLeft())
      .on("focusin", ToastMessage.FocusEntered())
      .on("focusout", ({ within }) => within ? undefined : ToastMessage.FocusLeft())
      .children(
        showDot && h.span.class("ui-toast-dot").attr("aria-hidden", "true"),
        h.div.class("ui-toast-content").children(
          props.title !== undefined && h.strong.class("ui-toast-title").children(props.title),
          h.span.class("ui-toast-text").children(props.text)
        ),
        props.actionLabel !== undefined &&
          h.button.class("ui-toast-action").attr("type", "button")
            .on("click", ToastMessage.ClickedAction())
            .children(props.actionLabel),
        h.button.class("ui-toast-dismiss").attr("type", "button").attr("aria-label", "Dismiss")
          .on("click", ToastMessage.ClickedDismiss())
          .children("×")
      )
  }
})
