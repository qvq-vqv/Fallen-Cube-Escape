// Builds the private chapter 2 playtest page into dist/chapter2-page: the same game files, opening
// straight at L13, with a picker for L13-L22 and both settings. Nothing here ships to the live site.
// Run: npm run build:chapter2-page
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const webDir = path.join(rootDir, 'dist', 'web');
const outDir = path.join(rootDir, 'dist', 'chapter2-page');

execFileSync(process.execPath, [path.join(__dirname, 'build-web-release.js')], { stdio: 'inherit' });
fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(webDir, outDir, { recursive: true });
fs.rmSync(path.join(outDir, 'release.json'), { force: true });

function edit(file, changes) {
  const target = path.join(outDir, file);
  let text = fs.readFileSync(target, 'utf8');
  for (const [from, to] of changes) {
    if (text.split(from).length !== 2) throw new Error(`${file}: expected exactly one match for ${from.slice(0, 60)}`);
    text = text.replace(from, () => to);
  }
  fs.writeFileSync(target, text, 'utf8');
}

// Runs before anything else. Saves go into one key of their own, so this page never touches a real
// save, and confirm(), which embedded pages may not show, becomes "press again to confirm".
const headScript = `<script>
    (function () {
        const SAVE_KEY = 'dawnCubeChapter2Page';
        let native = null, data = {};
        try { native = window.localStorage; data = JSON.parse(native.getItem(SAVE_KEY) || '{}') || {}; } catch (error) { native = null; }
        const save = () => { try { native?.setItem(SAVE_KEY, JSON.stringify(data)); } catch (error) { /* play on without saving */ } };
        const store = {
            getItem: key => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
            setItem: (key, value) => { data[key] = String(value); save(); },
            removeItem: key => { delete data[key]; save(); },
            clear: () => { data = {}; save(); },
            key: index => Object.keys(data)[index] ?? null,
            get length() { return Object.keys(data).length; }
        };
        Object.defineProperty(window, 'localStorage', { configurable: true, get: () => store });

        const actOne = JSON.stringify([...Array(12).keys()]);
        ['', ':hard'].forEach(setting => {
            store.setItem('dimensionHackActTwoUnlocked' + setting, 'true');
            store.setItem('dimensionHackUnlockedActs' + setting, '[1,2]');
            if (!store.getItem('dimensionHackCompletedLevels' + setting)) store.setItem('dimensionHackCompletedLevels' + setting, actOne);
        });

        let armed = '', armedAt = 0;
        window.confirm = message => {
            if (armed === message && Date.now() - armedAt < 4000) { armed = ''; return true; }
            armed = message;
            armedAt = Date.now();
            const note = document.getElementById('ch2-note');
            if (note) {
                note.textContent = window.currentLang === 'en' ? 'Press again to confirm.' : '再按一次确认。';
                note.hidden = false;
                clearTimeout(note.timer);
                note.timer = setTimeout(() => { note.hidden = true; }, 4000);
            }
            return false;
        };
    })();
    </script>`;

const pickerStyle = `<style>
    #ch2-open { position: absolute; left: clamp(0.85rem, 0.65rem + 0.7vw, 1.45rem); top: 88px; z-index: 30; min-height: 44px; padding: 0 16px; border: 1px solid #2f5a45; border-radius: 12px; background: #12231c; color: #e9f7ee; font: 600 15px/1 Inter, 'Noto Sans SC', sans-serif; cursor: pointer; }
    #ch2-open:focus-visible { outline: 2px solid #9ff0c0; outline-offset: 2px; }
    .preplay-stage #ch2-open { display: none; }
    @media (max-width: 760px) { #ch2-open { top: auto; bottom: 84px; } #game-container:has(#tutorial-helper-card:not(.is-hidden)) #ch2-open { bottom: 148px; } }
    #ch2-note { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 100000; padding: 10px 18px; border-radius: 12px; background: #e9f7ee; color: #0a1a12; font: 600 15px/1.4 Inter, 'Noto Sans SC', sans-serif; }
    #ch2-note[hidden] { display: none; }
    #ch2-picker { width: min(440px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); overflow-y: auto; margin: auto; padding: 18px; border: 1px solid #2f5a45; border-radius: 16px; background: #0b1512; color: #e9f7ee; font: 15px/1.5 Inter, 'Noto Sans SC', sans-serif; }
    #ch2-picker::backdrop { background: rgba(2, 6, 5, 0.72); }
    #ch2-picker header { display: flex; justify-content: space-between; align-items: center; }
    #ch2-picker h2 { margin: 0; font-size: 20px; }
    #ch2-picker p { margin: 8px 0 12px; color: #a9c7b6; font-size: 14px; }
    #ch2-picker button { min-height: 44px; border: 1px solid #2f5a45; border-radius: 10px; background: #12231c; color: inherit; font: inherit; cursor: pointer; }
    #ch2-picker button:focus-visible { outline: 2px solid #9ff0c0; outline-offset: 2px; }
    #ch2-picker button[aria-pressed="true"], #ch2-picker button[aria-current="true"] { background: #9ff0c0; border-color: #9ff0c0; color: #0a1a12; font-weight: 700; }
    #ch2-close { min-width: 64px; }
    #ch2-settings, #ch2-levels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    #ch2-levels { margin-top: 12px; }
    #ch2-levels button { padding: 6px 12px; text-align: left; }
    #ch2-skip-row { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-top: 4px; }
    #ch2-skip-row input { width: 20px; height: 20px; accent-color: #9ff0c0; }
    </style>`;

