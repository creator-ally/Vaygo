// ==================== CONSTANTS ====================
const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const CURRENCY_API_URL = 'https://api.frankfurter.dev/v1/latest';
const SEARCH_DEBOUNCE_MS = 400;

/**
 * LocalStorage keys used by Vaygo to persist user-created data
 * separately from remote API data.
 */
const STORAGE_KEYS = {
  SAVED_TRIPS: 'vaygo_saved_trips_v1',
  ACTIVE_TRIP_ID: 'vaygo_active_trip_id_v1',
  FAVOURITES: 'vaygo_favourites_v1',
  THEME: 'vaygo_theme_v1',
};

const COUNTRY_CURRENCY_MAP = {
  IN: 'INR',
  US: 'USD',
  GB: 'GBP',
  JP: 'JPY',
  AU: 'AUD',
  CA: 'CAD',
  CH: 'CHF',
  SG: 'SGD',
  TH: 'THB',
  KR: 'KRW',
  CN: 'CNY',
  HK: 'HKD',
  NZ: 'NZD',
  MY: 'MYR',
  ID: 'IDR',
  PH: 'PHP',
  MX: 'MXN',
  BR: 'BRL',
  ZA: 'ZAR',
  FR: 'EUR',
  DE: 'EUR',
  IT: 'EUR',
  ES: 'EUR',
  NL: 'EUR',
  PT: 'EUR',
  AT: 'EUR',
  BE: 'EUR',
  GR: 'EUR',
  IE: 'EUR',
  FI: 'EUR',
};

const CATEGORY_BADGE_CLASSES = {
  Sightseeing: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  Food: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Shopping: 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300',
  Adventure: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  Transport: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  Hotel: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  Other: 'bg-stone-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300',
};

// ==================== CENTRAL APPLICATION STATE ====================
const state = {
  currentView: 'dashboard',
  theme: 'light',
  isActivityModalOpen: false,
  isTripModalOpen: false,

  // Search state
  searchQuery: '',
  searchResults: [],
  searchStatus: 'idle', // 'idle' | 'loading' | 'success' | 'empty' | 'error'
  searchError: null,

  // Destination & Favourites (starts empty until user selects a city or restores a saved trip)
  selectedDestination: null,
  favouriteDestinations: [],

  // Weather state
  weatherData: null,
  weatherStatus: 'idle',
  weatherError: null,
  weatherLastUpdated: null,

  // Currency state
  currencyData: null,
  currencyStatus: 'idle',
  currencyError: null,
  currencyValidationError: null,
  lastCurrencyQuery: { amount: 10000, from: 'INR', to: 'USD' },

  // Itinerary & Budget state (currency updates dynamically with selected destination)
  tripBudget: 1500,
  tripCurrency: 'USD',
  editingActivityId: null,
  itineraryFilters: { date: '', category: 'all' },
  activities: [],

  // Saved Trips state
  savedTrips: [],
  activeTripId: null,
  editingTripId: null,

  activeRequests: 0,
};

let searchDebounceTimer = null;
let searchAbortController = null;
let weatherAbortController = null;
let currencyAbortController = null;

// ==================== DOM REFERENCES ====================
const elements = {
  html: document.documentElement,
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  themeIcon: document.getElementById('theme-icon'),
  refreshDataBtn: document.getElementById('refresh-data-btn'),
  globalLoadingIndicator: document.getElementById('global-loading-indicator'),
  selectedDestinationBadge: document.getElementById('selected-destination-badge'),
  selectedDestinationDot: document.getElementById('selected-destination-dot'),
  headerTripsCount: document.getElementById('header-trips-count'),
  activeTripName: document.getElementById('active-trip-name'),
  activeTripMeta: document.getElementById('active-trip-meta'),
  activeTripStatus: document.getElementById('active-trip-status'),
  views: document.querySelectorAll('[data-view]'),
  navPills: document.querySelectorAll('[data-nav-pill]'),

  // Search
  headerSearchForm: document.getElementById('header-search-form'),
  headerSearchInput: document.getElementById('header-search-input'),
  dashboardSearchForm: document.getElementById('dashboard-search-form'),
  dashboardSearchInput: document.getElementById('destination-search-input'),
  searchResultsContainer: document.getElementById('search-results-container'),
  dedicatedSearchForm: document.getElementById('dedicated-search-form'),
  dedicatedSearchInput: document.getElementById('dedicated-search-input'),
  dedicatedSearchResults: document.getElementById('dedicated-search-results'),

  // Destination Overview
  destinationTitle: document.getElementById('destination-title'),
  destinationRegion: document.getElementById('destination-region'),
  destinationLocalTime: document.getElementById('destination-local-time'),
  destinationCoords: document.getElementById('destination-coords'),
  destinationPopulation: document.getElementById('destination-population'),
  destinationCurrencyCode: document.getElementById('destination-currency-code'),
  toggleFavouriteBtn: document.getElementById('toggle-favourite-btn'),

  // Weather
  weatherSectionContent: document.getElementById('weather-section-content'),
  weatherUpdatedLabel: document.getElementById('weather-updated-label'),

  // Currency
  currencyForm: document.getElementById('currency-form'),
  currencyAmountInput: document.getElementById('currency-amount'),
  sourceCurrencySelect: document.getElementById('source-currency'),
  targetCurrencySelect: document.getElementById('target-currency'),
  swapCurrencyBtn: document.getElementById('swap-currency-btn'),
  convertCurrencyBtn: document.getElementById('convert-currency-btn'),
  currencyValidationError: document.getElementById('currency-validation-error'),
  currencyResult: document.getElementById('currency-result'),

  // Budget
  budgetLimitForm: document.getElementById('budget-limit-form'),
  tripBudgetInput: document.getElementById('trip-budget-input'),
  budgetCurrencyLabel: document.getElementById('budget-currency-label'),
  budgetUsedBadge: document.getElementById('budget-used-badge'),
  budgetSummaryContent: document.getElementById('budget-summary-content'),

  // Itinerary
  itinerarySubtitle: document.getElementById('itinerary-subtitle'),
  itineraryList: document.getElementById('itinerary-list'),
  dedicatedItineraryList: document.getElementById('dedicated-itinerary-list'),
  filterDate: document.getElementById('filter-date'),
  filterCategory: document.getElementById('filter-category'),
  dedicatedFilterDate: document.getElementById('dedicated-filter-date'),
  dedicatedFilterCategory: document.getElementById('dedicated-filter-category'),

  // Saved Trips & Favourites
  savedTripsList: document.getElementById('saved-trips-list'),
  favouriteDestinationsList: document.getElementById('favourite-destinations-list'),

  // Activity Modal
  activityModal: document.getElementById('activity-modal'),
  activityModalTitle: document.getElementById('activity-modal-title'),
  closeActivityModalBtn: document.getElementById('close-activity-modal-btn'),
  cancelActivityModalBtn: document.getElementById('cancel-activity-modal-btn'),
  submitActivityBtn: document.getElementById('submit-activity-btn'),
  activityForm: document.getElementById('activity-form'),
  activityFormError: document.getElementById('activity-form-error'),
  activityTitleInput: document.getElementById('activity-title'),
  activityDateInput: document.getElementById('activity-date'),
  activityStartInput: document.getElementById('activity-start'),
  activityEndInput: document.getElementById('activity-end'),
  activityLocationInput: document.getElementById('activity-location'),
  activityCategorySelect: document.getElementById('activity-category'),
  activityCostInput: document.getElementById('activity-cost'),
  activityCostCurrency: document.getElementById('activity-cost-currency'),
  activityNotesInput: document.getElementById('activity-notes'),

  // Trip Modal
  tripModal: document.getElementById('trip-modal'),
  tripModalTitle: document.getElementById('trip-modal-title'),
  closeTripModalBtn: document.getElementById('close-trip-modal-btn'),
  cancelTripModalBtn: document.getElementById('cancel-trip-modal-btn'),
  submitTripBtn: document.getElementById('submit-trip-btn'),
  tripForm: document.getElementById('trip-form'),
  tripFormError: document.getElementById('trip-form-error'),
  tripNameInput: document.getElementById('trip-name-input'),
  tripStartDateInput: document.getElementById('trip-start-date'),
  tripEndDateInput: document.getElementById('trip-end-date'),
  tripModalBudgetInput: document.getElementById('trip-modal-budget'),
  tripModalCurrency: document.getElementById('trip-modal-currency'),
  tripNotesInput: document.getElementById('trip-notes-input'),

  // Toasts
  toastContainer: document.getElementById('toast-container'),
};

// ==================== DATA STORAGE LAYER (LOCALSTORAGE) ====================

/**
 * Safely reads and parses a JSON value from LocalStorage.
 * If the stored string is malformed JSON, the corrupted key is removed
 * and the provided fallback value is returned so the app never crashes.
 */
function safeReadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    localStorage.removeItem(key);
    return fallback;
  }
}

/**
 * Safely serializes and writes a JavaScript value to LocalStorage.
 * Catches quota-exceeded or private-browsing storage errors and notifies the user.
 */
function safeWriteJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    showToast('Could not save data to browser storage.', 'error');
  }
}

/**
 * Structural validator ensuring a restored trip object has all required fields
 * before hydrating application state.
 */
