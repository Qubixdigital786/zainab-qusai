# Zainab weds Mulla Qusai · Royal Lavender & Butterfly E-Invite

A high-performance, mobile-first digital wedding invitation website built with a **Lavender & Butterfly** theme and authentic **Lisan ud-Dawat / Arabic typography** (using the official **Kanz al-Marjaan / Al Kanz** font) for the Dawoodi Bohra community.

---

## 1. Technical Audit of the Reference Site (`https://weddingtj.vercel.app/`)

| Question | Reference Site Analysis |
| :--- | :--- |
| **Frontend Language** | Semantic HTML5, Modern Vanilla CSS (`@property`, CSS Grid, Flexbox, SVG masks), and Vanilla ES Modules JavaScript. Zero heavy frameworks (no React, Next.js, or Vue), keeping the page ultra-fast and lightweight (<100KB). |
| **Backend** | **None (Zero Backend)**. The site is a 100% static JAMstack frontend. All interactive elements (calendar `.ics` download, Google Calendar link, directions) are generated directly client-side. |
| **Database** | **None**. There is no database. State is handled via client-side JavaScript and URL search parameters. |
| **Admin Panel** | **None**. Custom links and configurations are driven entirely through URL query strings (e.g. `?to=Guest+Name&side=groom`). |
| **Hosting** | Hosted on **Vercel** Edge Global CDN (static file hosting with edge HTTP caching and SSL). |
| **Scroll Animation Mechanics** | Driven by a `requestAnimationFrame`-throttled scroll handler (`stage.js`). It maps scroll progress $p \in [0, 1]$ to CSS custom variables (`--zoom`, `--front`, `--scroll-p`), scaling elements with hardware-accelerated transforms and revealing SVG border paths using `stroke-dashoffset`. |

---

## 2. Our Implementation & Features

### Lavender and butterfly scroll story
Open `index.html` or visit the hosted invitation. Scroll to open the illustrated cover. Tapping **Scroll to open** plays the same sequence and a swipe, wheel movement, or key press returns control to the guest.

1. **Silence** — the ivory swallowtail rests in front of the gold conservatory doors.
2. **Awakening** — its wings unfold as the doors swing open to the ivory artwork.
3. **Butterflies** — the swallowtail curves to the twig in the upper right of the ivory artwork.
4. **Bloom** — the rose-gold name logo appears while the butterfly rests on the twig.
5. **Invitation** — the butterfly flies into the lavender border as the invitation enters. The names, blessings and event information appear as you reach them.

Scrolling up retraces the story. Guests who prefer reduced motion see the cover, name logo and invitation text in normal reading order.

### ✍️ Arabic / Lisan ud-Dawat Typography
- Configured with the official **Kanz al-Marjaan / Al Kanz** font (`fonts/Kanz-al-Marjaan-Regular.woff2` and `.ttf`) with RTL support.
- All sacred phrases, Dai al-Mutlaq Raza line, couple calligraphy (`قُصَيّ` & `زَيْنَب`), and Nikah Mubarak text are faithfully rendered.

### 🔗 URL Personalization Engine
- Any guest link with `?to=Name&g=GentsCount&l=LadiesCount` automatically personalizes:
  1. The guest name on the opening cover.
  2. Gents and ladies counts in the invitation.
  3. The name and counts in the RSVP form.

### OpenWA messaging and account restrictions

OpenWA invitations, RSVP confirmations, reminders and thank-you messages are enabled when the gateway and relevant service are configured. **WhatsApp can restrict an account for automated messaging; pacing and contact checks do not guarantee safety.** Only WhatsApp can determine the reason for a restriction. Follow the review option shown in the app, if available. Only contact guests who agree to receive messages, and honor requests to stop.

The former OpenWA API key was exposed in this repository and remains in Git history. Revoke and rotate it at the gateway, then update the deployment secrets. Do not put credentials in source code. Set these environment variables on the Node, Python or Vercel service:

- `OPENWA_BASE_URL`: your gateway origin, preferably HTTPS (or a private local address for a gateway on the same host).
- `OPENWA_API_KEY`: the new gateway key.
- `OPENWA_SESSION`: your OpenWA session ID.
- `WEDDING_ADMIN_KEY`: a strong private host key, also entered in the admin panel.

For Google Apps Script, set `OPENWA_BASE_URL`, `OPENWA_API_KEY`, and `OPENWA_SESSION` as Script Properties. Replace the deployed script with `Wedding-RSVP.gs`, deploy a new web app version, and run `setupWedding` to install the five-minute trigger. **Review existing queued jobs first:** they can send once the trigger is enabled. The GitHub push does not redeploy Apps Script or restart an existing service. The exact configuration and running service determine which scheduler is active; avoid running multiple senders for the same event.

The [official WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/about-the-platform) provides an authorized alternative for automation. Its [Business Messaging Policy](https://whatsappbusiness.com/policy/) requires recipient opt-in, honoring opt-outs, and approved templates in specified circumstances. No messaging integration can guarantee that an account will never be restricted. See also [WhatsApp's Terms of Service](https://www.whatsapp.com/legal/terms-of-service).

### Google Sheets live copy

Open the [wedding spreadsheet](https://docs.google.com/spreadsheets/d/1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8/edit) as its editor. From Extensions → Apps Script, add the code in `google-apps-script.js` and run `setupWeddingSheet`. It prepares the Invitations tab in that exact spreadsheet. Authorize the script when Google prompts. Set the script property `WEDDING_SHEET_SECRET` to a randomly generated secret of at least 20 characters. Deploy the script as a web app, executing as the owner, with access for anyone. Each write request must carry the server’s valid signature. Set `WEDDING_SHEET_WEBHOOK` on the wedding backend to the deployment’s /exec URL and `WEDDING_SHEET_SECRET` to the same secret. Restart the backend. It synchronizes new and existing families, retries interrupted updates, and preserves one row per invitation. The host WhatsApp key belongs only on the wedding backend.
