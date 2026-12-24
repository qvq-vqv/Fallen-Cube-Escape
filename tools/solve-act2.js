#!/usr/bin/env node
/**
 * Proves every Act 2 level (vines, 4x4) on easy and hard, and checks the numbers players see.
 *
 *   npm run solve:act2                 both settings
 *   npm run solve:act2 -- hard L16     one setting, one level
 *
 * Same idea as solve-act1.js: breadth-first search, so the first win found is a shortest one, and
 * running out of positions without a win means there is no win. A 4x4 cube with growing vines has far
 * more positions, so tiles are stored as bits: 96 tiles = three 32-bit numbers per kind of vine.
 *
 * On top of "can it be won", each level states what it is about (CLAIMS), and the search is run again
 * with that idea taken away. If the level is still just as easy without it, the level is lying.
 *
 * Every rule here is a copy of game.js. To keep the copy honest, random games are played in both and
 * compared position by position, and every solution is replayed in the real engine.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const context = {
    window: { dispatchEvent() {}, setTimeout: () => 0, clearTimeout() {} },
    document: { getElementById: () => null, querySelector: () => null },
    console,
    CustomEvent: class CustomEvent {},
    setTimeout: () => 0,
    clearTimeout: () => {}
};
vm.createContext(context);
for (const file of ['levels-act2.js', 'levels.js', 'game.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { GameEngine } = context.window;

const CELLS = 96;
const WAIT = 4;
const TURN = 5;
const AXES = ['X', 'Y', 'Z'];
const NONE = 255;

function createEngine(level) {
    const engine = new GameEngine();
    engine.currentLevel = level;
    engine.currentLevelIndex = 12;
    engine.N = 4;
    engine.realtimeMode = true;
    engine.gameState = 'playing';
    engine.resetRuntimeState();
    engine.buildTopology();
    engine.precomputeRotations();
    engine.playerPos = engine.resolveCoord(level.player);
    engine.keyPos = engine.resolveCoord(level.key);
    engine.exitPos = engine.resolveCoord(level.exit);
    engine.vineSources = new Set((level.vineSources || []).map(c => engine.resolveCoord(c)));
    engine.hardVineCells = new Set((level.hardVines || []).map(c => engine.resolveCoord(c)));
    engine.vineCells = new Set([...(level.vineCells || []).map(c => engine.resolveCoord(c)), ...engine.vineSources, ...engine.hardVineCells]);
    engine.vineGrowEvery = level.vineGrowEvery ?? 2;
    engine.vineStepCounter = 0;
    engine.hasKey = false;
    engine.spawnEntities(level.ais || []);
    ['playFeel', 'showFeel', 'updateUI', 'drawMinimap'].forEach(name => { engine[name] = () => {}; });
    return engine;
}

const board = createEngine(context.window.DAWN_ACT_TWO_LEVELS[0]);
const neighbors = board.cells.map(cell => [0, 1, 2, 3].map(dir => cell.neighbors[dir]));
const turns = AXES.flatMap(axis => [0, 1, 2, 3].flatMap(layer => ['CW', 'CCW'].map(dir => ({
    axis, layer, dir, inner: layer === 1 || layer === 2, perm: board.rotationPermutations[axis][layer][dir]
}))));
const TILE = id => `${'UDLRFB'[board.cells[id].face]}${board.cells[id].row + 1}${board.cells[id].col + 1}`;

// Lookup tables: for each of the 12 bytes of a tile set, where a turn sends it / what touches it.
const buildTable = image => {
    const table = new Int32Array(12 * 256 * 3);
    for (let byte = 0; byte < 12; byte++) {
        for (let value = 0; value < 256; value++) {
            for (let bit = 0; bit < 8; bit++) {
                if (!(value >> bit & 1)) continue;
                image(byte * 8 + bit).forEach(cell => { table[(byte * 256 + value) * 3 + (cell >> 5)] |= 1 << (cell & 31); });
            }
        }
    }
    return table;
};
const turnTables = turns.map(turn => buildTable(cell => [turn.perm[cell]]));
const touchTable = buildTable(cell => neighbors[cell]);

function mapSet(table, from, at, to, out) {
    let a = 0, b = 0, c = 0;
    for (let word = 0; word < 3; word++) {
        const value = from[at + word];
        if (!value) continue;
        for (let k = 0; k < 4; k++) {
            const byte = value >>> (k * 8) & 255;
            if (!byte) continue;
            const row = ((word * 4 + k) * 256 + byte) * 3;
            a |= table[row]; b |= table[row + 1]; c |= table[row + 2];
        }
    }
    to[out] = a; to[out + 1] = b; to[out + 2] = c;
}

// A position is 13 numbers: vines (0-2), roots (3-5), old vines (6-8), Dawn/key/exit/growth count (9), enemies (10), turns used (11), spare (12).
const SIZE = 12;
const has = (s, at, cell) => s[at + (cell >> 5)] >>> (cell & 31) & 1;

function createRules(level, keeperSteps, options = {}) {
    const ais = options.noEnemies ? [] : (level.ais || []).filter((_, i) => options.dropEnemy !== i);
    const keeper = ais.map(ai => ai.type === 'guardian');
    const every = options.noGrowth ? 0 : level.vineGrowEvery ?? 2;
    const turnLimit = Math.min(level.turnLimit ?? 99, options.maxTurns ?? 99);
    const tmp = new Int32Array(9);
    const parent = new Int16Array(CELLS);
    const queue = new Int16Array(CELLS);

    function start() {
        const s = new Int32Array(SIZE);
        const put = (at, coords) => (coords || []).forEach(coord => {
            const cell = board.resolveCoord(coord);
            s[at + (cell >> 5)] |= 1 << (cell & 31);
        });
        const hard = options.hardGone ? [] : level.hardVines;
        const sources = (level.vineSources || []).filter(source => !options.hardGone
            || !(level.hardVines || []).some(h => board.resolveCoord(h) === board.resolveCoord(source)));
        put(0, level.vineCells); put(0, sources); put(0, hard);
        put(3, sources);
        if (!options.hardIsYoung) put(6, hard);
        s[9] = board.resolveCoord(level.player) | board.resolveCoord(level.key) << 8 | board.resolveCoord(level.exit) << 16;
        ais.forEach((ai, i) => { s[10] |= board.resolveCoord(ai.pos) << (8 * i); });
        return s;
    }

    function growOrPrune(s, limitToVines) {
        mapSet(touchTable, s, 0, tmp, 0);
        for (let w = 0; w < 3; w++) s[w] |= tmp[w];
        const dawn = s[9] & 255;
        if (!limitToVines) s[dawn >> 5] &= ~(1 << (dawn & 31));
    }

    function prune(s) {
        for (let w = 0; w < 3; w++) tmp[3 + w] = s[3 + w] & s[w];
        for (;;) {
            mapSet(touchTable, tmp, 3, tmp, 0);
            let changed = 0;
            for (let w = 0; w < 3; w++) {
                const next = tmp[3 + w] | (tmp[w] & s[w]);
                changed |= next ^ tmp[3 + w];
                tmp[3 + w] = next;
            }
            if (!changed) break;
        }
        for (let w = 0; w < 3; w++) { s[w] = tmp[3 + w]; s[6 + w] &= s[w]; }
    }

    function growthBeat(s) {
        if (!every || !(s[0] | s[1] | s[2])) return;
        const count = (s[9] >>> 24) + 1;
        s[9] = s[9] & 0xffffff | (count >= every ? 0 : count) << 24;
        if (count >= every) growOrPrune(s, false);
    }

    function enemyStep(s, from, key, exit) {
        const target = s[9] & 255;
        if (from === target || has(s, 6, from) || has(s, 6, target)) return from;
        parent.fill(-1);
        parent[from] = from;
        let tail = 0;
        queue[tail++] = from;
        for (let head = 0; head < tail; head++) {
            for (let d = 0; d < 4; d++) {
                const next = neighbors[queue[head]][d];
                if (parent[next] >= 0 || has(s, 6, next) || next === key || next === exit) continue;
                parent[next] = queue[head];
                if (next === target) {
                    let step = next;
                    while (parent[step] !== from) step = parent[step];
                    return step;
                }
                queue[tail++] = next;
            }
        }
        return from;
    }

    // Changes `s`. Returns 0 = not allowed or caught, 1 = goes on, 2 = out of the door.
    function apply(s, action) {
        let keyMoved = false;
        let dawn = s[9] & 255, key = s[9] >>> 8 & 255, exit = s[9] >>> 16 & 255;
        if (action < WAIT) {
            dawn = neighbors[dawn][action];
            if (has(s, 0, dawn)) return 0;
            for (let i = 0; i < ais.length; i++) if ((s[10] >>> 8 * i & 255) === dawn) return 0;
            if (dawn === key) key = NONE;
        } else if (action >= TURN) {
            const turn = action - TURN;
            if (s[11] >= turnLimit || (options.outerOnly && turns[turn].inner)) return 0;
            s[11] += 1;
            const perm = turns[turn].perm;
            if (options.wallStays) for (let c = 0; c < CELLS; c++) if (perm[c] !== c && has(s, 6, c)) return 0;
            for (let at = 0; at < 9; at += 3) mapSet(turnTables[turn], s, at, s, at);
            dawn = perm[dawn];
            if (key !== NONE) { keyMoved = perm[key] !== key; key = perm[key]; }
            exit = perm[exit];
            let moved = 0;
            for (let i = 0; i < ais.length; i++) moved |= perm[s[10] >>> 8 * i & 255] << 8 * i;
            s[10] = moved;
            prune(s);
        }
        s[9] = s[9] & 0xff000000 | dawn | key << 8 | exit << 16;
        growthBeat(s);
        if (key === NONE && dawn === exit) return 2;
        for (let round = 0; round < keeperSteps; round++) {
            for (let i = 0; i < ais.length; i++) {
                if (round > 0 && !(keeper[i] && key === NONE)) continue;
                const from = s[10] >>> 8 * i & 255;
                if (keeper[i] && key !== NONE && (keyMoved || dawn >> 4 !== key >> 4)) continue;
                const to = enemyStep(s, from, key, exit);
                s[10] = s[10] & ~(255 << 8 * i) | to << 8 * i;
                if (to === dawn) return 0;
            }
        }
        return 1;
    }
    return { start, apply, ais };
}

// Breadth-first search over a flat array of positions with an open-addressing hash table.
function search(level, keeperSteps, options = {}) {
    const rules = createRules(level, keeperSteps, options);
    const maxDepth = options.maxDepth || 99;
    const maxStates = options.maxStates || 1500000;
    const from = options.turnsFrom || 1;
    const until = options.firstTurnBy || 99;
    let capacity = 1 << 12, bits = 12;
    let states = new Int32Array(capacity * SIZE);
    let parents = new Int32Array(capacity), acts = new Uint8Array(capacity);
    let table = new Int32Array(capacity * 2).fill(-1);
    let count = 0;
    const hash = s => {
        let h = 0;
        for (let i = 0; i < SIZE; i++) { h = Math.imul(h ^ s[i], 0x9e3779b1); h ^= h >>> 15; }
        return h >>> 0;
    };
    const grow = () => {
        capacity *= 2; bits += 1;
        const s2 = new Int32Array(capacity * SIZE); s2.set(states); states = s2;
        const p2 = new Int32Array(capacity); p2.set(parents); parents = p2;
        const a2 = new Uint8Array(capacity); a2.set(acts); acts = a2;
        table = new Int32Array(capacity * 2).fill(-1);
        for (let i = 0; i < count; i++) {
            let slot = hash(states.subarray(i * SIZE, (i + 1) * SIZE)) & (capacity * 2 - 1);
            while (table[slot] >= 0) slot = slot + 1 & (capacity * 2 - 1);
            table[slot] = i;
        }
    };
    const add = (s, parent, action) => {
        let slot = hash(s) & (capacity * 2 - 1);
        outer: for (; table[slot] >= 0; slot = slot + 1 & (capacity * 2 - 1)) {
            const at = table[slot] * SIZE;
            for (let i = 0; i < SIZE; i++) if (states[at + i] !== s[i]) continue outer;
            return;
        }
        if (count >= capacity) { grow(); slot = hash(s) & (capacity * 2 - 1); while (table[slot] >= 0) slot = slot + 1 & (capacity * 2 - 1); }
        states.set(s, count * SIZE); parents[count] = parent; acts[count] = action; table[slot] = count; count += 1;
    };
    add(rules.start(), -1, 0);
    const s = new Int32Array(SIZE);
    const actions = options.noTurns ? TURN : TURN + turns.length;
    for (let depth = 1, low = 0; depth <= maxDepth; depth++) {
        const high = count;
        if (low === high) return { win: false, complete: true, depth: depth - 1, count };
        let wins = 0, path = null;
        for (let i = low; i < high; i++) {
            const canTurn = depth >= from && (states[i * SIZE + 11] > 0 || depth <= until);
            for (let action = 0; action < actions; action++) {
                if (action >= TURN && !canTurn) break;
                s.set(states.subarray(i * SIZE, (i + 1) * SIZE));
                const result = rules.apply(s, action);
                if (result === 0) continue;
                if (result === 2) {
                    wins += 1;
                    if (!path || s[11] < path.turns) {
                        path = { turns: s[11], actions: [action] };
                        for (let at = i; parents[at] >= 0; at = parents[at]) path.actions.unshift(acts[at]);
                    }
                    continue;
                }
                add(s, i, action);
            }
            if (count > maxStates && !wins) return { win: false, complete: false, depth: depth - 1, count };
        }
        if (wins) return { win: true, complete: true, depth, wins, count, turns: path.turns, path: path.actions };
        low = high;
    }
    return { win: false, complete: true, depth: maxDepth, count };
}

// ---- The real engine, driven one action at a time ------------------------------------------

const engineKey = e => [e.playerPos, e.hasKey ? NONE : e.keyPos, e.exitPos, e.vineStepCounter, e.ais.map(ai => ai.pos),
    ...[e.vineCells, e.vineSources, e.hardVineCells].map(set => [...set].sort((a, b) => a - b).join('.'))].join('|');
const listSet = (s, at) => Array.from({ length: CELLS }, (_, c) => c).filter(c => has(s, at, c)).join('.');
const copyKey = (s, n) => [s[9] & 255, s[9] >>> 8 & 255, s[9] >>> 16 & 255, s[9] >>> 24,
    Array.from({ length: n }, (_, i) => s[10] >>> 8 * i & 255), listSet(s, 0), listSet(s, 3), listSet(s, 6)].join('|');

function engineApply(engine, action, keeperSteps) {
    engine.eventLog = [];
    if (action < WAIT) {
        const to = neighbors[engine.playerPos][action];
        if (!engine.isWalkableForPlayer(to) || engine.ais.some(ai => ai.pos === to)) return 0;
        engine.playerPos = to;
        engine.recordEvent('playerMove', {});
        if (engine.keyPos === to) { engine.hasKey = true; engine.keyPos = null; }
        engine.advanceVinesAfterPlayerAction('move');
    } else if (action === WAIT) {
        engine.advanceVinesAfterPlayerAction('wait');
    } else {
        const keyBefore = engine.keyPos;
        engine.applyPermutation(turns[action - TURN].perm);
        engine.recordEvent('rotate', { keyBefore, keyAfter: engine.keyPos });
        engine.pruneDisconnectedVines();
        engine.advanceVinesAfterPlayerAction('rotate');
    }
    if (engine.hasKey && engine.playerPos === engine.exitPos) return 2;
    for (let round = 0; round < keeperSteps; round++) {
        for (const ai of engine.ais) {
            if (round > 0 && !(ai.type === 'guardian' && engine.hasKey)) continue;
            ai.pos = engine.computeAIMovement(ai);
            if (ai.pos === engine.playerPos) return 0;
        }
    }
    return 1;
}

function compareWithEngine(level, keeperSteps, positions) {
    const rules = createRules({ ...level, turnLimit: undefined }, keeperSteps);
    let seed = 7;
    const random = n => { seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff; return (seed >>> 8) % n; };
    let compared = 0;
    for (let game = 0; compared < positions && game < 2000; game++) {
        const engine = createEngine(level);
        const s = rules.start();
        for (let step = 0; step < 14; step++) {
            const action = random(3) ? random(TURN) : TURN + random(turns.length);
            const before = s.slice();
            const mine = rules.apply(s, action);
            const theirs = engineApply(engine, action, keeperSteps);
            if (mine !== theirs || (mine === 1 && copyKey(s, rules.ais.length) !== engineKey(engine))) {
                throw new Error(`${level.id}: the copy and game.js disagree after ${describe(action)} from ${copyKey(before, rules.ais.length)}`);
            }
            compared += 1;
            if (mine !== 1) break;
        }
    }
    return compared;
}

function describe(action) {
    if (action < WAIT) return ['up', 'down', 'left', 'right'][action];
    if (action === WAIT) return 'wait';
    const { axis, layer, dir } = turns[action - TURN];
    return `turn ${axis}${layer}${dir}`;
}

function replay(level, keeperSteps, actions) {
    const engine = createEngine(level);
    const words = [];
    let result = 1;
    for (const action of actions) {
        result = engineApply(engine, action, keeperSteps);
        words.push(action < WAIT ? TILE(engine.playerPos) : describe(action));
    }
    if (result !== 2) throw new Error(`${level.id}: the engine does not accept the solution`);
    return words;
}

// ---- What each level claims to be about ----------------------------------------------------
// `without` names the idea that is taken away. The claim holds when the best run then gets
// impossible or longer ('harder'), or shorter ('easier': the idea is what makes the level hard).
const CLAIMS = {
    L14: [{ say: 'needs an inner layer', without: { outerOnly: true, maxDepth: 12 }, expect: 'harder' }],
    L15: [{ say: 'needs an inner layer', without: { outerOnly: true, maxDepth: 9 }, expect: 'harder' },
        { say: 'the chaser matters', on: 'hard', without: { noEnemies: true }, expect: 'easier' }],
    L16: [{ say: 'growth is what blocks the way (standing vines could be walked around)', without: { noGrowth: true, noTurns: true }, expect: 'possible' }],
    L17: [{ say: 'one turn is only enough if it comes late', on: 'easy', without: { maxTurns: 1, firstTurnBy: 2, maxDepth: 12 }, expect: 'harder' }],
    L18: [{ say: 'needs an inner layer', on: 'hard', without: { outerOnly: true, maxDepth: 11 }, expect: 'harder' },
        { say: 'growth matters', on: 'hard', without: { noGrowth: true }, expect: 'easier' },
        { say: 'the chaser matters', on: 'hard', without: { noEnemies: true }, expect: 'easier' }],
    L19: [{ say: 'the old vine has to stop the chaser', on: 'hard', without: { hardIsYoung: true, maxDepth: 8 }, expect: 'harder' }],
    L20: [{ say: 'the old vine has to stop the chasers', on: 'hard', without: { hardIsYoung: true, maxDepth: 10 }, expect: 'harder' },
        { say: 'the wall has to be turned', without: { wallStays: true, maxDepth: 9 }, expect: 'harder' }],
    L21: [{ say: 'the old vine has to stop the chasers', without: { hardIsYoung: true, maxTurns: 1, maxDepth: 7 }, expect: 'harder' },
        { say: 'growth matters', on: 'hard', without: { noGrowth: true }, expect: 'easier' }],
    L22: [{ say: 'the old vine has to stop the enemies', on: 'hard', without: { hardIsYoung: true, maxDepth: 7 }, expect: 'harder' },
        { say: 'growth matters', on: 'hard', without: { noGrowth: true }, expect: 'easier' },
        { say: 'the Keeper matters', on: 'hard', without: { dropEnemy: 1 }, expect: 'easier' }]
};

const [settingArg, levelArg] = [process.argv.slice(2).find(a => /^(easy|hard)$/.test(a)), process.argv.slice(2).find(a => /^L\d+$/.test(a))];
let failed = false;
for (const setting of ['easy', 'hard']) {
    if (settingArg && settingArg !== setting) continue;
    const keeperSteps = context.window.DAWN_DIFFICULTIES[setting].keeperStepsWithKey;
    const levels = context.window.createLevelBook(setting).filter(level => level.act === 2 && (!levelArg || level.id === levelArg));
    console.log(`\n${setting}`);
    for (const level of levels) {
        const problems = [];
        const compared = compareWithEngine(level, keeperSteps, 400);
        // More than two turns in one level is a different sport; the search looks at runs with up to two.
        const best = search(level, keeperSteps, { maxTurns: 2 });
        if (!best.win) problems.push('no win found');
        const walking = search(level, keeperSteps, { noTurns: true });
        if (walking.win) problems.push(`can be walked in ${walking.depth} without turning the cube`);
        if (!walking.complete) problems.push('walking-only search did not finish');
        let words = [];
        if (best.win) {
            words = replay(level, keeperSteps, best.path);
            if (level.bestTurns !== best.depth || level.bestRotations !== best.turns) {
                problems.push(`says best ${level.bestTurns} (${level.bestRotations} turned), found ${best.depth} (${best.turns} turned)`);
            }
        }
        const notes = [];
        for (const claim of CLAIMS[level.id] || []) {
            if (claim.on && claim.on !== setting) continue;
            const base = claim.without.maxTurns ? search(level, keeperSteps, { maxTurns: claim.without.maxTurns }) : best;
            const other = search(level, keeperSteps, { maxTurns: 2, maxDepth: base.depth + 3, ...claim.without });
            const outcome = other.win ? `${other.depth} actions, ${other.wins} last moves` : `no win in ${other.depth}`;
            const ok = claim.expect === 'harder' ? !other.win || other.depth > base.depth
                : claim.expect === 'possible' ? other.win
                    : other.win && (other.depth < base.depth || (other.depth === base.depth && other.wins > base.wins));
            notes.push(`   ${ok ? 'holds' : 'FAILS'}: ${claim.say} (as built ${base.depth}, ${base.wins} last moves; without it ${outcome})`);
            if (!ok) problems.push(`claim fails: ${claim.say}`);
        }
        failed = failed || problems.length > 0;
        console.log(`${level.id} | best ${best.depth} (${best.turns} turned${level.turnLimit ? `, limit ${level.turnLimit}` : ''}) | walking alone ${walking.win ? walking.depth : `impossible (all ${walking.count} positions tried)`} | ${compared} random positions match the engine | ${problems.length ? problems.join('; ') : 'ok'} | ${words.join(', ')}`);
        notes.forEach(note => console.log(note));
    }
}
process.exit(failed ? 1 : 0);
