const DEFAULT_TIME = "14:30";
const DEFAULT_CHECKOUT_TIME = "11:00";
const DEFAULT_ADMIN_USERNAME = "admin";
const DEFAULT_ADMIN_PASSWORD = "admin";
const DEFAULT_MAIL_SETTINGS = {
  recipients: [],
  leadMinutes: 24 * 60,
  senderAddress: "bilgiislem@fizikon.com",
  providerReady: false,
  providerMissing: [],
};
const SESSION_STORAGE_KEY = "fizikon-session-token";
const MONTH_NAMES = [
  "Ocak",
  "Subat",
  "Mart",
  "Nisan",
  "Mayis",
  "Haziran",
  "Temmuz",
  "Agustos",
  "Eylul",
  "Ekim",
  "Kasim",
  "Aralik",
];
const MONTH_LABELS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const WEEKDAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const PROPERTY_TIME_ZONE = "Europe/Istanbul";
const RESERVATION_STATUSES = {
  upcoming: "Yaklaşıyor",
  active: "Devam ediyor",
  ended: "Randevu bitti",
};
const MONTH_INDEXES = {
  ocak: 0,
  subat: 1,
  mart: 2,
  nisan: 3,
  mayis: 4,
  haziran: 5,
  temmuz: 6,
  agustos: 7,
  eylul: 8,
  ekim: 9,
  kasim: 10,
  aralik: 11,
};

let nextReservationId = 1;
let sessionToken = "";
let users = [];
const createdReservations = [];
const notifications = [];
const logs = [];

const state = {
  busyByApartment: {},
  apartments: [],
  monthOptions: [],
  calendarApartment: "",
  selectedMonth: monthLabelFromIso(propertyDate()),
  selectedReservationId: null,
  currentUser: null,
  dashboardView: "home",
  editingUserOriginalUsername: null,
  mailSettings: { ...DEFAULT_MAIL_SETTINGS },
};

const elements = {
  appShell: document.getElementById("appShell"),
  appContent: document.getElementById("appContent"),
  loginPanel: document.getElementById("loginPanel"),
  apartmentInput: document.getElementById("apartment"),
  apartmentFilter: document.getElementById("apartmentFilter"),
  monthFilter: document.getElementById("monthFilter"),
  yearFilter: document.getElementById("yearFilter"),
  previousMonthButton: document.getElementById("previousMonthButton"),
  nextMonthButton: document.getElementById("nextMonthButton"),
  calendar: document.getElementById("calendar"),
  calendarTitle: document.getElementById("calendarTitle"),
  importStatus: document.getElementById("importStatus"),
  conflictBanner: document.getElementById("conflictBanner"),
  formTitle: document.getElementById("formTitle"),
  submitReservationButton: document.getElementById("submitReservationButton"),
  editReservationButton: document.getElementById("editReservationButton"),
  deleteReservationButton: document.getElementById("deleteReservationButton"),
  cancelEditButton: document.getElementById("cancelEditButton"),
  selectionStatus: document.getElementById("selectionStatus"),
  guestName: document.getElementById("guestName"),
  guestNameSuggestions: document.getElementById("guestNameSuggestions"),
  checkIn: document.getElementById("checkIn"),
  checkOut: document.getElementById("checkOut"),
  arrivalTime: document.getElementById("arrivalTime"),
  checkoutTime: document.getElementById("checkoutTime"),
  username: document.getElementById("username"),
  password: document.getElementById("password"),
  loginButton: document.getElementById("loginButton"),
  loginStatus: document.getElementById("loginStatus"),
  sessionPanel: document.getElementById("sessionPanel"),
  sessionUserLabel: document.getElementById("sessionUserLabel"),
  sessionRoleLabel: document.getElementById("sessionRoleLabel"),
  currentPasswordChange: document.getElementById("currentPasswordChange"),
  nextPasswordChange: document.getElementById("nextPasswordChange"),
  confirmPasswordChange: document.getElementById("confirmPasswordChange"),
  changePasswordButton: document.getElementById("changePasswordButton"),
  passwordChangeStatus: document.getElementById("passwordChangeStatus"),
  logoutButton: document.getElementById("logoutButton"),
  exportButton: document.getElementById("exportButton"),
  adminPanel: document.getElementById("adminPanel"),
  newUsername: document.getElementById("newUsername"),
  newUsernameGroup: document.getElementById("newUsernameGroup"),
  newPassword: document.getElementById("newPassword"),
  newUserRole: document.getElementById("newUserRole"),
  selectedEditUserGroup: document.getElementById("selectedEditUserGroup"),
  selectedEditUsername: document.getElementById("selectedEditUsername"),
  addUserButton: document.getElementById("addUserButton"),
  editUserButton: document.getElementById("editUserButton"),
  editUserPicker: document.getElementById("editUserPicker"),
  editUserSelect: document.getElementById("editUserSelect"),
  deleteUserPicker: document.getElementById("deleteUserPicker"),
  deleteUserSelect: document.getElementById("deleteUserSelect"),
  userAdminStatus: document.getElementById("userAdminStatus"),
  mailRecipientOne: document.getElementById("mailRecipientOne"),
  mailRecipientTwo: document.getElementById("mailRecipientTwo"),
  saveMailButton: document.getElementById("saveMailButton"),
  testMailButton: document.getElementById("testMailButton"),
  mailStatus: document.getElementById("mailStatus"),
  mailPanel: document.getElementById("mailPanel"),
  dashboardMenuButton: document.getElementById("dashboardMenuButton"),
  dashboardDate: document.getElementById("dashboardDate"),
  dashboardAccountName: document.getElementById("dashboardAccountName"),
  dashboardOccupancyPercent: document.getElementById("dashboardOccupancyPercent"),
  dashboardOccupancyRing: document.getElementById("dashboardOccupancyRing"),
  dashboardRecentRows: document.getElementById("dashboardRecentRows"),
  apartmentGuestFilter: document.getElementById("apartmentGuestFilter"),
  apartmentGuestRows: document.getElementById("apartmentGuestRows"),
};

function normalizeUsers(rawUsers, ensureAdmin = false) {
  const normalizedUsers = Array.isArray(rawUsers)
    ? rawUsers
      .map((user) => ({
        username: typeof user?.username === "string" ? user.username.trim() : "",
        password: typeof user?.password === "string" ? user.password : "",
        role: user?.role === "Admin" ? "Admin" : "Personel",
        active: user?.active !== false,
      }))
      .filter((user) => user.username && (user.password || !ensureAdmin))
    : [];

  if (!ensureAdmin) {
    return normalizedUsers;
  }

  const adminUser = normalizedUsers.find((user) => user.username === DEFAULT_ADMIN_USERNAME);
  if (adminUser) {
    adminUser.role = "Admin";
    adminUser.active = true;
    if (!adminUser.password) {
      adminUser.password = DEFAULT_ADMIN_PASSWORD;
    }
  } else {
    normalizedUsers.unshift({
      username: DEFAULT_ADMIN_USERNAME,
      password: DEFAULT_ADMIN_PASSWORD,
      role: "Admin",
      active: true,
    });
  }

  return normalizedUsers;
}