function isValidTrip(trip) {
  return (
    trip &&
    typeof trip === 'object' &&
    typeof trip.id === 'string' &&
    typeof trip.name === 'string' &&
    trip.destination &&
    typeof trip.destination.latitude === 'number' &&
    typeof trip.destination.longitude === 'number' &&
    Array.isArray(trip.activities)
  );
}

/**
 * Structural validator ensuring a restored favourite destination has valid coordinates.
 */
function isValidDestination(dest) {
  return (
    dest &&
    typeof dest === 'object' &&
    typeof dest.name === 'string' &&
    typeof dest.latitude === 'number' &&
    typeof dest.longitude === 'number'
  );
}

/**
 * Hydrates Vaygo's central state from LocalStorage on startup:
 * - Restores light/dark theme preference
 * - Restores valid favourite destinations
 * - Restores valid saved trips and re-opens the last active trip (including its currency)
 * - Cleans up any corrupted entries gracefully
 */
function loadPersistedState() {
  let hadCorruption = false;

  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
  if (savedTheme === 'dark' || savedTheme === 'light') {
    state.theme = savedTheme;
  }

  const rawFavs = safeReadJSON(STORAGE_KEYS.FAVOURITES, []);
  if (Array.isArray(rawFavs)) {
    state.favouriteDestinations = rawFavs.filter(isValidDestination);
  } else {
    hadCorruption = true;
    localStorage.removeItem(STORAGE_KEYS.FAVOURITES);
  }

  const rawTrips = safeReadJSON(STORAGE_KEYS.SAVED_TRIPS, []);
  if (Array.isArray(rawTrips)) {
    const validTrips = rawTrips.filter(isValidTrip);
    if (validTrips.length !== rawTrips.length) hadCorruption = true;
    state.savedTrips = validTrips;
  } else {
    hadCorruption = true;
    localStorage.removeItem(STORAGE_KEYS.SAVED_TRIPS);
  }

  const savedActiveId = localStorage.getItem(STORAGE_KEYS.ACTIVE_TRIP_ID);
  const activeTrip = state.savedTrips.find((t) => t.id === savedActiveId);

  if (activeTrip) {
    state.activeTripId = activeTrip.id;
    state.selectedDestination = { ...activeTrip.destination };
    state.tripCurrency = activeTrip.currency || getCurrencyForDestination(activeTrip.destination);
    state.tripBudget = Number(activeTrip.budget) > 0 ? Number(activeTrip.budget) : 1500;
    state.activities = activeTrip.activities.map((a) => ({ ...a }));
    elements.tripBudgetInput.value = state.tripBudget;
  }

  if (hadCorruption) {
    showToast('Some corrupted saved data was cleaned up automatically.', 'info');
  }
}

/**
 * Persists the savedTrips array and the currently active trip ID to LocalStorage.
 */
function persistSavedTrips() {
  safeWriteJSON(STORAGE_KEYS.SAVED_TRIPS, state.savedTrips);
  if (state.activeTripId) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TRIP_ID, state.activeTripId);
  } else {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_TRIP_ID);
  }
}

/**
 * Persists the user's starred favourite destinations array to LocalStorage.
 */
function persistFavourites() {
  safeWriteJSON(STORAGE_KEYS.FAVOURITES, state.favouriteDestinations);
}

/**
 * Persists the selected theme ('light' or 'dark') to LocalStorage.
 */
function persistTheme() {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
  } catch {
    // Ignore storage errors for non-critical theme preference
  }
}

/**
 * Auto-saves changes to destination, currency, budget, or itinerary activities
 * back into the currently open saved trip in LocalStorage.
 */
function syncActiveTripToStorage() {
  if (!state.activeTripId || !state.selectedDestination) return;
  const idx = state.savedTrips.findIndex((t) => t.id === state.activeTripId);
  if (idx === -1) return;

  state.savedTrips[idx] = {
    ...state.savedTrips[idx],
    destination: { ...state.selectedDestination },
    currency: state.tripCurrency,
    budget: state.tripBudget,
    activities: state.activities.map((a) => ({ ...a })),
  };
  persistSavedTrips();
  renderSavedTrips();
}

/**
 * Clears all Vaygo keys from LocalStorage and resets the workspace to an empty state.
 */
function resetAllStorage() {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  state.savedTrips = [];
  state.activeTripId = null;
  state.favouriteDestinations = [];
  state.selectedDestination = null;
  state.weatherData = null;
  state.weatherStatus = 'idle';
  state.currencyData = null;
  state.currencyStatus = 'idle';
  state.tripCurrency = 'USD';
  state.tripBudget = 1500;
  state.activities = [];
  elements.tripBudgetInput.value = 1500;

  renderSelectedDestination();
  renderWeatherSection();
  renderCurrencySection();
  renderItinerary();
  renderBudgetSummary();
  renderSavedTrips();
  showToast('All LocalStorage data cleared.', 'info');
}

// ==================== UTILITY FUNCTIONS ====================
function getCurrencyForDestination(dest) {
  if (!dest || !dest.country_code) return 'USD';
  return COUNTRY_CURRENCY_MAP[dest.country_code] || 'USD';
}

function formatLocalTime(timezone) {
  if (!timezone) return 'Unavailable';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return 'Unavailable';
  }
}

function formatIsoTime(isoString) {
  if (!isoString || !isoString.includes('T')) return 'N/A';
  return format24HourTime(isoString.split('T')[1]);
}

function format24HourTime(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return timeStr || '';
  const [hoursStr, minutes] = timeStr.split(':');
  const hours = Number(hoursStr);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return `${String(displayHour).padStart(2, '0')}:${minutes} ${period}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return 'Unscheduled';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatForecastDay(dateStr, index) {
  if (index === 0) return 'Today';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date);
}

function formatCoordinates(lat, lon) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

function formatPopulation(pop) {
  return typeof pop === 'number' && pop > 0 ? pop.toLocaleString('en-US') : 'N/A';
}

function formatCurrencyValue(amount, currencyCode = state.tripCurrency) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode || 'USD',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${Number(amount).toFixed(2)} ${currencyCode || 'USD'}`;
  }
}

