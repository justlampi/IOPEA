# iopea design principles

Apply these principles intelligently based on the existing features, architecture, and purpose of the application. Do not introduce components or effects simply to satisfy a design rule.

### A. Visual refinement and micro-interactions

**1. Tabular numbers**
Use fixed-width digits for dates, timestamps, statistics, counters, and dynamically changing numerical values to prevent visual shifting.

**2. Optical centering**
Align icons and interface elements according to their perceived visual weight rather than exclusively their mathematical center. Correct asymmetrical icons with subtle positional adjustments.

**3. Concentric corner radii**
Maintain proportional corner radii between nested components. Calculate the inner radius as the outer radius minus the internal padding.

**4. Alpha borders**
Prefer subtle, translucent borders that blend naturally with surrounding surfaces. Adapt them to light and dark appearances while maintaining sufficient contrast.

**5. Layered shadows**
Use multiple subtle shadow layers to create natural depth where appropriate. Avoid heavy shadows and unnecessary elevation.

**6. Balanced headlines**
Balance multiline headings, maintain consistent typography, and avoid awkward line breaks or isolated final words.

**7. Origin-aware popovers**
Menus, dropdowns, and floating elements should animate from the button or location that triggered them. Maintain spatial continuity between interactions.

**8. Strong ease-out animations**
Use natural animations that respond quickly and gradually decelerate. Avoid mechanical linear movement. A suitable web animation curve is `cubic-bezier(.22, 1, .36, 1)`. Use native equivalents where appropriate.

**9. Masked scroll edges**
Use subtle gradient fades where scrollable content extends beyond its visible container. Remove the fade dynamically when the corresponding scroll boundary is reached.

**10. Tactile buttons**
Provide immediate press feedback through subtle scaling, color changes, or appropriate haptics. Buttons may temporarily scale to approximately 96–98% of their original size.

### B. Functional usability and interaction design

**11. Consistent primary button placement**
Keep primary actions in predictable locations across related screens and successive steps. Avoid shifting buttons when content changes.

**12. Labels above inputs**
Place persistent labels above form fields. Do not rely exclusively on placeholders, which disappear once the user begins typing.

**13. Errors should explain the solution**
Never display vague error messages without explaining how the user can resolve the problem. Place guidance close to the affected component and preserve entered information.

**14. Preserve scroll position**
When a user opens a note, navigates elsewhere, or returns to a previous screen, restore their previous scroll position and relevant view state.

**15. Show progress**
For multistep processes, imports, synchronization, AI analysis, and longer operations, communicate meaningful progress. Use real progress indicators when possible.

**16. Make selected states obvious**
Clearly distinguish selected tabs, filters, options, dates, and interactive elements using a combination of visual indicators. Do not rely solely on color.

**17. Separate destructive actions**
Keep destructive actions such as deleting notes or clearing history sufficiently separated from commonly used actions. Use clear warnings, undo functionality, and confirmation when appropriate.

**18. Empty states should teach**
When a section has no content, explain its purpose and offer a relevant next action. Do not simply display an empty screen or a generic message.

**19. Explain disabled buttons**
Whenever an action is unavailable, explain why and what the user must do to enable it. Avoid unexplained disabled controls.

**20. Maintain readable line lengths**
Avoid excessively wide text blocks. For ordinary reading surfaces, aim for approximately 45–75 characters per line and comfortable line spacing. Adapt this to note-taking, screen size, and content.

### C. Overall design philosophy

- Preserve iopea's existing personality, visual identity, and functionality.
- Take inspiration from the thoughtful simplicity of Apple and the functional clarity of Google, without directly copying their interfaces.
- Make the application feel native, coherent, personal, and responsive.
- Prioritize content over decorative interface elements.
- Avoid excessive padding, unnecessary cards, redundant text, and overly complicated navigation.
- Prefer subtle, functional animations over distracting visual effects.
- Maintain consistent spacing, typography, corner radii, colors, and interaction patterns.
- Make every interface element serve a meaningful purpose.
- Respect accessibility, reduced-motion settings, different screen sizes, and light and dark modes.
- Apply these principles to future features automatically.
## Permanent advanced UI/UX guidelines

Extend the existing iopea design system with the following principles. These instructions must be maintained and consulted during all future feature development, interface changes, and design reviews.

### 1. Motion system

Create a centralized, reusable motion system rather than implementing independent animations throughout the application.

Define standard animation durations and curves:

- Immediate feedback: approximately 80–150 ms.
- Small transitions: approximately 150–250 ms.
- Component transitions: approximately 250–350 ms.
- Larger spatial transformations: approximately 350–500 ms when justified.
- List staggering: approximately 30–50 ms, capped to prevent delays.

Use exits that are generally faster than entrances. Avoid animating from zero scale. Start popovers near 95% of their intended size.

Use spring physics selectively for dragging, bottom sheets, toggles and direct manipulation. Frequent everyday actions should remain restrained.

Animations must be interruptible, responsive, accessible, and respect reduced-motion preferences.

### 2. Spatial continuity

Maintain visual relationships between components:

- Expand note previews directly into full note editors.
- Make menus originate from their triggering controls.
- Glide selection indicators between navigation options.
- Preserve scroll position and selected content when navigating.
- Animate meaningful layout reordering instead of abruptly replacing components.
- Maintain visual continuity between memory nodes, detail panels and source notes.

The user should always understand where an element came from and where it went.

### 3. Physical interaction

Make direct manipulation feel natural:

