(async () => {
  const appUrl = chrome.runtime.getURL("src/content/content-app.js");
  await import(appUrl);
})();
