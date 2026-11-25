# Qusai & Zainab · Royal Lavender & Butterfly E-Invite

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

### 📋 RSVP System Without a Traditional Database
Since you do not need a paid database server, you have two frictionless storage options built-in:

1. **Google Sheets (100% Free, Recommended):**
   - Automatically writes each guest RSVP (Timestamp, Name, Attending Yes/No, Gents, Ladies, Total, Wishes) into a Google Sheet in real time.
   - The host family can view RSVPs on their phones using the free Google Sheets app.
   - Script included in `google-apps-script.js` (setup takes 2 minutes).
2. **Direct WhatsApp RSVP:**
   - One-click button generates a pre-formatted message:
     ```text
     Wedding RSVP · Qusai & Zainab
     Guest: Murtaza Bhai & Family
     Attending: Yes (قبول چھے)
     Members: 3 Gents (مرد), 2 Ladies (زنان)
     Dua / Note: Mubarak!
     ```
   - Opens WhatsApp directly to send to the host.

### 🛠️ Built-in Host Invite Link Generator
- Open `admin.html` to create a personalized invitation link.
- Type any guest name, adjust Gents and Ladies count.
- Click **"Copy"** or **"Share via WhatsApp"** to send a pre-composed polite wedding invitation directly.

### 📱 Responsive & Mobile-Optimized
- Scales fluidly on all screens (iPhone, Android, Tablets, Laptops, 4K Displays).
- Uses `clamp()` typography and touch-optimized gestures.

---

## 3. How to Deploy (Free on Vercel)

### Option A: Using Vercel CLI
```bash
# In this directory:
npm i -g vercel
vercel
```

### Option B: Using GitHub & Vercel Dashboard
1. Push this folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) and click **"Add New Project"**.
3. Select your repository and click **"Deploy"**.
4. Your website is live worldwide with free SSL!

---

## 4. Google Sheets RSVP Setup Guide (2 Minutes)

1. Open [sheets.new](https://sheets.new) and create a sheet.
2. In Row 1, add columns: `Timestamp`, `Guest Name`, `Attending`, `Gents`, `Ladies`, `Total`, `Wishes`.
3. Click **Extensions** → **Apps Script**.
4. Paste the code from `google-apps-script.js`.
5. Click **Deploy** → **New deployment** → Type: **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy the generated Web app URL and paste it into `js/app.js` at `const GOOGLE_SCRIPT_WEBHOOK_URL = 'YOUR_URL_HERE';`.
