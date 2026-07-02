// Background Service Worker - Auto Leave Meeting

const ALARM_NAME = 'autoLeaveMeeting';

// --- Message handler from popup ---
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'scheduleAlarm') {
    scheduleAlarm(msg.delayMs, msg.targetTimestamp, msg.platform);
    sendResponse({ ok: true });
  }
  if (msg.action === 'cancelAlarm') {
    cancelAlarm();
    sendResponse({ ok: true });
  }
  return true;
});

function scheduleAlarm(delayMs, targetTimestamp, platform) {
  chrome.alarms.clear(ALARM_NAME, () => {
    chrome.alarms.create(ALARM_NAME, { when: Date.now() + delayMs });
    chrome.storage.local.set({ targetTimestamp, platform });
    console.log(`[AutoLeave] Alarm set for ${new Date(targetTimestamp).toLocaleTimeString()}`);
  });
}

function cancelAlarm() {
  chrome.alarms.clear(ALARM_NAME);
  chrome.storage.local.set({ timerActive: false });
  console.log('[AutoLeave] Alarm cancelled.');
}

// --- Alarm fires ---
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  chrome.storage.local.get(['platform', 'timerActive'], async (data) => {
    if (!data.timerActive) return;

    chrome.storage.local.set({ timerActive: false });

    const platform = data.platform || 'auto';
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

    // Send notification
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'Auto Leave Meeting',
      message: `Đang rời cuộc họp lúc ${timeStr}...`,
      priority: 2
    });

    // Find meeting tabs and leave
    const result = await leaveMeetingOnAllTabs(platform);

    // Log result
    const logEntry = {
      type: result.success ? 'success' : 'error',
      msg: result.message,
      time: timeStr
    };

    chrome.storage.local.get('logs', (d) => {
      const logs = d.logs || [];
      logs.unshift(logEntry);
      if (logs.length > 20) logs.pop();
      chrome.storage.local.set({ logs });
    });

    // Notify popup
    chrome.runtime.sendMessage({ action: 'timerFired', time: timeStr }).catch(() => {});
    chrome.runtime.sendMessage({ action: 'logUpdate' }).catch(() => {});
  });
});

// --- Find meeting tabs & execute leave ---
async function leaveMeetingOnAllTabs(platform) {
  return new Promise((resolve) => {
    const urlPatterns = getMeetingPatterns(platform);

    chrome.tabs.query({}, (tabs) => {
      const meetingTabs = tabs.filter(tab => {
        if (!tab.url) return false;
        return urlPatterns.some(p => tab.url.includes(p));
      });

      if (meetingTabs.length === 0) {
        resolve({ success: false, message: 'Không tìm thấy tab cuộc họp nào đang mở.' });
        return;
      }

      let count = 0;
      meetingTabs.forEach(tab => {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: leaveMeetingScript
        }, (results) => {
          count++;
          if (count === meetingTabs.length) {
            resolve({ success: true, message: `Đã rời ${meetingTabs.length} cuộc họp thành công.` });
          }
        });
      });
    });
  });
}

function getMeetingPatterns(platform) {
  if (platform === 'meet') return ['meet.google.com'];
  if (platform === 'zoom') return ['zoom.us/wc/', 'zoom.us/j/'];
  if (platform === 'teams') return ['teams.microsoft.com'];
  // auto: all
  return ['meet.google.com', 'zoom.us/wc/', 'zoom.us/j/', 'teams.microsoft.com'];
}

// --- This runs inside the meeting tab ---
function leaveMeetingScript() {
  const url = window.location.href;

  // ---- Google Meet ----
  if (url.includes('meet.google.com')) {
    // Try multiple selectors for Leave button
    const selectors = [
      '[data-tooltip="Leave call"]',
      '[aria-label="Leave call"]',
      '[data-tooltip*="leave"]',
      '[aria-label*="leave"]',
      '[data-tooltip*="Leave"]',
      '[aria-label*="Leave"]',
    ];

    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (btn) {
        btn.click();
        // Sometimes there's a confirm dialog
        setTimeout(() => {
          const confirmBtns = [
            '[data-tooltip="Leave call"]',
            '[aria-label="Leave call"]',
            'button[jsname="CQylAd"]',
          ];
          for (const cs of confirmBtns) {
            const c = document.querySelector(cs);
            if (c) { c.click(); break; }
          }
        }, 800);
        return { left: true, platform: 'Google Meet' };
      }
    }

    // Fallback: find by icon/title content
    const allBtns = document.querySelectorAll('button');
    for (const b of allBtns) {
      const label = (b.getAttribute('aria-label') || b.getAttribute('data-tooltip') || '').toLowerCase();
      if (label.includes('leave') || label.includes('rời')) {
        b.click();
        return { left: true, platform: 'Google Meet (fallback)' };
      }
    }
    return { left: false, platform: 'Google Meet', reason: 'Leave button not found' };
  }

  // ---- Zoom ----
  if (url.includes('zoom.us')) {
    const selectors = [
      '.footer-button__leave-btn',
      '[class*="leave"]',
      '[aria-label*="Leave"]',
      '[aria-label*="leave"]',
    ];

    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (btn) {
        btn.click();
        setTimeout(() => {
          const leaveAll = document.querySelector('[class*="leave-meeting-options"]');
          const leaveBtn = document.querySelector('[class*="zm-btn--danger"]');
          if (leaveBtn) leaveBtn.click();
        }, 600);
        return { left: true, platform: 'Zoom' };
      }
    }
    return { left: false, platform: 'Zoom', reason: 'Leave button not found' };
  }

  // ---- Microsoft Teams ----
  if (url.includes('teams.microsoft.com')) {
    const selectors = [
      '[data-tid="hangup-button"]',
      '[id="hangup-button"]',
      '[aria-label*="Leave"]',
      '[aria-label*="Hang up"]',
    ];

    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (btn) {
        btn.click();
        return { left: true, platform: 'Teams' };
      }
    }
    return { left: false, platform: 'Teams', reason: 'Leave button not found' };
  }

  return { left: false, reason: 'Unknown platform' };
}

// On install
chrome.runtime.onInstalled.addListener(() => {
  console.log('[AutoLeave] Extension installed / updated.');
});