const pickerHtml = `<div id="ch2-note" role="status" hidden></div>
    <dialog id="ch2-picker" aria-labelledby="ch2-title">
        <header><h2 id="ch2-title"></h2><button id="ch2-close" type="button"></button></header>
        <p id="ch2-hint"></p>
        <div id="ch2-settings"><button type="button" data-setting="easy"></button><button type="button" data-setting="hard"></button></div>
        <label id="ch2-skip-row"><input id="ch2-skip" type="checkbox"><span id="ch2-skip-label"></span></label>
        <div id="ch2-levels"></div>
    </dialog>
    <script>
    window.addEventListener('DOMContentLoaded', () => {
        const words = {
            zh: { title: '第二章选关', open: '选关', close: '关闭', easy: '简单', hard: '困难', skip: '不看教程', hint: '十关都开着，点一关就从头开始。困难档从第 15 关起限制能拧几次。' },
            en: { title: 'Chapter 2 levels', open: 'Levels', close: 'Close', easy: 'Easy', hard: 'Hard', skip: 'Skip the tutorial', hint: 'All ten are open. Pick one to start it fresh. From L15, hard limits how often you can turn.' }
        };
        const $ = id => document.getElementById(id);
        const page = window.DAWN_CHAPTER2_PAGE;
        const open = document.createElement('button');
        open.id = 'ch2-open';
        open.type = 'button';
        document.getElementById('game-container').appendChild(open);
        let setting = page.state().difficulty;

        function draw() {
            const w = words[window.currentLang === 'en' ? 'en' : 'zh'];
            const now = page.state();
            open.textContent = w.open;
            $('ch2-title').textContent = w.title;
            $('ch2-close').textContent = w.close;
            $('ch2-hint').textContent = w.hint;
            $('ch2-skip-label').textContent = w.skip;
            $('ch2-skip').checked = now.skip;
            document.querySelectorAll('#ch2-settings button').forEach(button => {
                button.textContent = w[button.dataset.setting];
                button.setAttribute('aria-pressed', String(button.dataset.setting === setting));
            });
            $('ch2-levels').replaceChildren(...page.levels().map(({ index, title }) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = title;
                if (index === now.index && setting === now.difficulty) button.setAttribute('aria-current', 'true');
                button.onclick = () => { $('ch2-picker').close(); page.start(index, setting, $('ch2-skip').checked); };
                return button;
            }));
        }
        open.onclick = () => { setting = page.state().difficulty; draw(); $('ch2-picker').showModal(); };
        $('ch2-close').onclick = () => $('ch2-picker').close();
        document.querySelectorAll('#ch2-settings button').forEach(button => { button.onclick = () => { setting = button.dataset.setting; draw(); }; });
        // Esc closes the picker only, and typing in it never reaches the game.
        $('ch2-picker').addEventListener('keydown', event => event.stopPropagation());
        window.addEventListener('languageChanged', draw);
        draw();
        page.start(12, setting, page.state().skip, false);
    });
    </script>`;

edit('index.html', [
  ['<head>', `<head>${headScript}`],
  ['<title>Dawn Cube Escape</title>', '<title>Dawn Cube 第二章试玩</title><meta name="claude:search" content="Playtest build of chapter 2 of Dawn Cube, a 3D cube escape puzzle game in the browser. Opens at level 13 with a picker for levels 13 to 22 and easy or hard. Vines grow over a 4x4 cube and die when a turn cuts them from their root. Dark space look, Chinese and English.">'],
  ['</head>', `${pickerStyle}\n</head>`],
  ['</body>', `${pickerHtml}\n</body>`],
]);

// The game keeps its state inside one closure, so the picker gets a small door at the end of it.
const mainPath = path.join(outDir, 'main.js');
const main = fs.readFileSync(mainPath, 'utf8').trimEnd();
if (!main.endsWith('});')) throw new Error('main.js: unexpected ending');
fs.writeFileSync(mainPath, `${main.slice(0, -3)}
    window.DAWN_CHAPTER2_PAGE = {
        levels: () => game.levels.map((level, index) => ({ index, title: textOf(level.title), act: level.act || 1 })).filter(item => item.act === 2),
        state: () => ({ index: selectedLevelIndex, difficulty: settingsState.difficulty, skip: settingsState.skipTutorials }),
        start(index, difficulty, skip, briefing = true) {
            closePrologue();
            settingsState.difficulty = difficulty;
            settingsState.skipTutorials = Boolean(skip);
            game.skipTutorials = settingsState.skipTutorials;
            persistSettings();
            game.setDifficulty(difficulty);
            loadProgress();
            selectedActPage = 2;
            selectedLevelIndex = index;
            renderLandingOptions();
            renderSettingsPanel();
            toggleEscConsole(false);
            // The first level opens at once. A pick shows its briefing first, as the game itself does.
            landingOverlay?.classList.remove('active');
            if (briefing) enterInspectPreview(index);
            else startSelectedLevel();
        }
    };
});
`, 'utf8');
edit('main.js', [['function isLevelUnlockedForStar(index) {', 'function isLevelUnlockedForStar(index) {\n        if ((game.levels[index]?.act || 1) === 2) return true;']]);

// Artifact pages serve files by plain path, so drop the cache-busting queries.
const indexPath = path.join(outDir, 'index.html');
fs.writeFileSync(indexPath, fs.readFileSync(indexPath, 'utf8').replace(/((?:src|href)="[\w.-]+\.(?:js|css))\?v=[^"]*"/g, '$1"'), 'utf8');

console.log(`Built the chapter 2 page at ${path.relative(rootDir, outDir)}`);
