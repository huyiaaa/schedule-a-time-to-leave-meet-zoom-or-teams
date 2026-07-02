let selectedPlatform = 'auto';
let countdownInterval = null;

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  startCountdownTick();

  // Gắn event listener thay cho inline onclick (bị CSP của Manifest V3 chặn)
  document.querySelectorAll('.platform-btn').forEach(btn => {
    btn.addEventListener('click', () => selectPlatform(btn));
  });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => applyPreset(btn));
  });

  document.getElementById('btnMain').addEventListener('click', toggleTimer);
});

// --- Platform selection ---
function selectPlatform(el) {
  document.querySelectorAll('.platform-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
  selectedPlatform = el.dataset.platform;
}

// --- Preset buttons ---
function applyPreset(el) {
  document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');

  const mins = parseInt(el.dataset.min);
  const target = new Date(Date.now() + mins * 60 * 1000);
  document.getElementById('inputHour').value = String(target.getHours()).padStart(2, '0');
  document.getElementById('inputMin').value = String(target.getMinutes()).padStart(2, '0');
}

// --- Start / Cancel ---
function toggleTimer() {
  chrome.storage.local.get('timerActive', (data) => {
    if (data.timerActive) {
      cancelTimer();
    } else {
      startTimer();
    }
  });
}

function startTimer() {
  const hourVal = document.getElementById('inputHour').value;
  const minVal = document.getElementById('inputMin').value;

  if (hourVal === '' || minVal === '') {
    addLog('error', 'Vui lòng nhập giờ và phút hợp lệ.');
    return;
  }

  const hour = parseInt(hourVal);
  const min = parseInt(minVal);

  if (isNaN(hour) || isNaN(min) || hour < 0 || hour > 23 || min < 0 || min > 59) {
    addLog('error', 'Thời gian không hợp lệ.');
    return;
  }

  const now = new Date();
  const target = new Date();
  target.setHours(hour, min, 0, 0);

  if (target <= now) {
    target.setDate(target.getDate() + 1); // next day
  }

  const delayMs = target.getTime() - now.getTime();
  const targetTimestamp = target.getTime();
  const targetStr = `${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}`;

  // Save state
  chrome.storage.local.set({
    timerActive: true,
    targetTimestamp,
    targetStr,
    platform: selectedPlatform
  });

  // Schedule alarm
  chrome.runtime.sendMessage({
    action: 'scheduleAlarm',
    delayMs,
    targetTimestamp,
    platform: selectedPlatform
  });

  addLog('info', `Đã đặt lịch rời lúc ${targetStr}`);
  updateUI(true, targetStr, targetTimestamp);
}

function cancelTimer() {
  chrome.runtime.sendMessage({ action: 'cancelAlarm' });
  chrome.storage.local.set({ timerActive: false });
  addLog('info', 'Đã hủy hẹn giờ.');
  updateUI(false);
}

// --- UI Update ---
function updateUI(active, targetStr = '', targetTimestamp = 0) {
  const dot = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  const btn = document.getElementById('btnMain');

  if (active) {
    dot.className = 'status-dot active';
    text.innerHTML = `Sẽ rời lúc <strong>${targetStr}</strong>`;
    btn.textContent = '⛔ Hủy hẹn giờ';
    btn.className = 'btn-start cancel';
  } else {
    dot.className = 'status-dot';
    text.textContent = 'Chưa đặt lịch';
    btn.textContent = '🚀 Bắt đầu hẹn giờ';
    btn.className = 'btn-start';
    document.getElementById('countdown').textContent = '';
    if (countdownInterval) clearInterval(countdownInterval);
  }
}

function startCountdownTick() {
  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(() => {
    chrome.storage.local.get(['timerActive', 'targetTimestamp'], (data) => {
      if (data.timerActive && data.targetTimestamp) {
        const diff = data.targetTimestamp - Date.now();
        if (diff <= 0) {
          document.getElementById('countdown').textContent = '';
        } else {
          const totalSec = Math.floor(diff / 1000);
          const h = Math.floor(totalSec / 3600);
          const m = Math.floor((totalSec % 3600) / 60);
          const s = totalSec % 60;
          const display = h > 0
            ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
            : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
          document.getElementById('countdown').textContent = display;
        }
      }
    });
  }, 1000);
}

// --- Load saved state ---
function loadState() {
  chrome.storage.local.get(['timerActive', 'targetStr', 'targetTimestamp', 'platform', 'logs'], (data) => {
    if (data.timerActive && data.targetTimestamp > Date.now()) {
      updateUI(true, data.targetStr, data.targetTimestamp);
    }
    if (data.platform) {
      selectedPlatform = data.platform;
      document.querySelectorAll('.platform-btn').forEach(b => {
        b.classList.toggle('selected', b.dataset.platform === data.platform);
      });
    }
    if (data.logs && data.logs.length > 0) {
      renderLogs(data.logs);
    }
  });

  // Listen for log updates from background
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'logUpdate') {
      loadLogs();
    }
    if (msg.action === 'timerFired') {
      updateUI(false);
      addLog('success', `Đã rời cuộc họp lúc ${msg.time}`);
    }
  });
}

// --- Log helpers ---
function addLog(type, msg) {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
  const entry = { type, msg, time: timeStr };

  chrome.storage.local.get('logs', (data) => {
    const logs = data.logs || [];
    logs.unshift(entry);
    if (logs.length > 20) logs.pop();
    chrome.storage.local.set({ logs });
    renderLogs(logs);
  });
}

function loadLogs() {
  chrome.storage.local.get('logs', (data) => {
    if (data.logs) renderLogs(data.logs);
  });
}

function renderLogs(logs) {
  const area = document.getElementById('logArea');
  const empty = document.getElementById('logEmpty');
  if (!logs || logs.length === 0) {
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  area.innerHTML = logs.map(l => `
    <div class="log-entry ${l.type}">
      <span class="time">${l.time}</span>
      <span class="msg">${l.msg}</span>
    </div>
  `).join('');
}