function replaceArrayContents(target, items) {
  target.splice(0, target.length, ...(Array.isArray(items) ? items : []));
}

function persistSessionToken(token) {
  sessionToken = token || "";

  try {
    if (sessionToken) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, sessionToken);
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Keep the in-memory session working if storage is unavailable.
  }
}

function loadSessionToken() {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function hydrateServerState(payload = {}) {
  nextReservationId = Number(payload?.nextReservationId) || 1;
  replaceArrayContents(createdReservations, payload?.reservations);
  replaceArrayContents(notifications, payload?.notifications);
  replaceArrayContents(logs, payload?.logs);
  users = normalizeUsers(payload?.users, false);
  state.mailSettings = {
    ...DEFAULT_MAIL_SETTINGS,
    ...(payload?.mailSettings || {}),
    recipients: Array.isArray(payload?.mailSettings?.recipients)
      ? payload.mailSettings.recipients.filter(Boolean)
      : [],
  };
}

async function apiRequest(url, options = {}) {
  const { auth = true, body, headers = {}, ...rest } = options;
  const requestHeaders = { ...headers };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json; charset=utf-8";
  }

  if (auth && sessionToken) {
    requestHeaders.Authorization = `Bearer ${sessionToken}`;
  }

  const response = await fetch(url, {
    ...rest,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const error = new Error(payload?.error || "Sunucu istegi basarisiz oldu.");
    error.payload = payload;

    if (response.status === 401) {
      persistSessionToken("");
      state.currentUser = null;
      hydrateServerState({});
      updateSessionUi();
    }

    throw error;
  }

  return payload;
}

function maybeRepairMojibake(text) {
  if (typeof text !== "string" || !/[ÃÄÅ]/.test(text)) {
    return text;
  }

  try {
    const bytes = Uint8Array.from(Array.from(text).map((char) => char.charCodeAt(0)));
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return text;
  }
}

function normalizeText(text) {
  return maybeRepairMojibake((text || "").replace(/\s+/g, " ").trim());
}

function normalizeGuestNameCandidate(text) {
  const value = normalizeText(text);
  const blocked = new Set(["X", "DOLU", "FIZIKON", "FİZİKON", "BOS"]);

  if (!value || value.length < 3 || blocked.has(value.toUpperCase())) {
    return "";
  }

  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(value)) {
    return "";
  }

  return value;
}

function timestampNow() {
  return new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function requireLoggedInUser() {
  if (state.currentUser) {
    return state.currentUser;
  }

  showConflict("Islem yapmak icin once giris yapin.");
  return null;
}

function findActiveUser(username) {
  return users.find((user) => user.username === username && user.active);
}

function isAdminSession() {
  return state.currentUser?.role === "Admin";
}

function updateSessionUi() {
  const loggedIn = Boolean(state.currentUser);
  const adminSession = isAdminSession();

  elements.appShell.classList.toggle("logged-out", !loggedIn);
  elements.appShell.classList.toggle("logged-in", loggedIn);
  elements.loginPanel.classList.toggle("hidden", loggedIn);
  elements.sessionPanel.classList.toggle("hidden", !loggedIn);
  elements.exportButton.disabled = !loggedIn;
  elements.adminPanel.classList.toggle("hidden", !adminSession);
  elements.mailPanel.classList.toggle("hidden", !adminSession);
  document.querySelectorAll("[data-dashboard-admin]").forEach((item) => {
    item.hidden = !adminSession;
  });
  elements.dashboardAccountName.textContent = loggedIn ? state.currentUser.username : "";
  elements.sessionUserLabel.textContent = loggedIn ? state.currentUser.username : "";
  elements.sessionRoleLabel.textContent = loggedIn
    ? `${state.currentUser.role} kullanicisi ile giris yapildi.`
    : "";

  if (!adminSession) {
    hideEditUserPicker();
    hideDeleteUserPicker();
    clearUserAdminStatus();
    clearMailStatus();
    resetUserEditor();
  }

  if (!loggedIn) {
    resetPasswordChangeForm();
    clearPasswordChangeStatus();
  }

  setDashboardView(loggedIn ? state.dashboardView : "home");
}

function populateMailSettings() {
  const recipients = state.mailSettings?.recipients || [];
  elements.mailRecipientOne.value = recipients[0] || "";
  elements.mailRecipientTwo.value = recipients[1] || "";
}

function applyServerAuthPayload(payload) {
  state.currentUser = payload?.currentUser || null;
  state.selectedReservationId = null;
  hydrateServerState(payload?.data);
  updateSessionUi();
  populateMailSettings();
  refreshView();
}

async function refreshServerState() {
  const payload = await apiRequest("/api/session");
  applyServerAuthPayload(payload);
  return payload;
}

async function restoreSession() {
  const storedToken = loadSessionToken();
  if (!storedToken) {
    return false;
  }

  persistSessionToken(storedToken);

  try {
    const payload = await refreshServerState();
    elements.loginStatus.textContent = payload.currentUser?.role === "Admin"
      ? "Admin oturumu geri yuklendi."
      : "Personel oturumu geri yuklendi.";
    return true;
  } catch {
    persistSessionToken("");
    state.currentUser = null;
    hydrateServerState({});
    updateSessionUi();
    return false;
  }
}

function setUserAdminStatus(message) {
  elements.userAdminStatus.textContent = message;
  elements.userAdminStatus.classList.remove("hidden");
}

function clearUserAdminStatus() {
  elements.userAdminStatus.textContent = "";
  elements.userAdminStatus.classList.add("hidden");
}

function setMailStatus(message) {
  elements.mailStatus.textContent = message;
  elements.mailStatus.classList.remove("hidden");
}

function clearMailStatus() {
  elements.mailStatus.textContent = "";
  elements.mailStatus.classList.add("hidden");
}

function setPasswordChangeStatus(message) {
  elements.passwordChangeStatus.textContent = message;
  elements.passwordChangeStatus.classList.remove("hidden");
}

function clearPasswordChangeStatus() {
  elements.passwordChangeStatus.textContent = "";
  elements.passwordChangeStatus.classList.add("hidden");
}

function resetPasswordChangeForm() {
  elements.currentPasswordChange.value = "";
  elements.nextPasswordChange.value = "";
  elements.confirmPasswordChange.value = "";
}

function getDeletableUsers() {
  return users.filter((user) => user.active && user.username !== DEFAULT_ADMIN_USERNAME);
}

function getEditableUsers() {
  return users.filter((user) => user.active);
}

function hideEditUserPicker() {
  elements.editUserPicker.classList.add("hidden");
  elements.editUserSelect.innerHTML = "";
}

function showEditUserPicker() {
  const editableUsers = getEditableUsers();

  if (editableUsers.length === 0) {
    setUserAdminStatus("Duzenlenebilecek aktif kullanici bulunamadi.");
    hideEditUserPicker();
    return;
  }

  elements.editUserSelect.innerHTML = editableUsers
    .sort((left, right) => left.username.localeCompare(right.username, "tr"))
    .map((user) => `<option value="${user.username}">${user.username} (${user.role})</option>`)
    .join("");

  elements.editUserPicker.classList.remove("hidden");
}

function hideDeleteUserPicker() {
  elements.deleteUserPicker.classList.add("hidden");
  elements.deleteUserSelect.innerHTML = "";
}

function setUserEditorMode(mode, selectedUsername = "") {
  const editing = mode === "edit";

  elements.newUsernameGroup.classList.toggle("hidden", editing);
  elements.selectedEditUserGroup.classList.toggle("hidden", !editing);
  elements.selectedEditUsername.value = editing ? selectedUsername : "";
  elements.addUserButton.textContent = editing ? "Degisiklikleri Kaydet" : "Kullanici Ekle";
}

function showDeleteUserPicker() {
  const deletableUsers = getDeletableUsers();

  if (deletableUsers.length === 0) {
    setUserAdminStatus("Silinebilecek aktif kullanici bulunamadi.");
    hideDeleteUserPicker();
    return;
  }

  elements.deleteUserSelect.innerHTML = deletableUsers
    .sort((left, right) => left.username.localeCompare(right.username, "tr"))
    .map((user) => `<option value="${user.username}">${user.username} (${user.role})</option>`)
    .join("");

  elements.deleteUserPicker.classList.remove("hidden");
}

function resetUserEditor() {
  state.editingUserOriginalUsername = null;
  elements.newUsername.value = "";
  elements.newPassword.value = "";
  elements.newUserRole.value = "Personel";
  setUserEditorMode("create");
  hideEditUserPicker();
}

function reminderLabel() {
  const leadMinutes = Number(state.mailSettings?.leadMinutes) || DEFAULT_MAIL_SETTINGS.leadMinutes;
  const leadHours = Math.round(leadMinutes / 60);
  return `${leadHours} saat kala`;
}

function stripTurkish(text) {
  return normalizeText(text)
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c");
}

function parseMonthLabel(label) {
  const [monthName, yearValue] = normalizeText(label).split(" ");
  const monthIndex = MONTH_INDEXES[stripTurkish(monthName)];
  return {
    monthIndex,
    year: Number(yearValue),
  };
}

function toIso(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function propertyDate() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: PROPERTY_TIME_ZONE }).format(new Date());
}

function formatDisplayDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function startOfGrid(year, monthIndex) {
  const firstDate = new Date(year, monthIndex, 1);
  const weekday = (firstDate.getDay() + 6) % 7;
  return addDays(firstDate, -weekday);
}

function monthLabelFromIso(isoDate) {
  const [year, month] = isoDate.split("-");
  return `${MONTH_NAMES[Number(month) - 1]} ${year}`;
}

function getMonthBounds(monthLabel) {
  const { monthIndex, year } = parseMonthLabel(monthLabel);
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 1);
  return {
    startIso: toIso(start),
    endIso: toIso(end),
  };
}

function getAdjacentMonthLabel(offset) {
  const { monthIndex, year } = parseMonthLabel(state.selectedMonth);
  return monthLabelFromIso(toIso(new Date(year, monthIndex + offset, 1)));
}

function moveCalendarMonth(offset) {
  const monthLabel = getAdjacentMonthLabel(offset);
  if (state.monthOptions.includes(monthLabel)) {
    syncSelections(state.calendarApartment, monthLabel);
  }
}

function parseCellNote(cellText) {
  const cleaned = normalizeText(cellText);
  const match = cleaned.match(/^(\d{1,2})(?:\s+(.*))?$/);
  return match ? normalizeText(match[2] || "") : cleaned;
}

function addBusyNote(apartment, isoDate, note) {
  if (!note) {
    return;
  }

  if (!state.busyByApartment[apartment][isoDate]) {
    state.busyByApartment[apartment][isoDate] = [];
  }

  if (!state.busyByApartment[apartment][isoDate].includes(note)) {
    state.busyByApartment[apartment][isoDate].push(note);
  }
}

function buildImportedState(rawData) {
  const apartments = rawData.apartments.map((apartment) => ({
    ...apartment,
    name: normalizeText(apartment.name),
    months: apartment.months.map((month) => ({
      ...month,
      monthLabel: normalizeText(month.monthLabel),
      rows: month.rows.map((row) => row.map((cell) => normalizeText(cell))),
    })),
  }));

  state.apartments = apartments.map((item) => item.name);
  const importedMonthLabels = Array.from(new Set(apartments.flatMap((apartment) => apartment.months.map((month) => month.monthLabel))));
  const currentYear = Number(propertyDate().slice(0, 4));
  const years = new Set(importedMonthLabels.map((label) => parseMonthLabel(label).year));
  const firstYear = Math.min(currentYear, 2026);
  const lastYear = Math.max(currentYear, 2027) + 20;
  for (let year = firstYear; year <= lastYear; year += 1) years.add(year);
  state.monthOptions = Array.from(years)
    .sort((left, right) => left - right)
    .flatMap((year) => MONTH_NAMES.map((monthName) => `${monthName} ${year}`));
  state.busyByApartment = {};

  apartments.forEach((apartment) => {
    state.busyByApartment[apartment.name] = {};

    apartment.months.forEach((month) => {
      const { monthIndex, year } = parseMonthLabel(month.monthLabel);
      const gridStart = startOfGrid(year, monthIndex);
      month.rows.slice(1).forEach((row, rowIndex) => {
        row.forEach((cellText, columnIndex) => {
          const gridIndex = rowIndex * 7 + columnIndex;
          const date = addDays(gridStart, gridIndex);
          const isoDate = toIso(date);

          addBusyNote(apartment.name, isoDate, parseCellNote(cellText));
        });
      });
    });
  });
}

