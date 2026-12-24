/**
 * Act 2 (L13 on): vines, on a 4x4 cube. Loads before levels.js, which appends this list to Act 1.
 *
 * Tiles are written the way you would point at them: face, row, column, counted from 1.
 *   U top  D bottom  L left  R right  F front  B back,  so 'F23' = front face, row 2, column 3.
 *
 * What a vine level may set, on top of the Act 1 fields:
 *   stepBased      one action from the player, then one step from every enemy (as in Act 1)
 *   vineSources    roots. Any vine that cannot reach a root through other vines withers.
 *   vineCells      young vines: they stop Dawn, enemies walk through
 *   hardVines      old vines: they stop everyone
 *   turnLimit      how many turns of the cube this level allows (left out = no limit)
 *   vineGrowEvery  vines take one more ring of tiles every N actions; 0 = they never grow
 *   viewCell       the camera opens facing this tile instead of Dawn's
 *   hard: {...}    the fields that differ on the hard setting
 *
 * After changing a board, run `npm run solve:act2`. It re-proves every level on both settings and
 * checks that the idea a level is about is really needed to win it.
 */
(function () {
    const FACES = 'UDLRFB';
    const at = name => ({ face: FACES.indexOf(name[0]), row: Number(name[1]) - 1, col: Number(name[2]) - 1 });
    const cells = names => names.split(' ').filter(Boolean).map(at);
    const chapter = { zh: '第二幕 · 藤', en: 'Act II · Vines' };

    const say = (zh, en, extra = {}) => ({
        type: 'dialog', text: { zh, en }, tone: 'system', speaker: '系统广播', ...extra
    });
    // The step only passes once a turn has really cut something.
    const cut = (zh, en, extra = {}) => ({
        type: 'twist', text: { zh, en }, tone: 'system', speaker: '系统广播', allowAnyTwist: true, needsCut: true, ...extra
    });

    const growthGuide = (zh, en) => [
        say(`从这里开始，藤会长。你每动${zh}次，它往外长一圈。`,
            `From here on, the vines grow: one ring for every ${en} things you do.`),
        say('走、拧、等，都算动一次。冒芽的格子，就是它下一圈要占的。',
            'Walking, turning and waiting all count. The sprouting tiles are the ones it takes next.')
    ];

    const growthCue = (zh, en, goalZh, goalEn) => ({
        icon: '长',
        cue: { zh: `每动${zh}次长一圈`, en: `A ring every ${en}` },
        goal: { zh: goalZh, en: goalEn },
        tip: { zh: '冒芽的格子是下一圈', en: 'Sprouts show the next ring' },
        visual: 'vine'
    });

    const walksThrough = say('藤只挡 Dawn，不挡它。它会从藤里直接穿过来。',
        'Vines stop Dawn. They don\'t stop this. It walks straight through.');

    // ---- Group 1: cut the root ------------------------------------------------------------

    const levels = [
        {
            title: { zh: 'L13 从根上断', en: 'L13 Cut the Root' },
            concept: {
                zh: '所有的藤都长在一个根上。拧一层，把根和钥匙拧开，剩下的自己会枯。',
                en: 'Every vine here hangs on one root. Turn a layer, part the root from the key, and the rest withers.'
            },
            tutorial: {
                icon: '藤',
                cue: { zh: '断了根就枯', en: 'No root, no vine' },
                goal: { zh: '在根和钥匙之间拧一层。', en: 'Turn a layer between the root and the key.' },
                tip: { zh: '藤挡 Dawn', en: 'Vines stop Dawn' },
                visual: 'vine'
            },
            helper: [
                { zh: '断了根就枯', en: 'No root, no vine' },
                { zh: '拧一层，把根和钥匙拧开。', en: 'Turn a layer that parts the root from the key.' }
            ],
            tutorialSteps: [
                say('门后面还是一个魔方，只是更大：一边四格，一个方向四层。',
                    'Behind the door is another cube, a bigger one: four tiles to a side, four layers each way.'),
                say('藤都从这个根长出来。它挡住 Dawn，也缠住了钥匙。',
                    'Every vine grows from this root. They block Dawn, and they have the key.',
                    { focusCell: at('R11') }),
                cut('在根和钥匙之间拧一层。连不到根的藤会枯。',
                    'Turn a layer between the root and the key. Vines that lose the root wither.',
                    { focusCell: at('F14') })
            ],
            vineGrowEvery: 0,
            bestTurns: 7,
            bestRotations: 2,
            viewCell: at('F22'),
            player: at('U41'),
            key: at('F33'),
            exit: at('F41'),
            validation: { solvable: true, mustUseRotation: true, hasThreats: false },
            vineSources: cells('R11'),
            vineCells: cells('F14 F24 F23 F22 F32 F33 F34'),
            ais: []
        },
        {
            title: { zh: 'L14 里面那一层', en: 'L14 The Layer Inside' },
            concept: {
                zh: '根在正中间，拧外面两层碰不到它。四阶魔方多出来的，就是里面那两层。',
                en: 'The root sits in the middle, out of reach of the outer layers. A 4x4 has two more layers inside.'
            },
            tutorial: {
                icon: '里',
                cue: { zh: '里层也能拧', en: 'Inner layers turn' },
                goal: { zh: '拧里面的一层，把钥匙从根上拧开。', en: 'Turn an inner layer to part the key from the root.' },
                tip: { zh: '按住中间的格子拖', en: 'Drag a middle tile' },
                visual: 'vine'
            },
            helper: [
                { zh: '里层也能拧', en: 'Inner layers turn too' },
                { zh: '按住中间的格子拖。', en: 'Hold a middle tile and drag.' }
            ],
            tutorialSteps: [
                say('这次根在正中间。最外面的层怎么拧，它和钥匙都一起走。',
                    'This root sits in the middle. Turn an outer layer and it still holds the key.',
                    { focusCell: at('F23') }),
                cut('按住中间的格子拖。里面的两层，也能单独拧。',
                    'Hold a middle tile and drag. The two inner layers turn on their own too.',
                    { focusCell: at('F22') })
            ],
            vineGrowEvery: 0,
            bestTurns: 6,
            bestRotations: 1,
            viewCell: at('F22'),
            player: at('U31'),
            key: at('F32'),
            exit: at('F14'),
            validation: { solvable: true, mustUseRotation: true, mustUseInnerLayer: true, hasThreats: false },
            vineSources: cells('F23'),
            vineCells: cells('F13 F22 F32 F31 F42 F24 F33 R21'),
            ais: []
        },
        {
            title: { zh: 'L15 它不怕藤', en: 'L15 It Walks Right Through' },
            concept: {
                zh: '藤只挡 Dawn。追她的那个，从藤里直接穿过来。',
                en: 'Vines only stop Dawn. The thing chasing her walks straight through them.'
            },
            tutorial: {
                icon: '穿',
                cue: { zh: '藤挡不住它', en: 'Vines won\'t stop it' },
                goal: { zh: '剪断里面的根，在它追上之前拿钥匙进门。', en: 'Cut the inner root, then get the key and get out before it arrives.' },
                tip: { zh: '拧一次，它也走一步', en: 'A turn gives it a step' },
                visual: 'vineThreat'
            },
            helper: [
                { zh: '藤挡不住它', en: 'Vines won\'t stop it' },
                { zh: '拧一次，它也走一步。', en: 'Every turn gives it a step.' }
            ],
            tutorialSteps: [walksThrough],
            vineGrowEvery: 0,
            bestTurns: 6,
            bestRotations: 2,
            viewCell: at('R22'),
            player: at('U11'),
            key: at('R23'),
            exit: at('F24'),
            validation: { solvable: true, mustUseRotation: true, mustUseInnerLayer: true, hasThreats: true },
            vineSources: cells('R32'),
            vineCells: cells('R21 R23 R31 R33 R41 R42 R43 R44'),
            ais: [{ type: 'chaser', pos: at('F14') }],
            hard: {
                turnLimit: 1,
                bestTurns: 8,
                bestRotations: 1,
                tutorialSteps: [
                    walksThrough,
                    say('从这关起，能拧的次数有限。左下角写着还剩几次。',
                        'From this level on, turns are rationed. The corner card says how many are left.')
                ]
            }
        },

        // ---- Group 2: it grows --------------------------------------------------------------

        {
            title: { zh: 'L16 它会长', en: 'L16 It Grows' },
            concept: {
                zh: '现在路是通的。再等一会儿就不是了。',
                en: 'The way is open. Give it a minute and it won\'t be.'
            },
            tutorial: growthCue('三', 'three', '在藤合拢之前剪断它，拿钥匙进门。',
                'Cut it before it closes in, then get the key and get out.'),
            helper: [
                { zh: '它会长', en: 'It grows' },
                { zh: '每动三次，藤往外长一圈。', en: 'Every three actions, one more ring.' }
            ],
            tutorialSteps: growthGuide('三', 'three'),
            vineGrowEvery: 3,
            bestTurns: 6,
            bestRotations: 1,
            viewCell: at('F22'),
            player: at('R24'),
            key: at('R21'),
            exit: at('F41'),
            validation: { solvable: true, mustUseRotation: true, mustBeatGrowth: true, hasThreats: false },
            vineSources: cells('F22'),
            vineCells: cells('F23'),
            ais: [],
            hard: {
                vineGrowEvery: 2,
                turnLimit: 1,
                tutorial: growthCue('两', 'two', '在藤合拢之前剪断它，拿钥匙进门。', 'Cut it before it closes in, then get the key and get out.'),
                helper: [
                    { zh: '它会长', en: 'It grows' },
                    { zh: '每动两次，藤往外长一圈。', en: 'Every two actions, one more ring.' }
                ],
                tutorialSteps: growthGuide('两', 'two')
            }
        },
        {
            title: { zh: 'L17 剪早了', en: 'L17 Too Early' },
            concept: {
                zh: '根还在，剪掉的就会再长回来。剪一次，只是买一点时间。',
                en: 'Leave the root and it all comes back. A cut only buys time.'
            },
            tutorial: growthCue('三', 'three', '挑好时候再剪。试试只拧一次就出去。', 'Pick your moment. See if one turn is enough.'),
            helper: [
                { zh: '剪一次，买一点时间', en: 'A cut buys time' },
                { zh: '一开局就剪，它会再长回来。先走，再剪。', en: 'Cut right away and it grows back. Walk first, then cut.' }
            ],
            vineGrowEvery: 3,
            bestTurns: 6,
            bestRotations: 2,
            validation: { solvable: true, mustUseRotation: true, mustBeatGrowth: true, singleTurnMustWait: true, hasThreats: false },
            viewCell: at('F22'),
            player: at('R41'),
            key: at('U32'),
            exit: at('F21'),
            vineSources: cells('R13 F23'),
            vineCells: cells('U24 U34 F33'),
            ais: [],
            hard: {
                vineGrowEvery: 2,
                turnLimit: 2,
                tutorial: growthCue('两', 'two', '只能拧两次，每一次都要剪在点上。', 'Two turns only. Make each one count.'),
                helper: [
                    { zh: '剪一次，买一点时间', en: 'A cut buys time' },
                    { zh: '只能拧两次。别一开局就用掉。', en: 'Two turns only. Do not spend one straight away.' }
                ]
            }
        },
        {
            title: { zh: 'L18 两头都在长', en: 'L18 Both Sides' },
            concept: {
                zh: '两个根，一个会走路的。你慢一步，三样东西都往前挪一步。',
                en: 'Two roots and one thing with legs. Every step you waste, all three move up.'
            },
            tutorial: growthCue('三', 'three', '一次剪断要紧的那边，别让追击者堵住门。', 'Cut the side that matters, and don\'t let the chaser reach the door first.'),
            helper: [
                { zh: '先看哪边要紧', en: 'Which side matters?' },
                { zh: '两边都在长，它也在走。剪一边就够。', en: 'Both sides grow and it keeps walking. One cut is enough.' }
            ],
            vineGrowEvery: 3,
            bestTurns: 6,
            bestRotations: 1,
            validation: { solvable: true, mustUseRotation: true, mustUseInnerLayer: true, mustBeatGrowth: true, hasThreats: true },
            viewCell: at('U33'),
            player: at('R33'),
            key: at('U32'),
            exit: at('U11'),
            vineSources: cells('U23 F34'),
            vineCells: cells('U13 U33 R31 F33'),
            ais: [{ type: 'chaser', pos: at('B14') }],
            hard: {
                vineGrowEvery: 2,
                turnLimit: 1,
                bestTurns: 10,
                tutorial: growthCue('两', 'two', '只能拧一次，剪断要紧的那边。', 'One turn only. Cut the side that matters.')
            }
        },

        // ---- Group 3: old vines, a wall for everyone ------------------------------------------

        {
            title: { zh: 'L19 老藤', en: 'L19 Old Growth' },
            concept: {
                zh: '老藤又硬又带刺，谁都过不去。追击者也得绕路。这一根，留着比剪了好。',
                en: 'Old vines are hard and full of thorns. Nobody gets through, the chaser included. This one is worth keeping.'
            },
            tutorial: {
                icon: '刺',
                cue: { zh: '老藤谁都挡', en: 'Old vines stop all' },
                goal: { zh: '剪断缠着钥匙的嫩藤，留下挡住追击者的老藤。', en: 'Cut the young vine on the key. Keep the old one that holds the chaser back.' },
                tip: { zh: '带刺的别剪断', en: 'Keep the thorns' },
                visual: 'vineThreat'
            },
            helper: [
                { zh: '老藤谁都挡', en: 'Old vines stop everyone' },
                { zh: '带刺的那条，追击者也过不来。先别剪断它。', en: 'The chaser can\'t get past the thorny one either. Leave it standing.' }
            ],
            tutorialSteps: [
                say('带刺、发黄的是老藤。它谁都挡，追击者也过不来。',
                    'The pale, thorny one is an old vine. It stops everyone, the chaser too.',
                    { focusCell: at('U32') }),
                say('嫩藤还是老样子，只挡 Dawn。所以：哪条剪，哪条留？',
                    'Young vines are the same as ever and only stop Dawn. So: which goes, which stays?')
            ],
            vineGrowEvery: 0,
            bestTurns: 6,
            bestRotations: 2,
            validation: { solvable: true, mustUseRotation: true, hasThreats: true },
            viewCell: at('R22'),
            player: at('U44'),
            key: at('R43'),
            exit: at('U11'),
            vineSources: cells('U32 R42'),
            vineCells: cells('R32 R43'),
            hardVines: cells('U31 U32 D21 L13 L23 L33 L43'),
            ais: [{ type: 'chaser', pos: at('L14') }],
            hard: { turnLimit: 1, bestTurns: 7, bestRotations: 1 }
        },
        {
            title: { zh: 'L20 会走的墙', en: 'L20 The Wall That Moves' },
            concept: {
                zh: '老藤站错了地方。那就把它拧到追击者面前去。',
                en: 'The old vine is standing in the wrong place. So turn it into the chasers\' way.'
            },
            tutorial: {
                icon: '墙',
                cue: { zh: '把墙拧过去', en: 'Turn the wall' },
                goal: { zh: '把老藤拧到追击者和 Dawn 中间。', en: 'Turn the old vine in between Dawn and the chasers.' },
                tip: { zh: '根跟着一起走，它就不会枯', en: 'It lives if its root comes along' },
                visual: 'vineThreat'
            },
            helper: [
                { zh: '墙也能拧', en: 'Walls turn too' },
                { zh: '找一拧：钥匙松开，墙也到位。根跟着走，老藤就不会枯。', en: 'Find one turn that frees the key and moves the wall. Bring its root along and the old vine lives.' }
            ],
            vineGrowEvery: 0,
            bestTurns: 7,
            bestRotations: 1,
            validation: { solvable: true, mustUseRotation: true, hasThreats: true },
            viewCell: at('F23'),
            player: at('F33'),
            key: at('U13'),
            exit: at('R11'),
            vineSources: cells('R14 F13'),
            vineCells: cells('U13 U14 U23 R13'),
            hardVines: cells('F13 F14 F24'),
            ais: [{ type: 'chaser', pos: at('U21') }, { type: 'chaser', pos: at('B11') }],
            hard: { turnLimit: 1 }
        },
        {
            title: { zh: 'L21 留一条', en: 'L21 Leave One Standing' },
            concept: {
                zh: '一条缠着钥匙，一条挡着追击者，两条都在长。只剪该剪的那条。',
                en: 'One vine holds the key, one holds off a chaser, and both are growing. Cut only the one you mean to.'
            },
            tutorial: growthCue('三', 'three', '剪断缠着钥匙的那条，让老藤替你挡着。', 'Cut the one on the key and let the old vine cover you.'),
            helper: [
                { zh: '剪一条，留一条', en: 'Cut one, keep one' },
                { zh: '老藤也会往外长嫩藤。嫩的只挡 Dawn。', en: 'Old vines put out young ones as well. Those only stop Dawn.' }
            ],
            vineGrowEvery: 3,
            bestTurns: 6,
            bestRotations: 1,
            validation: { solvable: true, mustUseRotation: true, mustBeatGrowth: true, hasThreats: true },
            viewCell: at('F32'),
            player: at('F44'),
            key: at('F32'),
            exit: at('U41'),
            vineSources: cells('D22 F31'),
            vineCells: cells('F32 F41'),
            hardVines: cells('D21 D22 L13 L23 L33 L43'),
            ais: [{ type: 'chaser', pos: at('F22') }, { type: 'chaser', pos: at('D32') }],
            hard: {
                vineGrowEvery: 2,
                turnLimit: 1,
                tutorial: growthCue('两', 'two', '只能拧一次：剪断缠着钥匙的，留下老藤。', 'One turn: cut the vine on the key and keep the old one.')
            }
        },

        // ---- Finale: all of it at once -------------------------------------------------------

        {
            title: { zh: 'L22 花园', en: 'L22 The Garden' },
            concept: {
                zh: '三个根，一个追击者，一个守钥者。前面学过的，这里都用得上。',
                en: 'Three roots, a chaser and a Keeper. Everything so far, all in one place.'
            },
            tutorial: growthCue('三', 'three', '剪断缠着钥匙的，留下能挡的，在藤合拢前进门。', 'Cut what holds the key, keep what covers you, and leave before it closes in.'),
            helper: [
                { zh: '先看三个根', en: 'Find the three roots' },
                { zh: '哪条剪，哪条留，什么时候动手。想好再走。', en: 'Which to cut, which to keep, and when. Decide, then move.' }
            ],
            vineGrowEvery: 3,
            bestTurns: 7,
            bestRotations: 2,
            validation: { solvable: true, mustUseRotation: true, mustBeatGrowth: true, hasThreats: true },
            actFinale: true,
            finaleMessage: {
                zh: '门开了。外面还不是家，但有光，一点一点的，很远。',
                en: 'The door opens. It isn\'t home yet, but there are lights out there. Small ones, far away.'
            },
            viewCell: at('U33'),
            player: at('U44'),
            key: at('U32'),
            exit: at('F44'),
            vineSources: cells('U13 F12 B11'),
            vineCells: cells('U22 U23 U32 U42 F11 F22'),
            hardVines: cells('R11 R12 R13 R14 F14 B11'),
            ais: [{ type: 'chaser', pos: at('R22') }, { type: 'guardian', pos: at('L12') }],
            hard: {
                vineGrowEvery: 2,
                turnLimit: 2,
                tutorial: growthCue('两', 'two', '只能拧两次。剪断缠着钥匙的，留下能挡的。', 'Two turns. Cut what holds the key and keep what covers you.')
            }
        }

    ];

    window.DAWN_ACT_TWO_LEVELS = levels.map(level => ({
        chapter,
        size: 4,
        stepBased: true,
        rotationEnabled: true,
        ...level
    }));

    // Playtest door: on localhost and on Vercel previews, opening the game with ?act=2 starts at L13
    // without clearing Act 1 first. The live site and itch ignore it, and existing saves are left alone.
    const host = typeof location === 'undefined' ? '' : location.hostname;
    const isPreview = /^(localhost|127\.0\.0\.1)$/.test(host) || /^dawn-cube-escape-.+\.vercel\.app$/.test(host);
    if (isPreview && new URLSearchParams(location.search).get('act') === '2') {
        ['', ':hard'].forEach(setting => {
            if (localStorage.getItem(`dimensionHackActTwoUnlocked${setting}`)) return;
            localStorage.setItem(`dimensionHackActTwoUnlocked${setting}`, 'true');
            localStorage.setItem(`dimensionHackUnlockedActs${setting}`, '[1,2]');
            localStorage.setItem(`dimensionHackCompletedLevels${setting}`, JSON.stringify([...Array(12).keys()]));
        });
    }
})();
