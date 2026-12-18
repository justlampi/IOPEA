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
