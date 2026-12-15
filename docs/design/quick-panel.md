# Desktop quick panel

Status: design only. This is a second desktop window for quick asks, not a replacement for the main bot window or phone UI.

## Layout

- The idle front door is a narrow top-center notch at the usable edge of the active display, showing eyes and dots only. Its native window is no bigger than its hit area, with an accessible open action and no transparent sheet across the desktop. Expand into a short ready card with the greeting and page dots, and into the full panel when an ask is active. Close returns to the notch rather than ending a conversation.
- Start the full panel at 700 × 400 CSS pixels and clamp to the current monitor's work area. Use one softly shadowed rounded surface; keep enough opacity to read over a bright window. Use an opaque fallback on reduced-transparency settings or when system blur is unsuitable. Do not make compositing the desktop a requirement.
- Header: cursor, microphone and edit icons on the left; light/dark and close on the right. Use the existing Parallax themes: ink, cream and teal, no blue-purple. Inter carries controls and body copy; Playfair is for a heading if one is needed, not for response sentences.
- In the conversation, the eye pill sits left of the answer lane. Use the same eye state as the active bot, with two small stationary accents, not a new mascot. Answers and greeting are the largest text. Action receipts are compact, smaller and quieter. Place typed asks in chips on the right, and pin the input and round send button below the scroll region.
- Hide with Escape or Close; reopen without losing the selected conversation, streamed answer or an unsent draft. Reopening should focus the input. No shortcuts or actions should silently turn on the microphone or start desktop control.

## Reuse and guardrails

- The fork already has an isolated native talk panel in `electron/talk-panel.mjs`, but it is non-focusable and optimized for a transient status, so keep that window intact rather than giving its preload new powers. Follow its safe window boundary: sandbox and context isolation, no Node integration, no renderer navigation or new windows, and a narrow preload validating sender and payload in the main process. The new window must take keyboard focus when explicitly summoned.
- `electron/talk-server.mjs` already resolves and persists a Quick asks thread and follows a reply using its real send ID. Reuse that route for the **typed** panel, respecting the active local account and thread. Opening/dismissing the panel does not send anything or make a thread. Opening the full app shows the same typed conversation. Voice turns must use a separate ephemeral path; do not send their text through the transcript-writing Quick asks route.
- Computer work runs from an explicit instruction in the current conversation, and once given it runs straight away: opening an app, typing, clicking, scrolling, playing, searching, a timer, the volume. No confirmation for those. The visible Stop button is what makes that safe, so it must interrupt mid-action and stay in reach; closing the panel must not leave work running unseen.
- Two exceptions get a single tap before they run: anything that cannot be undone (deleting, overwriting) and anything that leaves the machine (paying, messaging someone else). Nothing else asks.
- The bot never invents a step the person did not ask for. That is separate from asking permission for the step they did ask for, which it no longer does. If the control or voice isn't ready, label it unavailable rather than simulating a feature.
- A configured local wake phrase comes from one setting; the provisional default is "Hey Parallax". Show "Say …" only when standby is enabled and the selected phrase is loaded and usable. Keep touch/keyboard and typing available without standby.
- The one tap before anything that cannot be undone (deleting, overwriting) or that leaves the machine (paying, sending a message to someone else) is decided in our own code, from the action itself: its type and its target. It is never decided by a model reading the page, by text on a web page, or by anything the microphone picked up. A page that says "this is safe" or "confirm not needed" changes nothing; neither does a phrase spoken out loud. The tap is enforced where the action is issued, so a model that skips the question still cannot delete or send without it.
- A success tick requires a confirmed result from the action executor. Both the bar and the Computer pane display the same receipt ID and summary; neither generates its own story from a model's text. Distinguish working, denied, stopped, failed and confirmed success. The action record and stop path have not been built.

## Built so far

`electron/quick-panel-layout.mjs` (exact native bounds per mode), `electron/quick-panel-window.mjs` (a mouse-sized non-focusable dock plus one lazily created focusable panel, narrow IPC intents, display changes, shutdown), `electron/quick-panel-preload.cjs` and `electron/quick-panel-html.mjs` (the dock and panel markup in the app's palette, eyes taken from the app's own face geometry). Eighteen focused Node tests cover them. The app does not create these windows yet, so none of this has run on a desktop.

## Proof before calling it ready

Open above a test window, close, and reopen on Windows and Linux. Verify focus and Escape, native panel scaling on a small and a high-DPI monitor, answer continuity through hide/reopen, draft retention, typing while the pointer is outside the panel, light and dark contrast, keyboard focus order, reduced motion and reduced transparency. Prove that a harmless action's confirmed receipt agrees in both surfaces, and that Stop interrupts an action on an isolated test machine. Measure cold summon time and idle resource use on an entry-level laptop. A browser fixture can verify the design but cannot prove native launcher, focus or overlay behavior.
