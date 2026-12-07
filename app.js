// ============================================================================
// BANGALORE INSTITUTE OF TECHNOLOGY LAUNDRY SLOT BOOKING SYSTEM
// 2 Machines • 07:00 AM – 10:00 PM • Active & Up-Next Handoff Engine
// ============================================================================

const STORAGE_KEY = 'bit_laundry_booking_system_v2';
const START_HOUR = 7; // 07:00 AM
const END_HOUR = 22;  // 10:00 PM (last slot starts at 21:00 -> 21:00–22:00)
const MACHINES = [
  { id: 1, name: 'Machine 1', subtitle: 'Left Side Washer • 8 kg' },
  { id: 2, name: 'Machine 2', subtitle: 'Right Side Washer • 8 kg' },
];
const NAME_EXAMPLES = ['Kavyansh', 'anjali'];
let nameExampleIndex = 0;

function nextNamePlaceholder() {
  const sample = NAME_EXAMPLES[nameExampleIndex % NAME_EXAMPLES.length];
  nameExampleIndex += 1;
  return `e.g., ${sample}`;
}

// ----------------------------------------------------------------------------
// Utility Helpers
// ----------------------------------------------------------------------------
function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatHour(hour24) {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, '0')}:00 ${period}`;
}

function formatSlotRange(hour24) {
  return `${formatHour(hour24)} – ${formatHour(hour24 + 1)}`;
}

function formatMinutesAsClock(totalMins) {
  const h24 = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function getInitials(name) {
  const parts = String(name || 'BIT').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase() || 'BI';
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getTodayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ----------------------------------------------------------------------------
// Subtle Web Audio Synthesizer (Optional UI Sound FX)
// ----------------------------------------------------------------------------
let audioCtx = null;
function playUiTone(type = 'chime') {
  if (!state.soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes =
      type === 'enter'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'book'
          ? [587.33, 880]
          : [440, 523.25];

    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.3);
    });
  } catch {
    // Ignore audio errors on restricted browsers
  }
}

// ----------------------------------------------------------------------------
// Seed & Persistent State
// ----------------------------------------------------------------------------
function buildSeedData() {
  const today = getTodayKey(0);
  const tomorrow = getTodayKey(1);

  return {
    profile: {
      name: '',
      room: '',
      block: 'Boys Hostel A',
    },
    clockMode: 'sim', // 'sim' | 'real'
    simMinutes: 860,  // Default 02:20 PM (14:20) so Active + Up Next is immediately visible
    selectedDay: 'today',
    soundEnabled: true,
    bookings: [
      // Machine 1 Today: Active at 14:00, Up Next at 15:00, Following at 17:00
      {
        id: 'seed-m1-09',
        day: today,
        machineId: 1,
        hour: 9,
        name: 'Gagan L ',
        room: 'Rm 104',
        block: 'Boys Hostel A',
        mode: 'Normal Wash (60m)',
        status: 'completed',
      },
      {
        id: 'seed-m1-14',
        day: today,
        machineId: 1,
        hour: 14,
        name: 'Kavyansh',
        room: 'Rm 214',
        block: 'Boys Hostel A',
        mode: 'Normal Wash (60m)',
        status: 'active',
      },
      {
        id: 'seed-m1-15',
        day: today,
        machineId: 1,
        hour: 15,
        name: 'Darshan',
        room: 'Rm 312',
        block: 'Girls Hostel',
        mode: 'Quick Wash (30m)',
        status: 'booked',
      },
      {
        id: 'seed-m1-17',
        day: today,
        machineId: 1,
        hour: 17,
        name: 'Darshan R',
        room: 'Rm 119',
        block: 'Boys Hostel B',
        mode: 'Heavy / Bedsheets (60m)',
        status: 'booked',
      },

      // Machine 2 Today: Active at 14:00, Up Next at 15:00 & 16:00
      {
        id: 'seed-m2-14',
        day: today,
        machineId: 2,
        hour: 14,
        name: 'Abu hanzala',
        room: 'Rm 406',
        block: 'Girls Hostel',
        mode: 'Gentle Wash (45m)',
        status: 'active',
      },
      {
        id: 'seed-m2-15',
        day: today,
        machineId: 2,
        hour: 15,
        name: 'Gagan L ',
        room: 'Rm 205',
        block: 'Boys Hostel A',
        mode: 'Normal Wash (60m)',
        status: 'booked',
      },
      {
        id: 'seed-m2-16',
        day: today,
        machineId: 2,
        hour: 16,
        name: 'Pooja N',
        room: 'Rm 302',
        block: 'Girls Hostel',
        mode: 'Normal Wash (60m)',
        status: 'booked',
      },

      // Tomorrow sample
      {
        id: 'seed-tmw-m1-07',
        day: tomorrow,
        machineId: 1,
        hour: 7,
        name: 'Kiran S',
        room: 'Rm 109',
        block: 'Boys Hostel A',
        mode: 'Quick Wash (30m)',
        status: 'booked',
      },
    ],
    activity: [
      {
        id: 'act-1',
        time: '02:02 PM',
        text: 'Kavyansh started wash on Machine 1. Next: anjali (03:00 PM).',
      },
      {
        id: 'act-2',
        time: '02:05 PM',
        text: 'Sneha P started wash on Machine 2. Next: Gagan L  (03:00 PM).',
      },
      {
        id: 'act-3',
        time: '01:40 PM',
        text: 'Pooja N booked Machine 2 for 04:00 PM – 05:00 PM.',
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildSeedData();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.bookings)) return buildSeedData();
    return {
      ...buildSeedData(),
      ...parsed,
    };
  } catch {
    return buildSeedData();
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

// ----------------------------------------------------------------------------
// Clock & Schedule Computation
// ----------------------------------------------------------------------------
function getActiveMinutes() {
  if (state.clockMode === 'real') {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
  return state.simMinutes;
}

function getActiveDayKey() {
  return state.selectedDay === 'tomorrow' ? getTodayKey(1) : getTodayKey(0);
}

function isWithinOperatingHours(totalMins) {
  return totalMins >= START_HOUR * 60 && totalMins < END_HOUR * 60;
}

function getBookingsForDayAndMachine(dayKey, machineId) {
  return state.bookings
    .filter((b) => b.day === dayKey && b.machineId === machineId)
    .sort((a, b) => a.hour - b.hour);
}

/**
 * Computes live machine status:
 * - activeBooking: someone currently washing (either status==='active' when machine is running,
 *   or a booking in the current hour that hasn't been completed)
 * - upNextBooking: the immediate next booked student waiting in line
 * - followingBookings: bookings after upNext
 * - nextOpenHour: earliest bookable hour from current hour onwards
 */
function getMachineSnapshot(machineId) {
  const dayKey = getActiveDayKey();
  const isToday = state.selectedDay === 'today';
  const nowMins = getActiveMinutes();
  const currentHour = Math.floor(nowMins / 60);
  const minuteInHour = nowMins % 60;

  const list = getBookingsForDayAndMachine(dayKey, machineId);
  const withinHours = isWithinOperatingHours(nowMins);

  let activeBooking = null;
  if (isToday) {
    // Priority 1: explicit 'active' booking in current hour (or manually started early)
    activeBooking = list.find(
      (b) => b.status !== 'completed' && (b.status === 'active' || (withinHours && b.hour === currentHour))
    ) || null;
  }

  // Upcoming bookings: not completed, not the active one, and hour >= currentHour (for today)
  const upcoming = list.filter((b) => {
    if (b.status === 'completed') return false;
    if (activeBooking && b.id === activeBooking.id) return false;
    if (isToday && withinHours && b.hour < currentHour) return false;
    if (isToday && nowMins >= END_HOUR * 60) return false;
    return true;
  });

  const upNextBooking = upcoming[0] || null;
  const followingBookings = upcoming.slice(1);

  // Determine earliest open slot
  const searchStartHour = !isToday
    ? START_HOUR
    : nowMins < START_HOUR * 60
      ? START_HOUR
      : nowMins >= END_HOUR * 60
        ? END_HOUR
        : activeBooking
          ? Math.max(currentHour + 1, START_HOUR)
          : currentHour;

  let nextOpenHour = null;
  for (let h = searchStartHour; h < END_HOUR; h++) {
    const taken = list.some((b) => b.hour === h && b.status !== 'completed');
    if (!taken) {
      nextOpenHour = h;
      break;
    }
  }

  // Remaining time & progress for active wash
  let remainingMins = 0;
  let progressPct = 0;
  if (activeBooking) {
    const duration = activeBooking.mode.includes('30m')
      ? 30
      : activeBooking.mode.includes('45m')
        ? 45
        : 60;
    const elapsed = Math.max(4, Math.min(duration - 1, minuteInHour));
    remainingMins = Math.max(1, duration - elapsed);
    progressPct = Math.min(98, Math.round((elapsed / duration) * 100));
  }

  return {
    machineId,
    dayKey,
    isToday,
    withinHours,
    currentHour,
    activeBooking,
    upNextBooking,
    followingBookings,
    nextOpenHour,
    remainingMins,
    progressPct,
    allBookings: list,
  };
}

// ----------------------------------------------------------------------------
// Toast & Activity Logging
// ----------------------------------------------------------------------------
function showToast(message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

function pushActivity(text) {
  const time = formatMinutesAsClock(getActiveMinutes());
  state.activity.unshift({
    id: `act-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    time,
    text,
  });
  state.activity = state.activity.slice(0, 12);
}

