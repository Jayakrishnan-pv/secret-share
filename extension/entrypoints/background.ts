import { defineBackground } from "wxt/utils/define-background";
export default defineBackground(() => {
  void chrome.storage.local
    .setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })
    .catch(() => {});
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: "share-text",
        title: "Share selected text",
        contexts: ["selection"],
      });
      chrome.contextMenus.create({
        id: "share-link",
        title: "Share link",
        contexts: ["link"],
      });
      chrome.contextMenus.create({
        id: "share-image",
        title: "Share image",
        contexts: ["image"],
      });
    });
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (tab?.windowId === undefined) return;
    const kind =
      info.menuItemId === "share-text"
        ? "text"
        : info.menuItemId === "share-link"
          ? "link"
          : info.menuItemId === "share-image"
            ? "image"
            : null;
    if (!kind) return;
    const value =
      kind === "text"
        ? info.selectionText
        : kind === "link"
          ? info.linkUrl
          : info.srcUrl;
    if (!value || value.length > 100000) return;
    // Opening must happen directly in the context-menu user gesture.
    void chrome.storage.session.set({
      ["pending:" + tab.windowId]: { kind, value },
    });
    void chrome.sidePanel.open({ windowId: tab.windowId });
  });
});
