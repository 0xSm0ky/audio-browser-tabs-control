const masterVolume = document.getElementById('masterVolume');
const masterVolumeValue = document.getElementById('masterVolumeValue');
const tabsList = document.getElementById('tabsList');
const status = document.getElementById('status');

let allTabs = {};
let isUpdating = false;

// Load and display all tabs with audio
async function loadAllTabs() {
  if (isUpdating) return;
  isUpdating = true;

  try {
    const tabs = await chrome.tabs.query({});
    
    // Get all tabs' volume settings
    const allSettings = await chrome.storage.local.get(null);
    
    allTabs = {};
    let hasAudio = false;

    for (const tab of tabs) {
      if (!tab.url || tab.url.startsWith('chrome://')) continue;
      
      const volumeKey = `volume-${tab.id}`;
      const volume = allSettings[volumeKey] !== undefined ? allSettings[volumeKey] : 100;
      
      // Check if tab has audio by sending a message
      try {
        const response = await chrome.tabs.sendMessage(tab.id, {action: 'hasAudio'}, {frameId: 0});
        if (response && response.hasAudio) {
          allTabs[tab.id] = {
            id: tab.id,
            title: tab.title,
            url: tab.url,
            volume: volume
          };
          hasAudio = true;
        }
      } catch (err) {
        // Tab might not have audio or content script not loaded
      }
    }
    
    renderTabsList(hasAudio);
  } finally {
    isUpdating = false;
  }
}

function renderTabsList(hasAudio) {
  if (!hasAudio || Object.keys(allTabs).length === 0) {
    tabsList.innerHTML = '<div class="no-audio">No active audio found</div>';
    return;
  }

  let html = '';
  
  for (const [tabId, tab] of Object.entries(allTabs)) {
    const safeTitle = (tab.title || 'Unknown').substring(0, 40);
    const domain = getMainDomain(tab.url);
    
    html += `
      <div class="tab-item" data-tab-id="${tabId}">
        <div class="tab-title">${safeTitle}</div>
        <div class="tab-url">${domain}</div>
        <div class="tab-controls">
          <input type="range" class="tab-slider" data-tab-id="${tabId}" min="0" max="100" value="${tab.volume}">
          <span class="tab-volume">${tab.volume}%</span>
        </div>
      </div>
    `;
  }
  
  tabsList.innerHTML = html;
  
  // Add event listeners
  document.querySelectorAll('.tab-slider').forEach(slider => {
    slider.addEventListener('input', handleTabVolumeChange);
  });
}

function getMainDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return 'Unknown';
  }
}

async function handleTabVolumeChange(e) {
  const tabId = parseInt(e.target.dataset.tabId);
  const volume = parseInt(e.target.value);
  
  // Update display immediately
  e.target.parentElement.querySelector('.tab-volume').textContent = volume + '%';
  
  // Update local state
  if (allTabs[tabId]) {
    allTabs[tabId].volume = volume;
  }
  
  // Save to storage
  await chrome.storage.local.set({[`volume-${tabId}`]: volume});
  
  // Send to content script
  try {
    await chrome.tabs.sendMessage(tabId, {
      action: 'setVolume',
      volume: volume / 100
    });
  } catch (err) {
    console.log('Could not send message to tab:', tabId, err);
  }
}

// Master volume control
masterVolume.addEventListener('input', async (e) => {
  const volume = parseInt(e.target.value);
  masterVolumeValue.textContent = volume + '%';
  
  // Apply to all tabs with audio
  for (const [tabId, tab] of Object.entries(allTabs)) {
    await chrome.storage.local.set({[`volume-${tabId}`]: volume});
    
    try {
      await chrome.tabs.sendMessage(tabId, {
        action: 'setVolume',
        volume: volume / 100
      });
    } catch (err) {
      console.log('Could not send message to tab:', tabId);
    }
  }
  
  // Reload display
  await loadAllTabs();
});

// Load tabs on popup open
loadAllTabs();

// Reload tabs every 3 seconds to detect new audio
setInterval(loadAllTabs, 3000);