// ----------------------------------------------------------------------------
// DOM References
// ----------------------------------------------------------------------------
const entrancePortal = document.getElementById('entrance-portal');
const portalDrumBtn = document.getElementById('portal-drum-btn');
const portalCheckinForm = document.getElementById('portal-checkin-form');
const portalSkipBtn = document.getElementById('portal-skip-btn');
const portalNameInput = document.getElementById('portal-student-name');
const portalRoomInput = document.getElementById('portal-student-room');
const portalBlockSelect = document.getElementById('portal-hostel-block');
const mainApp = document.getElementById('main-app');

const liveClockDisplay = document.getElementById('live-clock-display');
const clockModeLabel = document.getElementById('clock-mode-label');
const simSlider = document.getElementById('sim-hour-slider');
const simClockReadout = document.getElementById('sim-clock-readout');
const useRealTimeBtn = document.getElementById('use-real-time-btn');
const toggleSoundBtn = document.getElementById('toggle-sound-btn');
const replayEntranceBtn = document.getElementById('replay-entrance-btn');

const activeProfileName = document.getElementById('active-profile-name');
const activeProfileMeta = document.getElementById('active-profile-meta');
const studentAvatar = document.getElementById('student-avatar');
const editProfileBtn = document.getElementById('edit-profile-btn');

