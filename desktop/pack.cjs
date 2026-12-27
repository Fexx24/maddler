// node pack.cjs win32 x64 (or darwin arm64, darwin x64): a folder with the finished program in desktop/out
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const { packager } = await import('@electron/packager'), [platform, arch] = process.argv.slice(2);
  const [out] = await packager({
    dir: __dirname, out: path.join(__dirname, 'out'), overwrite: true, platform, arch, asar: true, prune: true, name: 'maddler', executableName: 'maddler',
    icon: path.join(__dirname, 'icon'), appBundleId: 'io.github.fexx24.maddler', appCategoryType: 'public.app-category.puzzle-games',
    ignore: [/^\/(node_modules|out|icon\..*|pack\.cjs|copy\.cjs|package-lock\.json)/], win32metadata: { CompanyName: 'Fexx24', FileDescription: 'maddler', ProductName: 'maddler' },
  });
  // the game speaks two languages, the browser inside brings many more
  const words = path.join(out, 'locales');
  if (fs.existsSync(words)) for (const f of fs.readdirSync(words)) if (!/^(de|en-US)\.pak$/.test(f)) fs.rmSync(path.join(words, f));
  console.log(out);
})();
