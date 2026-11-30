/**
 * Avatar: a round picture of a person, with their initials when there is no
 * picture or it fails to load. Not interactive.
 *
 * A `span` with `role="img"`, named by the person and their status ("Ada
 * Lovelace, online"), so a screen reader reads it as one image: the initials
 * and the picture are hidden from it. Controlled: the app sets `failed` after
 * `onError`, and the model decides what shows. `AvatarGroup` overlaps several
 * avatars and counts the rest as "+3", named "3 more".
 */
import type { Html } from "@effect/ui/html"

export type AvatarSize = "sm" | "md" | "lg"

export type AvatarStatus = "online" | "away" | "offline"

export interface AvatarProps<Msg> {
  /** The person. Names the avatar for screen readers and gives the initials. */
  readonly name: string
  /** The picture. Without one, the initials show. */
  readonly src?: string | undefined
  /** Set by the app after `onError`, so the initials come back. */
  readonly failed?: boolean | undefined
  /** Sent when the picture fails to load. */
  readonly onError?: Msg | undefined
  /** `sm` 24px, `md` 32px (default), `lg` 40px. */
  readonly size?: AvatarSize | undefined
  /** A dot in the corner. Its meaning goes in the accessible name. */
  readonly status?: AvatarStatus | undefined
}

export interface AvatarGroupProps<Msg> {
  /** Names the group for screen readers: "Project members". */
  readonly label: string
  readonly avatars: ReadonlyArray<AvatarProps<Msg>>
  /** How many to show at most, the "+N" one included. Defaults to all of them. */
  readonly max?: number | undefined
  /** Applies to every avatar in the group, over its own `size`. */
  readonly size?: AvatarSize | undefined
}

const letterOf = (word: string): string => Array.from(word)[0]?.toUpperCase() ?? ""

/** The first letter of the first and last words, uppercase: "Ada Lovelace" is "AL". */
const initialsOf = (name: string): string => {
  const words = name.trim().split(/\s+/).filter((word) => word !== "")
  const first = words[0] ?? ""
  const last = words.length > 1 ? words[words.length - 1] ?? "" : ""
  return `${letterOf(first)}${letterOf(last)}`
}

export const Avatar = <Msg>(h: Html.H<Msg>, props: AvatarProps<Msg>) => {
  const size = props.size ?? "md"
  return h.span.class("ui-avatar", `ui-avatar-${size}`)
    .attr("role", "img")
    .attr("aria-label", props.status === undefined ? props.name : `${props.name}, ${props.status}`)
    .children(
      h.span.class("ui-avatar-initials").attr("aria-hidden", "true").children(initialsOf(props.name)),
      props.src !== undefined && props.failed !== true &&
        h.img.class("ui-avatar-image")
          .attr("src", props.src)
          .attr("alt", "")
          .on("error", () => props.onError),
      props.status !== undefined &&
        h.span.class("ui-avatar-status", `ui-avatar-status-${props.status}`).attr("aria-hidden", "true")
    )
}

export const AvatarGroup = <Msg>(h: Html.H<Msg>, props: AvatarGroupProps<Msg>) => {
  const max = Math.max(1, Math.floor(props.max ?? props.avatars.length))
  const shown = props.avatars.length <= max ? props.avatars : props.avatars.slice(0, max - 1)
  const hidden = props.avatars.length - shown.length
  const size = props.size ?? "md"
  return h.span.class("ui-avatar-group")
    .attr("role", "group")
    .attr("aria-label", props.label)
    .children(
      shown.map((avatar) => Avatar(h, props.size === undefined ? avatar : { ...avatar, size: props.size })),
      hidden > 0 &&
        h.span.class("ui-avatar", `ui-avatar-${size}`, "ui-avatar-group-more")
          .attr("role", "img")
          .attr("aria-label", `${hidden} more`)
          .children(`+${hidden}`)
    )
}
