#!/usr/bin/env node
// Installs the built app for the current user on Linux: the program, the `app` command,
// a menu entry and "Open with" for HTML, JS, TS, JSX and TSX files.

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');

// A place in the user's home that the desktop reads from (~/.local/...).
class Home {
  constructor(dir) {
    this.dir = dir;
  }

  path(...parts) {
    return path.join(this.dir, ...parts);
  }

  write(relative, content, mode) {
    const target = this.path(relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, { mode });
    return target;
  }

  // Runs a desktop tool that refreshes a cache; a missing tool only means a slower refresh.
  refresh(command, ...args) {
    try {
      execFileSync(command, args, { stdio: 'ignore' });
    } catch {
      console.warn(`! ${command} failed, the desktop may need a re-login to notice the change`);
    }
  }
}

// The app as installed in one home: program files, command, menu entry, icon and file types.
class Installation {
  constructor({ build, home }) {
    this.build = build;
    this.home = home;
    this.programDir = home.path('share', 'berhalak-app');
    this.binary = path.join(this.programDir, 'app');
  }

  place() {
    this.program();
    this.command();
    this.icon();
    this.fileTypes();
    this.menuEntry();
    console.log(`✓ Installed to ${this.programDir}`);
  }

  program() {
    if (!fs.existsSync(this.build)) {
      throw new Error(`No build at ${this.build}, run "npm run build" first`);
    }
    fs.rmSync(this.programDir, { recursive: true, force: true });
    fs.cpSync(this.build, this.programDir, { recursive: true, verbatimSymlinks: true });
  }

  // Ubuntu blocks Chromium's sandbox for apps outside /opt without an AppArmor profile, hence --no-sandbox.
  command() {
    this.home.write('bin/app', `#!/bin/sh\nexec "${this.binary}" --no-sandbox "$@"\n`, 0o755);
  }

  icon() {
    fs.mkdirSync(this.home.path('share/icons/hicolor/scalable/apps'), { recursive: true });
    fs.copyFileSync(path.join(root, 'assets/icon.svg'), this.home.path('share/icons/hicolor/scalable/apps/berhalak-app.svg'));
    this.home.refresh('gtk-update-icon-cache', '-f', '-t', this.home.path('share/icons/hicolor'));
  }

  fileTypes() {
    this.home.write('share/mime/packages/berhalak-app.xml', fs.readFileSync(path.join(root, 'assets/mime.xml')));
    this.home.refresh('update-mime-database', this.home.path('share/mime'));
  }

  menuEntry() {
    const mimeTypes = [
      'text/html',
      'text/javascript',
      'application/javascript',
      'text/x-typescript',
      'text/vnd.trolltech.linguist',
      'text/x-tsx',
      'text/jsx',
    ];
    this.home.write('share/applications/berhalak-app.desktop', [
      '[Desktop Entry]',
      'Type=Application',
      'Name=App',
      'Comment=Open HTML, JS and TS files in a live-reloading window',
      `Exec="${this.home.path('bin/app')}" %f`,
      'Icon=berhalak-app',
      'Terminal=false',
      'Categories=Development;',
      `MimeType=${mimeTypes.join(';')};`,
      'StartupWMClass=App',
      '',
    ].join('\n'));
    this.home.refresh('update-desktop-database', this.home.path('share/applications'));
  }
}

if (process.platform !== 'linux') {
  console.error('deploy supports only Linux for now');
  process.exit(1);
}

new Installation({
  build: path.join(root, 'dist/linux-unpacked'),
  home: new Home(path.join(os.homedir(), '.local')),
}).place();
