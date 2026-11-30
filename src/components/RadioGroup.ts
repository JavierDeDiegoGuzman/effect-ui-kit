/**
 * RadioGroup: picks one option from a compact list of plain radios.
 *
 * Built on a native `fieldset` (named by its `legend`) with one `label` per
 * option, each wrapping a native radio sharing one `name`. The browser gives
 * the group a single Tab stop, moves the selection with the arrow keys,
 * skips disabled options and submits the checked value, so no script handles
 * focus or selection. The inputs are hidden visually and each label draws the
 * circle. The error is linked with `aria-describedby`. Controlled: `value` is
 * the checked option's value (`null` checks none) and `onChange` returns the
 * message to send.
 */
import type { Html } from "@effect/ui/html"

export interface RadioGroupOption {
  readonly value: string
  readonly label: string
  /** One line under the label, linked with `aria-describedby`. */
  readonly description?: string | undefined
  readonly disabled?: boolean | undefined
}

export interface RadioGroupProps<Msg> {
  /** Shared by every radio, so they form one group and get one Tab stop. */
  readonly name: string
  /** The question the group answers. Names the group for screen readers. */
  readonly legend: string
  /** Hide the legend visually; it still names the group for screen readers. */
  readonly hideLegend?: boolean | undefined
  /** The checked option's value, or `null` when nothing is checked. */
  readonly value: string | null
  readonly options: ReadonlyArray<RadioGroupOption>
  /** The message to send with the newly checked value. */
  readonly onChange: (value: string) => Msg
  /** `vertical` stacks the options; `horizontal` lays them in a wrapping row. */
  readonly orientation?: "vertical" | "horizontal" | undefined
  readonly disabled?: boolean | undefined
  /** A form won't submit until an option is checked. */
  readonly required?: boolean | undefined
  /** Shown in `--ui-danger`, linked to the group with `aria-describedby`. */
  readonly error?: string | undefined
}

const descriptionId = (name: string, value: string) => `${name}-${value}-description`

export const RadioGroup = <Msg>(h: Html.H<Msg>, props: RadioGroupProps<Msg>) =>
  h.fieldset
    .class(
      "ui-radio-group",
      props.orientation === "horizontal" && "is-horizontal",
      props.disabled === true && "is-disabled",
      props.error !== undefined && "is-error"
    )
    .disabled(props.disabled === true)
    .attr("aria-describedby", props.error === undefined ? undefined : `${props.name}-error`)
    .attr("aria-invalid", props.error === undefined ? undefined : "true")
    .children(
      h.legend
        .class("ui-radio-group-legend", props.hideLegend === true && "ui-visually-hidden")
        .children(props.legend),
      h.div.class("ui-radio-group-options").children(
        props.options.map((option) => {
          const checked = option.value === props.value
          const disabled = props.disabled === true || option.disabled === true
          return h.label
            .class("ui-radio-group-option", checked && "is-checked", disabled && "is-disabled")
            .children(
              h.input
                .class("ui-radio-group-input")
                .attr("type", "radio")
                .attr("name", props.name)
                .attr("value", option.value)
                .attr("aria-label", option.label)
                .attr(
                  "aria-describedby",
                  option.description === undefined ? undefined : descriptionId(props.name, option.value)
                )
                .attr("required", props.required === true ? "" : undefined)
                .checked(checked)
                .disabled(disabled)
                .on("change", ({ checked }) => checked ? props.onChange(option.value) : undefined),
              h.span.class("ui-radio-group-indicator").attr("aria-hidden", "true"),
              h.span.class("ui-radio-group-text").children(
                h.span.class("ui-radio-group-label").children(option.label),
                option.description !== undefined &&
                  h.span
                    .class("ui-radio-group-description")
                    .attr("id", descriptionId(props.name, option.value))
                    .children(option.description)
              )
            )
        })
      ),
      props.error !== undefined &&
        h.p.class("ui-radio-group-error").attr("id", `${props.name}-error`).children(props.error)
    )
