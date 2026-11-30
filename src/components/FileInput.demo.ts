import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Alert } from "./Alert.ts"
import { Button } from "./Button.ts"
import { type FileRejection, FileInput } from "./FileInput.ts"

const Chosen = Schema.Struct({ name: Schema.String, size: Schema.Number })

const Rejection = Schema.Struct({
  name: Schema.String,
  reasons: Schema.Array(Schema.Literals(["type", "size", "count"] as const))
})

const Message = UiSchema.TaggedEnum({
  ChoseImages: { files: Schema.Array(Schema.instanceOf(File)) },
  RejectedImages: { rejected: Schema.Array(Rejection) },
  DraggedImages: { dragging: Schema.Boolean },
  RemovedImage: { index: Schema.Number },
  ChosePdf: { files: Schema.Array(Schema.instanceOf(File)) },
  RejectedPdf: { rejected: Schema.Array(Rejection) },
  DraggedPdf: { dragging: Schema.Boolean },
  ChoseArchive: { files: Schema.Array(Schema.instanceOf(File)) },
  DraggedArchive: { dragging: Schema.Boolean },
  DismissedRejections: {}
})

const MaxImageSize = 2 * 1024 * 1024
const MaxImages = 3

const formatSize = (bytes: number): string =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${Math.round(bytes / 1024)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const reasonText = (reason: FileRejection["reasons"][number]): string =>
  reason === "type" ? "not an accepted type" : reason === "size" ? "larger than 2 MB" : `over the ${MaxImages}-file limit`

const rejectionText = (rejected: ReadonlyArray<FileRejection>): string =>
  rejected.map((rejection) => `${rejection.name}: ${rejection.reasons.map(reasonText).join(" and ")}`).join("; ")

export const title = "FileInput"

export const Demo = Html.component({
  name: "FileInputDemo",
  model: Schema.Struct({
    images: Schema.Array(Chosen),
    rejectedImages: Schema.Array(Rejection),
    draggingImages: Schema.Boolean,
    pdf: Schema.NullOr(Chosen),
    rejectedPdf: Schema.Array(Rejection),
    draggingPdf: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({
    images: [],
    rejectedImages: [],
    draggingImages: false,
    pdf: null,
    rejectedPdf: [],
    draggingPdf: false
  }),
  update: ($, message) =>
    Message.match(message, {
      ChoseImages: ({ files }) =>
        $.evolve({
          images: (images) =>
            [...images, ...files.map((file) => ({ name: file.name, size: file.size }))].slice(0, MaxImages),
          rejectedImages: []
        }),
      RejectedImages: ({ rejected }) => $.evolve({ rejectedImages: rejected }),
      DraggedImages: ({ dragging }) => $.evolve({ draggingImages: dragging }),
      RemovedImage: ({ index }) => $.evolve({ images: (images) => images.filter((_, at) => at !== index) }),
      ChosePdf: ({ files }) =>
        $.evolve({
          pdf: files[0] === undefined ? null : { name: files[0].name, size: files[0].size },
          rejectedPdf: []
        }),
      RejectedPdf: ({ rejected }) => $.evolve({ rejectedPdf: rejected }),
      DraggedPdf: ({ dragging }) => $.evolve({ draggingPdf: dragging }),
      ChoseArchive: ({ files }) =>
        $.evolve({
          pdf: files[0] === undefined ? null : { name: files[0].name, size: files[0].size },
          rejectedPdf: []
        }),
      DraggedArchive: ({ dragging }) => $.evolve({ draggingPdf: dragging }),
      DismissedRejections: () => $.evolve({ rejectedImages: [], rejectedPdf: [] })
    }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      FileInput(h, {
        id: "demo-images",
        label: "Images",
        accept: "image/*",
        multiple: true,
        maxFiles: MaxImages,
        maxSize: MaxImageSize,
        currentCount: model.images.length,
        dragging: model.draggingImages,
        onDraggingChange: (dragging) => Message.DraggedImages({ dragging }),
        onFiles: (files) => Message.ChoseImages({ files }),
        onReject: (rejected) => Message.RejectedImages({ rejected }),
        description: "PNG, JPG or GIF, up to 2 MB each.",
        buttonLabel: "Choose images",
        hint: "or drop them here"
      }),
      model.images.length > 0 && h.div.class("demo-stack").children(model.images.map((file, index) =>
        h.div.class("demo-row").children(
          h.span.children(file.name),
          h.span.class("demo-note").children(formatSize(file.size)),
          Button(h, { label: "Remove", variant: "ghost", size: "sm", onClick: Message.RemovedImage({ index }) })
        )
      )),
      model.rejectedImages.length > 0 &&
        Alert(h, {
          tone: "danger",
          title: "Not added",
          text: rejectionText(model.rejectedImages),
          onDismiss: Message.DismissedRejections()
        }),
      h.p.class("ui-visually-hidden").attr("role", "status").children(
        model.images.length === 0 ? "No images chosen." : `Chosen: ${model.images.map((file) => file.name).join(", ")}.`
      ),
      FileInput(h, {
        id: "demo-pdf",
        label: "Contract",
        accept: ".pdf",
        dragging: model.draggingPdf,
        onDraggingChange: (dragging) => Message.DraggedPdf({ dragging }),
        onFiles: (files) => Message.ChosePdf({ files }),
        onReject: (rejected) => Message.RejectedPdf({ rejected }),
        description: "One PDF file.",
        buttonLabel: "Choose a PDF",
        hint: "or drop it here"
      }),
      model.pdf !== null && h.div.class("demo-row").children(
        h.span.children(model.pdf.name),
        h.span.class("demo-note").children(formatSize(model.pdf.size))
      ),
      model.rejectedPdf.length > 0 &&
        Alert(h, {
          tone: "danger",
          title: "Not added",
          text: rejectionText(model.rejectedPdf),
          onDismiss: Message.DismissedRejections()
        }),
      FileInput(h, {
        id: "demo-disabled",
        label: "Archive",
        accept: "application/zip",
        disabled: true,
        dragging: false,
        onDraggingChange: (dragging) => Message.DraggedArchive({ dragging }),
        onFiles: (files) => Message.ChoseArchive({ files }),
        description: "A ZIP file, when the field is enabled.",
        buttonLabel: "Choose a ZIP"
      })
    )
})
