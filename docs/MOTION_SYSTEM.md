# FlipOS motion system

Motion supports the Cloud Glass design without delaying navigation, data entry,
or ledger writes. [Shared Motion presets](../src/lib/motion.ts) use
`motion/react`; [CSS interaction tokens](../src/app/motion.css) cover buttons,
focus, the sidebar shell, and decorative feedback.

| Interaction | Duration / behavior |
| --- | --- |
| Press and hover | 100 ms press to 0.98 scale; 150 ms color/focus feedback |
| Fade / reveal | 150 ms fade; 220 ms with a 6 px rise for new content |
| Route entrance | 260 ms, 8 px rise; shell and navigation remain mounted |
| Sidebar collapse | 320 ms single grid-track transition |
| Sidebar, tabs, and segments | Shared selection spring: stiffness 360, damping 32, mass 0.8 |
| Drawer / bottom sheet | Same spring, 32 px desktop or 28 px mobile; 220 ms backdrop fade and 150 ms exit |
| KPI entry | 38 ms stagger across the summary tiles; exact amounts crossfade when changed |
| Charts | 480 ms bar transforms; render text values immediately |
| Assistant orb | 4 px drift over 5.5 s; paused in hidden tabs |

Entrance easing is `[0.22, 1, 0.36, 1]`; exits use `[0.4, 0, 1, 1]`.
Presets include fade, rise, scale-in, directional overlay slide, page
transition, stagger, press, toast, and shared layout. Keep blur and large
shadows static. Limit row projection to eight results and animated chart
bars to twelve per chart. The app keeps Motion in a separate production
chunk; the existing offline shell precaches it with the app.

The composer remains one DOM form. Its position animates on desktop; mobile
prioritizes stable focus and keyboard visibility. Chat follows the newest
turn only after your own send, when opening a thread, or when already near
the bottom. Processing cues and saved states are tied to actual operations.
Do not count up currency, manufacture streaming text, or delay a save
to show an effect.

Use `MotionConfig reducedMotion="user"`, explicit reduced-motion handling
for shared layouts and drawer exits, and CSS media rules for visual effects.
The native record dialog retains focus trapping and restores focus to its
trigger; during exit it is inert. An edited entry asks before discarding
or switching type. No swipe-to-dismiss or animated backdrop blur is used.
Success notices are announced after posting and can be dismissed.
