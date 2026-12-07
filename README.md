# Lead Catcher · GITEX 2026

**Every conversation, caught.** A mobile-first web app (PWA) for trade shows: scan a business card, get a personal AI follow-up in English or Arabic, and never lose a lead.

**Live demo:** https://gitex-lead-catcher-8d502.web.app
Tap **✨ Try Demo** to explore with sample data, no API key needed. To use it for real, paste your own free Gemini API key in Settings.

Built at the GITEX Lead Catcher workshop in Dubai (6 Dec 2026), then extended with my own features. Plain HTML, CSS and vanilla JavaScript: no frameworks, no build step.

## What it does

**Capture**
- 📷 **Scan anything:** business cards (English, Arabic or bilingual), conference badges, a LinkedIn profile on someone's screen, or an email signature. Gemini returns structured contact fields; it never invents missing data.
- 🎙️ **Voice debrief:** talk for 20 seconds after a conversation; Gemini turns it into notes, a next step, a follow-up date and a suggested priority.
- 🏢 **Booth Scout:** photograph a booth banner and get a 30-second briefing grounded in live Google Search: what they do, recent news, whether it's worth stopping, and openers tailored to you.
- 🏷️ Hot / Warm / Cold priority, quick-tap context chips, custom tags, and memory photos (a selfie together or the booth) kept on your device only.

**Follow up**
- ✍️ **AI follow-ups** for WhatsApp, Email and LinkedIn, written from your notes, tags, booth briefing and your own profile and writing style. Each one shows the personal detail it used, so it never reads as generic.
- 🌍 English, Arabic, or both, with right-to-left support.
- 🔗 **LinkedIn two-step:** a short connection note now, and a warmer message once they accept.
- Refine buttons (Shorter, Warmer, More formal, Add a clear ask, Translate), saved templates, and one-tap send via WhatsApp or Email.
- ✅ A follow-up log, so you can see at a glance who you haven't contacted yet.

**Make sense of the day**
- 🧠 **Ask my leads** in plain language ("who wanted a demo?"), **Today's Hit List** (top 5 to chase, plus intro opportunities), and a copy-ready **Event Summary** for your team.
- 🪪 **My Card:** your own profile with a QR code, so people can save your contact with their phone camera.
- 📤 Export to CSV (Excel-friendly with Arabic) or vCard, including the memory photo as the contact picture.

## Privacy
- Your Gemini API key stays in your own browser. It is never in the code and never sent anywhere except to Google's Gemini API.
- Leads are stored in your browser (localStorage); memory photos are stored on your device (IndexedDB) and are never sent to Gemini.
- Card and booth photos are resized on the device and sent to Gemini only to read them; full-size photos are not stored.
- The 🏆 workshop button sends one lead's name, company and follow-up to the event's live wall, and only when you tap it.

## Tech
- Vanilla JS, HTML and CSS; installable PWA with a service worker for offline use
- Gemini API over REST (`gemini-3.5-flash-lite`) with structured JSON output, audio input, and Google Search grounding
- Firebase Hosting

## Run it locally
```bash
cd app
python -m http.server 8000
```
Open http://localhost:8000, then paste a Gemini API key from https://aistudio.google.com/apikey into Settings.
The model is set on the first line of `app/app.js`.

## Deploy
```bash
firebase deploy --only hosting
```

## Credits
- Built at the GITEX Lead Catcher workshop, hosted by Waleed Arshad, using Google Antigravity and Gemini.
- QR codes: [QR Code Generator for JavaScript](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
- Branding by Manaswa, a private, on-device voice journal (coming soon).

Made by Akanksha Swarnim · [LinkedIn](https://www.linkedin.com/in/akanksha-swarnim)

MIT License. The Manaswa name and logo are not covered by it.
