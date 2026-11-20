# Email Template Mandatory for Branding

This folder is the mandatory shared branding source for OPERAVA outbound email templates. The visual reference is the unchanged file [src/madatory-email-template.html](../src/madatory-email-template.html).

## Structure
- `General/operava-general.html` — default template for company-wide and unassigned communications.
- `Departments/*.html` — department-specific versions with the same visual system and consistent header/footer.

## Branding tokens (keep consistent)
- Page background: `#F1EBFF`
- Hero/banner: `#E9DEFF`
- OPERAVA purple: `#7C3AED`
- Dark ink/footer: `#1B1B21`
- Content panel: `#FFFFFF`
- Detail panel: `#FAF7FF`
- Accent line: `#F6CF1A`
- Lavender borders/accent: `#DCCBFF` / `#C7B0FF`

## Required placeholders
`{{EMAIL_TITLE}}`, `{{PREHEADER}}`, `{{GREETING}}`, `{{BODY_HTML}}`, `{{CASE_ID}}`, `{{DATE}}`, `{{CLOSING_MESSAGE}}`, `{{SIGN_OFF}}`, and `{{FOOTER_NOTICE}}`.

- Escape all user-controlled text before inserting it into HTML.
- `{{BODY_HTML}}` must be generated from trusted, sanitized HTML. Never insert raw user input.
- If a message has no case reference, replace the case panel with an approved neutral reference block or use `N/A`; do not invent case IDs.
- Keep the same header and footer across every department. Department name, role, sender display name, and department contact may vary.
- Use a matching verified sender identity in the actual SMTP/SES `From` header. The visible sender block in an HTML template does not authenticate or authorize an email address.
- Provide a plain-text alternative for every sent email.

## Email-client compatibility
Templates use nested presentation tables, inline critical styles, a fluid 600px container, and a small mobile enhancement. Email rendering varies by client; test the final delivered message in Gmail mobile/web, Outlook desktop/web, and Apple Mail before production rollout.

## Department directory
| Department | Display identity | Contact |
|---|---|---|
| HR Coordination | NICKA FROM OPERAVA | hr@operavaglobal.com |
| Compliance | MARLON FROM OPERAVA | compliance@operavaglobal.com |
| Customer Service | LYN FROM OPERAVA | cs@operavaglobal.com |
| Partnerships | KAI FROM OPERAVA | partnerships@operavaglobal.com |
| Recruitment | JOAN FROM OPERAVA | talents@operavaglobal.com |
| VIP Client Support | ANDY FROM OPERAVA | client.vip@operavaglobal.com |
| Finance | RIAN FROM OPERAVA | finance@operavaglobal.com |
| Document Control | ANDY FROM OPERAVA | hr@operavaglobal.com |
| Technical Support | THEO FROM OPERAVA | cs@operavaglobal.com |
| Marketing | MIRA FROM OPERAVA | partnerships@operavaglobal.com |

## Change control
Treat these files as the approved branding baseline. Any global color, header, footer, or layout change should be made consistently to the General template and every departmental template, then reviewed before deployment.

## Mandatory sender signature block
- Every General and Department template places a portrait-based sender signature immediately before the dark OPERAVA footer.
- Portraits are served from the public OPERAVA media library at `https://media.operavaglobal.com/Email%20Signatures/` and referenced with full HTTPS URLs. Use the matching `.jpg` file for each sender identity. The General template uses `General Manager - Jelvan.jpg`; the Marketing department uses `Mira - Marketing.jpg`.
- Keep the signature table-based with inline styles for email-client compatibility. Preserve the 88px portrait, purple sender name, role, department email, and website link. Every General and Department template must map to its own approved portrait; do not reuse the General Manager portrait for department senders. Every General and Department template must map to its own approved portrait; do not reuse the General Manager portrait for department senders.
- The Worker renderer resolves the department from the sender identity and inserts the matching portrait automatically. Do not trust a display name alone to authorize the actual SMTP `From` address.

- **Source asset format note:** the legacy `.webp`-named files contain JPEG data. The public media repository provides correctly named `.jpg` copies; use those canonical JPEG URLs in email HTML. Do not use the legacy `.webp` URLs or label JPEG bytes as WebP.
