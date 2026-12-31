# Vaygo — Smart Travel Planner

## Project Description

**Vaygo** is a data-driven, single-page travel planning web application built with HTML, Tailwind CSS, and vanilla JavaScript. It combines real-time external API data (geocoding, weather forecasts, and currency exchange rates) with persistent client-side trip management (day-wise itineraries, budget tracking, favourites, and saved trips) without requiring full-page reloads.

---

## Problem Statement

Planning a trip typically requires juggling multiple disconnected tools: a map or search tool for destination details, a weather app for forecasts, a currency converter for budgeting, and a separate spreadsheet or notes app for day-wise itineraries. Vaygo unifies these workflows into one lightweight browser application that separates live remote data from user-editable trip plans stored in `LocalStorage`.

---

## Features

### Core Features
- **Destination Search:** Search cities worldwide with city, region, country, coordinates, timezone, local time, and population details.
- **Live Weather Dashboard:** Current temperature, feels-like, humidity, wind speed, rain probability, sunrise/sunset, WMO weather code icons, and a 7-day forecast.
- **Currency Converter:** Real-time currency conversion with swap support, automatic target currency detection based on the selected destination, and input validation.
- **Day-Wise Itinerary Builder:** Add, edit, and delete activities grouped chronologically by date and sorted by start time, with date and category filters and daily cost totals.
- **Reactive Budget Management:** Automatically calculates total spent, remaining balance, daily average, category breakdown, and utilization progress in the destination's local currency.
- **Saved Trips & Persistence:** Save, open, edit, duplicate, and delete complete trips in `LocalStorage`, with automatic restoration on browser refresh.
- **Loading, Error & Empty States:** Skeleton loaders, inline spinners, empty-state messages, and one-click retry actions for failed API requests.

### Advanced Features Implemented
1. **Debounced Search:** Waits 400ms after the user stops typing before querying the Geocoding API.
2. **Request Cancellation:** Uses `AbortController` to cancel stale in-flight search, weather, and currency requests so older responses never overwrite newer ones.
3. **Overlapping Activity Detection:** Detects and blocks conflicting activity time slots on the same date, naming the clashing activity.
4. **Dark Mode:** Light/dark theme toggle using Tailwind's `dark` class, persisted in `LocalStorage`.
5. **Favourite Destinations:** Star/unstar cities on the dashboard and quick-load them from the Saved Trips view.
6. **Duplicate Trip Functionality:** One-click cloning of any saved trip with its destination, budget, and itinerary activities.

---

## APIs Used