function escapeHTML(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getWeatherInfo(code) {
  const map = {
    0: { label: 'Clear Sky', icon: '☀️', gradient: 'from-amber-500 to-orange-600' },
    1: { label: 'Mainly Clear', icon: '🌤️', gradient: 'from-teal-500 to-sky-600' },
    2: { label: 'Partly Cloudy', icon: '⛅', gradient: 'from-teal-600 to-emerald-700' },
    3: { label: 'Overcast', icon: '☁️', gradient: 'from-zinc-600 to-zinc-800' },
    45: { label: 'Foggy', icon: '🌫️', gradient: 'from-zinc-500 to-zinc-700' },
    48: { label: 'Rime Fog', icon: '🌫️', gradient: 'from-zinc-500 to-zinc-700' },
    51: { label: 'Light Drizzle', icon: '🌦️', gradient: 'from-cyan-600 to-teal-700' },
    53: { label: 'Moderate Drizzle', icon: '🌦️', gradient: 'from-cyan-600 to-teal-700' },
    55: { label: 'Dense Drizzle', icon: '🌧️', gradient: 'from-teal-700 to-zinc-800' },
    61: { label: 'Slight Rain', icon: '🌦️', gradient: 'from-sky-600 to-zinc-700' },
    63: { label: 'Moderate Rain', icon: '🌧️', gradient: 'from-sky-700 to-zinc-800' },
    65: { label: 'Heavy Rain', icon: '🌧️', gradient: 'from-indigo-800 to-zinc-900' },
    71: { label: 'Slight Snow', icon: '🌨️', gradient: 'from-sky-600 to-indigo-700' },
    73: { label: 'Moderate Snow', icon: '❄️', gradient: 'from-sky-700 to-indigo-800' },
    75: { label: 'Heavy Snow', icon: '❄️', gradient: 'from-blue-800 to-indigo-900' },
    80: { label: 'Rain Showers', icon: '🌦️', gradient: 'from-sky-600 to-teal-800' },
    81: { label: 'Moderate Showers', icon: '🌧️', gradient: 'from-sky-700 to-zinc-900' },
    82: { label: 'Violent Showers', icon: '⛈️', gradient: 'from-zinc-800 to-indigo-950' },
    95: { label: 'Thunderstorm', icon: '⛈️', gradient: 'from-zinc-800 to-purple-950' },
    96: { label: 'Thunderstorm & Hail', icon: '⛈️', gradient: 'from-zinc-900 to-purple-950' },
    99: { label: 'Severe Thunderstorm', icon: '⛈️', gradient: 'from-zinc-900 to-purple-950' },
  };
  return map[code] || { label: 'Unknown', icon: '🌡️', gradient: 'from-teal-600 to-emerald-700' };
}

function updateGlobalLoading(delta) {
  state.activeRequests = Math.max(0, state.activeRequests + delta);
  const isLoading = state.activeRequests > 0;
  elements.globalLoadingIndicator.classList.toggle('hidden', !isLoading);
  elements.globalLoadingIndicator.classList.toggle('flex', isLoading);
}

// ==================== VALIDATION ====================
function validateCurrencyInputs(rawAmount, from, to) {
  if (rawAmount === '' || rawAmount === null || rawAmount === undefined) return 'Amount cannot be empty.';
  const numericAmount = Number(rawAmount);
  if (Number.isNaN(numericAmount) || !Number.isFinite(numericAmount)) return 'Amount must be a valid number.';
  if (numericAmount <= 0) return 'Amount must be greater than zero.';
  if (!from) return 'Please select a source currency.';
  if (!to) return 'Please select a destination currency.';
  if (from === to) return 'Source and destination currencies cannot be identical.';
  return null;
}

function findOverlappingActivity(candidate, excludeId = null) {
  return state.activities.find((existing) => {
    if (existing.id === excludeId) return false;
    if (existing.date !== candidate.date) return false;
    return candidate.startTime < existing.endTime && candidate.endTime > existing.startTime;
  });
}

function validateActivityForm(data, excludeId = null) {
  if (!data.title) return 'Activity title is required.';
  if (!data.date) return 'Date is required.';
  if (!data.startTime) return 'Start time is required.';
  if (!data.endTime) return 'End time is required.';
  if (data.endTime <= data.startTime) return 'End time must be after start time.';
  if (!data.location) return 'Location cannot be empty.';
  if (Number.isNaN(data.cost) || data.cost < 0) return 'Estimated cost cannot be negative.';

  const conflict = findOverlappingActivity(data, excludeId);
  if (conflict) {
    return `Schedule conflict: overlaps with "${conflict.title}" (${format24HourTime(conflict.startTime)} – ${format24HourTime(conflict.endTime)}) on ${formatReadableDate(conflict.date)}.`;
  }
  return null;
}

function validateTripForm(data) {
  if (!data.name) return 'Trip name is required.';
  if (!data.startDate) return 'Start date is required.';
  if (!data.endDate) return 'End date is required.';
  if (data.endDate < data.startDate) return 'End date cannot be before the start date.';
  if (Number.isNaN(data.budget) || data.budget <= 0) return 'Trip budget must be greater than zero.';
  return null;
}

// ==================== API LAYER ====================
async function fetchDestinations(query) {
  const trimmed = query.trim();

  if (trimmed.length === 0) {
    state.searchQuery = '';
    state.searchResults = [];
    state.searchStatus = 'idle';
    state.searchError = null;
    renderSearchResults();
    return;
  }

  if (trimmed.length < 2) {
    state.searchQuery = trimmed;
    state.searchResults = [];
    state.searchStatus = 'error';
    state.searchError = 'Please enter at least 2 characters to search.';
    renderSearchResults();
    return;
  }

  if (searchAbortController) searchAbortController.abort();
  searchAbortController = new AbortController();

  state.searchQuery = trimmed;
  state.searchStatus = 'loading';
  state.searchError = null;
  updateGlobalLoading(1);
  renderSearchResults();

  try {
    const url = `${GEOCODING_API_URL}?name=${encodeURIComponent(trimmed)}&count=8&language=en&format=json`;
    const response = await fetch(url, { signal: searchAbortController.signal });
    if (!response.ok) throw new Error(`Destination service responded with status ${response.status}.`);

    const data = await response.json();
    const results = Array.isArray(data.results) ? data.results : [];
    state.searchResults = results;
    state.searchStatus = results.length > 0 ? 'success' : 'empty';
  } catch (err) {
    if (err.name === 'AbortError') return;
    state.searchResults = [];
    state.searchStatus = 'error';
    state.searchError = err.message || 'No response received from the destination service.';
  } finally {
    updateGlobalLoading(-1);
    renderSearchResults();
  }
}

function triggerDebouncedSearch(query) {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => fetchDestinations(query), SEARCH_DEBOUNCE_MS);
}

