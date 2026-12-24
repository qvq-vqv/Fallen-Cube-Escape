#!/usr/bin/env node
/**
 * Proves every Act 1 level (L01-L12) on easy and hard, and checks the numbers players see.
 *
 *   npm run solve              both settings
 *   npm run solve -- hard 9    one setting, one level
 *
 * How it works: a position (Dawn, key, door, enemies, holes, Breaks left) is a node, an action is
 * an edge, and breadth-first search visits nodes in order of distance. So the first win it meets is
 * the shortest, and if it runs out of nodes without a win, no win exists. That second part is the
 * useful one: running it with walking only is how we know a level cannot be cleared by walking.
 *
 * The rules are re-implemented here with flat arrays because the engine is too slow to call
 * millions of times. To keep the copy honest, the script first plays random moves in both this copy
 * and the real GameEngine and compares every position, then replays each solution in the engine.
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
for (const file of ['levels.js', 'game.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { GameEngine } = context.window;

const CELLS = 54;
const WAIT = 4;
const ROTATE = 5;
const BREAK = ROTATE + 18;
const AXES = ['X', 'Y', 'Z'];

const board = new GameEngine();
board.resetRuntimeState();
board.buildTopology();
board.precomputeRotations();
const neighbors = board.cells.map(cell => [0, 1, 2, 3].map(dir => cell.neighbors[dir]));
const rotations = AXES.flatMap(axis => [0, 1, 2].flatMap(layer =>
    ['CW', 'CCW'].map(dir => board.rotationPermutations[axis][layer][dir])));

function describeAction(action) {
    if (action < WAIT) return ['up', 'down', 'left', 'right'][action];
    if (action === WAIT) return 'wait';
    if (action >= BREAK) return `break ${board.describeCell(action - BREAK)}`;
    const turn = action - ROTATE;
    return `turn ${AXES[Math.floor(turn / 6)]}${Math.floor(turn / 2) % 3}${turn % 2 ? 'CCW' : 'CW'}`;
}

function createLevelRules(level, keeperStepsWithKey) {
    const keepers = level.ais.map(ai => ai.type === 'guardian');
    const guardsDoor = level.guardianAggro === 'guardDoor';
    const parent = new Int8Array(CELLS);
    const distance = new Int8Array(CELLS);
    const queue = new Int8Array(CELLS);

    // Fills `parent` / `distance` from an enemy's tile. Enemies never enter holes, the door or an untaken key.
    function flood(state, from) {
        distance.fill(-1);
        distance[from] = 0;
        let tail = 0;
        queue[tail++] = from;
        for (let head = 0; head < tail; head++) {
            for (const next of neighbors[queue[head]]) {
                if (distance[next] >= 0 || state.holes[next] || next === state.exit || (!state.hasKey && next === state.key)) continue;
                distance[next] = distance[queue[head]] + 1;
                parent[next] = queue[head];
                queue[tail++] = next;
            }
        }
    }

    function firstStep(from, to) {
        if (distance[to] <= 0) return from;
        while (parent[to] !== from) to = parent[to];
        return to;
    }

    function stepEnemy(state, index, justMovedKey) {
        const from = state.ais[index];
        if (keepers[index] && !state.hasKey) {
            const dawnOnKeyFace = Math.floor(state.dawn / 9) === Math.floor(state.key / 9);
            if (justMovedKey || !dawnOnKeyFace) return from;
        }
        flood(state, from);
        if (keepers[index] && state.hasKey && guardsDoor && !(distance[state.dawn] > 0 && distance[state.dawn] <= 2)) {
            const doorsteps = neighbors[state.exit].filter(cell => !state.holes[cell]);
            if (doorsteps.includes(from)) return from;
            const best = doorsteps.filter(cell => distance[cell] >= 0)
                .reduce((a, b) => (a === null || distance[b] < distance[a] ? b : a), null);
            return best === null ? from : firstStep(from, best);
        }
        return firstStep(from, state.dawn);
    }

    function start() {
        const holes = new Uint8Array(CELLS);
        (level.voids || []).forEach(coord => { holes[board.resolveCoord(coord)] = 1; });
        return {
            dawn: board.resolveCoord(level.player),
            hasKey: Boolean(level.hasKeyStart),
            key: level.hasKeyStart ? 0 : board.resolveCoord(level.key),
            exit: board.resolveCoord(level.exit),
            breaks: level.breakCharges || 0,
            holes,
            ais: level.ais.map(ai => board.resolveCoord(ai.pos))
        };
    }

    // Returns null when the action is not allowed; otherwise { state, result } with result '', 'win' or 'caught'.
    function apply(previous, action) {
        const state = { ...previous, ais: previous.ais.slice() };
        let justMovedKey = false;
        if (action >= BREAK) {
            const cell = action - BREAK;
            if (!state.breaks || state.holes[cell] || cell === state.dawn || cell === state.exit ||
                (!state.hasKey && cell === state.key) || state.ais.includes(cell)) return null;
            state.holes = state.holes.slice();
            state.holes[cell] = 1;
            state.breaks -= 1;
            return { state, result: '' }; // enemies do not move on a Break
        }
        if (action < WAIT) {
            const next = neighbors[state.dawn][action];
            if (state.holes[next]) return null;
            state.dawn = next;
        } else if (action >= ROTATE) {
            if (!level.rotationEnabled) return null;
            const turn = rotations[action - ROTATE];
            justMovedKey = !state.hasKey && turn[state.key] !== state.key;
            state.dawn = turn[state.dawn];
            if (!state.hasKey) state.key = turn[state.key];
            state.exit = turn[state.exit];
            state.ais = state.ais.map(cell => turn[cell]);
            const holes = new Uint8Array(CELLS);
            for (let cell = 0; cell < CELLS; cell++) if (state.holes[cell]) holes[turn[cell]] = 1;
            state.holes = holes;
        }
        if (!state.hasKey && state.dawn === state.key) {
            state.hasKey = true;
            state.key = 0;
        }
        if (state.ais.includes(state.dawn)) return { state, result: 'caught' };
        if (state.hasKey && state.dawn === state.exit) return { state, result: 'win' };
        for (let step = 0; step < 2; step++) {
            for (let i = 0; i < state.ais.length; i++) {
                if (step === 1 && !(keepers[i] && state.hasKey && keeperStepsWithKey >= 2)) continue;
                state.ais[i] = stepEnemy(state, i, justMovedKey && step === 0 && i === 0);
                if (state.ais[i] === state.dawn) return { state, result: 'caught' };
            }
        }
        return { state, result: '' };
    }

    return { start, apply };
}

function keyOf(state) {
    let holes = '';
    for (let i = 0; i < CELLS; i += 9) {
        let bits = 0;
        for (let j = 0; j < 9; j++) bits = bits * 2 + state.holes[i + j];
        holes += String.fromCharCode(bits);
    }
    return String.fromCharCode(state.dawn, state.hasKey ? 99 : state.key, state.exit, state.breaks, ...state.ais) + holes;
}

function search(rules, { tools = true, maxTurns = Infinity, maxRotations = Infinity } = {}) {
    const countRotations = maxRotations !== Infinity;
    const first = { state: rules.start(), from: null, action: -1, rotations: 0 };
    if (!tools) first.state.breaks = 0;
    const seen = new Set([keyOf(first.state) + (countRotations ? '0' : '')]);
    let frontier = [first];
    for (let turns = 1; frontier.length && turns <= maxTurns; turns++) {
        const next = [];
        for (const node of frontier) {
            const last = node.state.breaks ? BREAK + CELLS : BREAK;
            for (let action = 0; action < last; action++) {
                const isRotation = action >= ROTATE && action < BREAK;
                if (isRotation && (!tools || node.rotations >= maxRotations)) continue;
                const outcome = rules.apply(node.state, action);
                if (!outcome || outcome.result === 'caught') continue;
                const child = { state: outcome.state, from: node, action, rotations: node.rotations + (isRotation ? 1 : 0) };
                if (outcome.result === 'win') {
                    const actions = [];
                    for (let n = child; n.from; n = n.from) actions.unshift(n.action);
                    return { turns, rotations: child.rotations, actions, positions: seen.size };
                }
                const key = keyOf(outcome.state) + (countRotations ? child.rotations : '');
                if (seen.has(key)) continue;
                seen.add(key);
                next.push(child);
            }
        }
        frontier = next;
    }
    return { turns: null, positions: seen.size };
}

// Performs one action in the real engine, the way scheduleActOneEnemyStep does, minus the animation delays.
function createEngine(difficulty, levelIndex) {
    const engine = new GameEngine();
    engine.updateUI = () => {}; // there is no page here
    engine.setDifficulty(difficulty);
    engine.skipTutorials = true; // guided steps refuse every other input
    engine.initLevel(levelIndex);
    engine.realtimeMode = true;
    engine.gameState = 'playing';
    engine.l03RollbackTriggered = true;
    engine.triggerVictory = () => { engine.gameState = 'win'; };
    engine.triggerGameOver = () => { engine.gameState = 'gameover'; };
    engine.scheduleActOneEnemyStep = () => {
        engine.checkCollisions();
        if (engine.gameState !== 'playing') return;
        engine.ais.forEach(ai => { if (engine.gameState === 'playing') engine.moveAIRealtime(ai); });
        if (engine.hasKey && engine.getKeeperStepsWithKey() >= 2) {
            engine.ais.forEach(ai => { if (engine.gameState === 'playing' && ai.type === 'guardian') engine.moveAIRealtime(ai, 2); });
        }
    };
    return engine;
}

function playInEngine(engine, action) {
    engine.realtimePaused = false;
    if (action < WAIT) engine.movePlayerRealtime(neighbors[engine.playerPos][action]);
    else if (action === WAIT) engine.skipTurn();
    else if (action >= BREAK) engine.placeBreak(action - BREAK);
    else {
        const turn = action - ROTATE;
        engine.rotateLayer(AXES[Math.floor(turn / 6)], Math.floor(turn / 2) % 3, turn % 2 ? 'CCW' : 'CW');
    }
}

function assertSame(engine, state, where) {
    const mine = [state.dawn, state.hasKey, state.hasKey ? null : state.key, state.exit, state.breaks, state.ais.join()].join('|');
    const real = [engine.playerPos, engine.hasKey, engine.keyPos, engine.exitPos, engine.breakCharges, engine.ais.map(ai => ai.pos).join()].join('|');
    if (mine !== real) throw new Error(`${where}: solver copy and engine disagree (${mine} vs ${real})`);
}

// Random play in both, compared after every action. Also checks that the red tiles tell the truth.
function crossCheck(rules, difficulty, levelIndex, rounds) {
    let compared = 0;
    for (let round = 0; round < rounds; round++) {
        const engine = createEngine(difficulty, levelIndex);
        let state = rules.start();
        for (let i = 0; i < 25; i++) {
            const danger = engine.getActOneDangerCells();
            const options = [];
            for (let action = 0; action < BREAK + CELLS; action++) {
                const outcome = rules.apply(state, action);
                if (!outcome) continue;
                options.push([action, outcome]);
                if (action < WAIT && outcome.result !== 'win' && !state.ais.includes(neighbors[state.dawn][action])) {
                    const cell = neighbors[state.dawn][action];
                    if (danger.has(cell) !== (outcome.result === 'caught')) {
                        throw new Error(`${engine.currentLevel.id} ${difficulty}: red tile is wrong at ${engine.describeCell(cell)}`);
                    }
                }
            }
            const safe = options.filter(([, outcome]) => outcome.result !== 'caught');
            const moves = safe.filter(([action]) => action < WAIT);
            const pool = Math.random() < 0.6 && moves.length ? moves : (safe.length ? safe : options);
            const [action, outcome] = pool[Math.floor(Math.random() * pool.length)];
            playInEngine(engine, action);
            const expected = outcome.result === 'win' ? 'win' : (outcome.result === 'caught' ? 'gameover' : 'playing');
            if (engine.gameState !== expected) throw new Error(`${engine.currentLevel.id} ${difficulty}: ${describeAction(action)} gave ${engine.gameState}, expected ${expected}`);
            if (expected !== 'playing') break;
            state = outcome.state;
            assertSame(engine, state, `${engine.currentLevel.id} ${difficulty} after ${describeAction(action)}`);
            compared += 1;
        }
    }
    return compared;
}

const args = process.argv.slice(2);
const settings = args.includes('easy') ? ['easy'] : (args.includes('hard') ? ['hard'] : ['easy', 'hard']);
const onlyLevel = Number(args.find(arg => /^\d+$/.test(arg)) || 0);
let failed = false;

for (const difficulty of settings) {
    console.log(`\n${difficulty}: Keeper moves ${context.window.DAWN_DIFFICULTIES[difficulty].keeperStepsWithKey} with the key taken`);
    context.window.createLevelBook(difficulty).slice(0, 12).forEach((level, index) => {
        if (onlyLevel && onlyLevel !== index + 1) return;
        const rules = createLevelRules(level, context.window.DAWN_DIFFICULTIES[difficulty].keeperStepsWithKey);
        const compared = crossCheck(rules, difficulty, index, 60);
        const walking = search(rules, { tools: false });
        let best = search(rules);
        // Among equally short solutions, show the one with the fewest turns of the cube.
        for (let limit = 0; best.turns && limit < best.rotations; limit++) {
            const fewer = search(rules, { maxTurns: best.turns, maxRotations: limit });
            if (fewer.turns) best = fewer;
        }
        const problems = [];
        if (!best.turns) problems.push('no solution');
        else {
            const engine = createEngine(difficulty, index);
            best.actions.forEach(action => playInEngine(engine, action));
            if (engine.gameState !== 'win') problems.push('solution does not win in the engine');
            if (best.turns !== level.bestTurns) problems.push(`bestTurns should be ${best.turns}, is ${level.bestTurns}`);
            if (best.rotations !== level.bestRotations) problems.push(`bestRotations should be ${best.rotations}, is ${level.bestRotations}`);
        }
        // Hard's promise: from L04, where turning is taught, walking alone never gets you out.
        if (difficulty === 'hard' && index >= 3 && walking.turns) problems.push(`can be walked in ${walking.turns}`);
        if (problems.length) failed = true;
        console.log([
            level.id,
            `best ${best.turns} (${best.rotations} turned)`,
            walking.turns ? `walking alone ${walking.turns}` : `walking alone impossible (all ${walking.positions} positions tried)`,
            `${compared} random positions match the engine`,
            problems.length ? `FAIL: ${problems.join('; ')}` : 'ok',
            (best.actions || []).map(describeAction).join(', ')
        ].join(' | '));
    });
}
process.exit(failed ? 1 : 0);