| API | Purpose | Authentication |
|---|---|---|
| [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api) | Search cities and fetch coordinates, timezone, region, and population | No API key required |
| [Open-Meteo Weather API](https://open-meteo.com/en/docs) | Fetch current weather metrics and 7-day forecasts | No API key required |
| [Frankfurter Currency API](https://www.frankfurter.dev/) | Fetch live exchange rates and convert travel budgets | No API key required |

---

## Technical Architecture

### DOM Manipulation
- All dynamic views (search results, weather cards, 7-day forecast, currency results, budget statistics, itinerary groups, saved trips, and toast notifications) are rendered from a single central `state` object.
- Event delegation on `document` (`handleDocumentClick`) handles all navigation (`data-nav`) and dynamic button actions (`data-action`) without inline HTML event handlers.

### Asynchronous JavaScript
- Uses `async/await` with `fetch()` across all three API integrations.
- Coordinates concurrent requests cleanly with a global request counter (`state.activeRequests`) and cancels superseded requests via `AbortController`.

### LocalStorage Usage
- Remote API data (weather, exchange rates) lives only in memory and refreshes via API calls.
- User-created data is persisted under namespaced keys (`vaygo_saved_trips_v1`, `vaygo_active_trip_id_v1`, `vaygo_favourites_v1`, `vaygo_theme_v1`).
- `safeReadJSON()`, `isValidTrip()`, and `isValidDestination()` gracefully recover from malformed or corrupted `LocalStorage` entries without crashing.

### Validation & Error Handling
- **Search:** Requires at least 2 characters; handles empty results and network failures with retry buttons.
- **Currency Form:** Blocks empty, non-numeric, `<= 0` amounts, missing selections, and identical currency pairs.
- **Activity Form:** Requires title, date, start/end times (`endTime > startTime`), location, non-negative cost, and checks for time overlaps on the same date.
- **Trip Form:** Requires trip name, start/end dates (`endDate >= startDate`), and budget `> 0`.

---

## How to Run Locally

1. Clone the repository:
   ```bash
   git clone <your-repository-url>
   cd vaygo
## Responsive Behaviour

Vaygo is intentionally engineered for **smartphones** and **desktop** viewports:

- **Smartphones :**
  - **Floating Bottom Dock:** Replaces the desktop top navigation pills with a fixed, thumb-friendly 5-tab bottom dock (`Home`, `Explore`, `Plan`, `Saved`, `Settings`).
  - **Stacked Single-Column Cards:** The hero spotlight, weather panel, budget command card, itinerary timeline, and currency converter stack vertically for comfortable scrolling.
  - **Horizontally Scrollable Forecast:** The 7-day weather forecast converts into a horizontal scroll strip (`overflow-x-auto`) so cards remain readable without cramping.
  - **Viewport-Fitted Modals:** Activity and Trip modals constrain height to `max-h-[90vh]` with internal scrolling and full-width tap targets.
  - **Text Wrapping:** Long city names, activity titles, and locations wrap cleanly (`break-words`) without causing horizontal page overflow.

- **Desktop :**
  - **Floating Pill Navbar:** Displays the brand logo, segmented navigation pills, compact quick-search bar, active destination badge, refresh button, and theme toggle in a single sticky top bar.
  - **Asymmetric Bento Grid:** Arranges the dashboard into a 12-column grid—Destination Hero (7/5 split), Weather & Active Trip/Budget (7/5 split), and Itinerary Timeline alongside a sticky Currency Converter (8/4 split).
  - **7-Column Forecast Grid:** Expands the 7-day forecast into an even 7-column grid with no horizontal scrollbar.

---

## Known Limitations

- **Browser-Local Persistence Only:** Saved trips, itineraries, and favourites are stored in `LocalStorage` and do not sync across different browsers or devices.
- **No Automatic Budget Conversion on City Switch:** Switching destinations updates the displayed currency code (e.g., `USD` → `JPY`), but existing numeric activity costs are not automatically converted using historical exchange rates.
- **Currency Coverage:** Countries whose local currency is not supported by the Frankfurter API default to `USD` for budget tracking and conversion.
- **Internet Required for Remote Data:** Geocoding, weather forecasts, and live exchange rates require an active internet connection; there is no offline API caching.
- **Single-Destination Trips:** Each saved trip currently tracks one primary destination rather than a multi-city route.

---

## Future Improvements

- **Destination Comparison View:** Side-by-side comparison of two cities (current weather, 7-day summary, timezone, local time, and currency) fetched concurrently with `Promise.all()`.
- **Export & Print Support:** One-click JSON export for backing up trips and a print-friendly CSS layout for exporting itineraries as PDFs.
- **Drag-and-Drop Itinerary Ordering:** Allow users to drag activities between time slots or dates with automatic conflict re-checking.
- **Interactive Map Integration:** Embed a lightweight map (e.g., Leaflet + OpenStreetMap) to plot the selected destination and itinerary locations.
- **Multi-Destination Trips:** Support adding multiple cities with separate date ranges and weather blocks inside a single saved trip.
- **Weather-Based Packing & Activity Suggestions:** Automatically recommend indoor/outdoor adjustments based on the 7-day rain probability and temperature range.

---

## Credits and Resources

* **AI Assistance:** AI tools were used during development to help refine JavaScript architecture, optimize asynchronous request handling (`AbortController` and debouncing), improve Tailwind CSS layout structure, and polish documentation and code comments.
* **Data & APIs:**
  * [Open-Meteo](https://open-meteo.com/) for free, open-access geocoding and weather forecast data.
  * [Frankfurter](https://www.frankfurter.dev/) for open-source foreign exchange rate data.
* **Styling & Documentation:**
  * [Tailwind CSS](https://tailwindcss.com/) for utility-first styling and dark mode support.
  * [MDN Web Docs](https://developer.mozilla.org/) for Web APIs (`Fetch API`, `Intl.DateTimeFormat`, `Intl.NumberFormat`, and `LocalStorage`) reference.
