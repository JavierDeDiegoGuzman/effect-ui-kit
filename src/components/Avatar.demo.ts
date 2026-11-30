import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Avatar, AvatarGroup } from "./Avatar.ts"

const Message = UiSchema.TaggedEnum({ ImageFailed: {} })

/** A grey silhouette on a light grey square, inline so the demo makes no network requests. */
const portrait = `data:image/svg+xml,${
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#e5e5e5"/><circle cx="40" cy="31" r="13" fill="#a3a3a3"/><path d="M12 80c0-16 13-25 28-25s28 9 28 25z" fill="#a3a3a3"/></svg>`
  )
}`

export const title = "Avatar"

export const Demo = Html.component({
  name: "AvatarDemo",
  model: Schema.Struct({ failed: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ failed: false }),
  update: ($) => $.evolve({ failed: true }),
  view: (h, model) =>
    h.div.class("demo-stack").children(
      h.div.class("demo-row").children(
        Avatar(h, { name: "Ada Lovelace", src: portrait, size: "sm" }),
        Avatar(h, { name: "Ada Lovelace", src: portrait }),
        Avatar(h, { name: "Ada Lovelace", src: portrait, size: "lg" })
      ),
      h.div.class("demo-row").children(
        Avatar(h, { name: "Grace Hopper" }),
        Avatar(h, {
          name: "Katherine Johnson",
          src: "data:image/png;base64,broken",
          failed: model.failed,
          onError: Message.ImageFailed()
        })
      ),
      h.div.class("demo-row").children(
        Avatar(h, { name: "Ada Lovelace", status: "online" }),
        Avatar(h, { name: "Grace Hopper", status: "away" }),
        Avatar(h, { name: "Katherine Johnson", status: "offline" })
      ),
      h.div.class("demo-row").children(
        AvatarGroup(h, {
          label: "Core team",
          max: 4,
          avatars: [
            { name: "Ada Lovelace", src: portrait },
            { name: "Grace Hopper" },
            { name: "Katherine Johnson", src: portrait },
            { name: "Mary Jackson" },
            { name: "Dorothy Vaughan" },
            { name: "Annie Easley" }
          ]
        })
      )
    )
})
