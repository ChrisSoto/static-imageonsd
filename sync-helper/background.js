// Browser scraping has been retired in favor of manual spreadsheet imports.
const stop = async () => { await chrome.alarms.clearAll(); await chrome.storage.local.set({running:false,lastError:'Browser sync is disabled. Use the website footer Sync link.'}); await chrome.action.setBadgeText({text:''}); };
chrome.runtime.onInstalled.addListener(stop);
chrome.runtime.onStartup.addListener(stop);
chrome.alarms.onAlarm.addListener(stop);
chrome.action.onClicked.addListener(stop);
chrome.runtime.onMessage.addListener((message,sender,respond)=>{stop().then(()=>respond({ok:false}));return true;});
stop();