const bookingModal = document.getElementById('booking-modal');
const bookingForm = document.getElementById('booking-form');
const modalTitle = document.getElementById('modal-title');
const modalKicker = document.getElementById('modal-kicker');
const modalContextBanner = document.getElementById('modal-context-banner');
const modalValidationMsg = document.getElementById('modal-validation-msg');
const bookMachineSelect = document.getElementById('book-machine');
const bookHourSelect = document.getElementById('book-hour');
const bookNameInput = document.getElementById('book-name');
const bookRoomInput = document.getElementById('book-room');
const bookBlockSelect = document.getElementById('book-block');
const bookModeSelect = document.getElementById('book-mode');

// ----------------------------------------------------------------------------
// Entrance Portal Transitions
// ----------------------------------------------------------------------------
function renderPortalPreviews() {
  MACHINES.forEach((m) => {
    const snap = getMachineSnapshot(m.id);
    const el = document.getElementById(`portal-preview-m${m.id}`);
    if (!el) return;
    const statusEl = el.querySelector('.tele-status');
    if (snap.activeBooking) {
      const nextText = snap.upNextBooking ? `Next: ${snap.upNextBooking.name}` : 'Next Slot Open';
      statusEl.innerHTML = `<span style="color:#10b981">● Active:</span> ${escapeHtml(snap.activeBooking.name)}<br><span style="color:#f59e0b;font-size:0.75rem">${escapeHtml(nextText)}</span>`;
    } else if (snap.upNextBooking) {
      statusEl.innerHTML = `<span style="color:#38bdf8">● Ready Now</span><br><span style="color:#f59e0b;font-size:0.75rem">Next: ${escapeHtml(snap.upNextBooking.name)}</span>`;
    } else {
      statusEl.innerHTML = `<span style="color:#38bdf8">● Available Now</span><br><span style="color:#94a3b8;font-size:0.75rem">7 AM – 10 PM Open</span>`;
    }
  });
}

function enterDashboard(saveProfile = false) {
  if (saveProfile) {
    const name = portalNameInput.value.trim();
    const room = portalRoomInput.value.trim();
    const block = portalBlockSelect.value;
    if (name) state.profile.name = name;
    if (room) state.profile.room = room;
    state.profile.block = block;
    saveState();
  }

  playUiTone('enter');
  portalDrumBtn.classList.add('is-spinning');
  entrancePortal.classList.add('portal-exiting');

  setTimeout(() => {
    entrancePortal.classList.add('is-hidden');
    entrancePortal.classList.remove('portal-exiting');
    portalDrumBtn.classList.remove('is-spinning');
    mainApp.classList.remove('is-hidden');
    renderAll();
  }, 520);
}

function reopenPortal() {
  portalNameInput.value = state.profile.name || '';
  portalNameInput.placeholder = nextNamePlaceholder();
  portalRoomInput.value = state.profile.room || '';
  portalBlockSelect.value = state.profile.block || 'Boys Hostel A';
  renderPortalPreviews();
  mainApp.classList.add('is-hidden');
  entrancePortal.classList.remove('is-hidden');
}

