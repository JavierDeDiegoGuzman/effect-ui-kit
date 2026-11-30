/**
 * Segmented control: picks one of a few options from a row of segments.
 *
 * Built on a native `fieldset` of radio buttons that share a `name`, so
 * arrow keys move between segments, one Tab stop enters the group and screen
 * readers hear a radio group named by its legend. The inputs are visually
 * hidden and their labels draw the segments. Controlled: `value` comes from
 * the model and `onChange` returns the message to send.
 */
import type { Html } from "@effect/ui/html"

export interface SegmentedControlOption {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean | undefined
}

export interface SegmentedControlProps<Msg> {
  /** Shared by every radio, so they form one group. */
  readonly name: string
  /** Names the group. Stays the same whatever is selected. */
  readonly legend: string
  /** Hide the legend visually; it still names the group for screen readers. */
  readonly hideLegend?: boolean | undefined
  /** The selected option's value. */
  readonly value: string
  readonly options: ReadonlyArray<SegmentedControlOption>
  /** The message to send with the newly selected value. */
  readonly onChange: (value: string) => Msg
  readonly disabled?: boolean | undefined
  /** A form won't submit until an option is chosen. */
  readonly required?: boolean | undefined
  readonly size?: "sm" | "md" | undefined
  /** Stretch the segments to fill the container, as tabs do. */
  readonly fullWidth?: boolean | undefined
}

export const SegmentedControl = <Msg>(h: Html.H<Msg>, props: SegmentedControlProps<Msg>) =>
  h.fieldset.class(
    "ui-segmented",
    props.size === "sm" && "is-sm",
    props.fullWidth === true && "is-full",
    props.disabled === true && "is-disabled"
  )
    .disabled(props.disabled === true)
    .children(
      h.legend.class("ui-segmented-legend", props.hideLegend === true && "ui-visually-hidden").children(props.legend),
      h.div.class("ui-segmented-track").children(
        props.options.map((option) => {
          const checked = option.value === props.value
          const disabled = props.disabled === true || option.disabled === true
          return h.label.class("ui-segmented-option", checked && "is-checked", option.disabled === true && "is-disabled")
            .children(
              h.input.class("ui-segmented-input").attr("type", "radio").attr("name", props.name)
                .attr("value", option.value)
                .attr("required", props.required === true ? "" : undefined).checked(checked).disabled(disabled)
                .on("change", ({ checked }) => checked ? props.onChange(option.value) : undefined),
              h.span.class("ui-segmented-label").children(option.label)
            )
        })
      )
    )
