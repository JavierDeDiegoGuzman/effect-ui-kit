/**
 * ChoiceList: a question with a vertical list of option cards.
 *
 * Built on a native `fieldset` (named by its `legend`) with one `label` card
 * per option, each wrapping a native `input`. Single choice uses radio
 * buttons that share one `name`; `multiple` uses checkboxes. The native input
 * is hidden visually but stays focusable, and the card draws the indicator.
 * Controlled: `value` lists the checked values and `onChange` returns the
 * message to send with the option's value and its new checked state.
 */
import type { Html } from "@effect/ui/html"

export interface ChoiceListOption {
  readonly value: string
  readonly label: string
  /** One line under the label. */
  readonly description?: string | undefined
  readonly disabled?: boolean | undefined
}

export interface ChoiceListProps<Msg> {
  /** Groups the radio buttons when single. Give each list its own name. */
  readonly name: string
  /** The question the list answers. Names the group for screen readers. */
  readonly legend: string
  /** The values that are checked. */
  readonly value: ReadonlyArray<string>
  /** The message to send with the option's value and its new checked state. */
  readonly onChange: (value: string, checked: boolean) => Msg
  /** Check several options instead of one. */
  readonly multiple?: boolean | undefined
  readonly options: ReadonlyArray<ChoiceListOption>
  readonly disabled?: boolean | undefined
  /** A form won't submit until an option is chosen (single choice only: on checkboxes it would require every one). */
  readonly required?: boolean | undefined
  /** Hide the legend visually; it still names the group for screen readers. */
  readonly hideLegend?: boolean | undefined
}

const descriptionId = (name: string, value: string) => `${name}-${value}-description`

export const ChoiceList = <Msg>(h: Html.H<Msg>, props: ChoiceListProps<Msg>) => {
  const multiple = props.multiple === true
  return h.fieldset
    .class("ui-choice-list", props.disabled === true && "is-disabled")
    .disabled(props.disabled === true)
    .children(
      h.legend
        .class("ui-choice-list-legend", props.hideLegend === true && "ui-visually-hidden")
        .children(props.legend),
      h.div.class("ui-choice-list-options").children(
        props.options.map((option) => {
          const checked = props.value.includes(option.value)
          const disabled = props.disabled === true || option.disabled === true
          return h.label
            .class("ui-choice-list-option", checked && "is-checked", disabled && "is-disabled")
            .children(
              h.input
                .class("ui-choice-list-input")
                .attr("type", multiple ? "checkbox" : "radio")
                .attr("name", props.name)
                .attr("value", option.value)
                .attr("required", props.required === true && !multiple ? "" : undefined)
                .attr("aria-label", option.label)
                .attr("aria-describedby", option.description === undefined ? undefined : descriptionId(props.name, option.value))
                .checked(checked)
                .disabled(disabled)
                .on("change", ({ checked }) => props.onChange(option.value, checked)),
              h.span
                .class("ui-choice-list-indicator", multiple && "is-square")
                .attr("aria-hidden", "true"),
              h.span.class("ui-choice-list-text").children(
                h.span.class("ui-choice-list-label").children(option.label),
                option.description !== undefined &&
                  h.span.class("ui-choice-list-description").attr("id", descriptionId(props.name, option.value))
                    .children(option.description)
              )
            )
        })
      )
    )
}
