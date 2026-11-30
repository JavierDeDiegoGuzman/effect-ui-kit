/**
 * FileInput: a drop zone with a "Choose files" button.
 *
 * Built on a native `<input type="file">`, kept visually hidden but focusable,
 * and opened by a visible `<label for>` styled as a secondary Button, so the
 * keyboard, the picker and screen readers work with no script. Dragging files
 * onto the zone is extra, on top of the picker.
 *
 * Controlled: the app owns the files it holds and the drag state. `onFiles`
 * returns the message with the accepted files, `onReject` the message with
 * the rejected ones, and `onDraggingChange` the message for a drag entering
 * or leaving the zone. The input itself holds no files: `.value("")` makes
 * the browser report each choice once, so the same file can be chosen again.
 *
 * `checkFiles` is the validation both the picker and a drop use, exported so
 * an app can run the same rules on files it gets from somewhere else. When a
 * pick or a drop holds accepted and rejected files together, only `onFiles`
 * is sent: one event reports one message. Check the accepted files again with
 * `checkFiles` when the app needs the reasons of the ones left out.
 */
import type { Html } from "@effect/ui/html"
import { fieldControlAttributes } from "./Field.ts"

/** The facts `checkFiles` reads from a file, so a plain object works in tests. */
export interface FileInfo {
  readonly name: string
  readonly type: string
  readonly size: number
}

/** Why a file was left out: its type, its size, or no room left for it. */
export type FileRejectionReason = "type" | "size" | "count"

/** A file `checkFiles` left out, with every reason that applied to it. */
export interface FileRejection {
  readonly name: string
  readonly reasons: ReadonlyArray<FileRejectionReason>
}

/** The rules `checkFiles` applies, the same ones the picker and a drop use. */
export interface CheckFilesOptions {
  /** Comma-separated MIME types (`image/png`), wildcards (`image/*`) and extensions (`.pdf`). */
  readonly accept?: string | undefined
  /** The largest size accepted, in bytes. */
  readonly maxSize?: number | undefined
  /** The most files the app holds, the ones already there included. */
  readonly maxFiles?: number | undefined
  /** The files the app already holds, counted against `maxFiles`. */
  readonly current?: number | undefined
  /** Without it, only the first file is accepted. */
  readonly multiple?: boolean | undefined
}

export interface CheckFilesResult<F extends FileInfo> {
  readonly accepted: ReadonlyArray<F>
  readonly rejected: ReadonlyArray<FileRejection>
}

const acceptRules = (accept: string | undefined): ReadonlyArray<string> =>
  (accept ?? "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter((rule) => rule !== "")

const matchesAccept = (file: FileInfo, rules: ReadonlyArray<string>): boolean => {
  if (rules.length === 0) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return rules.some((rule) => {
    if (rule === "*/*") return true
    if (rule.startsWith(".")) return name.endsWith(rule)
    if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1))
    return type === rule
  })
}

/**
 * Splits files into the ones the rules accept and the ones they reject.
 *
 * `accept` matches like the native attribute: an exact MIME type, a wildcard
 * such as `image/*`, or a filename extension such as `.pdf`, without case. A
 * rejected file never takes a place, so the first files that pass the type
 * and size checks fill `maxFiles`, and the rest are rejected with `count`.
 * Without `multiple`, only the first file is accepted.
 */
export const checkFiles = <F extends FileInfo>(
  files: ReadonlyArray<F>,
  options: CheckFilesOptions
): CheckFilesResult<F> => {
  const rules = acceptRules(options.accept)
  const limit = options.multiple === true ? options.maxFiles ?? Number.POSITIVE_INFINITY : 1
  const current = options.multiple === true ? options.current ?? 0 : 0
  let room = Math.max(0, limit - current)
  const accepted: Array<F> = []
  const rejected: Array<FileRejection> = []
  for (const file of files) {
    const reasons: Array<FileRejectionReason> = []
    if (!matchesAccept(file, rules)) reasons.push("type")
    if (options.maxSize !== undefined && file.size > options.maxSize) reasons.push("size")
    if (reasons.length === 0) {
      if (room > 0) {
        accepted.push(file)
        room -= 1
      } else {
        reasons.push("count")
      }
    }
    if (reasons.length > 0) rejected.push({ name: file.name, reasons })
  }
  return { accepted, rejected }
}

