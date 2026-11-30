import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { centeredCrop, CropRect, ImageCropper } from "./ImageCropper.ts"

const image = { width: 800, height: 600 }

/** A grey landscape, 800 by 600, drawn here so the demo needs no network. */
const landscape = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <rect width="800" height="600" fill="#e5e5e5"/>
  <circle cx="590" cy="150" r="64" fill="#fafafa"/>
  <circle cx="590" cy="150" r="64" fill="none" stroke="#a3a3a3" stroke-width="2"/>
  <path d="M0 300 120 180l110 100 120-130 130 125 90-60 70 40v345H0z" fill="#a3a3a3"/>
  <path d="M0 350l160-80 120 70 150-80 210 85v255H0z" fill="#525252"/>
  <path d="M0 400q160-35 320-10t320-5v215H0z" fill="#262626"/>
  <rect x="60" y="60" width="180" height="24" fill="#0a0a0a"/>
  <rect x="60" y="100" width="120" height="12" fill="#737373"/>
</svg>`

const photo = `data:image/svg+xml,${encodeURIComponent(landscape)}`

const Message = UiSchema.TaggedEnum({
  CroppedCover: { crop: CropRect },
  CroppedAvatar: { crop: CropRect }
})

const percent = (offset: number, slack: number) =>
  slack > 0 ? `${offset / slack * 100}%` : "0%"

const sized = (total: number, size: number) => size > 0 ? `${total / size * 100}%` : "100%"

const numbers = (crop: CropRect) =>
  `${Math.round(crop.width)} × ${Math.round(crop.height)} at ${Math.round(crop.x)}, ${
    Math.round(crop.y)
  }`

const card = <Msg>(
  h: Html.H<Msg>,
  options: {
    readonly key: string
    readonly label: string
    readonly note: string
    readonly crop: CropRect
    readonly aspect?: number
    readonly onCropped: (crop: CropRect) => Msg
  }
) =>
  h.div.style({ display: "grid", gap: "12px", alignContent: "start" }).children(
    h.div.style({ display: "flex", gap: "8px", alignItems: "baseline" }).children(
      h.span.style({ fontSize: "var(--ui-text-sm)", fontWeight: "500" }).children(options.label),
      h.span.class("demo-note").style({ marginLeft: "auto" }).children(options.note)
    ),
    ImageCropper(h, {
      key: options.key,
      props: {
        id: `demo-imagecropper-${options.key}`,
        label: options.label,
        src: photo,
        alt: "Grey hills under a white sun",
        imageWidth: image.width,
        imageHeight: image.height,
        crop: options.crop,
        aspect: options.aspect,
        minSize: 32,
        step: 10
      },
      onEmit: { Cropped: ({ crop }) => options.onCropped(crop) }
    }),
    h.div
      .class("demo-note")
      .style({ display: "flex", gap: "12px", alignItems: "center" })
      .children(
        h.div.style({
          width: "100%",
          maxWidth: "160px",
          aspectRatio: `${options.crop.width} / ${options.crop.height}`,
          border: "1px solid var(--ui-border)",
          borderRadius: "var(--ui-radius)",
          backgroundColor: "var(--ui-subtle)",
          backgroundImage: `url("${photo}")`,
          backgroundRepeat: "no-repeat",
          backgroundSize: `${sized(image.width, options.crop.width)} ${
            sized(image.height, options.crop.height)
          }`,
          backgroundPosition: `${percent(options.crop.x, image.width - options.crop.width)} ${
            percent(options.crop.y, image.height - options.crop.height)
          }`
        }),
        h.span.children(numbers(options.crop))
      )
  )

export const title = "ImageCropper"

export const Demo = Html.component({
  name: "ImageCropperDemo",
  model: Schema.Struct({ cover: CropRect, avatar: CropRect }),
  message: Message
}).make({
  init: () => ({
    // Half the image, centred, so the demo has room to move and resize the free crop.
    cover: { x: 200, y: 150, width: 400, height: 300 },
    avatar: centeredCrop(image, 1)
  }),
  update: ($, message) =>
    Message.match(message, {
      CroppedCover: ({ crop }) => $.evolve({ cover: crop }),
      CroppedAvatar: ({ crop }) => $.evolve({ avatar: crop })
    }),
  view: (h, model) =>
    h.div.style({ display: "grid", gap: "20px", width: "100%", maxWidth: "720px" }).children(
      h.div
        .style({
          display: "grid",
          gap: "24px",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))"
        })
        .children(
          card(h, {
            key: "cover",
            label: "Cover photo",
            note: "Free crop",
            crop: model.cover,
            onCropped: (crop) => Message.CroppedCover({ crop })
          }),
          card(h, {
            key: "avatar",
            label: "Avatar",
            note: "Square crop",
            crop: model.avatar,
            aspect: 1,
            onCropped: (crop) => Message.CroppedAvatar({ crop })
          })
        ),
      h.p.class("demo-note").attr("role", "status").children(
        `Cover ${numbers(model.cover)} · Avatar ${numbers(model.avatar)}`
      )
    )
})