async function fetchWeather(destination) {
  if (!destination) return;
  if (weatherAbortController) weatherAbortController.abort();
  weatherAbortController = new AbortController();

  state.weatherStatus = 'loading';
  state.weatherError = null;
  updateGlobalLoading(1);
  renderWeatherSection();

  try {
    const params = new URLSearchParams({
      latitude: destination.latitude,
      longitude: destination.longitude,
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
      timezone: destination.timezone || 'auto',
    });

    const response = await fetch(`${WEATHER_API_URL}?${params.toString()}`, {
      signal: weatherAbortController.signal,
    });
    if (!response.ok) throw new Error(`Weather service responded with status ${response.status}.`);

    const data = await response.json();
    if (!data.current || !data.daily) throw new Error('Incomplete weather data received from Open-Meteo.');

    state.weatherData = data;
    state.weatherStatus = 'success';
    state.weatherLastUpdated = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (err) {
    if (err.name === 'AbortError') return;
    state.weatherData = null;
    state.weatherStatus = 'error';
    state.weatherError = err.message || 'Weather information could not be loaded.';
  } finally {
    updateGlobalLoading(-1);
    renderWeatherSection();
  }
}

async function fetchCurrencyConversion(rawAmount, from, to) {
  const validationError = validateCurrencyInputs(rawAmount, from, to);
  state.currencyValidationError = validationError;
  if (validationError) {
    renderCurrencySection();
    return;
  }

  const amount = Number(rawAmount);
  if (currencyAbortController) currencyAbortController.abort();
  currencyAbortController = new AbortController();

  state.lastCurrencyQuery = { amount, from, to };
  state.currencyStatus = 'loading';
  state.currencyError = null;
  updateGlobalLoading(1);
  renderCurrencySection();

  try {
    const params = new URLSearchParams({ amount: String(amount), from, to });
    const response = await fetch(`${CURRENCY_API_URL}?${params.toString()}`, {
      signal: currencyAbortController.signal,
    });
    if (!response.ok) throw new Error(`Currency service responded with status ${response.status}.`);

    const data = await response.json();
    const convertedAmount = data?.rates?.[to];
    if (typeof convertedAmount !== 'number') {
      throw new Error('Exchange rate unavailable for the selected currency pair.');
    }

    state.currencyData = {
      amount,
      from,
      to,
      convertedAmount,
      unitRate: convertedAmount / amount,
      date: data.date,
    };
    state.currencyStatus = 'success';
  } catch (err) {
    if (err.name === 'AbortError') return;
    state.currencyData = null;
    state.currencyStatus = 'error';
    state.currencyError = err.message || 'Currency conversion failed.';
  } finally {
    updateGlobalLoading(-1);
    renderCurrencySection();
  }
}

// ==================== UI RENDERING FUNCTIONS ====================
function renderView() {
  elements.views.forEach((section) => {
    section.classList.toggle('hidden', section.dataset.view !== state.currentView);
  });

  // Highlight active pills across both desktop top bar and mobile bottom dock
  elements.navPills.forEach((btn) => {
    const isActive = btn.dataset.nav === state.currentView;
    btn.classList.toggle('bg-teal-600', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('shadow-sm', isActive);
    btn.classList.toggle('text-zinc-600', !isActive);
    btn.classList.toggle('dark:text-zinc-300', !isActive);
    btn.classList.toggle('hover:bg-stone-200/70', !isActive);
    btn.classList.toggle('dark:hover:bg-zinc-800', !isActive);
  });
}

function renderTheme() {
  const isDark = state.theme === 'dark';
  elements.html.classList.toggle('dark', isDark);
  elements.html.classList.toggle('light', !isDark);
  elements.themeIcon.textContent = isDark ? '☀️' : '🌙';
}

function renderActivityModal() {
  elements.activityModal.classList.toggle('hidden', !state.isActivityModalOpen);
  elements.activityModal.classList.toggle('flex', state.isActivityModalOpen);
}

function renderTripModal() {
  elements.tripModal.classList.toggle('hidden', !state.isTripModalOpen);
  elements.tripModal.classList.toggle('flex', state.isTripModalOpen);
}

function setActivityFormError(message) {
  elements.activityFormError.textContent = message || '';
  elements.activityFormError.classList.toggle('hidden', !message);
}

function setTripFormError(message) {
  elements.tripFormError.textContent = message || '';
  elements.tripFormError.classList.toggle('hidden', !message);
}

function renderCurrencyLabels() {
  elements.budgetCurrencyLabel.textContent = state.tripCurrency;
  elements.activityCostCurrency.textContent = state.tripCurrency;
  elements.tripModalCurrency.textContent = state.tripCurrency;
}

function buildSearchResultsMarkup(isDarkSurface = false) {
  if (state.searchStatus === 'idle') {
    return `<p class="text-sm ${isDarkSurface ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'}">Start typing a city name to see matching destinations.</p>`;
  }
  if (state.searchStatus === 'loading') {
    return `
      <div class="flex items-center gap-2.5 py-3 text-sm ${isDarkSurface ? 'text-teal-300' : 'text-teal-600 dark:text-teal-400'}">
        <span class="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
        <span>Searching destinations for "${escapeHTML(state.searchQuery)}"...</span>
      </div>
    `;
  }
  if (state.searchStatus === 'error') {
    return `
      <div class="p-4 rounded-2xl bg-red-500/15 border border-red-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <p class="text-sm ${isDarkSurface ? 'text-red-200' : 'text-red-700 dark:text-red-300'}">${escapeHTML(state.searchError)}</p>
        ${state.searchQuery.length >= 2 ? `<button type="button" data-action="retry-search" class="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-red-600 hover:bg-red-700 text-white shrink-0">Retry</button>` : ''}
      </div>
    `;
  }
  if (state.searchStatus === 'empty') {
    return `
      <div class="p-4 rounded-2xl ${isDarkSurface ? 'bg-white/5 border-white/10 text-zinc-200' : 'bg-stone-50 dark:bg-zinc-800/60 border-stone-200 dark:border-zinc-700'} border text-center space-y-1">
        <p class="text-sm font-semibold">No destinations found</p>
        <p class="text-xs text-zinc-400">No cities matched "${escapeHTML(state.searchQuery)}".</p>
      </div>
    `;
  }

  const cardSurface = isDarkSurface
    ? 'bg-white/5 border-white/10 hover:border-teal-400/60 text-white'
    : 'bg-stone-50 dark:bg-zinc-800/70 border-stone-200 dark:border-zinc-700 hover:border-teal-500';

  const cards = state.searchResults
    .map((city, index) => {
      const region = city.admin1 ? `${city.admin1}, ` : '';
      return `
        <div class="p-3.5 rounded-2xl border transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${cardSurface}">
          <div class="space-y-0.5 min-w-0">
            <p class="font-semibold text-sm truncate">
              ${escapeHTML(city.name)}
              ${city.country_code ? `<span class="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isDarkSurface ? 'bg-white/15 text-teal-300' : 'bg-stone-200 dark:bg-zinc-700'}">${escapeHTML(city.country_code)}</span>` : ''}
            </p>
            <p class="text-xs ${isDarkSurface ? 'text-zinc-300' : 'text-zinc-500 dark:text-zinc-400'} truncate">${escapeHTML(region)}${escapeHTML(city.country || 'Unknown country')}</p>
            <p class="text-[11px] text-zinc-400">${formatCoordinates(city.latitude, city.longitude)} • Pop: ${formatPopulation(city.population)}</p>
          </div>
          <button type="button" data-action="select-destination" data-result-index="${index}" class="px-4 py-2 text-xs font-semibold rounded-full bg-teal-500 hover:bg-teal-400 text-zinc-950 transition-colors shrink-0">
            Select
          </button>
        </div>
      `;
    })
    .join('');

  return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${cards}</div>`;
}

function renderSearchResults() {
  if (state.searchStatus === 'idle') {
    elements.searchResultsContainer.classList.add('hidden');
    elements.searchResultsContainer.innerHTML = '';
  } else {
    elements.searchResultsContainer.classList.remove('hidden');
    elements.searchResultsContainer.innerHTML = buildSearchResultsMarkup(true);
  }
  if (elements.dedicatedSearchResults) {
    elements.dedicatedSearchResults.innerHTML = buildSearchResultsMarkup(false);
  }
}

function isDestinationFavourite(dest) {
  if (!dest) return false;
  return state.favouriteDestinations.some(
    (fav) => fav.name === dest.name && fav.country_code === dest.country_code
  );
}

function renderSelectedDestination() {
  const dest = state.selectedDestination;
  const badgeText = elements.selectedDestinationBadge.querySelector('span:last-child');

  if (!dest) {
    elements.destinationTitle.textContent = 'Where to next?';
    elements.destinationRegion.textContent = '';
    elements.destinationRegion.classList.add('hidden');
    elements.destinationLocalTime.textContent = 'Search and select any city to load live weather, local currency, and itinerary tools.';
    elements.destinationCoords.textContent = '—';
    elements.destinationPopulation.textContent = '—';
    elements.destinationCurrencyCode.textContent = state.tripCurrency;

    if (badgeText) badgeText.textContent = 'No city selected';
    elements.selectedDestinationDot.className = 'w-2 h-2 rounded-full bg-zinc-400 shrink-0';
    elements.toggleFavouriteBtn.innerHTML = `<span>☆</span><span>Save Favourite</span>`;
    renderCurrencyLabels();
    return;
  }

  const titleText = dest.country ? `${dest.name}, ${dest.country}` : dest.name;
  elements.destinationTitle.textContent = titleText;
  elements.destinationRegion.textContent = dest.admin1 || dest.country || '';
  elements.destinationRegion.classList.toggle('hidden', !elements.destinationRegion.textContent);
  elements.destinationLocalTime.textContent = `Local Time: ${formatLocalTime(dest.timezone)} • ${dest.timezone || 'N/A'}`;
  elements.destinationCoords.textContent = formatCoordinates(dest.latitude, dest.longitude);
  elements.destinationPopulation.textContent = formatPopulation(dest.population);
  elements.destinationCurrencyCode.textContent = state.tripCurrency;

  if (badgeText) badgeText.textContent = titleText;
  elements.selectedDestinationDot.className = 'w-2 h-2 rounded-full bg-teal-500 shrink-0';

  const isFav = isDestinationFavourite(dest);
  elements.toggleFavouriteBtn.innerHTML = isFav
    ? `<span class="text-amber-400">★</span><span>Favourited</span>`
    : `<span>☆</span><span>Save Favourite</span>`;

  renderCurrencyLabels();
}

function renderWeatherSection() {
  const container = elements.weatherSectionContent;

  if (state.weatherStatus === 'loading') {
    elements.weatherUpdatedLabel.textContent = 'Loading weather...';
    container.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 animate-pulse">
        <div class="lg:col-span-5 h-40 rounded-2xl bg-stone-200 dark:bg-zinc-800"></div>
        <div class="lg:col-span-7 h-40 rounded-2xl bg-stone-200 dark:bg-zinc-800"></div>
      </div>
      <div class="grid grid-cols-2 lg:grid-cols-7 gap-2 animate-pulse">
        ${Array(7).fill('<div class="h-28 rounded-2xl bg-stone-200 dark:bg-zinc-800"></div>').join('')}
      </div>
    `;
    return;
  }

  if (state.weatherStatus === 'error') {
    elements.weatherUpdatedLabel.textContent = 'Weather unavailable';
    container.innerHTML = `
      <div class="p-5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1">
          <p class="font-semibold text-sm text-red-700 dark:text-red-300">Weather information could not be loaded.</p>
          <p class="text-xs text-red-600/90 dark:text-red-400">${escapeHTML(state.weatherError)}</p>
        </div>
        <button type="button" data-action="retry-weather" class="px-4 py-2 text-xs font-semibold rounded-full bg-red-600 hover:bg-red-700 text-white shrink-0">Retry Weather</button>
      </div>
    `;
    return;
  }

  if (state.weatherStatus !== 'success' || !state.weatherData) {
    elements.weatherUpdatedLabel.textContent = 'Open-Meteo';
    container.innerHTML = `
      <div class="p-8 rounded-2xl bg-stone-50 dark:bg-zinc-800/40 border border-dashed border-stone-300 dark:border-zinc-700 text-center space-y-1">
        <p class="text-sm font-semibold">No weather data loaded</p>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">Select a destination in the banner above to view live conditions and a 7-day forecast.</p>
      </div>
    `;
    return;
  }

  const { current, daily } = state.weatherData;
  const currentInfo = getWeatherInfo(current.weather_code);
  const todayRainProb = daily.precipitation_probability_max?.[0] ?? 0;
  const todaySunrise = formatIsoTime(daily.sunrise?.[0]);
  const todaySunset = formatIsoTime(daily.sunset?.[0]);

  elements.weatherUpdatedLabel.textContent = `Updated ${state.weatherLastUpdated}`;

  const forecastCards = daily.time
    .slice(0, 7)
    .map((dateStr, idx) => {
      const info = getWeatherInfo(daily.weather_code[idx]);
      return `
        <div class="min-w-[100px] lg:min-w-0 p-2.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200 dark:border-zinc-700/80 text-center space-y-1">
          <p class="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">${formatForecastDay(dateStr, idx)}</p>
          <p class="text-xl" aria-hidden="true">${info.icon}</p>
          <p class="text-[10px] text-zinc-500 dark:text-zinc-400 truncate" title="${escapeHTML(info.label)}">${escapeHTML(info.label)}</p>
          <p class="text-xs font-bold">${Math.round(daily.temperature_2m_max[idx])}° <span class="text-zinc-400 font-normal">/${Math.round(daily.temperature_2m_min[idx])}°</span></p>
          <p class="text-[10px] text-teal-600 dark:text-teal-400 font-medium">💧 ${daily.precipitation_probability_max?.[idx] ?? 0}%</p>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3">
      <div class="lg:col-span-5 bg-gradient-to-br ${currentInfo.gradient} text-white rounded-2xl p-5 flex flex-col justify-between">
        <div class="flex items-start justify-between">
          <div>
            <p class="text-[11px] uppercase tracking-wider text-white/80 font-semibold">Now</p>
            <p class="text-4xl font-black mt-1">${Math.round(current.temperature_2m)}°C</p>
            <p class="text-xs font-medium mt-1 text-white/95">${escapeHTML(currentInfo.label)}</p>
          </div>
          <span class="text-4xl" aria-hidden="true">${currentInfo.icon}</span>
        </div>
        <div class="mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-[11px] text-white/90">
          <span>🌅 ${todaySunrise}</span>
          <span>🌇 ${todaySunset}</span>
        </div>
      </div>

      <div class="lg:col-span-7 grid grid-cols-2 gap-2.5">
        <div class="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-800 flex flex-col justify-between">
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Humidity</p>
          <p class="text-xl font-extrabold mt-1">${current.relative_humidity_2m}%</p>
        </div>
        <div class="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-800 flex flex-col justify-between">
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Wind Speed</p>
          <p class="text-xl font-extrabold mt-1">${Math.round(current.wind_speed_10m)} <span class="text-xs font-medium text-zinc-400">km/h</span></p>
        </div>
        <div class="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-800 flex flex-col justify-between">
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Rain Chance</p>
          <p class="text-xl font-extrabold mt-1">${todayRainProb}%</p>
        </div>
        <div class="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-stone-200/80 dark:border-zinc-800 flex flex-col justify-between">
          <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Feels Like</p>
          <p class="text-xl font-extrabold mt-1">${Math.round(current.apparent_temperature)}°C</p>
        </div>
      </div>
    </div>

    <div class="flex lg:grid lg:grid-cols-7 gap-2 overflow-x-auto pb-1 lg:pb-0">${forecastCards}</div>
  `;
}

function renderCurrencySection() {
  elements.currencyValidationError.textContent = state.currencyValidationError || '';
  elements.currencyValidationError.classList.toggle('hidden', !state.currencyValidationError);

  const isLoading = state.currencyStatus === 'loading';
  elements.convertCurrencyBtn.disabled = isLoading;
  elements.convertCurrencyBtn.textContent = isLoading ? 'Converting...' : 'Convert Currency';

  if (isLoading) {
    elements.currencyResult.innerHTML = `
      <div class="flex items-center gap-2.5 py-2 text-xs text-teal-600 dark:text-teal-400 font-medium">
        <span class="w-4 h-4 border-2 border-teal-600 dark:border-teal-400 border-t-transparent rounded-full animate-spin"></span>
        <span>Calculating exchange rate...</span>
      </div>
    `;
    return;
  }

  if (state.currencyStatus === 'error') {
    elements.currencyResult.innerHTML = `
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="space-y-0.5">
          <p class="text-xs font-semibold text-red-600 dark:text-red-400">Conversion failed.</p>
          <p class="text-xs text-zinc-500 dark:text-zinc-400">${escapeHTML(state.currencyError)}</p>
        </div>
        <button type="button" data-action="retry-currency" class="px-3 py-1.5 text-xs font-semibold rounded-full bg-red-600 hover:bg-red-700 text-white shrink-0">Retry</button>
      </div>
    `;
    return;
  }

  if (state.currencyStatus === 'success' && state.currencyData) {
    const { amount, from, to, convertedAmount, unitRate, date } = state.currencyData;
    elements.currencyResult.innerHTML = `
      <p class="text-xs text-zinc-500 dark:text-zinc-400">${escapeHTML(formatCurrencyValue(amount, from))} equals</p>
      <p class="text-2xl font-black text-teal-600 dark:text-teal-400">${escapeHTML(formatCurrencyValue(convertedAmount, to))}</p>
      <p class="text-[11px] text-zinc-500 dark:text-zinc-400">1 ${escapeHTML(from)} = ${unitRate.toFixed(4)} ${escapeHTML(to)} • ${escapeHTML(date || 'Latest')}</p>
    `;
    return;
  }

  elements.currencyResult.innerHTML = `<p class="text-xs text-zinc-500 dark:text-zinc-400">Select a destination or click Convert Currency to view live rates.</p>`;
}

function renderBudgetSummary() {
  const currency = state.tripCurrency;
  const totalBudget = state.tripBudget;
  const amountSpent = state.activities.reduce((sum, act) => sum + (Number(act.cost) || 0), 0);
  const remaining = totalBudget - amountSpent;
  const uniqueDays = new Set(state.activities.map((act) => act.date)).size;
  const dailyAverage = uniqueDays > 0 ? amountSpent / uniqueDays : 0;
  const percentUsed = totalBudget > 0 ? (amountSpent / totalBudget) * 100 : 0;
  const clampedPercent = Math.min(100, Math.max(0, percentUsed));
  const isOverBudget = remaining < 0;

  const categoryTotals = state.activities.reduce((acc, act) => {
    const cost = Number(act.cost) || 0;
    if (cost > 0) acc[act.category] = (acc[act.category] || 0) + cost;
    return acc;
  }, {});

  elements.budgetUsedBadge.textContent = `${Math.round(percentUsed)}% Used`;
  elements.budgetUsedBadge.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
    isOverBudget
      ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
      : percentUsed >= 80
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
  }`;

  const progressColor = isOverBudget ? 'bg-red-600' : percentUsed >= 80 ? 'bg-amber-500' : 'bg-teal-600';

  const categoryPills = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, total]) => `<span class="px-2.5 py-1 rounded-full bg-stone-100 dark:bg-zinc-800 font-medium">${escapeHTML(cat)}: ${formatCurrencyValue(total, currency)}</span>`)
    .join('');

  elements.budgetSummaryContent.innerHTML = `
    <div class="grid grid-cols-2 gap-2.5">
      <div class="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800/70">
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Spent</p>
        <p class="text-base font-extrabold mt-0.5 text-teal-600 dark:text-teal-400">${formatCurrencyValue(amountSpent, currency)}</p>
      </div>
      <div class="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800/70">
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">${isOverBudget ? 'Over By' : 'Remaining'}</p>
        <p class="text-base font-extrabold mt-0.5 ${isOverBudget ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}">${formatCurrencyValue(Math.abs(remaining), currency)}</p>
      </div>
      <div class="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800/70">
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Total Budget</p>
        <p class="text-base font-extrabold mt-0.5">${formatCurrencyValue(totalBudget, currency)}</p>
      </div>
      <div class="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800/70">
        <p class="text-[11px] text-zinc-500 dark:text-zinc-400">Daily Avg</p>
        <p class="text-base font-extrabold mt-0.5">${formatCurrencyValue(dailyAverage, currency)}</p>
      </div>
    </div>

    <div class="space-y-1.5">
      <div class="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
        <span>Utilization</span>
        <span>${formatCurrencyValue(amountSpent, currency)} / ${formatCurrencyValue(totalBudget, currency)}</span>
      </div>
      <div class="w-full h-2.5 bg-stone-200 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div class="h-full ${progressColor} rounded-full transition-all duration-300" style="width: ${clampedPercent}%"></div>
      </div>
    </div>

    <div class="flex flex-wrap gap-1.5 text-[11px]">
      ${categoryPills || '<span class="text-zinc-400">No expenses logged yet.</span>'}
    </div>
  `;

  const activeTrip = state.savedTrips.find((t) => t.id === state.activeTripId);
  const dayLabel = uniqueDays === 1 ? '1 Day' : `${uniqueDays} Days`;
  elements.activeTripName.textContent = activeTrip
    ? activeTrip.name
    : state.selectedDestination
      ? `${state.selectedDestination.name} Draft`
      : 'No Trip Active';
  elements.activeTripMeta.textContent = `${dayLabel} • Budget: ${formatCurrencyValue(totalBudget, currency)}`;
  elements.activeTripStatus.textContent = activeTrip ? 'Saved' : 'Unsaved';
  elements.activeTripStatus.className = activeTrip
    ? 'text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
    : 'text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300';

  renderCurrencyLabels();
}

function renderItinerary() {
  const currency = state.tripCurrency;
  const { date: filterDate, category: filterCategory } = state.itineraryFilters;

  const filtered = state.activities.filter((act) => {
    const matchesDate = !filterDate || act.date === filterDate;
    const matchesCategory = filterCategory === 'all' || act.category === filterCategory;
    return matchesDate && matchesCategory;
  });

  const totalCount = state.activities.length;
  elements.itinerarySubtitle.textContent =
    filtered.length === totalCount
      ? `${totalCount} ${totalCount === 1 ? 'activity' : 'activities'} planned`
      : `Showing ${filtered.length} of ${totalCount} activities`;

  let markup = '';

  if (filtered.length === 0) {
    const hasFilters = Boolean(filterDate || filterCategory !== 'all');
    markup = `
      <div class="p-8 rounded-2xl bg-stone-50 dark:bg-zinc-800/40 border border-dashed border-stone-300 dark:border-zinc-700 text-center space-y-2">
        <p class="text-sm font-semibold">${hasFilters ? 'No activities match your current filters.' : 'Your itinerary timeline is empty.'}</p>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">${hasFilters ? 'Try clearing the date or category filter.' : 'Click "+ Add Activity" to start building your day-wise schedule.'}</p>
        ${hasFilters ? `<button type="button" data-action="clear-itinerary-filters" class="mt-2 px-4 py-1.5 text-xs font-semibold rounded-full bg-teal-600 hover:bg-teal-700 text-white">Clear Filters</button>` : ''}
      </div>
    `;
  } else {
    const grouped = filtered.reduce((groups, act) => {
      if (!groups[act.date]) groups[act.date] = [];
      groups[act.date].push(act);
      return groups;
    }, {});

    const sortedDates = Object.keys(grouped).sort((a, b) => a.localeCompare(b));

    markup = sortedDates
      .map((dateStr, dayIndex) => {
        const dayActivities = grouped[dateStr].sort((a, b) => a.startTime.localeCompare(b.startTime));
        const dayTotal = dayActivities.reduce((sum, act) => sum + (Number(act.cost) || 0), 0);

        const cardsMarkup = dayActivities
          .map((act) => {
            const catClass = CATEGORY_BADGE_CLASSES[act.category] || CATEGORY_BADGE_CLASSES.Other;
            return `
              <article data-activity-id="${escapeHTML(act.id)}" class="relative pl-5 before:content-[''] before:absolute before:left-0 before:top-4 before:w-2.5 before:h-2.5 before:rounded-full before:bg-teal-500">
                <div class="p-4 rounded-2xl bg-stone-50 dark:bg-zinc-800/60 border border-stone-200/90 dark:border-zinc-700/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">${format24HourTime(act.startTime)} – ${format24HourTime(act.endTime)}</span>
                      <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${catClass}">${escapeHTML(act.category)}</span>
                    </div>
                    <h4 class="font-bold text-sm lg:text-base break-words">${escapeHTML(act.title)}</h4>
                    <p class="text-xs text-zinc-500 dark:text-zinc-400 break-words">📍 ${escapeHTML(act.location)}${act.notes ? ` • ${escapeHTML(act.notes)}` : ''}</p>
                  </div>

                  <div class="flex items-center justify-between lg:justify-end gap-3 shrink-0">
                    <span class="font-extrabold text-sm">${formatCurrencyValue(act.cost, currency)}</span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-action="edit-activity" data-activity-id="${escapeHTML(act.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full border border-stone-300 dark:border-zinc-600 hover:bg-stone-200 dark:hover:bg-zinc-700">Edit</button>
                      <button type="button" data-action="delete-activity" data-activity-id="${escapeHTML(act.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/50">Delete</button>
                    </div>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');

        return `
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-stone-200/80 dark:border-zinc-800">
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">Day ${dayIndex + 1} • ${formatReadableDate(dateStr)}</h3>
              <span class="text-xs font-semibold text-teal-700 dark:text-teal-400">${dayActivities.length} ${dayActivities.length === 1 ? 'Activity' : 'Activities'} • ${formatCurrencyValue(dayTotal, currency)}</span>
            </div>
            <div class="space-y-3 border-l-2 border-stone-200 dark:border-zinc-800 ml-1">${cardsMarkup}</div>
          </div>
        `;
      })
      .join('');
  }

  elements.itineraryList.innerHTML = markup;
  if (elements.dedicatedItineraryList) elements.dedicatedItineraryList.innerHTML = markup;
}