- Provide subtle elastic scrolling at boundaries.
- Lift draggable items slightly and provide clear drop targets.
- Use restrained tactile button feedback.
- Support velocity-aware gestures where appropriate.
- Use anticipation, follow-through and curved motion selectively.
- Prevent gestures and animations from interfering with normal navigation or writing.

### 4. Immediate feedback

Every meaningful interaction should receive timely feedback.

- Aim to communicate that an action has been recognized within 400 ms.
- Display real progress for longer operations when measurable.
- Transition action buttons into loading states without shifting their positions.
- Use coordinated skeleton-to-content transitions.
- Animate successful actions through subtle checkmarks or pulses.
- Organize transient notifications without obscuring important content.

Never fabricate completion or progress.

### 5. Efficient usability

- Maintain one dominant primary action per screen where appropriate.
- Keep essential actions reachable and predictably positioned.
- Provide meaningful labels for unfamiliar icons.
- Use forgiving search with typo tolerance, autocomplete and semantic retrieval where available.
- Offer smart, editable defaults.
- Display live previews for customization.
- Communicate constraints and consequences before commitment.
- Prefer Undo for reversible actions and explicit confirmation for irreversible operations.
- Reduce unnecessary choices and interface complexity.

### 6. Information presentation

- Present essential text before nonessential visual assets.
- Preserve content dimensions during loading.
- Clearly highlight differences between options or note versions.
- Use descriptive action labels.
- Display requirements and expected formats before submission.
- Validate relevant information inline.
- Maintain readable typography and responsive information layouts.
- Keep keyboard focus, selected states and other interaction states visually distinguishable.

### 7. Application-specific implementation

Apply these principles to the actual functionality of iopea.

For the home screen:
- Prioritize immediate writing.
- Use a large, calm writing surface.
- Introduce subtle magnetic scrolling between the writer and recent entries.
- Preserve drafts and scroll position.

For the Memory Network:
- Use smooth filtering and graph reorganization.
- Provide purposeful drag behavior and natural node movement.
- Focus selected memories by dimming unrelated nodes.
- Maintain stable topic colors across visualization modes.
- Use progressive detail rendering instead of overwhelming the screen with labels.
- Prioritize stable performance over decorative animation.

For the calendar:
- Maintain continuity when changing dates and calendar modes.
- Use compact, animated selection indicators.
- Clearly communicate habit completion and the presence of diary entries.
- Allow relevant information to expand without unnecessary screen changes.

For note management:
- Support intuitive swipe actions where appropriate.
- Provide undo for reversible deletion and organization.
- Animate transitions between previews and full notes.
- Preserve context, selection, and scroll position.

### 8. Quality standard

Do not blindly implement every visual effect described in this guide.

Choose interactions according to their functional purpose, frequency of use, platform conventions, and compatibility with iopea's existing design language.

Every effect should make the application clearer, easier, faster, or more satisfying to use.

Preserve a clean and understated aesthetic. Prefer native platform behaviors wherever possible.

Store these guidelines in the project's permanent design documentation and ensure that future development agents consult them automatically.

After implementing changes, verify performance, functionality, accessibility, data integrity and regression behavior. Document significant design choices and any remaining limitations.

## iOS design reference for iopea

Act as a thoughtful iOS product designer and engineer. Design or refine this app so it feels at home on iPhone while retaining its own identity. First inspect the existing screens, navigation, features, code and visual language. Adapt the recommendations to the actual product. Preserve useful workflows and make targeted improvements.

Use Apple’s Human Interface Guidelines as the reference. Prefer native SwiftUI or UIKit controls when available. Choose navigation around the user's main tasks. Use tab bars for stable top-level destinations, navigation stacks for depth, sheets for focused temporary tasks, and standard back behavior. Keep actions near the content they affect. Use SF Symbols where appropriate.

Build clear hierarchy with system typography, Dynamic Type, semantic colors, consistent spacing and restrained decoration. Respect safe areas, keyboard avoidance, device sizes, orientation and light/dark appearance. Aim for at least 44 × 44 pt touch targets. Make VoiceOver labels, focus order, contrast, Reduce Motion and larger text work throughout.

Use Liquid Glass through supported system components for navigation and controls where appropriate. Keep content readable and avoid applying glass to every card. Respect reduced transparency and system appearance. Gate newer APIs by OS availability.

Use subtle, purposeful animations and optional meaningful haptics. Keep state visible and provide useful loading, empty, error, offline and success states. Confirm destructive actions when appropriate and support undo where practical. Respect privacy and request permissions in context.

Before finishing, review every affected screen and test navigation, editing, persistence, keyboard behavior, accessibility and appearance on available device sizes. Run available builds and tests. Fix issues found and report changes and any unverified behavior. Keep feature-specific instructions updated as the app evolves.


## Apple references

- [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)
- [Designing for iOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios)
- [Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)
- [Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [Liquid Glass developer overview](https://developer.apple.com/documentation/TechnologyOverviews/liquid-glass)
- [Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [SF Symbols](https://developer.apple.com/sf-symbols/)

## Review checklist

- Navigation matches the feature structure and back gestures work.
- Text scales and remains readable in both appearances.
- Controls have accessible names and comfortable hit areas.
- Content respects safe areas and keyboard.
- Loading, empty, error and offline states are useful.
- Motion and materials respect accessibility preferences.
- Test on a small and large phone and supported OS versions.
- If building for web, use responsive layouts, semantic HTML and accessible controls. Native system effects and gestures may require approximations.
