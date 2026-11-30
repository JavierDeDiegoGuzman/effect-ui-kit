/**
 * Select: chooses one value from a list, with a label, a description and an
 * error.
 *
 * Built on a native `<select>`, so the picker, the keyboard (arrows, Home,
 * End, typeahead, Escape), forms and screen readers work with no script. The
 * closed control is drawn like a text field, with a chevron. Where the browser
 * supports the customizable select (`appearance: base-select`), the picker is
 * drawn too, like a menu; elsewhere the browser's own picker shows.
 *
 * The field layout matches TextField through `Field` and
 * `fieldControlAttributes`, so the label names the control and the
 * description and the error reach it with `aria-describedby`; an error also
 * sets `aria-invalid`. Controlled: `value` comes from the model (`null` shows
 * the placeholder) and `onChange` returns the message to send.
 */
import type { Html } from "@effect/ui/html"
import { Field, fieldControlAttributes } from "./Field.ts"

/** One option: what the form sends, and what the list shows. */
export interface SelectOption {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean | undefined
}

/** Options under a shared `<optgroup>` label. */
export interface SelectGroup {
  readonly label: string
  readonly options: ReadonlyArray<SelectOption>
}

export type SelectSize = "sm" | "md"

export interface SelectProps<Msg> {
  /** The control's `id`. The description and the error use it as their prefix. */
  readonly id: string
  readonly label: string
  /** Hide the label visually; it still names the select for screen readers. */
  readonly hideLabel?: boolean | undefined
  /** The chosen value, or `null` for the placeholder. */
  readonly value: string | null
  readonly options?: ReadonlyArray<SelectOption> | undefined
  /** Options in `<optgroup>`s, after `options`. */
  readonly groups?: ReadonlyArray<SelectGroup> | undefined
  /** A first, disabled option shown while `value` is `null`. */
  readonly placeholder?: string | undefined
  /** The message to send with the new value. */
  readonly onChange: (value: string) => Msg
  /** One line under the control, linked with `aria-describedby`. */
  readonly description?: string | undefined
  /** Shown in `--ui-danger`, linked with `aria-describedby`, and marks the control invalid. */
  readonly error?: string | undefined
  readonly disabled?: boolean | undefined
  /** Adds a visual `*`; the control itself carries `required`. */
  readonly required?: boolean | undefined
  readonly size?: SelectSize | undefined
  /** The name the value is submitted under. */
  readonly name?: string | undefined
}

const option = <Msg>(h: Html.H<Msg>, item: SelectOption) =>
  h.option
    .attr("value", item.value)
    .attr("disabled", item.disabled === true ? "" : undefined)
    .children(item.label)

export const Select = <Msg>(h: Html.H<Msg>, props: SelectProps<Msg>) => {
  const size = props.size ?? "md"
  return Field(h, {
    id: props.id,
    label: props.label,
    hideLabel: props.hideLabel,
    required: props.required,
    description: props.description,
    error: props.error,
    children: [
      h.span
        .class(
          "ui-select-control",
          size === "sm" && "is-sm",
          props.disabled === true && "is-disabled"
        )
        .children(
          h.select
            .class("ui-select", size === "sm" && "is-sm")
            .attrs(
              fieldControlAttributes({
                id: props.id,
                description: props.description,
                error: props.error
              })
            )
            .attr("name", props.name)
            .attr("required", props.required === true ? "" : undefined)
            .value(props.value ?? "")
            .disabled(props.disabled === true)
            .on("change", ({ value }) => props.onChange(value))
            .children(
              props.placeholder !== undefined &&
                h.option.attr("value", "").attr("disabled", "").children(props.placeholder),
              props.options?.map((item) => option(h, item)),
              props.groups?.map((group) =>
                h.optgroup.attr("label", group.label).children(group.options.map((item) => option(h, item)))
              )
            )
        )
    ]
  })
}
