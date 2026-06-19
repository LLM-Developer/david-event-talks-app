# BigQuery Release Notes Explorer

A beautiful, high-performance web dashboard to explore, search, filter, and track BigQuery release notes and updates in real-time. Built with a lightweight Python Flask backend and a modern vanilla HTML/CSS/JavaScript frontend.

![BigQuery Release Explorer Mockup](https://raw.githubusercontent.com/LLM-Developer/david-event-talks-app/main/static/js/app.js) *Note: Run the app locally to see it live.*

---

## 🌟 Key Features

* **Smart Update Parsing:** Google aggregates daily release updates under single feed entries. This application automatically parses and splits entries by header tags (`<h3>`) to extract individual updates by type.
* **Dynamic Category Badging:** Dynamically groups and counts updates by category (e.g. `Features`, `Announcements`, `Issues`, `Deprecations`, `General`).
* **Fuzzy Real-Time Search:** Search updates instantly by keyword across date titles, category badges, and description text.
* **Performance Cache:** Employs a thread-safe server cache with a 10-minute Time-To-Live (TTL) to serve notes instantly and prevent rate-limiting.
* **On-Demand Refreshes:** Includes a dedicated **Refresh Feed** button equipped with spinner animations to fetch live data instantly.
* **Premium Dark Mode UI:** Designed with rich glassmorphism elements, CSS animations, responsive flex/grid controls, and custom scrollbars.
* **Instant Sharing:** Integrated click-to-copy button grabs direct deep links to specific daily releases on Google Cloud's official docs page.

---

## 📂 Project Structure

```text
├── app.py                  # Python Flask server (feed fetching, XML parsing, API endpoints)
├── templates/
│   └── index.html          # Web page layout & skeleton loading structure
├── static/
│   ├── css/
│   │   └── style.css       # Color tokens, glassmorphism themes, responsive layout
│   └── js/
│       └── app.js          # Client-side data fetching, search, filtering, and animation
├── .gitignore              # Git ignore rules for Python environment and IDE logs
└── README.md               # This README file
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have **Python 3.x** installed.

### Setup Instructions

1. **Navigate to the Project Directory:**
   ```bash
   cd david-event-talks-app
   ```

2. **Install Required Packages:**
   The project uses `Flask` and `requests`. Install them via pip:
   ```bash
   pip install flask requests
   ```

3. **Start the Development Server:**
   ```bash
   python app.py
   ```

4. **Open in Browser:**
   Once running, open your browser and navigate to:
   [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## 🔌 API Endpoints

The Flask server hosts the following lightweight API endpoints:

* **`GET /`** — Serves the interactive user interface.
* **`GET /api/notes`** — Returns a JSON array of parsed release notes. Checks cache rules (10-min TTL) and falls back to a fresh fetch if expired.
* **`GET /api/refresh`** — Invalidate cache immediately, forces download of fresh XML from `docs.cloud.google.com`, updates cache, and returns notes.

---

## 🛠️ Technology Stack

* **Backend:** Python (Flask, `xml.etree.ElementTree`, `requests`)
* **Frontend:** Vanilla HTML5, Vanilla CSS3 (custom variables, grid/flexbox layouts), Vanilla ECMAScript 6 (Fetch API, dynamic DOM rendering)
* **Fonts:** `Outfit`, `Inter`, `JetBrains Mono` (via Google Fonts)
* **Icons:** Direct inline SVG paths (no dependencies or external asset overhead)