function updateGuestNameSuggestions() {
  const names = new Set();

  createdReservations.forEach((reservation) => {
    const name = normalizeGuestNameCandidate(reservation.guestName);
    if (name) {
      names.add(name);
    }
  });

  state.apartments.forEach((apartment) => {
    const importedByDate = state.busyByApartment[apartment] || {};
    Object.values(importedByDate).forEach((notes) => {
      notes.forEach((note) => {
        const name = normalizeGuestNameCandidate(note);
        if (name) {
          names.add(name);
        }
      });
    });
  });

  elements.guestNameSuggestions.innerHTML = Array.from(names)
    .sort((left, right) => left.localeCompare(right, "tr"))
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
}

function ensureYearFilter() {
  if (elements.yearFilter) return;

  const filters = document.querySelector(".filters");
  if (!filters) return;

  const label = document.createElement("label");
  label.append(document.createTextNode("Yıl"));
  const select = document.createElement("select");
  select.id = "yearFilter";
  label.append(select);
  filters.prepend(label);
  elements.yearFilter = select;
}

function populateSelectors() {
  ensureYearFilter();
  elements.apartmentInput.innerHTML = "";
  elements.apartmentFilter.innerHTML = "";
  elements.monthFilter.innerHTML = "";
  elements.yearFilter.innerHTML = "";
  elements.apartmentGuestFilter.innerHTML = "";
  elements.apartmentFilter.add(new Option("Tüm daireler", ""));
  elements.apartmentGuestFilter.add(new Option("Tüm daireler", ""));

  state.apartments.forEach((apartment) => {
    elements.apartmentInput.add(new Option(apartment, apartment));
    elements.apartmentFilter.add(new Option(apartment, apartment));
    elements.apartmentGuestFilter.add(new Option(apartment, apartment));
  });

  Array.from(new Set(state.monthOptions.map((label) => parseMonthLabel(label).year)))
    .sort((left, right) => left - right)
    .forEach((year) => elements.yearFilter.add(new Option(String(year), String(year))));
  MONTH_NAMES.forEach((monthName, index) => elements.monthFilter.add(new Option(MONTH_LABELS[index], monthName)));

  const selected = parseMonthLabel(state.selectedMonth);
  elements.apartmentFilter.value = state.calendarApartment;
  elements.yearFilter.value = String(selected.year);
  elements.monthFilter.value = MONTH_NAMES[selected.monthIndex];
}

function reservationTouchesDate(reservation, isoDate) {
  return isoDate >= reservation.checkIn && isoDate <= reservation.checkOut;
}

function getSelectedReservation() {
  return createdReservations.find((reservation) => reservation.id === state.selectedReservationId) || null;
}

function hasMigratedImportedReservations() {
  return createdReservations.some((reservation) => reservation.source === "word-import");
}

function canEditReservation(reservation) {
  return Boolean(reservation?.canEdit);
}

function buildReservationSummary(reservation) {
  const ownerLabel = isAdminSession() && reservation?.createdByUsername
    ? ` / Olusturan: ${reservation.createdByUsername}`
    : "";
  return `${reservation.guestName} / ${formatDisplayDate(reservation.checkIn)} - ${formatDisplayDate(reservation.checkOut)}${ownerLabel}`;
}

