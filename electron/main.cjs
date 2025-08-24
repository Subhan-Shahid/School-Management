const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const http = require('http');
const fs = require('fs');

let backendProcess = null;
const logFile = path.join(app.getPath ? app.getPath('userData') : process.cwd(), 'electron-backend.log');
function log(msg) {
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);
  } catch (_) {}
  console.log('[Electron]', msg);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    const electronDistIndex = path.join(__dirname, 'dist', 'index.html');
    const rootDistIndex = path.join(process.cwd(), 'dist', 'index.html');
    const fs = require('fs');
    const indexPath = fs.existsSync(electronDistIndex) ? electronDistIndex : rootDistIndex;
    win.loadFile(indexPath);
  }

  win.once('ready-to-show', () => {
    win.show();
  });
}

function setupMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Print…',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            const focused = BrowserWindow.getFocusedWindow();
            if (focused) {
              focused.webContents.print({ silent: false, printBackground: true });
            }
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      role: 'help',
      submenu: [],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function getBackendScriptPath() {
  // In development, backend is started separately via npm script
  if (process.env.VITE_DEV_SERVER_URL) return null;
  // In production, spawn server from resources or project root (for unpacked)
  const candidatePaths = [
    // asar=false: app directory exists
    path.join(process.resourcesPath, 'app', 'backend', 'server.js'),
    // some builds may place app contents directly under resources
    path.join(process.resourcesPath, 'backend', 'server.js'),
    // dev/unpacked fallback
    path.join(process.cwd(), 'backend', 'server.js'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function waitForBackend(url = 'http://127.0.0.1:5000/', timeoutMs = 30000, intervalMs = 500) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const attempt = () => {
      const req = http.get(url, (res) => {
        // Any HTTP status means the server is up
        res.resume();
        log(`Backend is responding at ${url} (status: ${res.statusCode})`);
        resolve(true);
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          const err = new Error('Backend not responding in time');
          log(err.message);
          reject(err);
        } else {
          setTimeout(attempt, intervalMs);
        }
      });
    };
    attempt();
  });
}

function startBackend() {
  const scriptPath = getBackendScriptPath();
  if (!scriptPath) return; // dev mode

  // Use fork so Electron's bundled Node runtime runs the script correctly in production
  backendProcess = fork(scriptPath, [], {
    stdio: 'inherit',
    env: { ...process.env, PORT: process.env.PORT || '5000', HOST: '127.0.0.1' },
  });
  log(`Started backend: ${scriptPath}`);

  backendProcess.on('exit', (code) => {
    backendProcess = null;
    log(`Backend process exited with code ${code}`);
  });
}

function stopBackend() {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
}

app.whenReady().then(async () => {
  startBackend();
  // In production, wait for backend to accept connections to avoid early fetch errors
  if (!process.env.VITE_DEV_SERVER_URL) {
    try {
      await waitForBackend();
    } catch (e) {
      console.error('[Electron] Backend readiness check failed:', e.message);
    }
  }
  setupMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackend();
});
