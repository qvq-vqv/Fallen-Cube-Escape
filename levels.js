/**
 * 黎明魔方关卡书
 * 关卡数据独立于 GameEngine，方便扩展到 100 关并做批量校验。
 */

(function () {
    // Two settings share one level list. Easy is the base data; a level may carry a `hard` block
    // with only the fields that differ. keeperStepsWithKey is how many tiles the Keeper moves
    // per Dawn action in Act 1 once the key is taken.
    // After changing a level or these numbers, run `npm run solve` (tools/solve-act1.js):
    // it re-proves every Act 1 level and checks bestTurns / bestRotations.
    const DIFFICULTIES = {
        easy: { keeperStepsWithKey: 1 },
        hard: { keeperStepsWithKey: 2 }
    };

    function getActForLevel(number) {
        if (number <= 12) return 1;
        if (number <= 40) return 2;
        if (number <= 60) return 3;
        if (number <= 80) return 4;
        return 5;
    }

    function inferMechanicTags(level) {
        const tags = new Set(level.mechanicTags || []);
        if (level.rotationEnabled) tags.add('rotation');
        if (level.key) tags.add('key');
        if (level.exit) tags.add('exit');
        if (level.bridges?.length) tags.add('portal');
        if (level.voids?.length) tags.add('void');
        if (level.patchCharges) tags.add('patch');
        if (level.beaconCharges) tags.add('beacon');
        if (level.breakCharges) tags.add('break');
        if (level.vineSources?.length) tags.add('vine');
        if (level.vineSources?.length && level.vineGrowEvery !== 0) tags.add('vine-grow');
        if (level.hardVines?.length) tags.add('hard-vine');
        if (level.ais?.some(ai => ai.type === 'chaser')) tags.add('chaser');
        if (level.ais?.some(ai => ai.type === 'guardian')) tags.add('guardian');
        if (level.guardianAggro === 'guardDoor') tags.add('guard-door');
        if (level.hasKeyStart) tags.add('start-with-key');
        if (level.actFinale) tags.add('act-finale');
        return [...tags];
    }

    function inferDifficulty(level, number) {
        const enemyScore = (level.ais || []).reduce((score, ai) => {
            if (ai.type === 'guardian') return score + 2;
            if (ai.type === 'ambusher') return score + 2;
            return score + 1;
        }, 0);
        const toolScore = (level.bridges?.length || 0) +
            (level.voids?.length ? 1 : 0) +
            (level.patchCharges ? 1 : 0) +
            (level.beaconCharges ? 1 : 0) +
            (level.breakCharges ? 1 : 0);
        const rotationScore = level.rotationEnabled ? 1 : 0;
        return level.difficulty || Math.max(1, Math.min(10, Math.ceil(number / 12) + enemyScore + toolScore + rotationScore - 1));
    }

    function createFingerprint(level) {
        const enemySig = (level.ais || [])
            .map(ai => ai.type)
            .sort()
            .join('+') || 'none';
        const tags = (level.mechanicTags || []).join('+') || 'basic';
        return [
            `N${level.size || 3}`,
            tags,
            enemySig,
            `b${level.bridges?.length || 0}`,
            `v${level.voids?.length || 0}`,
            `p${level.patchCharges || 0}`,
            `q${level.beaconCharges || 0}`,
            `x${level.breakCharges || 0}`,
            `w${level.vineSources?.length || 0}.${level.vineCells?.length || 0}.${level.hardVines?.length || 0}`,
            `r${level.rotationEnabled ? 1 : 0}`,
            level.guardianAggro || 'none'
        ].join('|');
    }

    function textOf(field) {
        if (field && typeof field === 'object') {
            return field.zh || field.en || '';
        }
        return field || '';
    }

    const tutorialStepsConfig = {
        L01: [
            {
                type: 'look',
                text: {
                    zh: '按住画面拖动，转一转魔方。',
                    en: 'Drag to turn the cube.'
                },
                angleThreshold: 1.2,
                focusCell: { face: 1, row: 1, col: 1 },
                focus: { x: 50, y: 46 },
                tone: 'steady'
            },
            {
                type: 'dialog',
                text: {
                    zh: '这是出口。把 Dawn 带到这里。',
                    en: 'That\'s the exit. Get Dawn here.'
                },
                focusCell: { face: 0, row: 2, col: 1 },
                highlightTarget: 'exit',
                focus: { x: 52, y: 42 },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'zoom',
                text: {
                    zh: '滚轮或双指捏合，拉远看全貌。',
                    en: 'Scroll or pinch out to see the whole cube.'
                },
                distanceThreshold: 1.5,
                focusCell: { face: 1, row: 1, col: 1 },
                focus: { x: 50, y: 46 },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'move',
                text: {
                    zh: '点 Dawn 旁边发亮的格子，她就走过去。',
                    en: 'Tap a glowing tile next to Dawn to walk there.'
                },
                targetCell: { face: 1, row: 0, col: 1 },
                focusCell: { face: 1, row: 0, col: 1 },
                focus: { x: 50, y: 43 },
                tone: 'steady'
            },
            {
                type: 'dialog',
                text: {
                    zh: '棱不是墙。走到边上，接着点隔壁那一面。',
                    en: 'Edges aren\'t walls. Keep going onto the next face.'
                },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'esc',
                text: {
                    zh: '按 Esc 或左上角 ☰，可以暂停、重来、回菜单。',
                    en: 'Press Esc or ☰ (top-left) to pause, restart, or go back to the menu.'
                },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'closeEsc',
                text: {
                    zh: '再按一次 Esc，或点「继续游戏」。',
                    en: 'Press Esc again, or tap "Resume".'
                },
                tone: 'system',
                speaker: '系统广播'
            }
        ],
        L02: [
            {
                type: 'dialog',
                text: {
                    zh: '这是钥匙。',
                    en: 'That\'s the key.'
                },
                openComms: true,
                focusCell: { face: 4, row: 1, col: 0 },
                highlightTarget: 'key',
                focus: { x: 48, y: 42 },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'dialog',
                text: {
                    zh: '没拿钥匙，门不会开。',
                    en: 'No key, no door.'
                },
                focusCell: { face: 1, row: 1, col: 1 },
                highlightTarget: 'exit',
                tone: 'system',
                speaker: '系统广播'
            }
        ],
        L03: [
            {
                type: 'dialog',
                text: {
                    zh: '你走一步，它走一步。',
                    en: 'You move, it moves.'
                },
                focusCell: { face: 0, row: 0, col: 1 },
                focus: { x: 52, y: 40 },
                warning: true,
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'dialog',
                text: {
                    zh: '红格是它下一步能踩到的地方。',
                    en: 'Red tiles are where it can step next.'
                },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'dialog',
                text: {
                    zh: '走错了？点左上角 ↶ 退一步。',
                    en: 'Wrong move? Tap ↶ (top-left) to go back one.'
                },
                tone: 'system',
                speaker: '系统广播'
            }
        ],
        L04: [
            {
                type: 'dialog',
                text: {
                    zh: '“这地板怎么一直在晃……”',
                    en: '"Why does this floor keep wobbling..."'
                },
                tone: 'worry'
            },
            {
                type: 'dialog',
                text: {
                    zh: '“……等等，这一层是不是能转？”',
                    en: '"...Wait. Does this layer turn?"'
                },
                tone: 'steady'
            },
            {
                type: 'dialog',
                text: {
                    zh: '“钥匙在那边一块孤零零的地上，我过不去。”',
                    en: '"The key\'s on a patch of floor I can\'t reach."'
                },
                tone: 'steady'
            },
            {
                type: 'dialog',
                text: {
                    zh: '长按一个格子，出现十字箭头后拖动，那一层就会转。（键盘：按住 Shift 拖）',
                    en: 'Long-press a tile. When the cross arrows show, drag to turn that layer. (Keyboard: hold Shift and drag.)'
                },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'twist',
                text: {
                    zh: '试试看。',
                    en: 'Give it a try.'
                },
                allowAnyTwist: true,
                focusCell: { face: 4, row: 1, col: 1 },
                focus: { x: 50, y: 40 },
                tone: 'system',
                speaker: '系统广播'
            }
        ],


        L06: [
            {
                type: 'dialog',
                text: {
                    zh: '黄色的是守钥者。Dawn 不上钥匙那一面，它就不动。',
                    en: 'The yellow one is the Keeper. It stays put until Dawn steps onto the key\'s face.'
                },
                focusCell: { face: 4, row: 1, col: 2 },
                focus: { x: 50, y: 40 },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'dialog',
                text: {
                    zh: 'Dawn 一上那一面，它就跟过来。钥匙被拿走后，它会一直追。',
                    en: 'Once Dawn is on that face, it follows. After the key is taken, it never stops chasing.'
                },
                tone: 'system',
                speaker: '系统广播'
            }
        ],

        L07: [
            {
                type: 'dialog',
                text: {
                    zh: '“工具箱亮了个『碎解』。听起来很不安全，正好。”',
                    en: '"A Break tool lit up. Sounds unsafe. Perfect."'
                },
                tone: 'steady'
            },
            {
                type: 'dialog',
                text: {
                    zh: '碎解能拆掉一个格子，拆掉后谁都过不去。拆格时敌人不会动。',
                    en: 'Break removes a tile; nobody can cross it after. Enemies don\'t move while you break.'
                },
                tone: 'system',
                speaker: '系统广播'
            },
            {
                type: 'tool',
                tool: 'break',
                targetCell: { face: 4, row: 0, col: 1 },
                text: {
                    zh: '选碎解（键 4），拆掉发亮的格子。',
                    en: 'Pick Break (key 4) and remove the glowing tile.'
                },
                speaker: '系统广播',
                openTools: true,
                tone: 'system'
            },
            {
                type: 'tool',
                tool: 'break',
                targetCell: { face: 0, row: 2, col: 2 },
                text: {
                    zh: '再拆一个。',
                    en: 'One more.'
                },
                speaker: '系统广播',
                openTools: true,
                tone: 'system'
            },
            {
                type: 'tool',
                tool: 'break',
                targetCell: { face: 3, row: 0, col: 0 },
                text: {
                    zh: '最后一个。',
                    en: 'Last one.'
                },
                speaker: '系统广播',
                openTools: true,
                tone: 'system'
            },
            {
                type: 'dialog',
                text: {
                    zh: '“现在它真被堵住了。绕过去，拿钥匙，跑路。”',
                    en: '"Now it\'s actually stuck. Go around, grab the key, run."'
                },
                tone: 'steady'
            }
        ]
    };

    function normalizeLevels(levels, difficulty) {
        return levels.map(({ hard, ...base }, index) => {
            const isHard = difficulty === 'hard';
            const level = isHard ? { ...base, ...hard } : base;
            const number = Number(textOf(level.title).match(/L(\d+)/)?.[1] || index + 1);
            const mechanicTags = inferMechanicTags(level);
            const normalized = {
                id: `L${String(number).padStart(2, '0')}`,
                number,
                act: level.act || getActForLevel(number),
                ...level,
                mechanicTags,
                difficulty: inferDifficulty({ ...level, mechanicTags }, number)
            };
            normalized.tutorialSteps = level.tutorialSteps
                || (isHard && hardTutorialStepsConfig[normalized.id])
                || tutorialStepsConfig[normalized.id]
                || [];
            normalized.fingerprint = level.fingerprint || createFingerprint(normalized);
            return normalized;
        });
    }

    // Hard changes what the guide may promise: the Keeper's double step, and L07 without the answer.
    const hardTutorialStepsConfig = {
        L06: [
            tutorialStepsConfig.L06[0],
            {
                type: 'dialog',
                text: {
                    zh: 'Dawn 一上那一面，它就跟过来。钥匙被拿走后，它一次走两格。跑不过，就转。',
                    en: 'Once Dawn is on that face, it follows. After the key is taken, it moves two tiles at a time. You can\'t outrun it. Turn the cube.'
                },
                tone: 'system',
                speaker: '系统广播'
            }
        ],
        L07: [
            tutorialStepsConfig.L07[0],
            tutorialStepsConfig.L07[1],
            {
                type: 'dialog',
                text: {
                    zh: '这次只能拆一格。先想好它会从哪条路回来。',
                    en: 'You only get one Break. Work out which way it comes back first.'
                },
                tone: 'system',
                speaker: '系统广播'
            }
        ]
    };

    function createLevelBook(difficulty = 'easy') {
        const at = (face, row, col) => ({ face, row, col });
            return normalizeLevels([
                {
                    title: { zh: 'L01 逃生线', en: 'L01 Escape Line' },
                    chapter: { zh: '读图与点格', en: 'Reading the Board' },
                    concept: { zh: 'Dawn 手里已经有钥匙了。点她旁边的格子，带她走到门口。', en: 'Dawn already has the key. Tap the tiles next to her and walk her to the door.' },
                    tutorial: {
                        icon: '➜',
                        cue: { zh: '点到门', en: 'Click to exit' },
                        goal: { zh: '点击相邻格，把 Dawn 带到出口。', en: 'Click adjacent tiles and guide Dawn to the exit.' },
                        tip: { zh: '点击相邻格', en: 'Click adjacent tiles' },
                        visual: 'dragExit'
                    },
                    bestTurns: 5,
                    bestRotations: 0,
                    hasKeyStart: true,
                    player: at(1, 1, 1),
                    key: null,
                    exit: at(0, 2, 1),
                    rotationEnabled: false,
                    validation: { solvable: true, mustDrawRoute: true, mustUseRotation: false, hasThreats: false },
                    ais: []
                },
                {
                    title: { zh: 'L02 钥匙在前', en: 'L02 Key First' },
                    chapter: { zh: '钥匙与门', en: 'Key, Then Door' },
                    concept: { zh: '先钥匙，后门。没有敌人，只有一个很朴素的问题：这破地方到底认不认钥匙。', en: 'Key first, then the door. No monsters yet. Just one question: does this place even care about keys?' },
                    tutorial: {
                        icon: '◇',
                        cue: { zh: '钥匙→出口', en: 'Key -> Exit' },
                        goal: { zh: '先踩钥匙，再进出口。', en: 'Step on the key before touching the exit.' },
                        tip: { zh: '没钥匙，门不开', en: 'No key, no door' },
                        visual: 'keyDoor'
                    },
                    bestTurns: 8,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    validation: { solvable: true, mustCollectKey: true, mustUseRotation: false, hasThreats: false },
                    ais: []
                },
                {
                    title: { zh: 'L03 追击者', en: 'L03 Chaser' },
                    chapter: { zh: '公开威胁', en: 'Visible Threat' },
                    concept: { zh: '有追击者在向这里靠拢。红色标记的格子代表它下一步会踩过来——先看红，再落脚。', en: 'A chaser is closing in. Red-marked cells are where it steps next — read red, then move.' },
                    tutorial: {
                        icon: '!',
                        cue: { zh: '红格会追上', en: 'Red catches' },
                        goal: { zh: '避开红色预告格。', en: 'Avoid the red preview cells.' },
                        tip: { zh: '先看红，再点格', en: 'Read red first' },
                        visual: 'threat'
                    },
                    bestTurns: 8,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 2),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    validation: {
                        solvable: true,
                        mustReadThreat: true,
                        mustUseRotation: false,
                        noOpeningWait: true,
                        hasThreats: true
                    },
                    ais: [{ type: 'chaser', pos: at(0, 0, 0) }]
                },
                {
                    title: { zh: 'L04 拧路取钥', en: 'L04 Twist the Road' },
                    chapter: { zh: '旋转目标', en: 'Moving Targets' },
                    concept: { zh: '钥匙卡在孤岛上。拧一层，把路转过来。', en: 'The key is stuck on an island. Twist a layer to bring the road over.' },
                    tutorial: {
                        icon: '⟳',
                        cue: { zh: '旋转孤岛', en: 'Twist island' },
                        goal: { zh: '通过旋转将钥匙带到可达区域。', en: 'Twist the key into reach.' },
                        tip: { zh: '有时候不是你在走，是路在走', en: 'Sometimes the road moves' },
                        visual: 'rotateLayer'
                    },
                    bestTurns: 6,
                    bestRotations: 2,
                    player: at(0, 1, 1),
                    key: at(4, 1, 1),
                    exit: at(1, 1, 1),
                    rotationEnabled: true,
                    voids: [
                        at(4, 0, 1),
                        at(4, 2, 1),
                        at(4, 1, 0),
                        at(4, 1, 2)
                    ],
                    validation: { solvable: true, mustUseRotation: true, rotatesKey: true, hasThreats: false },
                    ais: [],
                    hard: {
                        ais: [{ type: 'chaser', pos: at(5, 1, 1) }]
                    }
                },
                {
                    title: { zh: 'L05 钥匙也会动', en: 'L05 The Key Moves Too' },
                    chapter: { zh: '旋转目标', en: 'Moving Targets' },
                    concept: { zh: '前面的路被切开了。拧中层，让钥匙自己回到能走的路上。', en: 'The front face is split. Twist the middle layer so the key rejoins a route Dawn can actually survive.' },
                    tutorial: {
                        icon: '◇',
                        cue: { zh: '转动钥匙', en: 'Move the key' },
                        goal: { zh: '把钥匙转进路线。', en: 'Rotate the key into the route.' },
                        tip: { zh: '目标跟着层移动', en: 'Targets ride layers' },
                        visual: 'rotateKey'
                    },
                    bestTurns: 5,
                    bestRotations: 3,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: true,
                    voids: [
                        at(4, 0, 0),
                        at(4, 0, 1),
                        at(4, 1, 1),
                        at(4, 2, 1),
                        at(4, 2, 0),
                        at(2, 1, 2)
                    ],
                    validation: { solvable: true, mustUseRotation: true, rotatesKey: true, hasThreats: true },
                    ais: [
                        { type: 'chaser', pos: at(2, 1, 1) }
                    ],
                    hard: {
                        ais: [
                            { type: 'chaser', pos: at(2, 1, 1) },
                            { type: 'chaser', pos: at(2, 2, 2) }
                        ]
                    }
                },
                {
                    title: { zh: 'L06 守钥者', en: 'L06 Key Keeper' },
                    chapter: { zh: '守路不堵门', en: 'Guard, Not Wall' },
                    concept: { zh: '踩进钥匙那一面，守钥者就会跟过来。', en: 'Step onto the key\'s face and the Keeper comes after you.' },
                    tutorial: {
                        icon: '!',
                        cue: { zh: '把它引走', en: 'Bait it away' },
                        goal: { zh: '进钥匙面，引开守钥者。', en: 'Enter the key face and pull the keeper off-line.' },
                        tip: { zh: '它只守钥匙那一面', en: 'It only guards the key\'s face' },
                        visual: 'guardianLure'
                    },
                    bestTurns: 8,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    guardianAggro: 'lure',
                    validation: {
                        solvable: true,
                        guardianOnKey: false,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianRage: true,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        noOpeningWait: true,
                        maxKeyPickupAction: 1,
                        hasThreats: true
                    },
                    ais: [
                        { type: 'guardian', pos: at(4, 1, 2) }
                    ],
                    hard: {
                        concept: { zh: '踩进钥匙那一面，守钥者就会跟过来。还有一个追击者在等你慢下来。', en: 'Step onto the key\'s face and the Keeper comes after you. A chaser is waiting for you to slow down.' },
                        bestTurns: 5,
                        bestRotations: 3,
                        rotationEnabled: true,
                        ais: [
                            { type: 'guardian', pos: at(4, 1, 2) },
                            { type: 'chaser', pos: at(5, 0, 0) }
                        ]
                    }
                },
                {
                    title: { zh: 'L07 碎解阻断', en: 'L07 Break the Chase' },
                    chapter: { zh: '主动拆路', en: 'Break the Road' },
                    concept: { zh: '守钥者要从中路压回来。先把它必经的格子碎掉，再拿钥匙跑路。', en: 'The Keeper wants to come back through the middle. Break the tiles it needs, then grab the key and run.' },
                    tutorial: {
                        icon: '✕',
                        cue: { zh: '拆掉追路', en: 'Break chase lane' },
                        goal: { zh: '碎解守钥者会经过的格子。', en: 'Break the keeper\'s route cell.' },
                        tip: { zh: '拆路，不是拆自己', en: 'Break the road, not Dawn' },
                        visual: 'break'
                    },
                    bestTurns: 8,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    guardianAggro: 'guardDoor',
                    breakCharges: 3,
                    voids: [
                        at(0, 0, 1),
                        at(0, 1, 0),
                        at(4, 1, 2)
                    ],
                    validation: {
                        solvable: true,
                        breakTool: true,
                        guardianOnKey: false,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianRage: true,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        noOpeningWait: true,
                        minBreakUses: 3,
                        maxKeyPickupAction: 4,
                        hasThreats: true
                    },
                    ais: [{ type: 'guardian', pos: at(4, 0, 2) }],
                    hard: {
                        bestTurns: 10,
                        breakCharges: 1
                    }
                },
                {
                    title: { zh: 'L08 取钥即逃', en: 'L08 Grab and Run' },
                    chapter: { zh: '撤离压力', en: 'Exit Pressure' },
                    concept: { zh: '钥匙一离开原位，守钥者就不守了，改成追 Dawn。伸手之前，先想好去门的路。', en: 'Once the key leaves its spot, the keeper stops guarding and goes after Dawn. Know your way to the door before you grab it.' },
                    tutorial: {
                        icon: '2',
                        cue: { zh: '拿了就跑', en: 'Grab and run' },
                        goal: { zh: '拿钥匙后立刻撤。', en: 'Leave right after the key.' },
                        tip: { zh: '先看好去门的路', en: 'Find the door route first' },
                        visual: 'guardianRage'
                    },
                    bestTurns: 5,
                    bestRotations: 2,
                    player: at(0, 1, 1),
                    key: at(4, 0, 1),
                    exit: at(1, 1, 1),
                    rotationEnabled: true,
                    guardianAggro: 'afterKey',
                    validation: {
                        solvable: true,
                        guardianOnKey: false,
                        guardianRage: true,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        noOpeningWait: true,
                        maxKeyPickupAction: 1,
                        hasThreats: true
                    },
                    ais: [{ type: 'guardian', pos: at(4, 2, 2) }],
                    hard: {
                        concept: { zh: '钥匙到手后，守钥者会连走两格。Dawn 可以嘴硬，但腿最好诚实一点。', en: 'Once Dawn takes the key, the Keeper moves two tiles. Don\'t celebrate on the board. Run.' },
                        tutorial: {
                            icon: '2',
                            cue: { zh: '拿钥匙后 2 格', en: 'Two after key' },
                            goal: { zh: '拿钥匙后立刻撤。', en: 'Leave right after the key.' },
                            tip: { zh: '守钥者会走 2 格', en: 'Keeper moves 2' },
                            visual: 'guardianRage'
                        }
                    }
                },
                {
                    title: { zh: 'L09 正式开跑', en: 'L09 Real Run' },
                    chapter: { zh: '第一幕实战', en: 'Act I Trial' },
                    concept: { zh: '这关没人提醒你了。', en: 'No more reminders from here.' },
                    tutorial: {
                        icon: '✓',
                        cue: { zh: '真题开始', en: 'Real test' },
                        goal: { zh: '拿钥匙，避追击，进门。', en: 'Get key, dodge pressure, exit.' },
                        tip: { zh: '别直冲，先看红格', en: 'Don\'t rush. Check the red tiles.' },
                        visual: 'threat'
                    },
                    bestTurns: 12,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    validation: {
                        solvable: true,
                        mustReadThreat: true,
                        mustUseRotation: false,
                        noOpeningWait: true,
                        hasThreats: true
                    },
                    ais: [
                        { type: 'chaser', pos: at(0, 0, 0) },
                        { type: 'chaser', pos: at(1, 1, 0) }
                    ],
                    hard: {
                        bestTurns: 6,
                        bestRotations: 4,
                        rotationEnabled: true,
                        ais: [
                            { type: 'guardian', pos: at(4, 2, 1) },
                            { type: 'chaser', pos: at(0, 0, 0) },
                            { type: 'chaser', pos: at(1, 1, 0) }
                        ]
                    }
                },
                {
                    title: { zh: 'L10 隐藏考：碎解突围', en: 'L10 Hidden: Breakout' },
                    chapter: { zh: '隐藏疯狂关', en: 'Hidden Trial' },
                    concept: { zh: '三个追击者，一个守钥者，拿钥后它会去守门。碎解只有一次。', en: 'Three chasers and a keeper that guards the door once the key is gone. One Break only.' },
                    tutorial: {
                        icon: '✕',
                        cue: { zh: '疯狂小考', en: 'Hidden heat' },
                        goal: { zh: '用一次碎解，从包围里撕开一条路。', en: 'Use your one Break to cut a way out.' },
                        tip: { zh: '这是隐藏题，别硬冲', en: 'Hidden level. Don\'t charge in.' },
                        visual: 'break'
                    },
                    hiddenUntilActOneClear: true,
                    bestTurns: 9,
                    bestRotations: 0,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: false,
                    guardianAggro: 'guardDoor',
                    breakCharges: 1,
                    validation: {
                        solvable: true,
                        breakTool: true,
                        guardianOnKey: false,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianRage: true,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        hasThreats: true
                    },
                    ais: [
                        { type: 'guardian', pos: at(4, 1, 1) },
                        { type: 'chaser', pos: at(5, 0, 0) },
                        { type: 'chaser', pos: at(2, 2, 0) },
                        { type: 'chaser', pos: at(3, 2, 2) }
                    ],
                    hard: {
                        bestTurns: 14,
                        ais: [
                            { type: 'guardian', pos: at(4, 2, 1) },
                            { type: 'chaser', pos: at(5, 0, 0) },
                            { type: 'chaser', pos: at(2, 2, 0) },
                            { type: 'chaser', pos: at(3, 2, 2) }
                        ]
                    }
                },
                {
                    title: { zh: 'L11 堵门', en: 'L11 Door Block' },
                    chapter: { zh: '第一幕实战', en: 'Act I Trial' },
                    concept: { zh: '钥匙一拿，守钥者就去堵门。先想好怎么跑。', en: 'Take the key and the Keeper heads for the door. Plan your run first.' },
                    tutorial: {
                        icon: '▣',
                        cue: { zh: '拿钥匙后守门', en: 'Guards exit' },
                        goal: { zh: '拿钥匙之前，先想好怎么跑到门。', en: 'Before taking the key, plan how to reach the door.' },
                        tip: { zh: '钥匙一拿，守钥者去堵门', en: 'Key taken: the Keeper blocks the door' },
                        visual: 'guardianLure'
                    },
                    bestTurns: 5,
                    bestRotations: 3,
                    player: at(0, 1, 1),
                    key: at(4, 1, 0),
                    exit: at(1, 1, 1),
                    rotationEnabled: true,
                    guardianAggro: 'guardDoor',
                    validation: {
                        solvable: true,
                        guardianOnKey: false,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianRage: true,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        noOpeningWait: true,
                        hasThreats: true
                    },
                    ais: [
                        { type: 'guardian', pos: at(4, 1, 2) },
                        { type: 'chaser', pos: at(0, 2, 2) }
                    ],
                    hard: {
                        bestTurns: 6,
                        bestRotations: 1,
                        ais: [
                            { type: 'guardian', pos: at(4, 1, 1) },
                            { type: 'chaser', pos: at(0, 2, 2) }
                        ]
                    }
                },
                {
                    title: { zh: 'L12 出口？', en: 'L12 Exit?' },
                    chapter: { zh: '第一幕毕业考', en: 'Act I Exam' },
                    concept: { zh: '它看起来像出口。太安静了，反而很可疑。先拧开局面，再冲门。', en: 'It looks like an exit. Too quiet, which is suspicious. Twist things open first, then go for the door.' },
                    tutorial: {
                        icon: '★',
                        cue: { zh: '出口？', en: 'Exit?' },
                        goal: { zh: '旋转、引诱、取钥、撤离。', en: 'Twist, bait, key, exit.' },
                        tip: { zh: '如果这真是出口就好了', en: 'If only this were really the exit' },
                        visual: 'guardianSplit'
                    },
                    bestTurns: 5,
                    bestRotations: 2,
                    player: at(0, 1, 1),
                    key: at(4, 0, 1),
                    exit: at(1, 1, 1),
                    rotationEnabled: true,
                    guardianAggro: 'lure',
                    actFinale: true,
                    validation: {
                        solvable: true,
                        mustUseRotation: true,
                        guardianOnKey: false,
                        guardianLure: true,
                        guardianPreKeyStepBudget: 1,
                        guardianRage: true,
                        guardianPostKeyStepBudget: 2,
                        keyAvoidsCenter: true,
                        noOpeningWait: true,
                        hasThreats: true
                    },
                    ais: [
                        { type: 'guardian', pos: at(4, 1, 1) },
                        { type: 'chaser', pos: at(1, 1, 0) }
                    ]
                },
                // Act 2 (L13 on) lives in levels-act2.js, which loads before this file.
                ...(window.DAWN_ACT_TWO_LEVELS || [])
            ], difficulty);
    }

    window.createLevelBook = createLevelBook;
    window.DAWN_DIFFICULTIES = DIFFICULTIES;
})();
