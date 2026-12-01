# App (coded mostly by AI)

A powerful CLI tool that instantly opens and previews `.html`, `.js`, and `.ts` files in an Electron window with automatic hot-reloading.

## ✨ Features

- 🚀 **Instant Preview** - Open any HTML, JavaScript, or TypeScript file in seconds
- 🔄 **Auto-Reload** - Automatically reloads when files change
- 📦 **TypeScript Support** - Automatic transpilation using esbuild
- 🔥 **Hot Module Reloading** - Fast feedback loop for rapid development
- 🎯 **Simple CLI** - Just one command to preview any file
- ✨ **Reload Toast** - Visual feedback when files reload
- 🎛️ **Menu API** - Customize application menus from your scripts

## 📦 Installation

### Local Installation
```bash
npm install
```

### Global Installation (Recommended)
```bash
npm install -g .
```

After global installation, the `app` command will be available system-wide.

## 🖥️ Install on Ubuntu

Requires Node 24 (`nvm use`).

```bash
npm install
npm run deploy
```

This builds the app and installs it for the current user: the program in
`~/.local/share/berhalak-app`, the `app` command in `~/.local/bin`, an "App" entry
in the application menu, and "Open with App" for `.html`, `.js`, `.ts`, `.jsx`
and `.tsx` files. Started from the menu without a file, it asks for one.

## 📜 Scripts

- `npm run dev` runs from source on `examples/demo.ts`
- `npm run build` packages the app into `dist/linux-unpacked`
- `npm start` runs the packaged app
- `npm run clean` removes `dist`
- `npm run deploy` cleans, builds and installs locally

## 🚀 Usage

### Basic Usage
```bash
app <path-to-file>
```

### Examples
```bash
# Preview an HTML file
app index.html

# Preview a JavaScript file
app app.js

# Preview a TypeScript file (auto-transpiles)
app demo.ts
```

## 🎯 How It Works

### HTML Files
- Loads directly using Electron's `loadFile()`
- Watches for changes and reloads automatically

### JavaScript Files
- Wraps in a minimal HTML template
- Loads the script and executes it
- Watches for changes and reloads

### TypeScript Files
- Transpiles to JavaScript using **esbuild**
- Outputs to system temp directory (`os.tmpdir()/preview-electron/`)
- Watches source files and rebuilds on changes
- Auto-reloads after successful transpilation

## 📁 Project Structure

```
app/
├── bin/
│   └── app.js             # CLI entry point with shebang
├── src/
│   ├── main.js            # Electron main process
│   ├── previewServer.js   # File watcher & esbuild transpiler
│   └── renderer.html      # HTML wrapper template for JS/TS
├── package.json
├── tsconfig.json
└── README.md
```

## 🛠️ Technical Details

### Dependencies
- **electron** - Cross-platform desktop app framework
- **esbuild** - Fast TypeScript/JavaScript bundler
- **chokidar** - Efficient file watcher

### Window Configuration
- Default size: 800×600 pixels
- Resizable window
- DevTools open by default
- Node.js integration enabled (`nodeIntegration: true`)
- Context isolation disabled for direct Node.js access

### File Watching
The tool watches for changes in:
- The main file being previewed
- CSS files in the same directory
- Related TypeScript/JavaScript files

### Temporary Files
- Compiled TypeScript outputs are saved to system temp directory
- Location: `os.tmpdir()/preview-electron/<filename>/`
- Automatically cleaned up when the app closes

## 🎨 Example Files

### Example TypeScript (`demo.ts`)
```typescript
document.body.innerHTML = `
  <div style="padding: 40px; text-align: center;">
    <h1>Hello from TypeScript! 🎉</h1>
    <p>Edit this file and watch it reload automatically.</p>
    <p>Current time: ${new Date().toLocaleTimeString()}</p>
  </div>
`;

setInterval(() => {
  const timeEl = document.querySelector('p:last-child');
  if (timeEl) {
    timeEl.textContent = `Current time: ${new Date().toLocaleTimeString()}`;
  }
}, 1000);
```

### Example JavaScript (`demo.js`)
```javascript
document.body.innerHTML = `
  <div style="padding: 40px; text-align: center;">
    <h1>Hello from JavaScript! 🚀</h1>
    <p>Changes auto-reload instantly.</p>
  </div>
`;
```

### Example HTML (`demo.html`)
```html
<!DOCTYPE html>
<html>
<head>
  <title>Preview Demo</title>
  <style>
    body { padding: 40px; font-family: sans-serif; }
  </style>
</head>
<body>
  <h1>Hello from HTML! 🌟</h1>
  <p>Edit and save to see changes instantly.</p>
</body>
</html>
```

## 🎛️ Desktop API

Every opened file (HTML, JavaScript or TypeScript) gets a global `DesktopAPI` object to interact with its window.

### Window Size

Each file remembers its window size and position (in `localStorage`, under the file's path).
The first time a file is opened, the window grows to show the whole page, up to the screen size.

```typescript
DesktopAPI.setSize(1024, 768);   // page area of the window
DesktopAPI.fitToContent();       // grow to show the whole page
```

### Menu Customization

```typescript
// Set a complete custom menu
DesktopAPI.setMenu([
  {
    label: 'File',
    submenu: [
      { label: 'Action 1', id: 'action1', accelerator: 'CmdOrCtrl+1' },
      { label: 'Action 2', id: 'action2', accelerator: 'CmdOrCtrl+2' },
      { type: 'separator' },
      { label: 'Quit', role: 'quit' }
    ]
  },
  {
    label: 'View',
    submenu: [
      { label: 'Reload', role: 'reload' },
      { label: 'Toggle DevTools', role: 'toggleDevTools' }
    ]
  }
]);

// Add a single menu item
DesktopAPI.addMenuItem('Custom', [
  { label: 'Say Hello', id: 'hello', accelerator: 'CmdOrCtrl+H' },
  { label: 'Open DevTools', role: 'toggleDevTools' }
]);

// Handle menu actions
DesktopAPI.onMenuAction('action1', () => {
  console.log('Action 1 triggered!');
  alert('You clicked Action 1');
});

DesktopAPI.onMenuAction('hello', () => {
  console.log('Hello from menu!');
});
```

### Available Roles

Electron provides built-in menu roles:
- `quit` - Quit the application
- `reload` - Reload the window
- `toggleDevTools` - Toggle developer tools
- `resetZoom`, `zoomIn`, `zoomOut` - Zoom controls
- And many more (see Electron documentation)

### Try it!

Run the menu demo to see it in action:
```bash
app examples/menu-demo.ts
```

## 🧪 Testing

```bash
# Test with a demo file
npm test

# Or manually test with your own files
app examples/demo.html
app examples/demo.js
app examples/demo.ts
```

## 🎯 Development Workflow

1. Create your HTML/JS/TS file
2. Run `app <filename>`
3. Edit the file in your favorite editor
4. Save - watch it reload automatically! ✨
5. See the "Reloaded ✨" toast notification

## 🔧 Troubleshooting

### Command not found
If `app` command is not found after global installation:
```bash
npm link
```

### File not found
Make sure to provide the correct path to the file:
```bash
# Use absolute path
app /full/path/to/file.ts

# Or relative path from current directory
app ./src/app.ts
```

### TypeScript compilation errors
Check the terminal output for esbuild errors. The preview will not reload if compilation fails.

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

---

Built with ❤️ using Electron, esbuild, and chokidar
