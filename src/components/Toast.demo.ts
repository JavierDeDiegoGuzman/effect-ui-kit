import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "./Button.ts"
import { Toast, Toaster } from "./Toast.ts"

const Tone = Schema.Literals(["neutral", "danger", "ok", "warn"])

const ToastItem = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  text: Schema.String,
  tone: Tone,
  duration: Schema.Number,
  actionLabel: Schema.optional(Schema.String)
})

const Message = UiSchema.TaggedEnum({
  ClickedSave: {},
  ClickedFail: {},
  ClickedInfo: {},
  DismissedToast: { id: Schema.Number },
  ActedToast: { id: Schema.Number }
})

export const title = "Toast"

const saved = (id: number): typeof ToastItem.Type => ({
  id,
  title: "Saved",
  text: "Your changes are saved.",
  tone: "ok",
  duration: 4000
})

const failed = (id: number): typeof ToastItem.Type => ({
  id,
  title: "Couldn't save",
  text: "Check your connection and try again.",
  tone: "danger",
  duration: 0,
  actionLabel: "Retry"
})

const copied = (id: number): typeof ToastItem.Type => ({
  id,
  title: "Copied",
  text: "Link copied to the clipboard.",
  tone: "neutral",
  duration: 2000
})

const without = (toasts: ReadonlyArray<typeof ToastItem.Type>, id: number) => toasts.filter((toast) => toast.id !== id)

export const Demo = Html.component({
  name: "ToastDemo",
  model: Schema.Struct({ nextId: Schema.Number, toasts: Schema.Array(ToastItem), last: Schema.String }),
  message: Message
}).make({
  init: () => ({ nextId: 1, toasts: [], last: "" }),
  update: ($, message) =>
    Message.match(message, {
      ClickedSave: () => $.evolve({ nextId: $.model.nextId + 1, toasts: [...$.model.toasts, saved($.model.nextId)] }),
      ClickedFail: () => $.evolve({ nextId: $.model.nextId + 1, toasts: [...$.model.toasts, failed($.model.nextId)] }),
      ClickedInfo: () => $.evolve({ nextId: $.model.nextId + 1, toasts: [...$.model.toasts, copied($.model.nextId)] }),
      DismissedToast: ({ id }) => $.evolve({ toasts: without($.model.toasts, id), last: "" }),
      ActedToast: ({ id }) => $.evolve({ toasts: without($.model.toasts, id), last: `Retried the save from toast ${id}.` })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Button(h, { label: "Save", onClick: Message.ClickedSave() }),
        Button(h, { label: "Fail", variant: "danger", onClick: Message.ClickedFail() }),
        Button(h, { label: "Info", onClick: Message.ClickedInfo() })
      ),
      h.p.class("demo-note").children(model.last),
      Toaster(h, {
        children: model.toasts.map((toast) =>
          Toast(h, {
            key: String(toast.id),
            props: {
              id: String(toast.id),
              title: toast.title,
              text: toast.text,
              tone: toast.tone,
              duration: toast.duration,
              actionLabel: toast.actionLabel
            },
            onEmit: {
              Dismissed: () => Message.DismissedToast({ id: toast.id }),
              Acted: () => Message.ActedToast({ id: toast.id })
            }
          })
        )
      })
    )
})
