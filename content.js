// Content script - runs on meeting pages
// Listens for leave commands from background

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'leaveMeeting') {
    const result = tryLeaveMeeting();
    sendResponse(result);
  }
  return true;
});

function tryLeaveMeeting() {
  const url = window.location.href;

  if (url.includes('meet.google.com')) {
    return leaveMeet();
  } else if (url.includes('zoom.us')) {
    return leaveZoom();
  } else if (url.includes('teams.microsoft.com')) {
    return leaveTeams();
  }
  return { success: false, reason: 'Unknown platform' };
}

function leaveMeet() {
  const selectors = [
    '[data-tooltip="Leave call"]',
    '[aria-label="Leave call"]',
    '[data-tooltip*="Leave"]',
    '[aria-label*="Leave"]',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      el.click();
      setTimeout(() => {
        for (const s of selectors) {
          const confirm = document.querySelector(s);
          if (confirm) { confirm.click(); break; }
        }
      }, 700);
      return { success: true };
    }
  }
  return { success: false, reason: 'Button not found' };
}

function leaveZoom() {
  const el = document.querySelector('.footer-button__leave-btn, [class*="leave"]');
  if (el) {
    el.click();
    return { success: true };
  }
  return { success: false };
}

function leaveTeams() {
  const el = document.querySelector('[data-tid="hangup-button"], [aria-label*="Leave"]');
  if (el) {
    el.click();
    return { success: true };
  }
  return { success: false };
}