// ----------------------------------------------------------------------------
// Dashboard Rendering
// ----------------------------------------------------------------------------
function renderHeaderAndProfile() {
  const mins = getActiveMinutes();
  const clockStr = formatMinutesAsClock(mins);
  liveClockDisplay.textContent = clockStr;
  simClockReadout.textContent = clockStr;
  clockModeLabel.textContent =
    state.clockMode === 'real' ? 'CURRENT TIME' : 'TIME VIEW';
  simSlider.value = String(Math.min(1320, Math.max(420, mins)));

  const hasName = Boolean(state.profile.name);
  activeProfileName.textContent = hasName ? state.profile.name : 'Not Signed In';
  activeProfileMeta.textContent = hasName
    ? `${state.profile.room || 'BIT Hostel'} • ${state.profile.block}`
    : 'Set your name & room to book faster';
  studentAvatar.textContent = hasName ? getInitials(state.profile.name) : 'BIT';

  document.querySelectorAll('.seg-btn[data-day]').forEach((btn) => {
    const active = btn.dataset.day === state.selectedDay;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  toggleSoundBtn.style.opacity = state.soundEnabled ? '1' : '0.45';
  toggleSoundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
}

function renderMachineCard(machine) {
  const card = document.getElementById(`machine-card-${machine.id}`);
  const snap = getMachineSnapshot(machine.id);

  const isClosedToday = snap.isToday && !snap.withinHours && !snap.activeBooking;
  const cardStateClass = snap.activeBooking
    ? 'state-active'
    : isClosedToday
      ? 'state-closed'
      : 'state-ready';

  card.className = `machine-card ${cardStateClass}`;

  const statusPillHtml = snap.activeBooking
    ? `<span class="status-pill is-active"><span class="pulse-dot"></span> ACTIVE NOW</span>`
    : isClosedToday
      ? `<span class="status-pill is-closed">CLOSED (7 AM – 10 PM)</span>`
      : `<span class="status-pill is-ready">READY • OPEN NOW</span>`;

  // Circular SVG countdown ring
  const circumference = 2 * Math.PI * 57;
  const dashOffset = snap.activeBooking
    ? circumference - (snap.progressPct / 100) * circumference
    : circumference;

  const drumCenterText = snap.activeBooking
    ? `${snap.remainingMins}m left`
    : isClosedToday
      ? 'Closed'
      : 'Idle';

  // Active box HTML
  let activeBoxHtml = '';
  if (snap.activeBooking) {
    const b = snap.activeBooking;
    activeBoxHtml = `
      <div class="occupant-box is-active-box">
        <div class="occupant-label">
          <span>CURRENTLY USING</span>
          <span>${formatSlotRange(b.hour)}</span>
        </div>
        <div class="occupant-name-row">
          <div class="occupant-name">${escapeHtml(b.name)}</div>
          <button
            type="button"
            class="btn-inline-remove"
            data-action="cancel-booking"
            data-booking-id="${escapeHtml(b.id)}"
            title="Remove this person"
          >Remove</button>
        </div>
        <div class="occupant-meta">${escapeHtml(b.room)} • ${escapeHtml(b.block)} • ${escapeHtml(b.mode)}</div>
        <div class="progress-bar-track" aria-label="Wash progress ${snap.progressPct}%">
          <div class="progress-bar-fill" style="width:${snap.progressPct}%"></div>
        </div>
      </div>
    `;
  } else {
    activeBoxHtml = `
      <div class="occupant-box">
        <div class="occupant-label">
          <span>CURRENTLY USING</span>
          <span>${snap.isToday ? (snap.withinHours ? formatSlotRange(snap.currentHour) : 'Outside 7 AM–10 PM') : 'Tomorrow'}</span>
        </div>
        <div class="occupant-name">${isClosedToday ? 'Laundry Closed (Opens 7 AM)' : 'Machine is Free'}</div>
        <div class="occupant-meta">${
          isClosedToday
            ? 'Switch to Tomorrow or move the time slider above to check earlier hours.'
            : 'No one is washing right now.'
        }</div>
      </div>
    `;
  }

  // Up Next box HTML (explicitly shows whose name is next + Remove button)
  let nextBoxHtml = '';
  if (snap.upNextBooking) {
    const n = snap.upNextBooking;
    const moreCount = snap.followingBookings.length;
    const followingLine =
      moreCount > 0
        ? ` • After that: ${escapeHtml(snap.followingBookings[0].name)} (${formatHour(snap.followingBookings[0].hour)})`
        : '';
    nextBoxHtml = `
      <div class="occupant-box is-next-box">
        <div class="occupant-label">
          <span>UP NEXT</span>
          <span>${formatSlotRange(n.hour)}</span>
        </div>
        <div class="occupant-name-row">
          <div class="occupant-name">${escapeHtml(n.name)}</div>
          <button
            type="button"
            class="btn-inline-remove"
            data-action="cancel-booking"
            data-booking-id="${escapeHtml(n.id)}"
            title="Remove this person"
          >Remove</button>
        </div>
        <div class="occupant-meta">${escapeHtml(n.room)} • ${escapeHtml(n.block)}${followingLine}</div>
      </div>
    `;
  } else {
    nextBoxHtml = `
      <div class="occupant-box">
        <div class="occupant-label">
          <span>UP NEXT</span>
          <span>OPEN</span>
        </div>
        <div class="occupant-name">No One Booked Next</div>
        <div class="occupant-meta">${
          snap.nextOpenHour !== null
            ? `Next free slot is at ${formatSlotRange(snap.nextOpenHour)}.`
            : 'All remaining slots today are full.'
        }</div>
      </div>
    `;
  }

  // Smart Primary CTA button text
  let primaryCtaHtml = '';
  if (snap.nextOpenHour !== null) {
    let ctaLabel = `Book Next Open (${formatHour(snap.nextOpenHour)})`;
    const precedingBooking = snap.allBookings
      .filter((b) => b.status !== 'completed' && b.hour < snap.nextOpenHour)
      .pop();

    if (snap.activeBooking && precedingBooking && precedingBooking.id !== snap.activeBooking.id) {
      ctaLabel = `After ${precedingBooking.name.split(' ')[0]} • Book ${formatHour(snap.nextOpenHour)}`;
    } else if (snap.activeBooking) {
      ctaLabel = `Active Now • Book Next (${formatHour(snap.nextOpenHour)})`;
    } else if (!snap.activeBooking && snap.isToday && snap.withinHours && snap.nextOpenHour === snap.currentHour) {
      ctaLabel = `Wash Now (${formatHour(snap.currentHour)})`;
    }

    primaryCtaHtml = `
      <button
        type="button"
        class="btn ${snap.activeBooking ? 'btn-amber' : 'btn-primary'} primary-cta"
        data-action="open-book"
        data-machine="${machine.id}"
        data-hour="${snap.nextOpenHour}"
      >
        ${escapeHtml(ctaLabel)}
      </button>
    `;
  } else {
    primaryCtaHtml = `
      <button type="button" class="btn btn-outline primary-cta" disabled>
        All Slots Filled Today
      </button>
    `;
  }

  // Secondary action: finish active wash OR let Up Next start early if machine is idle
  let secondaryBtnHtml = '';
  if (snap.activeBooking) {
    secondaryBtnHtml = `
      <button
        type="button"
        class="btn btn-emerald btn-sm"
        data-action="complete-active"
        data-booking-id="${escapeHtml(snap.activeBooking.id)}"
      >
        Finish Wash Early
      </button>
    `;
  } else if (snap.upNextBooking && snap.isToday && snap.withinHours) {
    secondaryBtnHtml = `
      <button
        type="button"
        class="btn btn-outline btn-sm"
        data-action="start-next"
        data-booking-id="${escapeHtml(snap.upNextBooking.id)}"
      >
        Start ${escapeHtml(snap.upNextBooking.name.split(' ')[0])}'s Wash Now
      </button>
    `;
  }

  card.innerHTML = `
    <div class="machine-head">
      <div class="machine-title-group">
        <h2>${escapeHtml(machine.name)}</h2>
        <div class="machine-subtitle">${escapeHtml(machine.subtitle)}</div>
      </div>
      ${statusPillHtml}
    </div>

    <div class="machine-body">
      <div class="mini-drum-wrap" aria-hidden="true">
        <svg class="mini-drum-ring" width="128" height="128" viewBox="0 0 128 128">
          <circle class="ring-track" cx="64" cy="64" r="57"></circle>
          <circle
            class="ring-progress"
            cx="64"
            cy="64"
            r="57"
            stroke-dasharray="${circumference.toFixed(2)}"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
          ></circle>
        </svg>
        <div class="mini-drum-core">
          <div class="mini-drum-water"></div>
          <div class="mini-drum-blades"></div>
          <span class="mini-drum-timer">${escapeHtml(drumCenterText)}</span>
        </div>
      </div>

      <div class="machine-status-stack">
        ${activeBoxHtml}
        ${nextBoxHtml}
      </div>
    </div>

    <div class="machine-actions">
      ${primaryCtaHtml}
      ${secondaryBtnHtml}
    </div>
  `;
}

function renderQueueChains() {
  const container = document.getElementById('queue-chains-grid');
  container.innerHTML = MACHINES.map((m) => {
    const snap = getMachineSnapshot(m.id);
    const nodes = [];

    if (snap.activeBooking) {
      nodes.push(`
        <div class="chain-node is-active">
          <div class="chain-node-head">
            <span class="chain-tag">ACTIVE</span>
            <button type="button" class="chain-remove-btn" data-action="cancel-booking" data-booking-id="${escapeHtml(snap.activeBooking.id)}" title="Remove ${escapeHtml(snap.activeBooking.name)}">&times;</button>
          </div>
          <strong>${escapeHtml(snap.activeBooking.name)}</strong>
          <span style="font-size:0.72rem;color:var(--text-secondary)">${formatHour(snap.activeBooking.hour)}</span>
        </div>
      `);
    }

    if (snap.upNextBooking) {
      nodes.push(`
        <div class="chain-node is-next">
          <div class="chain-node-head">
            <span class="chain-tag">UP NEXT</span>
            <button type="button" class="chain-remove-btn" data-action="cancel-booking" data-booking-id="${escapeHtml(snap.upNextBooking.id)}" title="Remove ${escapeHtml(snap.upNextBooking.name)}">&times;</button>
          </div>
          <strong>${escapeHtml(snap.upNextBooking.name)}</strong>
          <span style="font-size:0.72rem;color:var(--text-secondary)">${formatHour(snap.upNextBooking.hour)}</span>
        </div>
      `);
    }

    snap.followingBookings.forEach((fb, idx) => {
      nodes.push(`
        <div class="chain-node">
          <div class="chain-node-head">
            <span class="chain-tag">IN LINE #${idx + 3}</span>
            <button type="button" class="chain-remove-btn" data-action="cancel-booking" data-booking-id="${escapeHtml(fb.id)}" title="Remove ${escapeHtml(fb.name)}">&times;</button>
          </div>
          <strong>${escapeHtml(fb.name)}</strong>
          <span style="font-size:0.72rem;color:var(--text-secondary)">${formatHour(fb.hour)}</span>
        </div>
      `);
    });

    if (snap.nextOpenHour !== null) {
      nodes.push(`
        <button
          type="button"
          class="chain-node is-open"
          data-action="open-book"
          data-machine="${m.id}"
          data-hour="${snap.nextOpenHour}"
        >
          <span class="chain-tag">NEXT FREE</span>
          <strong>+ Book ${formatHour(snap.nextOpenHour)}</strong>
          <span style="font-size:0.72rem;color:var(--text-secondary)">Tap to book</span>
        </button>
      `);
    }

    return `
      <div class="queue-chain-card">
        <div class="queue-chain-title">${escapeHtml(m.name.toUpperCase())} ORDER</div>
        <div class="chain-nodes">
          ${nodes.join('<span class="chain-arrow">&rarr;</span>')}
        </div>
      </div>
    `;
  }).join('');
}

function renderTimelineBoard() {
  const board = document.getElementById('timeline-board');
  const dayKey = getActiveDayKey();
  const isToday = state.selectedDay === 'today';
  const nowMins = getActiveMinutes();
  const currentHour = Math.floor(nowMins / 60);

  const snap1 = getMachineSnapshot(1);
  const snap2 = getMachineSnapshot(2);
  const snaps = { 1: snap1, 2: snap2 };

  const headerHtml = `
    <div class="timeline-header-row">
      <div>TIME (7 AM – 10 PM)</div>
      <div>MACHINE 1 (LEFT)</div>
      <div>MACHINE 2 (RIGHT)</div>
    </div>
  `;

  const rowsHtml = [];
  for (let h = START_HOUR; h < END_HOUR; h++) {
    const isCurrentHour = isToday && h === currentHour;
    const isPastHour = isToday && h < currentHour;

    const cellsHtml = [1, 2]
      .map((mId) => {
        const snap = snaps[mId];
        const booking = snap.allBookings.find((b) => b.hour === h && b.status !== 'completed');
        const completedBooking = snap.allBookings.find((b) => b.hour === h && b.status === 'completed');

        if (booking) {
          const isActive = snap.activeBooking && snap.activeBooking.id === booking.id;
          const isUpNext = snap.upNextBooking && snap.upNextBooking.id === booking.id;
          const pillClass = isActive ? 'slot-active' : isUpNext ? 'slot-next' : 'slot-booked';
          const tagLabel = isActive ? 'ACTIVE' : isUpNext ? 'UP NEXT' : 'BOOKED';

          const doneBtn = isActive
            ? `<button type="button" class="btn btn-emerald btn-xs" data-action="complete-active" data-booking-id="${escapeHtml(booking.id)}">Done</button>`
            : '';

          return `
            <div class="slot-cell">
              <div class="slot-pill ${pillClass}">
                <div class="slot-info">
                  <span class="slot-title">${escapeHtml(booking.name)}</span>
                  <span class="slot-sub">${escapeHtml(booking.room)} • ${escapeHtml(booking.mode)}</span>
                </div>
                <div class="slot-btn-group">
                  <span class="slot-tag">${tagLabel}</span>
                  ${doneBtn}
                  <button type="button" class="btn btn-danger-ghost btn-xs" data-action="cancel-booking" data-booking-id="${escapeHtml(booking.id)}" title="Remove person">Remove</button>
                </div>
              </div>
            </div>
          `;
        }

        if (completedBooking) {
          return `
            <div class="slot-cell">
              <div class="slot-pill slot-passed">
                <div class="slot-info">
                  <span class="slot-title">${escapeHtml(completedBooking.name)} (Done)</span>
                  <span class="slot-sub">${escapeHtml(completedBooking.room)}</span>
                </div>
                <div class="slot-btn-group">
                  <span class="slot-tag">DONE</span>
                  <button type="button" class="btn btn-danger-ghost btn-xs" data-action="cancel-booking" data-booking-id="${escapeHtml(completedBooking.id)}" title="Remove entry">Remove</button>
                </div>
              </div>
            </div>
          `;
        }

        if (isPastHour) {
          return `
            <div class="slot-cell">
              <div class="slot-pill slot-passed">
                <div class="slot-info">
                  <span class="slot-title">Past Hour</span>
                  <span class="slot-sub">No booking</span>
                </div>
                <span class="slot-tag">PASSED</span>
              </div>
            </div>
          `;
        }

        // Available slot
        const nextTag = isCurrentHour ? 'OPEN NOW' : 'FREE';
        return `
          <div class="slot-cell">
            <button
              type="button"
              class="slot-pill slot-free"
              data-action="open-book"
              data-machine="${mId}"
              data-hour="${h}"
            >
              <div class="slot-info" style="text-align:left">
                <span class="slot-title">Free Slot</span>
                <span class="slot-sub">Click to book Machine ${mId}</span>
              </div>
              <span class="slot-tag">${nextTag}</span>
            </button>
          </div>
        `;
      })
      .join('');

    rowsHtml.push(`
      <div class="timeline-row ${isCurrentHour ? 'is-current-hour' : ''}">
        <div class="time-cell">
          <span>${formatHour(h)}</span>
          <span class="time-cell-sub">${isCurrentHour ? '● Now' : `to ${formatHour(h + 1)}`}</span>
        </div>
        ${cellsHtml}
      </div>
    `);
  }

  board.innerHTML = headerHtml + rowsHtml.join('');

  const timelineSubtitle = document.getElementById('timeline-subtitle');
  timelineSubtitle.textContent =
    state.selectedDay === 'tomorrow'
      ? `Tomorrow (${dayKey}) • 7:00 AM to 10:00 PM. Click a free slot to book, or Remove any entry.`
      : `Today (${dayKey}) • 7:00 AM to 10:00 PM. Click a free slot to book, or Remove any entry.`;
}

function renderActivityFeed() {
  const feed = document.getElementById('activity-feed');
  if (!state.activity.length) {
    feed.innerHTML = `<li class="activity-item"><span>No activity recorded yet.</span></li>`;
    return;
  }
  feed.innerHTML = state.activity
    .map(
      (item) => `
      <li class="activity-item">
        <span>${escapeHtml(item.text)}</span>
        <span class="activity-time">${escapeHtml(item.time)}</span>
      </li>
    `
    )
    .join('');
}

function renderAll() {
  renderHeaderAndProfile();
  renderMachineCard(MACHINES[0]);
  renderMachineCard(MACHINES[1]);
  renderQueueChains();
  renderTimelineBoard();
  renderActivityFeed();
  renderPortalPreviews();
}

// ----------------------------------------------------------------------------
// Booking Modal & Actions
// ----------------------------------------------------------------------------
function populateHourOptions(selectedHour) {
  bookHourSelect.innerHTML = '';
  for (let h = START_HOUR; h < END_HOUR; h++) {
    const opt = document.createElement('option');
    opt.value = String(h);
    opt.textContent = formatSlotRange(h);
    if (h === selectedHour) opt.selected = true;
    bookHourSelect.appendChild(opt);
  }
}

function updateModalContext() {
  const mId = Number(bookMachineSelect.value);
  const hour = Number(bookHourSelect.value);
  const snap = getMachineSnapshot(mId);

  const taken = snap.allBookings.find((b) => b.hour === hour && b.status !== 'completed');
  if (taken) {
    modalContextBanner.innerHTML = `<strong>Slot Occupied:</strong> ${escapeHtml(taken.name)} already has ${formatSlotRange(hour)} on Machine 0${mId}. Pick another open time below.`;
  } else if (snap.activeBooking && snap.upNextBooking) {
    modalContextBanner.innerHTML = `<strong>Active:</strong> ${escapeHtml(snap.activeBooking.name)} • <strong>Up Next:</strong> ${escapeHtml(snap.upNextBooking.name)}. You are reserving <strong>${formatSlotRange(hour)}</strong> on Machine 0${mId}.`;
  } else if (snap.activeBooking) {
    modalContextBanner.innerHTML = `<strong>${escapeHtml(snap.activeBooking.name)}</strong> is currently washing on Machine 0${mId}. You will be <strong>Up Next</strong> at ${formatSlotRange(hour)}!`;
  } else {
    modalContextBanner.innerHTML = `Machine 0${mId} is open for <strong>${formatSlotRange(hour)}</strong> (${state.selectedDay === 'tomorrow' ? 'Tomorrow' : 'Today'}).`;
  }
}

function openBookingModal(machineId = 1, hour = null) {
  const snap = getMachineSnapshot(machineId);
  const chosenHour = hour ?? snap.nextOpenHour ?? START_HOUR;

  bookMachineSelect.value = String(machineId);
  populateHourOptions(chosenHour);

  bookNameInput.value = state.profile.name || '';
  bookNameInput.placeholder = nextNamePlaceholder();
  bookRoomInput.value = state.profile.room || '';
  bookBlockSelect.value = state.profile.block || 'Boys Hostel A';
  modalValidationMsg.classList.add('is-hidden');
  modalValidationMsg.textContent = '';

  modalKicker.textContent =
    state.selectedDay === 'tomorrow' ? 'TOMORROW • 7 AM – 10 PM' : 'TODAY • 7 AM – 10 PM';
  modalTitle.textContent = `Book Machine ${machineId}`;
  updateModalContext();

  bookingModal.classList.remove('is-hidden');
  setTimeout(() => {
    if (!bookNameInput.value) bookNameInput.focus();
    else if (!bookRoomInput.value) bookRoomInput.focus();
  }, 40);
}

function closeBookingModal() {
  bookingModal.classList.add('is-hidden');
}

function handleBookingSubmit(e) {
  e.preventDefault();
  const machineId = Number(bookMachineSelect.value);
  const hour = Number(bookHourSelect.value);
  const name = bookNameInput.value.trim();
  const room = bookRoomInput.value.trim();
  const block = bookBlockSelect.value;
  const mode = bookModeSelect.value;
  const dayKey = getActiveDayKey();
  const isToday = state.selectedDay === 'today';
  const currentHour = Math.floor(getActiveMinutes() / 60);

  if (!name || !room) {
    modalValidationMsg.textContent = 'Please enter both your Student Name and USN / Room Number.';
    modalValidationMsg.classList.remove('is-hidden');
    return;
  }

  if (isToday && hour < currentHour) {
    modalValidationMsg.textContent = `${formatSlotRange(hour)} has already passed. Choose a current or upcoming slot.`;
    modalValidationMsg.classList.remove('is-hidden');
    return;
  }

  const conflict = state.bookings.find(
    (b) => b.day === dayKey && b.machineId === machineId && b.hour === hour && b.status !== 'completed'
  );
  if (conflict) {
    modalValidationMsg.textContent = `Machine 0${machineId} at ${formatSlotRange(hour)} is already booked by ${conflict.name}.`;
    modalValidationMsg.classList.remove('is-hidden');
    return;
  }

  // Save student profile for faster future bookings
  state.profile = { name, room, block };

  const snapBefore = getMachineSnapshot(machineId);
  const startImmediately =
    isToday && !snapBefore.activeBooking && isWithinOperatingHours(getActiveMinutes()) && hour === currentHour;

  state.bookings.push({
    id: `bk-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    day: dayKey,
    machineId,
    hour,
    name,
    room,
    block,
    mode,
    status: startImmediately ? 'active' : 'booked',
  });

  if (startImmediately) {
    pushActivity(`${name} started washing immediately on Machine 0${machineId} (${formatSlotRange(hour)}).`);
    showToast(`Wash started on Machine 0${machineId} for ${name}!`);
  } else {
    pushActivity(`${name} booked Machine 0${machineId} for ${formatSlotRange(hour)}.`);
    showToast(`Slot confirmed: Machine 0${machineId} • ${formatSlotRange(hour)}`);
  }

  playUiTone('book');
  saveState();
  closeBookingModal();
  renderAll();
}

function handleCompleteActive(bookingId) {
  const target = state.bookings.find((b) => b.id === bookingId);
  if (!target) return;
  target.status = 'completed';

  const snapAfter = getMachineSnapshot(target.machineId);
  const nextMsg = snapAfter.upNextBooking
    ? ` Up Next: ${snapAfter.upNextBooking.name} (${formatHour(snapAfter.upNextBooking.hour)})!`
    : ' Machine is now free!';

  pushActivity(`${target.name} completed wash on Machine 0${target.machineId}.${nextMsg}`);
  showToast(`Machine 0${target.machineId} wash complete.${nextMsg}`);
  playUiTone('chime');
  saveState();
  renderAll();
}

function handleStartNext(bookingId) {
  const target = state.bookings.find((b) => b.id === bookingId);
  if (!target) return;
  target.status = 'active';
  pushActivity(`${target.name} checked in early and started wash on Machine 0${target.machineId}.`);
  showToast(`${target.name} is now Active on Machine 0${target.machineId}!`);
  playUiTone('book');
  saveState();
  renderAll();
}

function handleCancelBooking(bookingId) {
  const idx = state.bookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) return;
  const removed = state.bookings[idx];
  state.bookings.splice(idx, 1);
  pushActivity(`Removed ${removed.name} from Machine ${removed.machineId} (${formatSlotRange(removed.hour)}).`);
  showToast(`Removed ${removed.name} from Machine ${removed.machineId}.`);
  saveState();
  renderAll();
}

function findBestNextAvailable() {
  const s1 = getMachineSnapshot(1);
  const s2 = getMachineSnapshot(2);
  if (s1.nextOpenHour === null && s2.nextOpenHour === null) {
    showToast('All slots are booked for the selected day.');
    return;
  }
  if (s1.nextOpenHour === null) {
    openBookingModal(2, s2.nextOpenHour);
    return;
  }
  if (s2.nextOpenHour === null) {
    openBookingModal(1, s1.nextOpenHour);
    return;
  }
  if (s1.nextOpenHour <= s2.nextOpenHour) {
    openBookingModal(1, s1.nextOpenHour);
  } else {
    openBookingModal(2, s2.nextOpenHour);
  }
}

// ----------------------------------------------------------------------------
// Event Listeners
// ----------------------------------------------------------------------------
portalDrumBtn.addEventListener('click', () => enterDashboard(true));
portalSkipBtn.addEventListener('click', () => enterDashboard(false));
portalCheckinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  enterDashboard(true);
});

replayEntranceBtn.addEventListener('click', reopenPortal);

toggleSoundBtn.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  saveState();
  renderHeaderAndProfile();
  if (state.soundEnabled) playUiTone('chime');
});

document.querySelectorAll('.seg-btn[data-day]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.selectedDay = btn.dataset.day;
    saveState();
    renderAll();
  });
});

simSlider.addEventListener('input', () => {
  state.clockMode = 'sim';
  state.simMinutes = Number(simSlider.value);
  saveState();
  renderAll();
});

useRealTimeBtn.addEventListener('click', () => {
  state.clockMode = 'real';
  saveState();
  renderAll();
  showToast(`Synced to real system time (${formatMinutesAsClock(getActiveMinutes())}).`);
});

editProfileBtn.addEventListener('click', reopenPortal);

document.getElementById('quick-book-any-btn').addEventListener('click', findBestNextAvailable);

document.getElementById('clear-all-btn').addEventListener('click', () => {
  const dayKey = getActiveDayKey();
  const beforeCount = state.bookings.length;
  state.bookings = state.bookings.filter((b) => b.day !== dayKey);
  if (state.bookings.length !== beforeCount) {
    pushActivity(`Cleared all slots for ${state.selectedDay === 'tomorrow' ? 'Tomorrow' : 'Today'}.`);
    saveState();
    renderAll();
    showToast(`Cleared all bookings for ${state.selectedDay === 'tomorrow' ? 'Tomorrow' : 'Today'}.`);
  } else {
    showToast('No bookings to clear for this day.');
  }
});

document.getElementById('reset-demo-btn').addEventListener('click', () => {
  const preservedProfile = state.profile;
  state = buildSeedData();
  state.profile = preservedProfile;
  saveState();
  renderAll();
  showToast('Sample bookings restored.');
});

// Delegated actions across machine cards, queue chains, and timeline board
document.getElementById('main-app').addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;
  const action = trigger.dataset.action;

  if (action === 'open-book') {
    const mId = Number(trigger.dataset.machine);
    const hour = Number(trigger.dataset.hour);
    openBookingModal(mId, hour);
  } else if (action === 'complete-active') {
    handleCompleteActive(trigger.dataset.bookingId);
  } else if (action === 'start-next') {
    handleStartNext(trigger.dataset.bookingId);
  } else if (action === 'cancel-booking') {
    handleCancelBooking(trigger.dataset.bookingId);
  }
});

// Modal listeners
document.getElementById('close-modal-btn').addEventListener('click', closeBookingModal);
document.getElementById('cancel-modal-btn').addEventListener('click', closeBookingModal);
bookingModal.addEventListener('click', (e) => {
  if (e.target === bookingModal) closeBookingModal();
});
bookMachineSelect.addEventListener('change', updateModalContext);
bookHourSelect.addEventListener('change', updateModalContext);
bookingForm.addEventListener('submit', handleBookingSubmit);

// Keyboard Escape closes modal
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !bookingModal.classList.contains('is-hidden')) {
    closeBookingModal();
  }
});

// Live tick every 30s when in real clock mode
setInterval(() => {
  if (state.clockMode === 'real') {
    renderAll();
  }
}, 30000);

// Initial render
renderPortalPreviews();
renderAll();
