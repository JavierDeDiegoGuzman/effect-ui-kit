# Effect UI Kit — 1.0 consistency review

Reviewed every component in `src/components/` (56 components) against `AGENTS.md`
and the five consistency axes in the brief: API shape, naming, tokens, a11y and
docs/dead-code. The kit is broadly consistent — same `id`/`label`/`hideLabel`/
`description`/`error`/`disabled`/`required` surface, one `value`+`onChange`
(view helpers) vs `value`+events (`Changed`/`Picked`) split, one `sm`/`md` (+`lg`
where size is geometric) scale, one `2px solid var(--ui-ring)` focus ring, and
the "description never leaks into the name" pattern applied everywhere (Switch,
Checkbox, ChoiceList, RadioGroup, Listbox, Tree, Combobox, Autocomplete,
TokenInput, DatePicker). The table below is the full set of findings.

## Findings

| Component | Issue | Severity | Fixed? |
| --- | --- | --- | --- |
| Accordion, Collapsible | Disabled opacity `0.55` instead of the kit's `0.5` | inconsistency | yes |
| Carousel, NumberInput, Pagination | Disabled button opacity `0.4` instead of `0.5` | inconsistency | yes |
| Calendar | Disabled day and month-nav opacity `0.35` instead of `0.5` | inconsistency | yes |
| Combobox | `required` sets `aria-required` on the visible input, but the hidden `<input name>` that submits the value never gets `required`, so a required combobox never blocks an empty submit | bug | yes (lead) — native `required` on the visible field, which is empty while nothing is picked; a hidden input can't be required |
| NumberInput | `required` sets native `required` on the visible (unnamed) spinbutton, not on the hidden `<input name>` that submits the value | not a bug | no change (lead) — the visible field is empty when the value is null, so its native `required` already blocks an empty submit; a hidden input can't be required anyway |
| SegmentedControl, ChoiceList | No `required` prop, while the sibling radio-group components RadioGroup and Rating do | inconsistency | yes (lead) — `required` added; ChoiceList applies it to radios only, since a required checkbox means that one box must be checked |
| Badge, Progress, Meter, SegmentedControl, Dialog | Inline `"sm" \| "md"` (or `"sm" \| "md" \| "lg"`) union, while Button, TextField, Toggle, Select, Rating, Avatar and Drawer export a named `…Size` type | nit | no (lead agrees) — taste; the inline unions are clear |

## What I verified as correct (no change)

- **Events** follow the naming convention's split cleanly: single discrete
  picks emit `Picked` (Tabs, Menu, Combobox, Menubar); a value/selection that
  changed emits `Changed` (Listbox, Calendar, ToggleGroup, TokenInput,
  DatePicker, DateInput, TimeInput, ColorPicker, Carousel, TriggerMenu); two
  dimensions emit `Selected`/`Expanded` (Tree, Waterfall); mixed toolbar items
  emit `Pressed`/`Toggled`; Command emits `Ran`; Toast `Dismissed`/`Acted`.
  No rename needed.
- **Tokens**: only `var(--ui-…)` in component CSS; the only fixed colours are
  ColorPicker's gradients/swatches, which the brief exempts.
- **Focus rings**: every focusable part has a `:focus-visible` ring on
  `--ui-ring`.
- **Control heights**: 36px md / 30px sm, consistent across Button, Toggle,
  TextField, Select, Tabs, ToggleGroup.
- **No description leaks**: the label-only-name pattern (`aria-label` override,
  or a description in a separate element linked by `aria-describedby`) holds in
  every labelled component.
- **Dead code / `as any` / `TODO` / debug**: none.

## The `required` inconsistency (for the lead)

Composite controls that submit through a hidden `<input name>` — `Combobox` and
`NumberInput` — don't apply `required` to that input:

- `Combobox.ts` sets `aria-required` on the visible combobox input (line 194)
  and writes the value to a hidden input (line 212) that never gets `required`.
- `NumberInput.ts` sets native `required` on the visible, unnamed spinbutton
  (line 306); the hidden submit input (line 363) again never gets it.

By contrast `Autocomplete` (line 243), `TextField`, `Select`, `PasswordInput`
and `OtpInput` put `required` on the real, named form control. The question for
the lead: should `required` on these two composite controls move onto the hidden
submit input (so an empty value actually blocks submission), or is form
validation left to the app for them? The two should at least behave the same.
| Calendar | Days inside a range looked like its ends (filled) instead of the in-between band | inconsistency | yes (lead) — middle days show the `--ui-subtle` band, the ends stay filled |