function renderSavedTrips() {
  elements.headerTripsCount.textContent = String(state.savedTrips.length);

  if (state.savedTrips.length === 0) {
    elements.savedTripsList.innerHTML = `
      <div class="lg:col-span-2 p-8 rounded-2xl bg-stone-50 dark:bg-zinc-800/40 border border-dashed border-stone-300 dark:border-zinc-700 text-center space-y-2">
        <p class="text-sm font-semibold">You have not created any saved trips yet.</p>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">Select a destination and click "+ Save Current Trip" to store it in LocalStorage.</p>
      </div>
    `;
  } else {
    elements.savedTripsList.innerHTML = state.savedTrips
      .map((trip) => {
        const isActive = trip.id === state.activeTripId;
        const tripCurrency = trip.currency || getCurrencyForDestination(trip.destination);
        const spent = trip.activities.reduce((sum, a) => sum + (Number(a.cost) || 0), 0);
        const destLabel = trip.destination.country
          ? `${trip.destination.name}, ${trip.destination.country}`
          : trip.destination.name;

        return `
          <article class="p-5 rounded-2xl border ${isActive ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/20' : 'border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800/60'} flex flex-col justify-between gap-4">
            <div class="space-y-2">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-extrabold text-base break-words">${escapeHTML(trip.name)}</h3>
                ${isActive ? `<span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-600 text-white shrink-0">Active</span>` : ''}
              </div>
              <p class="text-xs font-semibold text-teal-700 dark:text-teal-400">📍 ${escapeHTML(destLabel)}</p>
              <p class="text-xs text-zinc-500 dark:text-zinc-400">🗓️ ${formatReadableDate(trip.startDate)} → ${formatReadableDate(trip.endDate)}</p>
              <div class="flex flex-wrap gap-1.5 text-xs pt-1">
                <span class="px-2.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700">${trip.activities.length} activities</span>
                <span class="px-2.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700">Budget: ${formatCurrencyValue(trip.budget, tripCurrency)}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700">Spent: ${formatCurrencyValue(spent, tripCurrency)}</span>
              </div>
              ${trip.notes ? `<p class="text-xs text-zinc-500 dark:text-zinc-400 pt-1">${escapeHTML(trip.notes)}</p>` : ''}
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200 dark:border-zinc-700">
              <span class="text-[11px] text-zinc-400">Created ${formatReadableDate(trip.createdAt)}</span>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" data-action="open-trip" data-trip-id="${escapeHTML(trip.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full bg-teal-600 hover:bg-teal-700 text-white">Open</button>
                <button type="button" data-action="edit-trip" data-trip-id="${escapeHTML(trip.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full border border-stone-300 dark:border-zinc-600 hover:bg-stone-200 dark:hover:bg-zinc-700">Edit</button>
                <button type="button" data-action="duplicate-trip" data-trip-id="${escapeHTML(trip.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full border border-stone-300 dark:border-zinc-600 hover:bg-stone-200 dark:hover:bg-zinc-700">Duplicate</button>
                <button type="button" data-action="delete-trip" data-trip-id="${escapeHTML(trip.id)}" class="px-3 py-1.5 text-xs font-semibold rounded-full text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/50">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  if (state.favouriteDestinations.length === 0) {
    elements.favouriteDestinationsList.innerHTML = `<p class="text-xs text-zinc-500 dark:text-zinc-400">No favourite destinations yet. Click "Save Favourite" on any city to pin it here.</p>`;
  } else {
    elements.favouriteDestinationsList.innerHTML = state.favouriteDestinations
      .map(
        (fav, idx) => `
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-100 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-xs">
            <button type="button" data-action="load-favourite" data-fav-index="${idx}" class="font-semibold hover:text-teal-600 dark:hover:text-teal-400">
              ★ ${escapeHTML(fav.name)}${fav.country ? `, ${escapeHTML(fav.country)}` : ''}
            </button>
            <button type="button" data-action="remove-favourite" data-fav-index="${idx}" aria-label="Remove favourite" class="text-zinc-400 hover:text-red-500">✕</button>
          </div>
        `
      )
      .join('');
  }
}

function showToast(message, type = 'info') {
  const colorClasses = {
    info: 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900',
    success: 'bg-teal-600 text-white',
    error: 'bg-red-600 text-white',
  };

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto px-4 py-3 rounded-2xl shadow-lg text-xs font-semibold transition-opacity duration-200 ${colorClasses[type] || colorClasses.info}`;
  toast.textContent = message;
  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('opacity-0');
    setTimeout(() => toast.remove(), 200);
  }, 3000);
}

// ==================== STATE ACTIONS ====================
function setView(viewName) {
  state.currentView = viewName;
  renderView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  persistTheme();
  renderTheme();
}

function toggleFavouriteDestination() {
  const dest = state.selectedDestination;
  if (!dest) {
    showToast('Select a destination first to save it as a favourite.', 'error');
    return;
  }

  if (isDestinationFavourite(dest)) {
    state.favouriteDestinations = state.favouriteDestinations.filter(
      (fav) => !(fav.name === dest.name && fav.country_code === dest.country_code)
    );
    showToast(`Removed ${dest.name} from favourites.`);
  } else {
    state.favouriteDestinations = [...state.favouriteDestinations, { ...dest }];
    showToast(`Added ${dest.name} to favourites.`, 'success');
  }

  persistFavourites();
  renderSelectedDestination();
  renderSavedTrips();
}

function openAddActivityModal() {
  state.editingActivityId = null;
  elements.activityForm.reset();
  setActivityFormError(null);
  elements.activityModalTitle.textContent = 'Add Itinerary Activity';
  elements.submitActivityBtn.textContent = 'Save Activity';
  elements.activityDateInput.value =
    state.itineraryFilters.date ||
    state.activities[0]?.date ||
    new Date().toISOString().split('T')[0];

  renderCurrencyLabels();
  state.isActivityModalOpen = true;
  renderActivityModal();
  elements.activityTitleInput.focus();
}

function openEditActivityModal(activityId) {
  const activity = state.activities.find((act) => act.id === activityId);
  if (!activity) return;

  state.editingActivityId = activity.id;
  setActivityFormError(null);
  elements.activityModalTitle.textContent = 'Edit Itinerary Activity';
  elements.submitActivityBtn.textContent = 'Update Activity';

  elements.activityTitleInput.value = activity.title;
  elements.activityDateInput.value = activity.date;
  elements.activityStartInput.value = activity.startTime;
  elements.activityEndInput.value = activity.endTime;
  elements.activityLocationInput.value = activity.location;
  elements.activityCategorySelect.value = activity.category;
  elements.activityCostInput.value = activity.cost;
  elements.activityNotesInput.value = activity.notes || '';

  renderCurrencyLabels();
  state.isActivityModalOpen = true;
  renderActivityModal();
  elements.activityTitleInput.focus();
}

function closeActivityModal() {
  state.isActivityModalOpen = false;
  state.editingActivityId = null;
  elements.activityForm.reset();
  setActivityFormError(null);
  renderActivityModal();
}

function saveActivityFromForm() {
  const rawCost = elements.activityCostInput.value.trim();
  const payload = {
    title: elements.activityTitleInput.value.trim(),
    date: elements.activityDateInput.value,
    startTime: elements.activityStartInput.value,
    endTime: elements.activityEndInput.value,
    location: elements.activityLocationInput.value.trim(),
    category: elements.activityCategorySelect.value,
    cost: rawCost === '' ? 0 : Number(rawCost),
    notes: elements.activityNotesInput.value.trim(),
  };

  const error = validateActivityForm(payload, state.editingActivityId);
  if (error) {
    setActivityFormError(error);
    return;
  }

  if (state.editingActivityId) {
    state.activities = state.activities.map((act) =>
      act.id === state.editingActivityId ? { ...act, ...payload } : act
    );
    showToast(`Updated "${payload.title}".`, 'success');
  } else {
    state.activities = [...state.activities, { id: `act-${Date.now()}`, ...payload }];
    showToast(`Added "${payload.title}" to itinerary.`, 'success');
  }

  closeActivityModal();
  renderItinerary();
  renderBudgetSummary();
  syncActiveTripToStorage();
}

function deleteActivity(activityId) {
  const target = state.activities.find((act) => act.id === activityId);
  if (!target) return;

  state.activities = state.activities.filter((act) => act.id !== activityId);
  renderItinerary();
  renderBudgetSummary();
  syncActiveTripToStorage();
  showToast(`Deleted "${target.title}".`, 'info');
}

function openSaveTripModal(tripIdToEdit = null) {
  if (!tripIdToEdit && !state.selectedDestination) {
    showToast('Search and select a destination before saving a trip.', 'error');
    return;
  }

  setTripFormError(null);
  elements.tripForm.reset();

  if (tripIdToEdit) {
    const trip = state.savedTrips.find((t) => t.id === tripIdToEdit);
    if (!trip) return;
    state.editingTripId = trip.id;
    elements.tripModalTitle.textContent = 'Edit Saved Trip';
    elements.submitTripBtn.textContent = 'Update Trip';
    elements.tripNameInput.value = trip.name;
    elements.tripStartDateInput.value = trip.startDate;
    elements.tripEndDateInput.value = trip.endDate;
    elements.tripModalBudgetInput.value = trip.budget;
    elements.tripNotesInput.value = trip.notes || '';
  } else {
    state.editingTripId = null;
    elements.tripModalTitle.textContent = 'Save Current Trip';
    elements.submitTripBtn.textContent = 'Save Trip';
    const sortedDates = state.activities.map((a) => a.date).sort();
    const today = new Date().toISOString().split('T')[0];
    elements.tripNameInput.value = `${state.selectedDestination.name} Trip`;
    elements.tripStartDateInput.value = sortedDates[0] || today;
    elements.tripEndDateInput.value = sortedDates[sortedDates.length - 1] || today;
    elements.tripModalBudgetInput.value = state.tripBudget;
  }

  renderCurrencyLabels();
  state.isTripModalOpen = true;
  renderTripModal();
  elements.tripNameInput.focus();
}

function closeTripModal() {
  state.isTripModalOpen = false;
  state.editingTripId = null;
  elements.tripForm.reset();
  setTripFormError(null);
  renderTripModal();
}

function saveTripFromForm() {
  const payload = {
    name: elements.tripNameInput.value.trim(),
    startDate: elements.tripStartDateInput.value,
    endDate: elements.tripEndDateInput.value,
    budget: Number(elements.tripModalBudgetInput.value),
    notes: elements.tripNotesInput.value.trim(),
  };

  const error = validateTripForm(payload);
  if (error) {
    setTripFormError(error);
    return;
  }

  if (state.editingTripId) {
    state.savedTrips = state.savedTrips.map((trip) =>
      trip.id === state.editingTripId ? { ...trip, ...payload } : trip
    );
    if (state.activeTripId === state.editingTripId) {
      state.tripBudget = payload.budget;
      elements.tripBudgetInput.value = payload.budget;
    }
    showToast(`Updated trip "${payload.name}".`, 'success');
  } else {
    const newTrip = {
      id: `trip-${Date.now()}`,
      ...payload,
      currency: state.tripCurrency,
      destination: { ...state.selectedDestination },
      activities: state.activities.map((a) => ({ ...a })),
      createdAt: new Date().toISOString().split('T')[0],
    };
    state.savedTrips = [newTrip, ...state.savedTrips];
    state.activeTripId = newTrip.id;
    state.tripBudget = payload.budget;
    elements.tripBudgetInput.value = payload.budget;
    showToast(`Saved trip "${newTrip.name}"!`, 'success');
  }

  persistSavedTrips();
  closeTripModal();
  renderSavedTrips();
  renderBudgetSummary();
}

function openSavedTrip(tripId) {
  const trip = state.savedTrips.find((t) => t.id === tripId);
  if (!trip) return;

  state.activeTripId = trip.id;
  state.selectedDestination = { ...trip.destination };
  state.tripCurrency = trip.currency || getCurrencyForDestination(trip.destination);
  state.tripBudget = Number(trip.budget) || 1500;
  state.activities = trip.activities.map((a) => ({ ...a }));
  elements.tripBudgetInput.value = state.tripBudget;

  persistSavedTrips();
  renderSelectedDestination();
  renderItinerary();
  renderBudgetSummary();
  renderSavedTrips();
  setView('dashboard');

  fetchWeather(state.selectedDestination);
  syncDestinationCurrency(state.selectedDestination);
  showToast(`Opened "${trip.name}".`, 'success');
}

function duplicateSavedTrip(tripId) {
  const source = state.savedTrips.find((t) => t.id === tripId);
  if (!source) return;

  const copy = {
    ...source,
    id: `trip-${Date.now()}`,
    name: `${source.name} (Copy)`,
    destination: { ...source.destination },
    activities: source.activities.map((a, idx) => ({ ...a, id: `act-${Date.now()}-${idx}` })),
    createdAt: new Date().toISOString().split('T')[0],
  };

  state.savedTrips = [copy, ...state.savedTrips];
  persistSavedTrips();
  renderSavedTrips();
  showToast(`Duplicated "${source.name}".`, 'success');
}

function deleteSavedTrip(tripId) {
  const target = state.savedTrips.find((t) => t.id === tripId);
  if (!target) return;

  state.savedTrips = state.savedTrips.filter((t) => t.id !== tripId);
  if (state.activeTripId === tripId) {
    state.activeTripId = null;
  }

  persistSavedTrips();
  renderSavedTrips();
  renderBudgetSummary();
  showToast(`Deleted trip "${target.name}".`, 'info');
}

function syncItineraryFilters(dateValue, categoryValue) {
  state.itineraryFilters.date = dateValue;
  state.itineraryFilters.category = categoryValue;
  elements.filterDate.value = dateValue;
  elements.filterCategory.value = categoryValue;
  if (elements.dedicatedFilterDate) elements.dedicatedFilterDate.value = dateValue;
  if (elements.dedicatedFilterCategory) elements.dedicatedFilterCategory.value = categoryValue;
  renderItinerary();
}

function syncSearchInputs(value, sourceInput) {
  [elements.headerSearchInput, elements.dashboardSearchInput, elements.dedicatedSearchInput].forEach((input) => {
    if (input && input !== sourceInput) input.value = value;
  });
}

function syncDestinationCurrency(destination) {
  const mappedCurrency = getCurrencyForDestination(destination);
  state.tripCurrency = mappedCurrency;
  elements.targetCurrencySelect.value = mappedCurrency;

  // Avoid identical source/target pair when user selects a city in their home currency
  let currentSource = elements.sourceCurrencySelect.value;
  if (currentSource === mappedCurrency) {
    currentSource = mappedCurrency === 'USD' ? 'INR' : 'USD';
    elements.sourceCurrencySelect.value = currentSource;
  }

  renderCurrencyLabels();
  renderBudgetSummary();
  renderItinerary();
  fetchCurrencyConversion(elements.currencyAmountInput.value, currentSource, mappedCurrency);
}

function applyDestination(dest) {
  if (!dest) return;
  state.selectedDestination = { ...dest };
  state.tripCurrency = getCurrencyForDestination(dest);
  state.searchStatus = 'idle';
  state.searchResults = [];
  state.searchQuery = '';

  syncSearchInputs('', null);
  renderSelectedDestination();
  renderSearchResults();
  syncDestinationCurrency(dest);
  syncActiveTripToStorage();

  if (state.currentView !== 'dashboard') setView('dashboard');

  showToast(`Loaded ${dest.name}${dest.country ? `, ${dest.country}` : ''} (${state.tripCurrency}).`, 'success');
  fetchWeather(dest);
}

// ==================== EVENT HANDLER FUNCTIONS ====================

/**
 * Delegated click handler for all navigation links (`data-nav`) and
 * dynamically rendered action buttons (`data-action`) across the entire app.
 */
function handleDocumentClick(event) {
  const navTrigger = event.target.closest('[data-nav]');
  if (navTrigger) {
    event.preventDefault();
    setView(navTrigger.dataset.nav);
    return;
  }

  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.dataset.action;

  if (action === 'select-destination') {
    applyDestination(state.searchResults[Number(actionEl.dataset.resultIndex)]);
  } else if (action === 'retry-search') {
    fetchDestinations(state.searchQuery);
  } else if (action === 'retry-weather') {
    fetchWeather(state.selectedDestination);
  } else if (action === 'retry-currency') {
    const { amount, from, to } = state.lastCurrencyQuery;
    fetchCurrencyConversion(amount, from, to);
  } else if (action === 'open-add-activity') {
    openAddActivityModal();
  } else if (action === 'edit-activity') {
    openEditActivityModal(actionEl.dataset.activityId);
  } else if (action === 'delete-activity') {
    deleteActivity(actionEl.dataset.activityId);
  } else if (action === 'clear-itinerary-filters') {
    syncItineraryFilters('', 'all');
  } else if (action === 'toggle-favourite') {
    toggleFavouriteDestination();
  } else if (action === 'load-favourite') {
    applyDestination(state.favouriteDestinations[Number(actionEl.dataset.favIndex)]);
  } else if (action === 'remove-favourite') {
    const idx = Number(actionEl.dataset.favIndex);
    state.favouriteDestinations.splice(idx, 1);
    persistFavourites();
    renderSelectedDestination();
    renderSavedTrips();
  } else if (action === 'open-save-trip') {
    openSaveTripModal(null);
  } else if (action === 'open-trip') {
    openSavedTrip(actionEl.dataset.tripId);
  } else if (action === 'edit-trip') {
    openSaveTripModal(actionEl.dataset.tripId);
  } else if (action === 'duplicate-trip') {
    duplicateSavedTrip(actionEl.dataset.tripId);
  } else if (action === 'delete-trip') {
    deleteSavedTrip(actionEl.dataset.tripId);
  } else if (action === 'reset-storage') {
    resetAllStorage();
  }
}

/**
 * Handles refreshing live remote data (local time, weather, and currency rate)
 * when the user clicks the header Refresh button.
 */
function handleRefreshDataClick() {
  if (!state.selectedDestination) {
    showToast('Select a destination first to refresh weather data.', 'info');
    return;
  }
  renderSelectedDestination();
  fetchWeather(state.selectedDestination);
  fetchCurrencyConversion(
    elements.currencyAmountInput.value,
    elements.sourceCurrencySelect.value,
    elements.targetCurrencySelect.value
  );
  showToast('Refreshing live weather and exchange rates...');
}

/**
 * Handles typing inside any destination search input: syncs all search bars
 * and triggers a debounced geocoding API request.
 */
function handleSearchInput(event) {
  const input = event.target;
  syncSearchInputs(input.value, input);
  triggerDebouncedSearch(input.value);
}

/**
 * Handles explicit submission of any destination search form, bypassing the
 * debounce timer to run the geocoding lookup immediately.
 */
function handleSearchFormSubmit(event, input) {
  event.preventDefault();
  clearTimeout(searchDebounceTimer);
  if (state.currentView !== 'dashboard' && state.currentView !== 'search') {
    setView('dashboard');
  }
  fetchDestinations(input.value);
}

/**
 * Handles submission of the currency converter form and triggers the Frankfurter API request.
 */
function handleCurrencyFormSubmit(event) {
  event.preventDefault();
  fetchCurrencyConversion(
    elements.currencyAmountInput.value,
    elements.sourceCurrencySelect.value,
    elements.targetCurrencySelect.value
  );
}

/**
 * Swaps the source and target currency dropdown values and immediately recalculates.
 */
function handleSwapCurrencyClick() {
  const prevFrom = elements.sourceCurrencySelect.value;
  const prevTo = elements.targetCurrencySelect.value;
  elements.sourceCurrencySelect.value = prevTo;
  elements.targetCurrencySelect.value = prevFrom;
  fetchCurrencyConversion(elements.currencyAmountInput.value, prevTo, prevFrom);
}

/**
 * Clears inline currency validation errors as soon as the user edits an input.
 */
function handleCurrencyInputChange() {
  if (state.currencyValidationError) {
    state.currencyValidationError = null;
    renderCurrencySection();
  }
}

/**
 * Handles updating the trip's total budget limit, recalculating budget metrics,
 * and syncing the updated budget to LocalStorage if a saved trip is active.
 */
function handleBudgetLimitSubmit(event) {
  event.preventDefault();
  const val = Number(elements.tripBudgetInput.value);
  if (Number.isNaN(val) || val <= 0) {
    showToast('Please enter a valid budget greater than zero.', 'error');
    return;
  }
  state.tripBudget = val;
  renderBudgetSummary();
  syncActiveTripToStorage();
  showToast(`Trip budget updated to ${formatCurrencyValue(val, state.tripCurrency)}.`, 'success');
}

/**
 * Handles changes to the itinerary date filter across Dashboard and Itinerary views.
 */
function handleItineraryDateFilterChange(event) {
  syncItineraryFilters(event.target.value, state.itineraryFilters.category);
}

/**
 * Handles changes to the itinerary category filter across Dashboard and Itinerary views.
 */
function handleItineraryCategoryFilterChange(event) {
  syncItineraryFilters(state.itineraryFilters.date, event.target.value);
}

/**
 * Handles closing the Activity modal when clicking its dark backdrop.
 */
function handleActivityModalBackdropClick(event) {
  if (event.target === elements.activityModal) closeActivityModal();
}

/**
 * Handles submitting the Add/Edit Activity modal form.
 */
function handleActivityFormSubmit(event) {
  event.preventDefault();
  saveActivityFromForm();
}

/**
 * Handles closing the Trip modal when clicking its dark backdrop.
 */
function handleTripModalBackdropClick(event) {
  if (event.target === elements.tripModal) closeTripModal();
}

/**
 * Handles submitting the Save/Edit Trip modal form.
 */
function handleTripFormSubmit(event) {
  event.preventDefault();
  saveTripFromForm();
}

/**
 * Global keyboard handler: closes open modals on Escape.
 */
function handleDocumentKeydown(event) {
  if (event.key === 'Escape') {
    if (state.isActivityModalOpen) closeActivityModal();
    if (state.isTripModalOpen) closeTripModal();
  }
}

/**
 * Attaches all DOM event listeners for Vaygo (no inline HTML event handlers).
 */
function initEventListeners() {
  document.addEventListener('click', handleDocumentClick);
  document.addEventListener('keydown', handleDocumentKeydown);

  elements.themeToggleBtn.addEventListener('click', toggleTheme);
  elements.refreshDataBtn.addEventListener('click', handleRefreshDataClick);

  [elements.headerSearchInput, elements.dashboardSearchInput, elements.dedicatedSearchInput].forEach((input) => {
    if (input) input.addEventListener('input', handleSearchInput);
  });

  [
    { form: elements.headerSearchForm, input: elements.headerSearchInput },
    { form: elements.dashboardSearchForm, input: elements.dashboardSearchInput },
    { form: elements.dedicatedSearchForm, input: elements.dedicatedSearchInput },
  ].forEach(({ form, input }) => {
    if (form && input) {
      form.addEventListener('submit', (event) => handleSearchFormSubmit(event, input));
    }
  });

  elements.currencyForm.addEventListener('submit', handleCurrencyFormSubmit);
  elements.swapCurrencyBtn.addEventListener('click', handleSwapCurrencyClick);
  [elements.currencyAmountInput, elements.sourceCurrencySelect, elements.targetCurrencySelect].forEach((el) => {
    el.addEventListener('input', handleCurrencyInputChange);
  });

  elements.budgetLimitForm.addEventListener('submit', handleBudgetLimitSubmit);

  elements.filterDate.addEventListener('change', handleItineraryDateFilterChange);
  elements.filterCategory.addEventListener('change', handleItineraryCategoryFilterChange);
  if (elements.dedicatedFilterDate) {
    elements.dedicatedFilterDate.addEventListener('change', handleItineraryDateFilterChange);
  }
  if (elements.dedicatedFilterCategory) {
    elements.dedicatedFilterCategory.addEventListener('change', handleItineraryCategoryFilterChange);
  }

  elements.closeActivityModalBtn.addEventListener('click', closeActivityModal);
  elements.cancelActivityModalBtn.addEventListener('click', closeActivityModal);
  elements.activityModal.addEventListener('click', handleActivityModalBackdropClick);
  elements.activityForm.addEventListener('submit', handleActivityFormSubmit);

  elements.closeTripModalBtn.addEventListener('click', closeTripModal);
  elements.cancelTripModalBtn.addEventListener('click', closeTripModal);
  elements.tripModal.addEventListener('click', handleTripModalBackdropClick);
  elements.tripForm.addEventListener('submit', handleTripFormSubmit);
}

// ==================== INITIALIZATION ====================
function init() {
  loadPersistedState();
  renderView();
  renderTheme();
  renderActivityModal();
  renderTripModal();
  renderSelectedDestination();
  renderSearchResults();
  renderWeatherSection();
  renderCurrencySection();
  renderItinerary();
  renderBudgetSummary();
  renderSavedTrips();
  initEventListeners();

  // Only fetch remote data on startup if a saved trip was restored
  if (state.selectedDestination) {
    fetchWeather(state.selectedDestination);
    syncDestinationCurrency(state.selectedDestination);
  }
}

document.addEventListener('DOMContentLoaded', init);