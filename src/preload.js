const { ipcRenderer } = require('electron');
const path = require('path');

const filePath = process.argv.find(arg => arg.startsWith('--app-file=')).slice('--app-file='.length);

// Size and position of the window for one opened file, kept in localStorage under the file's path.
class WindowPlace {
  constructor(file) {
    this.key = `app:window:${file}`;
  }

  remembered() {
    const saved = localStorage.getItem(this.key);
    return saved ? JSON.parse(saved) : undefined;
  }

  remember() {
    localStorage.setItem(this.key, JSON.stringify({
      x: window.screenX,
      y: window.screenY,
      width: window.innerWidth,
      height: window.innerHeight,
    }));
  }

  async restore(saved) {
    await DesktopAPI.setSize(saved.width, saved.height);
    await ipcRenderer.invoke('place-window', { x: saved.x, y: saved.y });
  }

  async fit() {
    await DesktopAPI.fitToContent();
    await ipcRenderer.invoke('place-window', {});
  }
}

window.DesktopAPI = {
  /**
   * Set a custom menu for the window
   * @param {Array} menuTemplate - Electron menu template; items with an `id` fire onMenuAction(id)
   */
  setMenu: (menuTemplate) => ipcRenderer.invoke('set-menu', menuTemplate),

  /**
   * Add a menu to the window menu bar
   * @param {string} label - Menu label
   * @param {Array} submenu - Array of submenu items
   */
  addMenuItem: (label, submenu) => ipcRenderer.invoke('add-menu-item', { label, submenu }),

  /**
   * Register a menu action handler
   * @param {string} id - Menu item id
   * @param {Function} handler - Called when the item is clicked
   */
  onMenuAction: (id, handler) => ipcRenderer.on(`menu-action-${id}`, handler),

  /**
   * Resize the window so the page area is width x height, limited to the screen
   */
  setSize: (width, height) => ipcRenderer.invoke('set-content-size', { width, height }),

  /**
   * Grow the window to show the whole page, limited to the screen
   */
  fitToContent: () => DesktopAPI.setSize(
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ),
};

const place = new WindowPlace(filePath);
const saved = place.remembered();
window.addEventListener('beforeunload', () => place.remember());

if (saved) {
  place.restore(saved);
} else {
  // Scripts build the page after the wrapper loads them, so they are measured once their script has run.
  const contentReady = path.extname(filePath).toLowerCase() === '.html' ? 'load' : 'app:script-loaded';
  window.addEventListener(contentReady, () => requestAnimationFrame(() => place.fit()), { once: true });
}
