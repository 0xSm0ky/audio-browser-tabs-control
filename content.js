// Content script - runs on all web pages
let currentVolume = 1;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    const audioElements = document.querySelectorAll('audio, video');
    
    if (request.action === 'hasAudio') {
      const hasAudio = audioElements.length > 0;
      sendResponse({
        hasAudio: hasAudio,
        count: audioElements.length
      });
      return true;
    }
    
    if (request.action === 'setVolume') {
      currentVolume = request.volume;
      audioElements.forEach(el => {
        el.volume = currentVolume;
      });
      sendResponse({success: true, elementsAffected: audioElements.length});
      return true;
    }
    
    if (request.action === 'reset') {
      currentVolume = 1;
      audioElements.forEach(el => {
        el.volume = 1;
      });
      sendResponse({success: true, elementsAffected: audioElements.length});
      return true;
    }
  } catch (error) {
    console.error('Error in content script:', error);
    sendResponse({success: false, error: error.message});
  }
  
  return true;
});

// Also handle dynamically added audio/video elements
const observer = new MutationObserver((mutations) => {
  // Re-apply current volume to any new audio/video elements
  const audioElements = document.querySelectorAll('audio, video');
  audioElements.forEach(el => {
    if (el.volume !== currentVolume) {
      el.volume = currentVolume;
    }
  });
});

try {
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
} catch (error) {
  console.error('Error setting up observer:', error);
}

// Initial check for audio elements
window.addEventListener('load', () => {
  const audioElements = document.querySelectorAll('audio, video');
  if (audioElements.length > 0) {
    audioElements.forEach(el => {
      el.volume = currentVolume;
    });
  }
});
