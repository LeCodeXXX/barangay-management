<!-- BEGIN:nextjs-agent-rules -->
# Web AGENTS.md

Applies to the `web` frontend application.

## Tech Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- PWA support

The frontend should remain lightweight, responsive, and usable on older smartphones and slower mobile connections.

## Main Principles

- Use Next.js App Router.
- Prefer Server Components when interactivity is not required.
- Use Client Components only when browser state, events, hooks, or interactivity are needed.
- Keep client-side JavaScript small.
- Reuse existing UI components before creating new ones.
- Keep feature-specific code inside its feature folder.
- Avoid unnecessary global state.

## Recommended Structure

```text
web/
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   ├── (auth)/
│   │   ├── (resident)/
│   │   └── (official)/
│   │
│   ├── features/
│   │   ├── people/
│   │   ├── documents/
│   │   ├── complaints/
│   │   ├── blotter/
│   │   ├── assistance/
│   │   ├── emergencies/
│   │   ├── programs/
│   │   ├── community/
│   │   └── elections/
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── navigation/
│   │   └── feedback/
│   │
│   ├── lib/
│   │   ├── api/
│   │   ├── auth/
│   │   ├── validation/
│   │   └── utils/
│   │
│   ├── hooks/
│   ├── types/
│   └── constants/
│
├── public/
└── package.json
```

## Folder Responsibilities

### `app/`

Use for:

- routes
- layouts
- loading states
- error boundaries
- route-level pages

Keep page files small. Move feature logic into `features/`.

### `features/`

Each business feature owns its frontend-specific logic.

Example:

```text
features/complaints/
├── components/
├── hooks/
├── services/
├── schemas/
└── types/
```

Use this for feature-specific:

- components
- API calls
- hooks
- form schemas
- types

### `components/`

Use only for reusable application-wide components.

Examples:

- Button
- Input
- Modal
- Table
- Card
- Badge
- Pagination
- Skeleton

Do not place domain-specific components here.

### `lib/`

Use for shared technical code such as:

- API client
- authentication helpers
- generic validation helpers
- utilities

## Performance Rules

The application should feel fast on lower-end phones.

- Prefer server rendering for non-interactive content.
- Lazy-load heavy components.
- Optimize images and avoid unnecessarily large assets.
- Paginate long lists.
- Avoid rendering thousands of rows at once.
- Avoid large animation libraries unless clearly needed.
- Avoid excessive animations.
- Avoid unnecessary rerenders.
- Keep API responses small.
- Show skeleton/loading states for slower operations.
- Provide immediate UI feedback after user actions.

## State Management

Prefer:

- Server Components for server data
- URL/search parameters for filters when appropriate
- local React state for temporary UI state

Add a global state library only if the project develops a real need for one.

## Forms

- Validate user input.
- Reuse existing form components.
- Show clear validation errors.
- Disable repeated submissions while a request is processing.
- Never depend on frontend validation for security.

## Accessibility

- Use semantic HTML.
- Provide labels for form controls.
- Keep touch targets large enough for mobile users.
- Support keyboard navigation where relevant.
- Maintain readable contrast and font sizes.

## Styling

- Use Tailwind consistently.
- Prefer reusable design patterns over one-off styling.
- Keep layouts mobile-first.
- Avoid excessive visual effects that reduce performance.
- Maintain consistent spacing, typography, and component behavior.

## API Usage

- Keep API calls inside feature services or shared API utilities.
- Do not scatter raw fetch calls throughout UI components.
- Handle loading, error, and empty states.
- Request only the data required by the page.

## File Size

- Follow the global 600-line guideline.
- Split large pages and components into smaller focused parts.
- Avoid giant components containing data fetching, forms, tables, dialogs, and business logic in one file.


# Frontend Design Guidelines

Use these rules whenever designing or generating frontend UI for the Barangay Management System.

## 1. Overall Design Direction

- Keep the interface simple, professional, stable, and trustworthy.
- The site should feel solid and complete, not experimental or overly decorative.
- Prefer clarity and usability over visual effects.
- Avoid making every section look like a separate floating card.
- Keep layouts structured and predictable.
- The UI should feel appropriate for a government or barangay system.

## 2. Border Radius

- Use minimal border radius.
- Prefer slightly boxy components with softly rounded corners.
- Recommended radius:
  - Buttons: `6px–8px`
  - Inputs: `6px–8px`
  - Cards / panels: `8px–12px`
- Avoid excessive pill-shaped components.
- Do not use very large rounded corners unless the component specifically requires it.

## 3. Typography

- Use **Poppins** as the default font.
- Maintain a clear text hierarchy.
- Avoid excessive font sizes or overly bold text.
- Use readable and practical text sizes.
- Keep body text comfortable and not too small.

Suggested hierarchy:

- Page title: `28px–32px`
- Section title: `20px–24px`
- Card title: `16px–18px`
- Body text: `14px–16px`
- Small/helper text: `12px–14px`

## 4. Colors

- Use simple and restrained colors.
- Primary color should be **green or light green**, suitable for a barangay/government interface.
- Use neutral colors for backgrounds, borders, and secondary text.
- Reserve strong colors for meaningful states such as:
  - Green — success / approved
  - Red — error / rejected / destructive action
  - Yellow or amber — warning / pending
  - Blue — informational state when needed