function updateActionButtons() {
  const selectedReservation = getSelectedReservation();

  if (!selectedReservation) {
    elements.selectionStatus.textContent = "Mevcut bir rezervasyonu düzenlemek için takvimden veya Daireler listesinden seçin.";
    elements.cancelEditButton.classList.add("hidden");
    elements.editReservationButton.disabled = true;
    elements.deleteReservationButton.disabled = true;
    elements.submitReservationButton.classList.remove("hidden");
    return;
  }

  if (!canEditReservation(selectedReservation)) {
    elements.selectionStatus.textContent = "Bu rezervasyonu sadece olusturan kullanici veya admin duzenleyebilir.";
    elements.cancelEditButton.classList.add("hidden");
    elements.editReservationButton.disabled = true;
    elements.deleteReservationButton.disabled = true;
    return;
  }

  elements.selectionStatus.textContent = `Secilen kayit: ${buildReservationSummary(selectedReservation)}`;
  elements.cancelEditButton.classList.remove("hidden");
  elements.submitReservationButton.classList.add("hidden");
  elements.editReservationButton.disabled = false;
  elements.deleteReservationButton.disabled = false;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function getReservationStatus(reservation, today) {
  if (reservation.checkOut < today) return "ended";
  if (reservation.checkIn > today) return "upcoming";
  return "active";
}

function renderReservationStatus(reservation, today) {
  const status = getReservationStatus(reservation, today);
  return `<span class="reservation-status status-${status}">${RESERVATION_STATUSES[status]}</span>`;
}

function renderGuestList(today = propertyDate()) {
  const apartment = elements.apartmentGuestFilter.value;
  const reservations = createdReservations.filter((reservation) => !apartment || reservation.apartment === apartment)
    .sort((left, right) => right.checkIn.localeCompare(left.checkIn) || right.id - left.id);
  elements.apartmentGuestRows.innerHTML = reservations.map((reservation) => {
    const guestName = escapeHtml(reservation.guestName);
    const guest = canEditReservation(reservation)
      ? `<button class="guest-link" type="button" data-reservation-id="${escapeHtml(reservation.id)}" aria-label="${guestName} rezervasyonunu düzenle">${guestName}</button>`
      : guestName;
    return `<tr>
      <td>${guest}</td>
      <td>${escapeHtml(reservation.apartment)}</td>
      <td>${escapeHtml(formatDisplayDate(reservation.checkIn))}</td>
      <td>${escapeHtml(formatDisplayDate(reservation.checkOut))}</td>
      <td>${renderReservationStatus(reservation, today)}</td>
    </tr>`;
  }).join("") || '<tr><td colspan="5">Bu daire için rezervasyon bulunamadı.</td></tr>';
}

function renderDashboard() {
  const now = new Date();
  const today = propertyDate();
  const total = state.apartments.length;
  const activeApartments = new Set(createdReservations
    .filter((reservation) => reservationTouchesDate(reservation, today))
    .map((reservation) => reservation.apartment));
  const showImportedNotes = !hasMigratedImportedReservations();
  const occupied = state.apartments.filter((apartment) =>
    activeApartments.has(apartment) || (showImportedNotes && state.busyByApartment[apartment]?.[today]?.length)
  ).length;
  const upcoming = createdReservations.filter((reservation) => reservation.checkIn > today).length;
  const counts = { total, occupied, available: total - occupied, upcoming };
  document.querySelectorAll("[data-dashboard-count]").forEach((element) => {
    element.textContent = counts[element.dataset.dashboardCount];
  });
  const percent = total ? Math.round(occupied / total * 100) : 0;
  elements.dashboardOccupancyPercent.textContent = `%${percent}`;
  elements.dashboardOccupancyRing.style.setProperty("--occupancy", `${percent}%`);
  elements.dashboardDate.textContent = new Intl.DateTimeFormat("tr-TR", {
    timeZone: PROPERTY_TIME_ZONE, day: "numeric", month: "long", year: "numeric", weekday: "long",
  }).format(now);

  const recentReservations = [...createdReservations].sort((left, right) => right.id - left.id).slice(0, 3);
  elements.dashboardRecentRows.innerHTML = recentReservations.map((reservation) => {
    const guestName = escapeHtml(reservation.guestName);
    const guest = canEditReservation(reservation)
      ? `<button class="guest-link" type="button" data-reservation-id="${escapeHtml(reservation.id)}" aria-label="${guestName} rezervasyonunu düzenle">${guestName}</button>`
      : `<strong>${guestName}</strong>`;
    return `<div class="dashboard-recent-item">
      <div>${guest}<small>${escapeHtml(reservation.apartment)}</small></div>
      <small>${escapeHtml(formatDisplayDate(reservation.checkIn))} – ${escapeHtml(formatDisplayDate(reservation.checkOut))}</small>
      ${renderReservationStatus(reservation, today)}
    </div>`;
  }).join("") || '<p class="status">Henüz rezervasyon bulunmuyor.</p>';
  renderGuestList(today);
}

function setDashboardView(view) {
  state.dashboardView = view === "users" && !isAdminSession() ? "home" : view;
  document.querySelectorAll("[data-dashboard-view]").forEach((section) => {
    section.hidden = !section.dataset.dashboardView.split(/\s+/).includes(state.dashboardView);
  });
  document.querySelectorAll("[data-dashboard-home-only]").forEach((section) => {
    section.hidden = state.dashboardView !== "home";
  });
  document.querySelector(".dashboard-overview").classList.toggle("calendar-only", state.dashboardView === "calendar");
  document.querySelectorAll(".dashboard-nav [data-dashboard-go]").forEach((item) => {
    if (item.dataset.dashboardGo === state.dashboardView) {
      item.setAttribute("aria-current", "page");
    } else {
      item.removeAttribute("aria-current");
    }
  });
}

function renderCalendar() {
  const { year, monthIndex } = parseMonthLabel(state.selectedMonth);
  const gridStart = startOfGrid(year, monthIndex);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingDays = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const gridLength = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const today = propertyDate();
  const calendarApartments = state.calendarApartment ? [state.calendarApartment] : state.apartments;
  const showImportedNotes = !hasMigratedImportedReservations();

  const displayedMonth = `${MONTH_LABELS[monthIndex]} ${year}`;
  elements.calendarTitle.textContent = state.calendarApartment
    ? `${displayedMonth} / ${state.calendarApartment}`
    : displayedMonth;
  elements.previousMonthButton.disabled = !state.monthOptions.includes(getAdjacentMonthLabel(-1));
  elements.nextMonthButton.disabled = !state.monthOptions.includes(getAdjacentMonthLabel(1));
  const { startIso, endIso } = getMonthBounds(state.selectedMonth);
  // Checkout is inclusive in the existing calendar.
  const monthReservations = createdReservations.filter((reservation) =>
    calendarApartments.includes(reservation.apartment) &&
    reservation.checkIn < endIso &&
    reservation.checkOut >= startIso
  );

  const weekdayMarkup = WEEKDAYS.map((weekday) => `<div class="weekday">${weekday}</div>`).join("");
  const dayMarkup = Array.from({ length: gridLength }, (_, index) => {
    const date = addDays(gridStart, index);
    if (date.getMonth() !== monthIndex) {
      return `<div class="day outside"><strong>${date.getDate()}</strong></div>`;
    }
    const isoDate = toIso(date);
    const dayReservations = monthReservations.filter((reservation) => reservationTouchesDate(reservation, isoDate));
    const notes = dayReservations.map((reservation) => {
      const label = escapeHtml(state.calendarApartment
        ? reservation.guestName
        : `${reservation.guestName} · ${reservation.apartment}`);
      const details = `${label} · ${formatDisplayDate(reservation.checkIn)} – ${formatDisplayDate(reservation.checkOut)}`;
      return canEditReservation(reservation)
        ? `<button class="calendar-entry" type="button" data-reservation-id="${escapeHtml(reservation.id)}" title="${details}">${label}</button>`
        : `<span class="calendar-entry" title="${details}">${label}</span>`;
    });
    if (showImportedNotes) {
      calendarApartments.forEach((apartment) => {
        for (const note of state.busyByApartment[apartment]?.[isoDate] || []) {
          const label = escapeHtml(state.calendarApartment ? note : `${note} · ${apartment}`);
          notes.push(`<span class="calendar-entry" title="${label}">${label}</span>`);
        }
      });
    }
    const selected = dayReservations.some((reservation) => reservation.id === state.selectedReservationId);
    return `<div class="day ${notes.length ? "busy" : ""} ${selected ? "selected" : ""} ${isoDate === today ? "is-today" : ""}" data-iso-date="${isoDate}">
      <strong>${date.getDate()}</strong>
      ${isoDate === today ? '<span class="today-badge">Bugün</span>' : ""}
      ${notes.join("")}
    </div>`;
  }).join("");

  elements.calendar.innerHTML = `${weekdayMarkup}${dayMarkup}`;
}

function refreshView() {
  renderCalendar();
  renderDashboard();
  updateActionButtons();
  updateGuestNameSuggestions();
}

function buildExportRows() {
  const visibleReservations = createdReservations.filter((reservation) => canEditReservation(reservation));
  const rows = [
    ["REZERVASYON LISTESI"],
    ["Daire", "Misafir Adi"],
    ...visibleReservations.map((reservation) => [
      reservation.apartment,
      reservation.guestName,
    ]),
  ];

  if (isAdminSession()) {
    rows.push(
      [],
      ["ISLEM GECMISI"],
      ["Log Kaydi"],
      ...logs.map((item) => [item]),
    );
  }

  return rows;
}

function exportCsvFile(fileName, csvContent) {
  const blob = new Blob(["\uFEFF", csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, 1000);
}

function hideConflict() {
  elements.conflictBanner.className = "note hidden";
  elements.conflictBanner.textContent = "";
}

function showConflict(message) {
  elements.conflictBanner.className = "note danger";
  elements.conflictBanner.textContent = message;
}

function showReservationSuccess(message) {
  elements.conflictBanner.className = "note success";
  elements.conflictBanner.textContent = message;
}

function listConflictDates(apartment, checkIn, checkOut, ignoreReservationId = null) {
  const conflicts = [];
  let cursor = new Date(checkIn);
  const end = new Date(checkOut);

  while (cursor <= end) {
    const isoDate = toIso(cursor);
    const imported = state.currentUser && hasMigratedImportedReservations()
      ? []
      : state.busyByApartment[apartment]?.[isoDate] || [];
    const created = createdReservations.filter(
      (reservation) =>
        reservation.id !== ignoreReservationId &&
        reservation.apartment === apartment &&
        reservationTouchesDate(reservation, isoDate),
    );

    if (imported.length > 0 || created.length > 0) {
      conflicts.push(isoDate);
    }

    cursor = addDays(cursor, 1);
  }

  return conflicts;
}

function resetForm() {
  const today = propertyDate();
  state.selectedReservationId = null;
  elements.formTitle.textContent = "Rezervasyon oluştur";
  elements.submitReservationButton.textContent = "Rezervasyon oluştur";
  elements.apartmentInput.value = state.calendarApartment || state.apartments[0] || "";
  elements.guestName.value = "";
  elements.checkIn.value = today;
  elements.checkOut.value = toIso(addDays(new Date(`${today}T12:00:00`), 3));
  elements.arrivalTime.value = DEFAULT_TIME;
  elements.checkoutTime.value = DEFAULT_CHECKOUT_TIME;
  hideConflict();
  updateActionButtons();
}

function selectReservation(id) {
  const reservation = createdReservations.find((item) => String(item.id) === id);
  if (!reservation || !canEditReservation(reservation)) {
    return;
  }

  state.selectedReservationId = reservation.id;
  setDashboardView("reservations");
  elements.formTitle.textContent = "Rezervasyonu düzenle";
  elements.apartmentInput.value = reservation.apartment;
  elements.guestName.value = reservation.guestName;
  elements.checkIn.value = reservation.checkIn;
  elements.checkOut.value = reservation.checkOut;
  elements.arrivalTime.value = reservation.arrivalTime;
  elements.checkoutTime.value = reservation.checkoutTime || DEFAULT_CHECKOUT_TIME;
  hideConflict();
  updateActionButtons();
  renderCalendar();
  elements.guestName.focus();
}

function syncSelections(apartment, monthLabel = state.selectedMonth) {
  state.calendarApartment = apartment;
  state.selectedMonth = monthLabel;
  elements.apartmentFilter.value = apartment;
  const selected = parseMonthLabel(monthLabel);
  elements.yearFilter.value = String(selected.year);
  elements.monthFilter.value = MONTH_NAMES[selected.monthIndex];
  refreshView();
}

async function handleCreateOrUpdate() {
  const actor = requireLoggedInUser();
  if (!actor) {
    return;
  }

  hideConflict();

  const reservation = {
    apartment: elements.apartmentInput.value,
    guestName: elements.guestName.value.trim(),
    checkIn: elements.checkIn.value,
    checkOut: elements.checkOut.value,
    arrivalTime: elements.arrivalTime.value,
    checkoutTime: elements.checkoutTime.value,
    status: "Planlandi",
    source: "panel",
  };

  if (!reservation.guestName || !reservation.checkIn || !reservation.checkOut || !reservation.arrivalTime || !reservation.checkoutTime) {
    showConflict("Tum alanlari doldurmaniz gerekiyor.");
    return;
  }

  if (reservation.checkOut < reservation.checkIn) {
    showConflict("Cikis tarihi gelis tarihinden once olamaz.");
    return;
  }

  try {
    const payload = await apiRequest("/api/reservations", {
      method: "POST",
      body: reservation,
    });

    hydrateServerState(payload.data);
    resetForm();
    syncSelections(state.calendarApartment && reservation.apartment, monthLabelFromIso(reservation.checkIn));
    showReservationSuccess("Rezervasyon oluşturuldu.");
  } catch (error) {
    if (error.payload?.data) {
      hydrateServerState(error.payload.data);
      refreshView();
    }

    showConflict(error.message);
  }
}

async function handleUpdateReservation() {
  const selectedReservation = getSelectedReservation();
  if (!selectedReservation) {
    showConflict("Duzenlemek icin once takvimden bir randevu secin.");
    return;
  }

  if (!canEditReservation(selectedReservation)) {
    showConflict("Bu rezervasyonu sadece olusturan kullanici veya admin duzenleyebilir.");
    return;
  }

  const actor = requireLoggedInUser();
  if (!actor) {
    return;
  }

  const confirmed = window.confirm(`${selectedReservation.guestName} kaydini duzenlemek istiyor musunuz?`);
  if (!confirmed) {
    return;
  }

  hideConflict();

  const updatedReservation = {
    apartment: elements.apartmentInput.value,
    guestName: elements.guestName.value.trim(),
    checkIn: elements.checkIn.value,
    checkOut: elements.checkOut.value,
    arrivalTime: elements.arrivalTime.value,
    checkoutTime: elements.checkoutTime.value,
  };

  if (!updatedReservation.guestName || !updatedReservation.checkIn || !updatedReservation.checkOut || !updatedReservation.arrivalTime || !updatedReservation.checkoutTime) {
    showConflict("Tum alanlari doldurmaniz gerekiyor.");
    return;
  }

  if (updatedReservation.checkOut < updatedReservation.checkIn) {
    showConflict("Cikis tarihi gelis tarihinden once olamaz.");
    return;
  }

  try {
    const payload = await apiRequest(`/api/reservations/${selectedReservation.id}`, {
      method: "PUT",
      body: updatedReservation,
    });

    hydrateServerState(payload.data);
    resetForm();
    syncSelections(state.calendarApartment && updatedReservation.apartment, monthLabelFromIso(updatedReservation.checkIn));
    showReservationSuccess("Rezervasyon güncellendi.");
  } catch (error) {
    if (error.payload?.data) {
      hydrateServerState(error.payload.data);
      refreshView();
    }

    showConflict(error.message);
  }
}

async function handleDeleteReservation() {
  const reservation = getSelectedReservation();
  if (!reservation) {
    showConflict("Silmek icin once takvimden bir randevu secin.");
    return;
  }

  if (!canEditReservation(reservation)) {
    showConflict("Bu rezervasyonu sadece olusturan kullanici veya admin silebilir.");
    return;
  }

  const actor = requireLoggedInUser();
  if (!actor) {
    return;
  }

  const confirmed = window.confirm(`${reservation.guestName} kaydini silmek istiyor musunuz?`);
  if (!confirmed) {
    return;
  }

  try {
    const payload = await apiRequest(`/api/reservations/${reservation.id}`, {
      method: "DELETE",
    });

    hydrateServerState(payload.data);
    resetForm();
    refreshView();
    showReservationSuccess("Rezervasyon silindi.");
  } catch (error) {
    if (error.payload?.data) {
      hydrateServerState(error.payload.data);
      refreshView();
    }

    showConflict(error.message);
  }
}

async function handleLogin() {
  const username = elements.username.value.trim();
  const password = elements.password.value;

  if (!username || !password) {
    elements.loginStatus.textContent = "Kullanici adi ve sifre zorunludur.";
    return;
  }

  try {
    const payload = await apiRequest("/api/login", {
      auth: false,
      method: "POST",
      body: { username, password },
    });

    persistSessionToken(payload.token);
    applyServerAuthPayload(payload);
    resetForm();
    elements.loginStatus.textContent = payload.currentUser.role === "Admin"
      ? "Admin girisi basarili. Log kayitlari ve kullanici yonetimi acildi."
      : "Personel girisi basarili. Log kayitlari sadece admin tarafinda gorulur.";
  } catch (error) {
    persistSessionToken("");
    state.currentUser = null;
    hydrateServerState({});
    updateSessionUi();
    elements.loginStatus.textContent = error.message || "Giris basarisiz. Kullanici adi veya sifre hatali.";
  }
}

async function handleLogout() {
  try {
    if (sessionToken) {
      await apiRequest("/api/logout", { method: "POST" });
    }
  } catch {
    // Sunucuya ulasilamasa bile istemci oturumu kapatilabilir.
  }

  persistSessionToken("");
  state.currentUser = null;
  state.selectedReservationId = null;
  hydrateServerState({});
  elements.username.value = "";
  elements.password.value = "";
  elements.loginStatus.textContent = "Cikis yapildi. Farkli kullanici ile giris yapabilirsiniz.";
  hideConflict();
  clearUserAdminStatus();
  clearMailStatus();
  clearPasswordChangeStatus();
  resetUserEditor();
  resetPasswordChangeForm();
  hideEditUserPicker();
  hideDeleteUserPicker();
  resetForm();
  updateSessionUi();
  refreshView();
  elements.username.focus();
}

async function handleChangePassword() {
  const actor = requireLoggedInUser();
  if (!actor) {
    return;
  }

  const currentPassword = elements.currentPasswordChange.value;
  const newPassword = elements.nextPasswordChange.value;
  const confirmPassword = elements.confirmPasswordChange.value;

  if (!currentPassword || !newPassword || !confirmPassword) {
    setPasswordChangeStatus("Tum sifre alanlarini doldurun.");
    return;
  }

  if (newPassword !== confirmPassword) {
    setPasswordChangeStatus("Yeni sifreler birbiriyle ayni olmali.");
    return;
  }

  if (newPassword.length < 4) {
    setPasswordChangeStatus("Yeni sifre en az 4 karakter olmali.");
    return;
  }

  try {
    const payload = await apiRequest("/api/account/password", {
      method: "PUT",
      body: {
        currentPassword,
        newPassword,
      },
    });

    applyServerAuthPayload(payload);
    resetPasswordChangeForm();
    setPasswordChangeStatus("Sifreniz guncellendi.");
  } catch (error) {
    if (error.payload?.data) {
      applyServerAuthPayload(error.payload);
    }

    setPasswordChangeStatus(error.message);
  }
}

async function handleAddUser() {
  if (!isAdminSession()) {
    setUserAdminStatus("Kullanici eklemek icin once admin girisi yapin.");
    return;
  }

  const username = state.editingUserOriginalUsername || elements.newUsername.value.trim();
  const password = elements.newPassword.value;
  const role = elements.newUserRole.value;

  if (!username || !password) {
    setUserAdminStatus("Yeni kullanici adi ve sifre zorunludur.");
    return;
  }

  if (state.editingUserOriginalUsername) {
    try {
      const payload = await apiRequest(`/api/users/${encodeURIComponent(state.editingUserOriginalUsername)}`, {
        method: "PUT",
        body: { password, role },
      });

      applyServerAuthPayload(payload);
      setUserAdminStatus(`${username} kullanicisi guncellendi. Kayit sadece loga yazilir.`);
      resetUserEditor();
      hideDeleteUserPicker();
    } catch (error) {
      if (error.payload?.data) {
        applyServerAuthPayload(error.payload);
      }

      setUserAdminStatus(error.message);
    }

    return;
  }

  try {
    const payload = await apiRequest("/api/users", {
      method: "POST",
      body: { username, password, role },
    });

    applyServerAuthPayload(payload);
    setUserAdminStatus(`${username} kullanicisi eklendi. Kullanici listede gosterilmez, sadece loga yazilir.`);
    resetUserEditor();
    hideDeleteUserPicker();
  } catch (error) {
    if (error.payload?.data) {
      applyServerAuthPayload(error.payload);
    }

    setUserAdminStatus(error.message);
  }
}

async function handleSaveMailSettings() {
  if (!isAdminSession()) {
    setMailStatus("Mail alicilarini kaydetmek icin once admin girisi yapin.");
    return;
  }

  const recipients = [elements.mailRecipientOne.value.trim(), elements.mailRecipientTwo.value.trim()].filter(Boolean);

  try {
    const payload = await apiRequest("/api/settings/mail", {
      method: "PUT",
      body: { recipients },
    });

    applyServerAuthPayload(payload);
    const providerMessage = state.mailSettings.providerReady
      ? `Mail servisi hazir. Gonderen: ${state.mailSettings.senderAddress}.`
      : `.env dosyasinda su alanlar eksik: ${(state.mailSettings.providerMissing || []).join(", ") || "MAIL_SMTP_PASSWORD"}.`;
    setMailStatus(`Mail alicilari kaydedildi. Yaklasan rezervasyonlarda ${reminderLabel()} bildirim denenecek. ${providerMessage}`);
  } catch (error) {
    if (error.payload?.data) {
      applyServerAuthPayload(error.payload);
    }

    setMailStatus(error.message);
  }
}

async function handleSendTestMail() {
  if (!isAdminSession()) {
    setMailStatus("Deneme mail icin once admin girisi yapin.");
    return;
  }

  if (!state.mailSettings?.recipients?.length) {
    setMailStatus("Once mail alicilarini kaydedin.");
    return;
  }

  try {
    const payload = await apiRequest("/api/settings/mail/test", {
      method: "POST",
    });

    applyServerAuthPayload(payload);
    setMailStatus("Deneme mail gonderimi baslatildi. Sonucu log ve bildirimlerde tutulur.");
  } catch (error) {
    if (error.payload?.data) {
      applyServerAuthPayload(error.payload);
    }

    setMailStatus(error.message);
  }
}

function handleDeleteUser() {
  if (!isAdminSession()) {
    setUserAdminStatus("Kullanici silmek icin once admin girisi yapin.");
    return;
  }

  hideEditUserPicker();
  showDeleteUserPicker();
}

function handleEditUser() {
  if (!isAdminSession()) {
    setUserAdminStatus("Kullanici duzenlemek icin once admin girisi yapin.");
    return;
  }

  hideDeleteUserPicker();
  showEditUserPicker();
}

function handleLoadEditUser() {
  if (!isAdminSession()) {
    setUserAdminStatus("Kullanici duzenlemek icin once admin girisi yapin.");
    return;
  }

  const username = elements.editUserSelect.value;
  if (!username) {
    setUserAdminStatus("Listeden bir kullanici secin.");
    return;
  }

  const user = findActiveUser(username);
  if (!user) {
    setUserAdminStatus("Duzenlenecek aktif kullanici bulunamadi.");
    hideEditUserPicker();
    return;
  }

  state.editingUserOriginalUsername = user.username;
  elements.newUsername.value = "";
  elements.newPassword.value = user.password;
  elements.newUserRole.value = user.role;
  setUserEditorMode("edit", user.username);
  hideEditUserPicker();
  setUserAdminStatus(`${user.username} listeden secildi. Sifre ve rol guncellenebilir.`);
}

async function handleConfirmDeleteUser() {
  if (!isAdminSession()) {
    setUserAdminStatus("Kullanici silmek icin once admin girisi yapin.");
    return;
  }

  const username = elements.deleteUserSelect.value;
  if (!username) {
    setUserAdminStatus("Listeden bir kullanici secin.");
    return;
  }

  try {
    const payload = await apiRequest(`/api/users/${encodeURIComponent(username)}`, {
      method: "DELETE",
    });

    applyServerAuthPayload(payload);
    setUserAdminStatus(`${username} kullanicisi silindi. Kayit ekranda gosterilmez, sadece loga yazilir.`);
    if (state.editingUserOriginalUsername === username) {
      resetUserEditor();
    }
    hideDeleteUserPicker();
  } catch (error) {
    if (error.payload?.data) {
      applyServerAuthPayload(error.payload);
    }

    setUserAdminStatus(error.message);
    hideDeleteUserPicker();
  }
}

function bindEvents() {
  document.querySelectorAll("[data-dashboard-go]").forEach((button) => {
    button.addEventListener("click", () => {
      const view = button.dataset.dashboardGo;
      if (view === "reservations") resetForm();
      setDashboardView(view);
      refreshView();
      if (view === "reservations") elements.guestName.focus();
    });
  });
  elements.dashboardMenuButton.addEventListener("click", () => {
    const collapsed = elements.appShell.classList.toggle("nav-collapsed");
    elements.dashboardMenuButton.setAttribute("aria-expanded", String(!collapsed));
  });
  elements.apartmentGuestFilter.addEventListener("change", () => renderGuestList());
  elements.appContent.addEventListener("click", (event) => {
    const reservation = event.target.closest("[data-reservation-id]");
    if (reservation) selectReservation(reservation.dataset.reservationId);
  });
  elements.loginButton.addEventListener("click", handleLogin);
  elements.logoutButton.addEventListener("click", handleLogout);
  elements.changePasswordButton.addEventListener("click", handleChangePassword);
  [elements.username, elements.password].forEach((input) => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleLogin();
      }
    });
  });
  [elements.currentPasswordChange, elements.nextPasswordChange, elements.confirmPasswordChange].forEach((input) => {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        handleChangePassword();
      }
    });
  });

  elements.exportButton.addEventListener("click", () => {
    const actor = requireLoggedInUser();
    if (!actor) {
      return;
    }

    const rows = buildExportRows();
    const csv = rows.map((row) => row.join(";")).join("\n");
    const fileName = isAdminSession()
      ? "fizikon-rezervasyon-ve-loglar.csv"
      : "fizikon-rezervasyonlar.csv";
    exportCsvFile(fileName, csv);
  });

  document.getElementById("addUserButton").addEventListener("click", handleAddUser);
  document.getElementById("editUserButton").addEventListener("click", handleEditUser);
  document.getElementById("loadEditUserButton").addEventListener("click", handleLoadEditUser);
  document.getElementById("cancelEditUserButton").addEventListener("click", () => {
    hideEditUserPicker();
    clearUserAdminStatus();
  });
  document.getElementById("deleteUserButton").addEventListener("click", handleDeleteUser);
  document.getElementById("confirmDeleteUserButton").addEventListener("click", handleConfirmDeleteUser);
  document.getElementById("cancelDeleteUserButton").addEventListener("click", () => {
    hideDeleteUserPicker();
    clearUserAdminStatus();
  });
  elements.saveMailButton.addEventListener("click", handleSaveMailSettings);
  elements.testMailButton.addEventListener("click", handleSendTestMail);

  elements.apartmentFilter.addEventListener("change", (event) => {
    syncSelections(event.target.value, state.selectedMonth);
  });

  elements.apartmentInput.addEventListener("change", () => {
    hideConflict();
  });

  elements.monthFilter.addEventListener("change", (event) => {
    const year = elements.yearFilter.value;
    syncSelections(state.calendarApartment, `${event.target.value} ${year}`);
  });

  elements.yearFilter.addEventListener("change", (event) => {
    const { monthIndex } = parseMonthLabel(state.selectedMonth);
    syncSelections(state.calendarApartment, `${MONTH_NAMES[monthIndex]} ${event.target.value}`);
  });

  elements.previousMonthButton.addEventListener("click", () => moveCalendarMonth(-1));
  elements.nextMonthButton.addEventListener("click", () => moveCalendarMonth(1));

  document.getElementById("reservationForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.selectedReservationId) {
      handleUpdateReservation();
    } else {
      handleCreateOrUpdate();
    }
  });

  elements.editReservationButton.addEventListener("click", () => {
    handleUpdateReservation();
  });

  elements.deleteReservationButton.addEventListener("click", () => {
    handleDeleteReservation();
  });

  elements.cancelEditButton.addEventListener("click", () => {
    resetForm();
  });
}

async function init() {
  try {
    const bootstrap = await apiRequest("/api/bootstrap", { auth: false });
    buildImportedState(bootstrap.importedData);
    populateSelectors();
    bindEvents();
    resetUserEditor();
    hideDeleteUserPicker();
    clearUserAdminStatus();
    clearMailStatus();
    hydrateServerState({});
    populateMailSettings();
    updateSessionUi();
    refreshView();
    resetForm();
    await restoreSession();
    elements.importStatus.textContent = "";
  } catch (error) {
    elements.importStatus.textContent = "Word verileri yuklenemedi.";
    elements.calendarTitle.textContent = "Takvim yuklenemedi";
    elements.calendar.innerHTML = `<div class="note danger">${escapeHtml(error.message)}</div>`;
  }
}

init();
