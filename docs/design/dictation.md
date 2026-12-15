# Dictation into the focused app

The goal: press the notch (or the shortcut), speak, and the words land in whatever app already has the cursor,
an editor, a chat box, a terminal, without switching to Parallax and without copying anything. This is the gap
the feature audit ranked third. It is a design note first: nothing here is built yet.

## What exists today

- **macOS**: a bundled Swift helper (`electron/resources/speech-helper.swift` and its Info.plist, shipped as
  "Parallax Speech.app" so macOS can attribute the microphone permission) records and transcribes through
  Apple's Speech framework. It is compiled at development time by `electron/build-speech-helper.mjs`.
- **Windows**: `electron/resources/windows-speech.ps1` drives `System.Speech` inside the Windows PowerShell 5.1
  that ships with the OS. It needs a recognizer for the machine's language installed, it is dated, and it is the
  hole the audit flagged.
- **Linux**: nothing. There is no capture path at all.
- Where the words go today: into Parallax's own composer. Nothing types into another application.
- `onnxruntime-node@1.31.1` is already a dependency, but it is not the enabler for the engine below: `sherpa-onnx-node`
  ships its own ONNX runtime inside its native addon.

## Engines, in the order they should be tried

1. **sherpa-onnx** (Apache-2.0, https://github.com/k2-fsa/sherpa-onnx) through the `sherpa-onnx-node` package
   (2.0.4, Apache-2.0, published 2026-12-09, a native addon that brings its own ONNX runtime). It gives partial
   words while the person speaks and needs no network. Checked model, to be downloaded on first use and never
   shipped in the installer: `sherpa-onnx-streaming-zipformer-en-20M-2023-02-17` from the sherpa maintainer's
   Hugging Face account, int8 encoder 42.8 MB plus a 0.54 MB decoder and a 0.26 MB joiner, about 43.6 MB in
   total, all files marked safe by Hugging Face's scanner when this was written. The larger
   `sherpa-onnx-streaming-zipformer-en-2023-02-21` is about 128 MB in int8 and its two largest files are flagged
   by that scanner, so it is only worth taking with a pinned checksum and a measured accuracy win. Pin a checksum
   for whichever model is used: the toolkit's licence does not cover every model in its release list.
2. **whisper.cpp** (MIT, https://github.com/ggerganov/whisper.cpp) for a second pass over a finished utterance.
   It is a batch recogniser, so it cannot show partials; it is worth it only if it measurably beats the streaming
   model on short dictation, which has to be measured rather than assumed.
3. **Vosk** (Apache-2.0, https://alphacephei.com/vosk) as a lighter streaming fallback if a smaller model is needed
   on a weak laptop.
4. **The OS engines we already ship**, kept as fallbacks and never as the default on Windows.

Apple's Speech framework is the exception that has to be labelled: on some macOS versions and languages it sends
audio to Apple's servers rather than recognising on the device. That is a network use, so it is opt-in and the
panel says so in one plain line before it is used. The default path is local.

## Where the words go

- **macOS**: read the focused element through the Accessibility API and insert at the selection with `AXValue`;
  fall back to synthesised keyboard events carrying the text. This needs the Accessibility permission, which the
  app already asks for its computer-control work; the prompt has to say why.
- **Windows**: `SendInput` with `KEYEVENTF_UNICODE`, which handles any character without depending on the keyboard
  layout, with UI Automation's value pattern as the fallback for controls that ignore synthetic keys.
- **Linux**: synthetic input into other applications is blocked by design on Wayland and needs an external tool on
  X11. Out of scope until there is a real machine to test it on, and it should be said plainly in the UI rather
  than shipped broken.

Typing in chunks while the person speaks is what makes it feel fast; the last chunk is corrected when the final
transcript replaces the partial, so a misheard word does not stay on screen.

## Rules this has to keep

- Voice and dictation run on the machine. Nothing is uploaded without a reason, and when something needs the
  network the panel says which part and why.
- No mirrored transcript: the words go where the cursor is, and the panel does not repeat them. The notch shows
  that it is listening, not what was said.
- Stop is immediate and in reach: Escape, or the notch's Stop, cancels recognition and inserts nothing.
- The existing composer voice input keeps working exactly as it does now. This is a second path, not a
  replacement, and the OS engines stay as fallbacks.

## Budget, to be measured and not assumed

- First partial under 300 ms, final text under 1.2 s for a five-second utterance, on the low-end laptop the audit
  names.
- Model under 60 MB int8, which the 20M model meets at about 43.6 MB; resident memory under 250 MB; no more than
  one core busy while idle.
- If those are missed, the answer is a smaller model or a different engine, not a bigger claim.

## Order of work

1. A recogniser wrapper behind one interface, with the streaming engine first, tested against recorded WAV
   fixtures so the tests need no microphone.
2. The insertion path per platform, behind a flag, proved on a real desktop.
3. The notch states: listening, partial, inserted, cancelled, and the one line that says when the network is used.
4. Permission prompts, and a refusal that explains what to switch on instead of failing silently.
5. Measurements on a weak laptop, recorded in VERIFY.md with the numbers.

## What cannot be proved from here

This machine has no display, so none of the following can be shown working here: focus targeting, the
Accessibility and microphone permission prompts, insertion into a real application, or how it feels to talk to.
Only a real desktop can prove those, and VERIFY.md must say so until one does. What can be proved here is the
recogniser itself, on fixture audio, and that a wrong or empty result is reported as a failure rather than as
text that was never spoken.
