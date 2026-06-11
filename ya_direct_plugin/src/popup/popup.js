const statusElement = document.getElementById("status");
const openButton = document.getElementById("open-panel");

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  return tab;
}

function isDirectPage(url) {
  return /^https:\/\/direct\.yandex\.(ru|com)\//.test(url ?? "");
}

async function openAnalyzer() {
  const tab = await getActiveTab();

  if (!tab?.id || !isDirectPage(tab.url)) {
    statusElement.textContent = "Откройте страницу direct.yandex.ru.";
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "YDA_OPEN_PANEL" });
    statusElement.textContent = "Панель открыта на странице.";
  } catch (error) {
    statusElement.textContent =
      "Обновите страницу Директа и нажмите кнопку еще раз.";
  }
}

openButton.addEventListener("click", openAnalyzer);
