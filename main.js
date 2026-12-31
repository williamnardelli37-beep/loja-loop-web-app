// Aplicativo do vendedor da Loja Loop Web para Mac e Windows: criar loja, anunciar e cuidar dos pedidos.
const { app, BrowserWindow, Menu, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const LOJA = require('./package.json').loja;
const ORIGEM = new URL(LOJA).origin;
const teste = process.argv.find((a) => a.startsWith('--teste='));
// O site mostra a área do vendedor quando vê este nome.
app.userAgentFallback = `${app.userAgentFallback.replace(/LojaLoopWeb\/\S+\s?/, '')} LojaLoopWeb/${app.getVersion()}`;
let janela;

const daLoja = (u) => { try { return new URL(u).origin === ORIGEM; } catch { return false; } };
const abrirFora = (u) => { if (/^https:\/\//.test(u)) shell.openExternal(u); };
const abrir = (caminho) => { if (!janela) criar(caminho); else { janela.show(); janela.loadURL(LOJA + caminho); } };

function criar(caminho = '/painel') {
  const guardado = path.join(app.getPath('userData'), 'janela.json');
  let t = {}; try { t = JSON.parse(fs.readFileSync(guardado, 'utf8')); } catch {}
  janela = new BrowserWindow({
    width: t.width || 1240, height: t.height || 820, minWidth: 380, minHeight: 560, title: 'Loja Loop Web', backgroundColor: '#EEF2FB',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
  });
  const w = janela.webContents;
  janela.on('close', () => { try { const { width, height } = janela.getNormalBounds(); fs.writeFileSync(guardado, JSON.stringify({ width, height })); } catch {} });
  janela.on('closed', () => { janela = null; });
  // Links para outros sites (WhatsApp, Instagram) abrem no navegador do computador.
  w.setWindowOpenHandler(({ url }) => { if (daLoja(url)) janela.loadURL(url); else abrirFora(url); return { action: 'deny' }; });
  w.on('will-navigate', (e, url) => { const atual = w.getURL(); if (!daLoja(url) && (daLoja(atual) || atual.startsWith('file:'))) { e.preventDefault(); abrirFora(url); } });
  w.on('did-fail-load', (_e, codigo, _d, url, principal) => {
    if (teste) { console.error('FALHOU', codigo, url); if (principal) app.exit(1); return; }
    if (principal && codigo !== -3) janela.loadFile('sem-internet.html', { query: { voltar: daLoja(url) ? url : LOJA } });
  });
  if (teste) w.once('did-finish-load', () => setTimeout(async () => {
    const ok = await w.executeJavaScript("!!document.querySelector('.marca') && location.pathname === '/entrar' && !!document.querySelector('[name=senha]')");
    fs.writeFileSync(teste.slice(8), (await w.capturePage()).toPNG());
    console.log('TESTE', ok, w.getURL()); app.exit(ok ? 0 : 1);
  }, 6000));
  janela.loadURL(LOJA + caminho);
}

function menu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: 'Loja Loop Web', submenu: [{ role: 'about', label: 'Sobre a Loja Loop Web' }, { type: 'separator' }, { role: 'hide', label: 'Ocultar' }, { role: 'quit', label: 'Sair da Loja Loop Web' }] }] : []),
    { label: 'Loja', submenu: [
      { label: 'Meus anúncios', accelerator: 'CmdOrCtrl+1', click: () => abrir('/painel') },
      { label: 'Pedidos', accelerator: 'CmdOrCtrl+2', click: () => abrir('/painel/pedidos') },
      { label: 'Novo anúncio', accelerator: 'CmdOrCtrl+N', click: () => abrir('/painel/anuncio/novo') },
      { type: 'separator' },
      { label: 'Ver o site dos clientes', click: () => abrirFora(LOJA) },
      ...(mac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Sair' }])] },
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
    { label: 'Exibir', submenu: [
      { label: 'Voltar', accelerator: mac ? 'Cmd+[' : 'Alt+Left', click: () => janela?.webContents.navigationHistory.goBack() },
      { role: 'reload', label: 'Atualizar' }, { type: 'separator' },
      { role: 'zoomIn', label: 'Aumentar' }, { role: 'zoomOut', label: 'Diminuir' }, { role: 'resetZoom', label: 'Tamanho normal' }, { role: 'togglefullscreen', label: 'Tela cheia' }] }
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((w, p, ok) => ok(daLoja(w.getURL()) && ['geolocation', 'clipboard-sanitized-write', 'fullscreen'].includes(p)));
    menu(); criar();
    app.on('activate', () => { if (!janela) criar(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
