# Task 3-a — Admin Dashboard UI (Panou de administrare)

Agent: dashboard-ui
Status: COMPLETED
Date: (session date)

## Files created (all new, no existing files touched)

| File | Purpose |
|---|---|
| `src/lib/dashboard-api.ts` | API helpers: `fetchSiteContent` (GET /api/content), `saveContentSection` (PUT /api/content per section), `uploadImageFile` (POST /api/images), `validateImageFile` (image/* + max 5 MB), `deepCloneContent`, constant `MAX_IMAGE_SIZE_MB = 5`. |
| `src/components/dashboard/dashboard-overlay.tsx` | Main export `DashboardOverlay({ open, onOpenChange })` — full-screen overlay (fixed inset-0 z-[70], role=dialog), sticky blurred header with X close + global "Modificări nesalvate" Badge, mobile pill nav / desktop w-60 sidebar (Store, Sparkles, Images, Megaphone, ConciergeBell, UtensilsCrossed, HeartHandshake, MapPin, PanelBottom), body scroll lock, Escape close (skips when a Radix dialog is open), first-open fetch + skeletons + retry error card, per-section dirty tracking via JSON.stringify, per-section save row (Loader2 while saving, toast success/destructive, router.refresh), "Nesalvat" amber badge in card header, unsaved amber dot in sidebar. |
| `src/components/dashboard/form-controls.tsx` | Shared building blocks: `SectionFormProps<T>` contract, `SectionCard`, `TextField`, `TextAreaField`, `SelectField`, `SwitchField`, `HelperNote`, `StringListEditor`, `ReorderButtons`, `ConfirmDeleteDialog` (AlertDialog, destructive action), `moveArrayItem`, `scrollbarSlim` class, `dirtyBadgeClass` (amber), MENU/SERVICE icon label maps, `buildIconOptions`. |
| `src/components/dashboard/image-field.tsx` | `ImageField({ label, value, onChange, hint, compact })` — preview (aspect-[4/3] or compact h-24, next/image 480x360 object-contain), hidden input accept="image/*" opened by "Încarcă imagine" button (phone picker), desktop drag & drop with ring highlight, client validation + upload, disabled button + Loader2 while uploading, toast on success/failure, no delete (replace-only). |
| `src/components/dashboard/section-forms.tsx` | `GeneralForm` (name/tagline/phone/email/address, logo + mascot ImageFields, hours editor with add/remove), `HeroForm` (badge, titleTop, titleAccent, description, CTA labels, background image + SEO alt), `MarqueeForm` (StringListEditor "Adaugă preparat"), `AboutForm` (paragraphs, checks, main + overlay images with alts, badge, CTA), `ContactForm` (subtitle/deliveryNote textareas, mapEmbed/mapExternal, helper note about General), `FooterForm` (description/copyright/tagline + helper note). |
| `src/components/dashboard/gallery-form.tsx` | `GalleryForm` — headings + photo manager: toggleable inline dashed uploader (multi-file, drag & drop), photos grid grid-cols-2 sm:grid-cols-3 in max-h-[28rem] overflow-y-auto, per-photo SEO alt, ChevronUp/Down reorder (aria "Mută poza N mai sus/jos"), Trash2 + AlertDialog "Ștergi definitiv poza din galerie?", "Fără descriere" amber badge for empty alt. |
| `src/components/dashboard/services-form.tsx` | `ServicesForm` — headings + per-service Card in max-h scroll list: title/description/accent/ctaLabel, ctaType Select (anchor→"Link intern (secțiune)" / tel→"Apel telefonic") with conditional ctaHref, infoText, icon Select (SERVICE_ICON_OPTIONS, hint "Iconița din colțul imaginii"), features StringListEditor, ImageField + SEO alt. |
| `src/components/dashboard/menu-form.tsx` | `MenuForm` — headings + categories manager: category Card with icon Select (MENU_ICON_OPTIONS) + name + reorder + AlertDialog "Ștergi categoria și toate preparatele ei?", items as inner cards (name, description, "Preț (lei)", popular Switch, compact ImageField, reorder, delete AlertDialog), "Adaugă preparat" appends spec defaults (image "/images/hero.png"), "Adaugă categorie" appends `{ name: "Categorie nouă", icon: "UtensilsCrossed", items: [] }`, empty category shows "Niciun preparat încă.", scroll wrapper max-h-[40rem]. |

## Exported component signatures

- `DashboardOverlay({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void })` — client component, returns null when closed.
- `ImageField({ label, value, onChange, hint?, compact? }: { label: string; value: string; onChange: (url: string) => void; hint?: string; compact?: boolean })`
- Forms (all `({ value, onChange, general, headerExtra?, footer? }: SectionFormProps<XContent>)`):
  - `GeneralForm`, `HeroForm`, `MarqueeForm`, `AboutForm`, `ContactForm`, `FooterForm` (in section-forms.tsx)
  - `GalleryForm` (gallery-form.tsx), `ServicesForm` (services-form.tsx), `MenuForm` (menu-form.tsx)
- Helpers exported from form-controls.tsx: `SectionFormProps`, `SectionCard`, `TextField`, `TextAreaField`, `SelectField`, `SwitchField`, `HelperNote`, `StringListEditor`, `ReorderButtons`, `ConfirmDeleteDialog`, `moveArrayItem`, `scrollbarSlim`, `dirtyBadgeClass`, `MENU_ICON_LABELS`, `SERVICE_ICON_LABELS`, `buildIconOptions`.

## Quality gates

- `bunx tsc --noEmit`: 0 errors in all files created by this agent. Remaining pre-existing errors NOT from this task (left untouched): `examples/websocket/frontend.tsx`, `examples/websocket/server.ts` (missing socket.io deps), `skills/image-edit/scripts/image-edit.ts` (1 error), `src/components/restaurant/hero.tsx` (4 errors, framer-motion `ease: string` typing).
- `bun run lint`: passes with zero errors and zero warnings (clean output). Unused import scan over dashboard files: clean.

## Contract assumptions

1. Forms accept the required `{ value, onChange, general }` plus optional additive `headerExtra` (amber "Nesalvat" badge) and `footer` (save row) slots rendered by the overlay — required props are exactly per spec.
2. Gallery inline uploader accepts `multiple` files (spec described single file append; multi-file upload is a superset, files append one by one with `alt: ""`).
3. Select options for icons use friendly Romanian labels mapped from `MENU_ICON_OPTIONS` / `SERVICE_ICON_OPTIONS`; the underlying value stays the lucide icon name. If a stored icon name is not in the option list, SelectField prepends it so it still displays.
4. Menu delete confirmations use spec texts: category — "Ștergi categoria și toate preparatele ei?"; item — "Ștergi preparatul din meniu?" (spec only mandated an AlertDialog for items).
5. Escape handler ignores the key while a Radix dialog/alert-dialog is open (checks `[role=dialog|alertdialog][data-state=open]`) so Escape closes the nested confirm first, then the overlay on a second press.
6. Romanian typographic quotes („…”) used in all UI strings; verified no ASCII quote broke JSX parsing.
7. `crypto.randomUUID()` used for new ids (secure contexts only, acceptable for this admin panel).
8. Nothing outside `src/components/dashboard/` and `src/lib/dashboard-api.ts` was created or modified; no pages/routes added; no dev server started; no build run.

## Integration note for orchestrator

Render `<DashboardOverlay open={...} onOpenChange={...} />` anywhere in the client tree (e.g. navbar admin button). It fetches `/api/content` on first open, so it needs no props beyond open state.
