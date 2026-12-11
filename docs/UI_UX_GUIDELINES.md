# UI/UX Guidelines

## Visual Identity

- **Surface:** Clean white (`#ffffff`) and subtle slate (`#f8fafc`) backgrounds.
- **Primary Color:** Navy Blue (`#102a43` / `navy-900`) for navigation, primary actions, and headings.
- **Secondary / Accent Color:** Teal (`#0d9488` / `teal-600`) for active navigation states, secondary actions, and status highlights.

## Responsive Breakpoints & Layout Rules

Tested target widths:
- Desktop: `1440px`
- Laptop: `1024px`
- Tablet: `768px`
- Mobile: `390px`
- Small mobile: `320px`

Rules:
- Zero horizontal overflow (`overflow-x-hidden` on root containers and responsive grid/flex wrapping).
- Desktop/Laptop (`>= 1024px`): Persistent collapsible left sidebar.
- Tablet/Mobile (`< 1024px`): Sidebar converts into a slide-over navigation drawer triggered from the header.
- Tables: `ResponsiveTable` renders a standard table on `md+` (`>= 768px`) and stacked cards below `768px`.
- Touch targets: Buttons and interactive controls maintain a minimum height of `40px` (`min-h-[40px]`).
- No fake business metrics: Placeholder cards and previews are explicitly labelled as placeholders.

