# CEO Command Design System

## Brand mark
Canonical source: src/brand/ceo-command.svg. Minimal geometric executive seal with charcoal/neutral outline and warm orange inner geometry. Preserve proportions and clear space; do not stretch or recolor ad hoc.

## Tokens
- Canvas #17191D
- Sidebar #141416
- Surface #202329
- Raised surface #262A31
- Border #343941
- Primary text #F4F5F6
- Secondary text #A5ABB4
- Accent #FF6B1A
- Success #38C78B
- Warning #F5B544

## Motion
- State transitions 150–220 ms.
- Loading shimmer is limited to skeleton surfaces; never blank the full dashboard.
- Connection pulse appears only after a successful real check.
- Respect prefers-reduced-motion.
- Avoid looping decorative motion that competes with executive data.

## Layout
- Desktop: compact sidebar, sticky topbar and constrained content width.
- Mobile: compact title hierarchy and horizontally scrollable navigation.
- Panels align to an 8 px spacing rhythm with consistent border/radius.
- Render readable labels and structured records, not raw debug JSON, as module workflows mature.
- Unavailable modules must remain visibly unavailable.
