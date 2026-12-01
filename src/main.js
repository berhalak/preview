const { app, BrowserWindow, ipcMain, Menu, dialog, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { startWatcher } = require('./previewServer');

let mainWindow;
// Resolves once the window is on screen; Wayland ignores size changes made before that.
let windowShown;
let watcher;
let tempDir;
let currentMenuTemplate = [];
const cwd = process.env.PREVIEW_CWD || process.cwd();
let filePath;
let fileName;
let fileExt;
let fileNameWithoutExt;

// The file named on the command line. Run from source (`electron src/main.js <file>`)
// it comes after the main script, in the packaged binary (`app <file>`) right after the binary.
function fileFromArgs() {
  const args = process.argv.slice(app.isPackaged ? 1 : 2).filter(arg => !arg.startsWith('-'));
  return args[0] ? path.resolve(cwd, args[0]) : process.env.PREVIEW_FILE;
}

async function fileFromDialog() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Pages and scripts', extensions: ['html', 'js', 'ts', 'jsx', 'tsx'] }],
  });
  return canceled ? undefined : filePaths[0];
}
// Create unique temp directory for this instance
const sessionId = Date.now() + '-' + Math.random().toString(36).substr(2, 9);
tempDir = path.join(os.tmpdir(), 'preview-electron', sessionId);

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    title: `${fileNameWithoutExt}`,
    show: false,
    webPreferences: {
      nodeIntegration: true, // 👈 pełny dostęp do Node.js
      contextIsolation: false,
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [`--app-file=${filePath}`],
    },
  });

  windowShown = new Promise(resolve => mainWindow.once('show', () => setTimeout(resolve, 100)));
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Load the appropriate file
  loadFile();

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (watcher) {
      watcher.close();
    }
  });
}

function loadFile() {
  if (fileExt === '.html') {
    // Load HTML directly
    mainWindow.loadFile(filePath);
  } else if (fileExt === '.js' || fileExt === '.ts' || fileExt === '.jsx' || fileExt === '.tsx') {
    // Load wrapper HTML with the script
    const wrapperPath = path.join(__dirname, 'renderer.html');
    mainWindow.loadFile(wrapperPath);
  } else {
    console.error(`Unsupported file type: ${fileExt}`);
    app.quit();
  }
}

function reloadWindow() {
  if (mainWindow) {
    mainWindow.reload();
  }
}

app.whenReady().then(async () => {
  filePath = fileFromArgs() || await fileFromDialog();
  if (!filePath) {
    app.quit();
    return;
  }
  fileName = path.basename(filePath);
  fileExt = path.extname(filePath).toLowerCase();
  fileNameWithoutExt = path.basename(filePath, fileExt);

  createWindow();

  // Start file watcher
  watcher = startWatcher(filePath, cwd, tempDir, reloadWindow);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (watcher) {
    watcher.close();
  }
  // Clean up temp files
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  app.quit();
});

// IPC handler for getting file info
ipcMain.handle('get-file-info', () => {
  return {
    filePath,
    fileName,
    fileExt,
    cwd,
    tempDir
  };
});

// Sets the page area of the window, limited to the work area of the screen the window is on.
ipcMain.handle('set-content-size', async (event, { width, height }) => {
  await windowShown;
  if (!mainWindow) return;
  const area = screen.getDisplayMatching(mainWindow.getBounds()).workArea;
  const [outerWidth, outerHeight] = mainWindow.getSize();
  const [innerWidth, innerHeight] = mainWindow.getContentSize();
  mainWindow.setContentSize(
    Math.round(Math.min(width, area.width - (outerWidth - innerWidth))),
    Math.round(Math.min(height, area.height - (outerHeight - innerHeight))),
  );
});

// Moves the window to x, y when that point is on some screen, otherwise centers it.
ipcMain.handle('place-window', async (event, { x, y }) => {
  await windowShown;
  if (!mainWindow) return;
  const onScreen = Number.isFinite(x) && Number.isFinite(y) && screen.getAllDisplays().some(({ workArea: a }) =>
    x >= a.x && y >= a.y && x < a.x + a.width && y < a.y + a.height);
  if (onScreen) {
    mainWindow.setPosition(x, y);
  } else {
    mainWindow.center();
  }
});

// IPC handler for setting custom menu
ipcMain.handle('set-menu', (event, menuTemplate) => {
  try {
    // Process the template and create click handlers
    const processedTemplate = processMenuTemplate(menuTemplate);
    const menu = Menu.buildFromTemplate(processedTemplate);
    if (mainWindow) {
      mainWindow.setMenu(menu);
      currentMenuTemplate = menuTemplate; // Store the template
    }
    return { success: true };
  } catch (error) {
    console.error('Error setting menu:', error);
    return { success: false, error: error.message };
  }
});

// Helper function to process menu template and setup IPC handlers
function processMenuTemplate(template) {
  return template.map(item => {
    const processed = { ...item };
    
    if (item.id) {
      // If item has an ID, create a click handler that sends IPC message
      processed.click = () => {
        if (mainWindow) {
          mainWindow.webContents.send(`menu-action-${item.id}`);
        }
      };
    }
    
    if (item.submenu) {
      processed.submenu = processMenuTemplate(item.submenu);
    }
    
    return processed;
  });
}

// IPC handler for adding menu items
ipcMain.handle('add-menu-item', (event, { label, submenu }) => {
  try {
    // Use stored template instead of getMenu()
    const template = [...currentMenuTemplate];
    template.push({ label, submenu });
    
    const processedTemplate = processMenuTemplate(template);
    const menu = Menu.buildFromTemplate(processedTemplate);
    if (mainWindow) {
      mainWindow.setMenu(menu);
      currentMenuTemplate = template; // Update stored template
    }
    return { success: true };
  } catch (error) {
    console.error('Error adding menu item:', error);
    return { success: false, error: error.message };
  }
});
