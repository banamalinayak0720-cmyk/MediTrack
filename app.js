// MediTrack Core Logic (Mission 3 - Fixed Snooze & Delay Flow)
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const TEN_MINS_MS = 10 * 60 * 1000;

let state = JSON.parse(localStorage.getItem("meditrack_state")) || {
  nextMed: "BLUE",
  nextDueTime: Date.now(),
  lastMed: "RED",
  lastConfirmedTime: null,
  snoozed: false,
  snoozeUntil: null
};

const medCard = document.getElementById("medicine-card");
const medNameEl = document.getElementById("med-name");
const nextTimeEl = document.getElementById("next-time");
const statusBadge = document.getElementById("status-badge");
const awaitingBadge = document.getElementById("awaiting-badge");
const btnTaken = document.getElementById("btn-taken");
const btnSnooze = document.getElementById("btn-snooze");
const delayPrompt = document.getElementById("delay-prompt");
const delayButtons = document.querySelectorAll(".delay-btn");
const lastMedEl = document.getElementById("last-med");
const lastTimeEl = document.getElementById("last-time");
const btnNotify = document.getElementById("btn-notify");
const btnSwapMed = document.getElementById("btn-swap-med");
const btnReset = document.getElementById("btn-reset");

function saveState() {
  localStorage.setItem("meditrack_state", JSON.stringify(state));
}

function formatTime(timestamp) {
  if (!timestamp) return "Not yet recorded";
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function playAlarmSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueToValueAtTime(0.25, ctx.currentTime + idx * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.25 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.25);
      osc.stop(ctx.currentTime + idx * 0.25 + 0.5);
    });
  } catch (e) {
    console.log("Audio waiting for user interaction.");
  }
}

function sendDesktopNotification(title, body) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

function updateNotifyButtonLabel() {
  if (!("Notification" in window)) {
    btnNotify.textContent = "🔔 Alerts Unsupported";
    return;
  }
  if (Notification.permission === "granted") {
    btnNotify.textContent = "🔔 Alerts On";
  } else if (Notification.permission === "denied") {
    btnNotify.textContent = "🔕 Alerts Blocked";
  } else {
    btnNotify.textContent = "🔔 Enable Alerts";
  }
}

function updateUI() {
  const now = Date.now();

  if (state.nextMed === "BLUE") {
    medCard.classList.remove("red-theme");
    medCard.classList.add("blue-theme");
    medNameEl.textContent = "BLUE MEDICINE";
  } else {
    medCard.classList.remove("blue-theme");
    medCard.classList.add("red-theme");
    medNameEl.textContent = "RED MEDICINE";
  }

  nextTimeEl.textContent = formatTime(state.nextDueTime);
  lastMedEl.textContent = state.lastMed;
  lastTimeEl.textContent = formatTime(state.lastConfirmedTime);

  if (state.snoozed && state.snoozeUntil && now < state.snoozeUntil) {
    const minsLeft = Math.ceil((state.snoozeUntil - now) / 60000);
    statusBadge.textContent = `Snoozed (${minsLeft}m)`;
    awaitingBadge.textContent = "Snoozed 10m";
  } else if (state.snoozed) {
    statusBadge.textContent = "Snooze Over";
    awaitingBadge.textContent = "Confirm delay";
    delayPrompt.classList.remove("hidden");
  } else if (now >= state.nextDueTime) {
    statusBadge.textContent = "Due Now";
    awaitingBadge.textContent = "Awaiting confirmation";
    delayPrompt.classList.add("hidden");
  } else {
    statusBadge.textContent = "Scheduled";
    awaitingBadge.textContent = "Waiting for next dose";
    delayPrompt.classList.add("hidden");
  }

  updateNotifyButtonLabel();
}

function confirmMedicine(minutesAgo = 0) {
  const actualTakenTime = Date.now() - minutesAgo * 60 * 1000;

  state.lastMed = state.nextMed;
  state.lastConfirmedTime = actualTakenTime;
  state.nextMed = state.nextMed === "BLUE" ? "RED" : "BLUE";
  state.nextDueTime = actualTakenTime + TWO_HOURS_MS;
  state.snoozed = false;
  state.snoozeUntil = null;

  delayPrompt.classList.add("hidden");
  saveState();
  updateUI();
}

btnTaken.addEventListener("click", () => {
  // If he had snoozed, show the "How many minutes ago?" options so he can pick accurately
  if (state.snoozed) {
    delayPrompt.classList.remove("hidden");
    return;
  }
  confirmMedicine(0);
});

btnSnooze.addEventListener("click", () => {
  state.snoozed = true;
  state.snoozeUntil = Date.now() + TEN_MINS_MS;
  saveState();
  updateUI();
});

delayButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const minsAgo = parseInt(btn.getAttribute("data-mins"), 10);
    confirmMedicine(minsAgo);
  });
});

btnNotify.addEventListener("click", async () => {
  if (!("Notification" in window)) return;
  const permission = await Notification.requestPermission();
  updateNotifyButtonLabel();
  if (permission === "granted") {
    sendDesktopNotification("MediTrack Alerts Enabled", "You'll get notified when medicine is due.");
  }
});

btnSwapMed.addEventListener("click", () => {
  state.nextMed = state.nextMed === "BLUE" ? "RED" : "BLUE";
  saveState();
  updateUI();
});

btnReset.addEventListener("click", () => {
  state = {
    nextMed: "BLUE",
    nextDueTime: Date.now(),
    lastMed: "RED",
    lastConfirmedTime: null,
    snoozed: false,
    snoozeUntil: null
  };
  saveState();
  updateUI();
});

let alarmTriggeredForCurrentDue = false;

setInterval(() => {
  const now = Date.now();

  if (state.snoozed && state.snoozeUntil && now >= state.snoozeUntil) {
    playAlarmSound();
    sendDesktopNotification(
      `MediTrack: ${state.nextMed} MEDICINE (10m Snooze Over)`,
      "Did you take it? Tap to log how many minutes ago you took it."
    );
    alarmTriggeredForCurrentDue = true;
  } else if (!state.snoozed && now >= state.nextDueTime && !alarmTriggeredForCurrentDue) {
    playAlarmSound();
    sendDesktopNotification(
      `MediTrack: Time for ${state.nextMed} MEDICINE`,
      "Confirm when taken so the next 2-hour dose stays accurate."
    );
    alarmTriggeredForCurrentDue = true;
  }

  if (now < state.nextDueTime) {
    alarmTriggeredForCurrentDue = false;
  }

  updateUI();
}, 5000);

updateUI();