- Do not use gradient backgrounds.
- Do not use gradient text.
- Avoid too many accent colors on the same page.

## 5. Spacing

- Avoid excessive margins and padding.
- Keep the interface compact without making it cramped.
- Use consistent spacing instead of random values.

Preferred spacing scale:

`4px, 8px, 12px, 16px, 20px, 24px, 32px`

- Most cards and sections should use around `16px–24px` padding.
- Avoid huge empty spaces between sections.
- Do not add padding just to make the page look larger.

## 6. Animation

- Keep animations minimal and fast.
- Animation should provide feedback, not decoration.
- Prefer durations around `120ms–200ms`.
- Avoid unnecessary entrance animations.
- Avoid animating every card, button, text, or section.
- Avoid excessive hover movement, bouncing, floating, scaling, or glowing effects.
- Do not animate elements simply because animation is available.
- Important actions and navigation should feel immediate.

## 7. Buttons and Controls

- Buttons should have clear purposes and consistent sizes.
- Use primary buttons only for the main action.
- Avoid having multiple competing primary buttons in one section.
- Use icons only when they improve recognition.
- Do not place icons everywhere for decoration.
- Keep destructive actions visually distinct.
- Avoid oversized buttons unless needed for mobile usability.

## 8. Cards and Containers

- Do not turn every piece of information into a card.
- Use cards when information needs clear grouping.
- Prefer simple panels, sections, tables, lists, and dividers when appropriate.
- Use light borders or subtle shadows.
- Avoid large floating shadows.
- Avoid glassmorphism unless explicitly requested.
- Avoid decorative blobs, floating circles, or unnecessary background shapes.

## 9. Layout

- Use a clear visual hierarchy.
- Align content consistently.
- Do not center everything by default.
- Forms, dashboards, tables, and administrative pages should usually use left-aligned content.
- Use grid and flex layouts consistently.
- Avoid unusual asymmetrical layouts unless they improve usability.
- Desktop layouts should make good use of available width without becoming overly stretched.
- Mobile layouts must stack cleanly and remain usable without horizontal scrolling.

## 10. Tables and Data

- Prefer tables for structured administrative data.
- Keep table headers clear and readable.
- Avoid excessive borders between every cell.
- Use subtle row separation.
- Important actions should remain easy to find.
- Large datasets should support pagination, filtering, or search where appropriate.

## 11. Forms

- Keep forms straightforward.
- Labels should remain visible and should not rely only on placeholders.
- Clearly show required fields.
- Group related fields together.
- Show validation errors near the affected field.
- Do not make forms unnecessarily wide.
- Use appropriate input types and controls.

## 12. UI States

Every important screen or component should consider:

- Loading state
- Empty state
- Error state
- Success state
- Disabled state
- Permission denied state when applicable

Do not design only the ideal successful state.

The interface should still look intentional when there is no data, when loading fails, or when the user has limited permissions.

## 13. Consistency

- Reuse existing components before creating new ones.
- Keep buttons, inputs, badges, tables, dialogs, and cards visually consistent.
- Use the same spacing, radius, typography, and colors across modules.
- Do not invent a completely different visual style for each page.
- Follow existing design patterns in the project whenever they already solve the problem.

## 14. Make the UI Feel Less AI-Generated

Avoid common AI-generated UI habits:

- Excessive rounded cards
- Huge hero sections for internal system pages
- Gradient text
- Gradient backgrounds
- Random glowing effects
- Too many badges
- Too many icons
- Excessive shadows
- Excessive animations
- Every section placed inside a card
- Massive whitespace
- Overuse of centered layouts
- Decorative elements with no functional purpose
- Generic placeholder text when realistic labels can be used

Instead:

- Design around the actual task the user needs to complete.
- Use realistic barangay-related labels and content.
- Keep navigation predictable.
- Prefer familiar administrative UI patterns.
- Make important information visible without requiring unnecessary clicks.
- Use empty space intentionally, not excessively.
- Make the interface feel designed by one consistent system rather than generated page-by-page.

## 15. Reliability and Integrity

The UI should feel like it will not break at any moment.

- Prevent layout shifts where possible.
- Avoid elements changing size unexpectedly.
- Keep button and input dimensions consistent.
- Do not let long text destroy layouts.
- Handle overflow properly.
- Use responsive breakpoints intentionally.
- Disable actions while requests are being processed when necessary.
- Give clear feedback after important actions.
- Confirm destructive actions.
- Preserve user input when reasonable if a request fails.
- Avoid showing raw errors directly to users.
- Make navigation and important actions remain usable even when some data fails to load.

## 16. Accessibility

- Maintain readable contrast.
- Use visible focus states.
- Do not rely only on color to communicate status.
- Use proper labels for inputs.
- Buttons and clickable elements should have reasonable touch targets.
- Use semantic HTML whenever possible.

## 17. Final Rule

When deciding between a more decorative design and a simpler design, choose the simpler design.

The Barangay Management System should prioritize:

**Clarity → Reliability → Consistency → Usability → Visual polish**

Do not sacrifice usability or stability just to make the interface look more impressive.


<!-- END:nextjs-agent-rules -->