export interface FileInputProps<Msg> {
  /** The `id` of the input; the label and the description link to it. Unique on the page. */
  readonly id: string
  /** The zone's text. It names the input; the button below it opens the picker. */
  readonly label: string
  /** The message to send with the accepted files. */
  readonly onFiles: (files: ReadonlyArray<File>) => Msg
  /** Comma-separated MIME types, wildcards and extensions, as the native `accept`. */
  readonly accept?: string | undefined
  /** Takes more than one file. Without it, the first file is accepted. */
  readonly multiple?: boolean | undefined
  /** The most files the app holds, the ones in `currentCount` included. */
  readonly maxFiles?: number | undefined
  /** The largest size accepted, in bytes. */
  readonly maxSize?: number | undefined
  /** The files the app already holds, counted against `maxFiles`. */
  readonly currentCount?: number | undefined
  /** The message to send with the rejected files and their reasons. */
  readonly onReject?: ((rejected: ReadonlyArray<FileRejection>) => Msg) | undefined
  /** One line under the zone, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the input invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** Whether files are being dragged over the zone. The app owns it; the zone only shows it. */
  readonly dragging: boolean
  /** The message to send when a drag enters or leaves the zone. */
  readonly onDraggingChange: (dragging: boolean) => Msg
  /** The text of the button that opens the picker. */
  readonly buttonLabel?: string | undefined
  /** The line under the button. */
  readonly hint?: string | undefined
}

const uploadIcon = <Msg>(h: Html.H<Msg>) =>
  h.svg
    .class("ui-fileinput-icon")
    .attr("viewBox", "0 0 24 24")
    .attr("fill", "none")
    .attr("stroke", "currentColor")
    .attr("stroke-width", "1.5")
    .attr("stroke-linecap", "round")
    .attr("stroke-linejoin", "round")
    .attr("aria-hidden", "true")
    .children(
      h.path.attr("d", "M12 16V4m0 0 4 4m-4-4L8 8"),
      h.path.attr("d", "M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2")
    )

export const FileInput = <Msg>(h: Html.H<Msg>, props: FileInputProps<Msg>) => {
  const report = (files: ReadonlyArray<File>): Msg | undefined => {
    const { accepted, rejected } = checkFiles(files, {
      accept: props.accept,
      maxSize: props.maxSize,
      maxFiles: props.maxFiles,
      current: props.currentCount,
      multiple: props.multiple
    })
    if (accepted.length > 0) return props.onFiles(accepted)
    return rejected.length > 0 ? props.onReject?.(rejected) : undefined
  }
  const disabled = props.disabled === true
  const zone = h.div
    .class(
      "ui-fileinput",
      props.dragging && !disabled && "is-dragging",
      disabled && "is-disabled",
      props.error !== undefined && "is-error"
    )
  return (disabled
    ? zone
    : zone.dropTarget({ accepts: ["Files"] })
      .on("dragenter", () => props.onDraggingChange(true))
      .on("dragleave", () => props.onDraggingChange(false))
      .on("drop", ({ files }) => report(files)))
    .children(
      uploadIcon(h),
      h.span.class("ui-fileinput-label").attr("id", `${props.id}-label`).children(props.label),
      h.label
        .class("ui-button", "ui-button-secondary", "ui-fileinput-button")
        .attr("for", props.id)
        .children(h.span.class("ui-button-label").children(props.buttonLabel ?? "Choose files")),
      h.span.class("ui-fileinput-hint").children(props.hint ?? "or drop them here"),
      // The label names the input, so the button's own text doesn't join the name.
      h.input
        .class("ui-fileinput-input")
        .attr("type", "file")
        .attrs(fieldControlAttributes(props))
        .attr("aria-labelledby", `${props.id}-label`)
        .attr("accept", props.accept)
        .attr("multiple", props.multiple === true ? "" : undefined)
        .value("")
        .disabled(disabled)
        .on("change", ({ files }) => report(files)),
      props.description !== undefined &&
        h.p.class("ui-fileinput-description").attr("id", `${props.id}-description`).children(props.description),
      props.error !== undefined && h.p.class("ui-fileinput-error").attr("id", `${props.id}-error`).children(props.error)
    )
}
