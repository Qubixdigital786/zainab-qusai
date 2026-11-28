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

### Host invitations, Excel and WhatsApp

Run the included Python service for live invitations. The standalone HTML is a design preview. Existing name/count query links still personalize the page, while saved invitations use private links for RSVP updates.

1. Use Python 3.10 or later on an always-on server. Install the dependencies with `python -m pip install -r requirements.txt`.
2. Set these environment variables in the service settings.

| Setting | Value |
| --- | --- |
| WEDDING_PUBLIC_URL | Public HTTPS origin for the invitation, e.g. https://wedding.example.com |
| WEDDING_ADMIN_KEY | A separate private host password of at least 20 characters |
| OPENWA_BASE_URL | Your OpenWA HTTPS origin, without /api. When both services share a host and gateway port 2886 is bound locally, use http://127.0.0.1:2886 |
| OPENWA_API_KEY | An operator key for the connected WhatsApp session, supplied through server secrets |
| OPENWA_SESSION | Defaults to the instance ID supplied for this wedding |
| WEDDING_DATA | Writable persistent private directory for the database and Excel workbook |
| PORT | Local server port, default 8090 |
| WEDDING_BIND | Listen address, default 127.0.0.1 |

3. Run `python wedding_server.py` as one continuously running service with automatic restarts and a persistent data volume. Route the public HTTPS origin to that service for both the website and /api paths. The service serves only the invitation pages and public assets. Keep server configuration and the data directory outside public static hosting.
4. Open /admin.html and enter the host key. Enter a family name, WhatsApp number and invited gents/ladies counts. **Save & send invitation** records the guest and queues a personalized message. Copy the saved link if you need to share it again. Submitting identical details for the same phone returns that invitation.
5. Guests use their personal link to confirm, decline, or change their reply. The system updates the same workbook row and queues a thank-you for each changed reply. The Invitations tab separates invited counts from confirmed counts. **Download Excel guest list** gets the current .xlsx file. The server refreshes its master workbook automatically. Downloaded copies are snapshots.
6. On 13 January 2027 the service starts sending reminders at 9:00 AM India time to confirmed guests and families who have yet to reply. If restarted that morning it catches up before noon. Declined invitations are skipped.

The WhatsApp tab shows queued, accepted by the gateway, skipped, or needs review. A gateway acceptance is distinct from delivery to a phone. Use OpenWA v0.25 or newer for retry deduplication. If a message needs review, check the linked WhatsApp account before resending manually. Back up the private data directory to preserve invitation links, current RSVP records, and pending sends. The workbook shows the latest RSVP for each family.

### Google Sheets live copy

Open the [wedding spreadsheet](https://docs.google.com/spreadsheets/d/1YYw743wlpqMC51LZeq349Gia0wmdMmLfJLasjW9QPI8/edit) as its editor. From Extensions → Apps Script, add the code in `google-apps-script.js` and run `setupWeddingSheet`. It prepares the Invitations tab in that exact spreadsheet. Authorize the script when Google prompts. Set the script property `WEDDING_SHEET_SECRET` to a randomly generated secret of at least 20 characters. Deploy the script as a web app, executing as the owner, with access for anyone. Each write request must carry the server’s valid signature. Set `WEDDING_SHEET_WEBHOOK` on the wedding backend to the deployment’s /exec URL and `WEDDING_SHEET_SECRET` to the same secret. Restart the backend. It synchronizes new and existing families, retries interrupted updates, and preserves one row per invitation. The host WhatsApp key belongs only on the wedding backend.
