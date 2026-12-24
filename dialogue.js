/**
 * 第一幕通讯脚本
 *
 * 玩家可见回复只使用颜文字；主角承担叙事、吐槽和关系推进。
 * 主角名：Dawn。她先是一个想回家的人，其次才是棋盘上的逃脱者。
 */
(function () {
    const K = {
        shock: '(⊙_⊙)',
        steady: '(｀・ω・´)',
        worry: '(´･ω･`)',
        tease: '(¬‿¬)',
        cheer: '(ง •̀_•́)ง',
        nod: '(・∀・)b',
        panic: '(・_・;)',
        quiet: '(。_。)'
    };

    window.KAOMOJI_LIB = {
        steady: [
            { face: '(｀・ω・´)', label: { zh: '认真', en: 'Locked in' }, aria: { zh: '认真回应', en: 'Focused reply' } },
            { face: '(ง •̀_•́)ง', label: { zh: '撑住', en: 'Hold steady' }, aria: { zh: '鼓劲回应', en: 'Encouraging reply' } },
            { face: '(・∀・)b', label: { zh: '收到', en: 'Copy that' }, aria: { zh: '确认回应', en: 'Confirming reply' } },
            { face: '( •̀ ω •́ )✧', label: { zh: '稳住', en: 'Stay sharp' }, aria: { zh: '稳住回应', en: 'Steady reply' } },
            { face: '(`･ω･´)ゞ', label: { zh: '执行', en: 'On it' }, aria: { zh: '执行回应', en: 'Ready reply' } }
        ],
        warm: [
            { face: '(´･ω･`)', label: { zh: '担心', en: 'Worried' }, aria: { zh: '担心回应', en: 'Worried reply' } },
            { face: '(｡•́︿•̀｡)', label: { zh: '别怕', en: 'Stay with me' }, aria: { zh: '安慰回应', en: 'Comforting reply' } },
            { face: '(´；ω；`)', label: { zh: '心疼', en: 'Ouch' }, aria: { zh: '心疼回应', en: 'Concerned reply' } },
            { face: '(っ´ω`)ﾉ(╥ω╥)', label: { zh: '摸头', en: 'Soft support' }, aria: { zh: '温柔回应', en: 'Gentle reply' } },
            { face: '(｡•́‿•̀｡)', label: { zh: '陪你', en: 'I am here' }, aria: { zh: '陪伴回应', en: 'Present reply' } }
        ],
        tease: [
            { face: '(¬‿¬)', label: { zh: '吐槽', en: 'Snark' }, aria: { zh: '吐槽回应', en: 'Snarky reply' } },
            { face: '╮(─▽─)╭', label: { zh: '摊手', en: 'Shrug' }, aria: { zh: '摊手回应', en: 'Shrug reply' } },
            { face: '(￣▽￣*)ゞ', label: { zh: '装傻', en: 'Playing dumb' }, aria: { zh: '装傻回应', en: 'Playful reply' } },
            { face: '(¬_¬ )', label: { zh: '斜眼', en: 'Side-eye' }, aria: { zh: '斜眼回应', en: 'Side-eye reply' } },
            { face: '(。-`ω´-)', label: { zh: '嘴硬', en: 'Bluffing' }, aria: { zh: '嘴硬回应', en: 'Bluffing reply' } }
        ]
    };

    const commonReplies = {
        steady: {
            face: K.steady,
            aria: { zh: '认真回应', en: 'Focused reply' },
            tone: 'steady',
            response: {
                zh: '行。你先别乱点，我先别摔下去。我们都成熟一点。',
                en: 'Fine. You click carefully, I avoid falling off reality. Mature teamwork.'
            }
        },
        worry: {
            face: K.worry,
            aria: { zh: '担心回应', en: 'Worried reply' },
            tone: 'warm',
            response: {
                zh: '别那副表情。我还站着呢。虽然我也不知道这算不算好消息。',
                en: 'Do not make that face. I am still standing. I am choosing to call that good news.'
            }
        },
        tease: {
            face: K.tease,
            aria: { zh: '吐槽回应', en: 'Snarky reply' },
            tone: 'tease',
            response: {
                zh: '你笑什么？好，记下了。等我出去再和你讲道理。',
                en: 'Are you laughing? Great. Logged. I will be extremely normal about this later.'
            }
        }
    };

    window.DIALOGUE_SCRIPT = {
        defaultScene: 'wakeSignal',
        levelScenes: {
            0: 'l01Route',
            1: 'l02Key',
            2: 'l03Chaser',
            3: 'l04Rotation',
            4: 'l05MovingKey',
            5: 'l06Guardian',
            6: 'l07Split',
            7: 'l08Rage',
            8: 'l09RealRun',
            9: 'l10BendRoom',
            10: 'l11LureLock',
            11: 'l12FinalePrep',
            12: 'l13CutRoot',
            13: 'l14InnerLayer',
            14: 'l15WalksThrough',
            15: 'l16ItGrows',
            16: 'l17TooEarly',
            17: 'l18BothSides',
            18: 'l19OldVine',
            19: 'l20MovingWall',
            20: 'l21KeepOne',
            21: 'l22Garden'
        },
        eventScenes: {
            keyCollected: 'eventKeyCollected',
            firstRotation: 'eventFirstRotation',
            guardianRage: 'eventGuardianRage',
            gameOver: 'eventGameOver',
            normalVictory: 'eventNormalVictory',
            actFinale: 'eventActFinale'
        },
        prologue: {
            kicker: { zh: '第一幕 / 坠入', en: 'Act I / Falling In' },
            title: { zh: 'Dawn 接入', en: 'Dawn Online' },
            frames: [
                {
                    no: '01',
                    title: { zh: '……', en: '...' },
                    text: '我刚才在宿舍床上。灯还没关，我正玩着手机呢……然后床底下突然像折纸一样塌塌下去了，我就掉到了这里……'
                },
                {
                    no: '02',
                    title: { zh: '等一下。', en: 'Wait.' },
                    text: '这里周围全是漆黑一片的悬崖虚空，我不知道我是不是在做梦……你是谁？你发个消息回我好不好？求求你了……'
                },
                {
                    no: '03',
                    title: { zh: '我不敢走。', en: 'I dare not walk.' },
                    text: '那个亮起来的荧光格子是你点亮的吗？……我不敢乱走，我脚底下踩的地方感觉很滑，掉下去肯定就回不去了……'
                },
                {
                    no: '04',
                    title: { zh: '……我想回家。', en: '...I want to go home.' },
                    text: '我真的想回家。如果你真的能帮我指路，拜托你一定要小心，千万别把我带进悬崖里……'
                }
            ],
            startFace: K.steady,
            skipFace: K.panic
        },
        scenes: {
            wakeSignal: {
                title: { zh: 'Dawn / 陌生信号', en: 'Dawn / Unknown Signal' },
                status: { zh: '信号发抖', en: 'Signal trembling' },
                bubble: { zh: '求求你别丢下我……', en: 'Please don\'t leave me...' },
                lines: [
                    { zh: '……喂？有人在听吗？这什么鬼地方……', en: '...Hello? Is anyone there? Where on earth is this...' },
                    { zh: '我刚才明明在宿舍床上躺着，怎么一闭眼，整个人落到了这个悬空的方格上？！', en: 'I was literally just on my dorm bed. How did I open my eyes to find myself standing on this floating square?!' },
                    { zh: '等一下，我手机上莫名其妙多了这个软件……是你发出来的信号吗？', en: 'Wait... this software suddenly appeared on my phone. Is this your signal?' },
                    { zh: '这里四周都是悬崖……我不敢动，求求你带我出去，我想回家，我想我爸爸妈妈了……o(╥﹏╥)o', en: 'It is cliffs all around... I dare not move. Please lead me out, I want to go home, I miss my parents... o(╥﹏╥)o' }
                ],
                replies: [
                    {
                        face: K.shock,
                        aria: { zh: '震惊回应', en: 'Shocked reply' },
                        tone: 'warm',
                        response: { zh: '你也觉得这里很糟对不对？好，那我们都小心点。', en: 'You think this place is terrible too? Okay, let us both be careful.' }
                    },
                    commonReplies.steady,
                    commonReplies.worry
                ]
            },
            l01Route: {
                title: { zh: 'L01 / 荧光轨道', en: 'L01 / Fluorescent Route' },
                status: { zh: '最低信任', en: 'Minimum trust' },
                bubble: { zh: '我跟着你选的格子走……', en: 'I will follow the cells you choose...' },
                lines: [
                    { zh: '这地面踩上去感觉冰冰凉凉的……好吧，我跟着你选的格子走。', en: 'The ground feels ice-cold under my feet... okay, I\'ll follow the cells you chose.' },
                    { zh: '你一定要看仔细了……如果踩空掉下去，我肯定就没命了……呜呜……', en: 'You must look carefully... if I misstep and fall, I will definitely die... *crying*...' }
                ],
                replies: [
                    commonReplies.steady,
                    {
                        face: K.nod,
                        aria: { zh: '点头', en: 'Nod' },
                        tone: 'steady',
                        response: { zh: '别点得这么理所当然。我真的只能靠你指路了……', en: 'Don\'t nod so casually. I really have only you to guide me...' }
                    },
                    commonReplies.tease
                ]
            },
            l02Key: {
                title: { zh: 'L02 / 权限钥匙', en: 'L02 / Auth Key' },
                status: { zh: '目标确认', en: 'Target confirmed' },
                bubble: { zh: '那是一把钥匙吧？', en: 'That is a key, right?' },
                lines: [
                    { zh: '前面悬浮着一把亮亮的东西，看起来像是一把钥匙……旁边还有一扇发绿光的门。', en: 'Floating ahead is a glowing thing, looks like a key... and next to it is a green glowing door.' },
                    { zh: '那扇发绿光的门，应该就是出口吧？它上面写着安全通道的标志。', en: 'That green door must be the exit, right? It has an exit sign on it.' },
                    { zh: '我得去把那把钥匙拿到，我们就能出去了对不对？一定是这样……', en: 'I need to get that key so we can get out, right? Must be...' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '……虽然我也觉得这地方很离谱，但只要能出去，我什么都听你的。', en: '...Although I think this place is ridiculous too, as long as we can get out, I will do whatever you say.' }
                    }
                ]
            },
            l03Chaser: {
                title: { zh: 'L03 / 那边有个会动的', en: 'L03 / Something Moving' },
                status: { zh: '发现其他生物', en: 'Another creature' },
                bubble: { zh: '那边有个会动的！我想过去看看。', en: 'Something is moving over there! I want to go look.' },
                lines: [
                    { zh: '等等，那边是不是有个东西在动？', en: 'Wait, is something moving over there?' },
                    { zh: '终于有别的活的了！它说不定知道怎么出去。', en: 'Finally, something else alive! Maybe it knows the way out.' },
                    { zh: '我过去看看。你别拦我。', en: 'I am going to look. Do not stop me.' }
                ],
                replies: [
                    commonReplies.steady,
                    {
                        face: K.panic,
                        aria: { zh: '紧张', en: 'Nervous' },
                        tone: 'warm',
                        response: { zh: '你……你也别慌啊，看清楚了再帮我选格子。拜托了！', en: 'You... don\'t panic either, look carefully before choosing cells for me. Please!' }
                    },
                    commonReplies.tease
                ]
            },
            l04Rotation: {
                title: { zh: 'L04 / 空间重组', en: 'L04 / Space Reorder' },
                status: { zh: '空间异常', en: 'Space anomaly' },
                bubble: { zh: '刚刚地面突然动了！', en: 'The floor suddenly moved just now!' },
                lines: [
                    { zh: '（发抖的声音）啊啊啊！刚刚……地面突然动了对不对？！我差点直接大头朝下掉进虚空里……', en: 'Ahhh! Just now... the floor moved, right?! I almost fell head-first into the void...' },
                    { zh: '你……你竟然可以转动这个世界？！怎么会有这种事情……', en: 'You... you can actually rotate this world?! How is that possible...' },
                    { zh: '我的心跳得好快，肚子感觉在往下坠……拜托你，下次转它之前先告诉我一声……我真的不想掉下去QAQ。', en: 'My heart is beating so fast, my stomach feels like it\'s dropping... please, tell me before rotating it next time... I really don\'t want to fall QAQ.' }
                ],
                replies: [
                    {
                        face: K.shock,
                        aria: { zh: '震惊', en: 'Shocked' },
                        tone: 'warm',
                        response: { zh: '你也吓到了？天啊，这到底是什么鬼地方……我的物理老师一定会以为我疯了。', en: 'You got scared too? Oh god, what on earth is this place... my physics teacher would think I am crazy.' }
                    },
                    commonReplies.steady,
                    commonReplies.tease
                ]
            },
            l05MovingKey: {
                title: { zh: 'L05 / 旋转钥匙', en: 'L05 / Rotating the Key' },
                status: { zh: '空间拼图', en: 'Space puzzle' },
                bubble: { zh: '钥匙也会跟着转？', en: 'The key turns with the floor?' },
                lines: [
                    { zh: '上一关你拧地板的时候，钥匙好像也跟着转了一下。我没看错吧？', en: 'Last time you twisted the floor, the key turned with it. I didn\'t imagine that, right?' },
                    { zh: '那这次钥匙跑哪去了……我连它在哪一面都看不到。', en: 'So where did it go this time... I can\'t even see which side it\'s on.' },
                    { zh: '什么破物理……快点吧，我想回家睡觉。', en: 'What kind of physics is this... hurry up, I want to go home and sleep.' }
                ],
                replies: [
                    {
                        face: K.worry,
                        aria: { zh: '担心', en: 'Worried' },
                        tone: 'warm',
                        response: { zh: '行，你慢慢对齐。求求你千万看准了，别把我弄丢了……', en: 'Fine, take your time aligning it. Please look carefully, don\'t lose me...' }
                    },
                    {
                        face: K.steady,
                        aria: { zh: '认真', en: 'Locked in' },
                        tone: 'steady',
                        response: { zh: '你就把我这儿当魔方拧吧。拧准一点就行。', en: 'Go ahead, twist my whole world like a puzzle cube. Just get it right.' }
                    },
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你还笑……行吧，那你快点指路。', en: 'You\'re still smiling... fine, then guide me quickly.' }
                    }
                ]
            },
            l06Guardian: {
                title: { zh: 'L06 / 守钥者', en: 'L06 / The Keeper' },
                status: { zh: '守卫识别', en: 'Keeper identified' },
                bubble: { zh: '那个黄色的一直守着钥匙……', en: 'That yellow thing won\'t leave the key...' },
                lines: [
                    { zh: '那个黄色铁壳是什么？一直杵在钥匙旁边，动都不动。', en: 'What is that yellow tin can? It just sits by the key. Not moving at all.' },
                    { zh: '看着像保安。我要是走到那一面，它肯定就盯上我了吧？', en: 'Looks like a security guard. If I walk onto that side, it\'s going to notice me, right?' },
                    { zh: '你可别让我直接冲过去……想想办法。', en: 'Don\'t just send me straight at it... think of something.' }
                ],
                replies: [
                    commonReplies.steady,
                    {
                        face: K.worry,
                        aria: { zh: '担心', en: 'Worried' },
                        tone: 'warm',
                        response: { zh: '别摆出这种表情了。它看起来笨笨的，你能帮我绕开它对不对？我相信你……', en: 'Don\'t make that face. It looks slow, you can help me bypass it, right? I trust you...' }
                    },
                    commonReplies.tease
                ]
            },
            l07Split: {
                title: { zh: 'L07 / 碎解阻断', en: 'L07 / Break the Route' },
                status: { zh: '防线建构', en: 'Defense line' },
                bubble: { zh: '等等，把地砸了？', en: 'Wait, smash the ground?' },
                lines: [
                    { zh: '等下，我这里的手机控制面板上亮起了一个叫『碎解』的东西。', en: 'Wait, a tool called "Break" just lit up on my phone control panel.' },
                    { zh: '系统播报说它可以把前面的地砖打碎……变成虚无悬崖。', en: 'The system announcement says it can break the floor tiles ahead... turning them into empty cliffs.' },
                    { zh: '如果把路砸穿了，那个黄色的大家伙是不是就过不来了？我总觉得这招有点太暴力了……', en: 'If the path is smashed open, will that yellow big guy be unable to cross? I feel this is a bit too violent...' }
                ],
                replies: [
                    {
                        face: K.steady,
                        aria: { zh: '认真', en: 'Locked in' },
                        tone: 'steady',
                        response: { zh: '行，你负责在屏幕上砸，我在这里假装不怕。', en: 'Fine, you break it from your screen, I\'ll pretend not to be scared.' }
                    },
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你可千万别砸到我脚底下的这块地……那样我们就一起完蛋了。', en: 'Just don\'t break the tiles I\'m standing on. Otherwise we are both finished.' }
                    }
                ]
            },
            l08Rage: {
                title: { zh: 'L08 / 钥匙警报', en: 'L08 / Key Alarm' },
                status: { zh: '追击升级', en: 'Threat escalated' },
                bubble: { zh: '拿了钥匙就跑，对吧？', en: 'Grab the key and run, right?' },
                lines: [
                    { zh: '上次我一拿钥匙，那个黄色的就疯了一样追我。', en: 'Last time I grabbed the key, the yellow one came after me like crazy.' },
                    { zh: '这次我可不想拿着钥匙到处乱跑。拿之前，你先把去门的路看好。', en: 'I\'m not running around with the key this time. Before I grab it, figure out the way to the door.' },
                    { zh: '这把钥匙根本就是个警报器吧！', en: 'This key is basically an alarm!' }
                ],
                replies: [
                    commonReplies.steady,
                    {
                        face: K.panic,
                        aria: { zh: '紧张', en: 'Nervous' },
                        tone: 'warm',
                        response: { zh: '别慌，路还在。跑快点就行。', en: 'Don\'t panic, the path is still there. Just run faster.' }
                    },
                    commonReplies.tease
                ]
            },
            l09RealRun: {
                title: { zh: 'L09 / 新手毕业', en: 'L09 / Tutorial Ends' },
                status: { zh: '实战开始', en: 'Live run' },
                bubble: { zh: '这回不是开玩笑了。', en: 'No joking around this time.' },
                lines: [
                    { zh: '我感觉得到，前面的关卡像是在测试我们之间的默契。', en: 'I can feel it, the previous levels were testing our coordination.' },
                    { zh: '现在没有指导提示了，红色追击者也变多了。', en: 'Now the hints are gone, and there are more red chasers.' },
                    { zh: '别急着证明你有多聪明，先向我证明我能活着走出去！', en: 'Don\'t rush to prove how smart you are, prove to me that I can walk out of here alive!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    commonReplies.tease
                ]
            },
            l10BendRoom: {
                title: { zh: 'L10 / 夹缝突围', en: 'L10 / Pincer Breakout' },
                status: { zh: '隐藏信道', en: 'Hidden channel' },
                bubble: { zh: '三个……它们要包抄我！', en: 'Three of them... they\'re closing in!' },
                lines: [
                    { zh: '我的终端又收到一个未公开的隐藏测试信号。', en: 'My terminal received another hidden test signal.' },
                    { zh: '三只红的围过来，黄色那个还守着钥匙。我一拿钥匙，它肯定去堵门。', en: 'Three red ones closing in, and the yellow one\'s on the key. Once I grab it, it\'s going to block the door.' },
                    { zh: '碎解只有一次。手别抖，砸对地方。', en: 'We\'ve got one Break. Steady hands. Hit the right tile.' }
                ],
                replies: [
                    {
                        face: K.shock,
                        aria: { zh: '震惊', en: 'Shocked' },
                        tone: 'warm',
                        response: { zh: '找个路窄的地方，在它们合围前砸出一个缺口！', en: 'Find a narrow choke point and smash a gap before they close in!' }
                    },
                    {
                        face: K.steady,
                        aria: { zh: '认真', en: 'Locked in' },
                        tone: 'steady',
                        response: { zh: '切断它们，剩下的交给我用速度解决！', en: 'Cut them off, and leave the rest to me to outrun!' }
                    },
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '对我来说可不是什么好玩的挑战，手点稳点！', en: 'Not exactly a fun challenge for me. Keep your clicks steady!' }
                    }
                ]
            },
            l11LureLock: {
                title: { zh: 'L11 / 堵门', en: 'L11 / Door Block' },
                status: { zh: '门线危险', en: 'Door lane danger' },
                bubble: { zh: '它好像知道门在哪……', en: 'It seems to know where the door is...' },
                lines: [
                    { zh: '那黄色怪物居然不仅盯着钥匙，它好像知道门在哪里！', en: 'That yellow monster isn\'t just staring at the key, it seems to know where the door is!' },
                    { zh: '这地表能转，能不能想办法在它彻底把门口堵死之前，把它拧到别的面去？', en: 'The floor is rotatable. Can we twist it to another face before it chokes the exit?' },
                    { zh: '拿钥匙前，先帮我想好退路！', en: 'Before grabbing the key, plan my retreat path first!' }
                ],
                replies: [
                    commonReplies.worry,
                    commonReplies.steady,
                    commonReplies.tease
                ]
            },
            l12FinalePrep: {
                title: { zh: 'L12 / 最后的门？', en: 'L12 / The Final Door?' },
                status: { zh: '第一幕终局', en: 'Act I Finale' },
                bubble: { zh: '那扇门……安静得可疑。', en: 'That door is... suspiciously quiet.' },
                lines: [
                    { zh: '这扇门后面看起来一片安静。安静得很可疑。', en: 'It looks quiet behind this door. Suspiciously quiet.' },
                    { zh: '不管怎么说，我们要离开这一层了。', en: 'Regardless, we\'re leaving this layer.' },
                    { zh: '如果这扇门后面不是出口……你绝对不许笑！', en: 'If the door doesn\'t lead outside... you are absolutely not allowed to laugh!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    commonReplies.tease
                ]
            },
            l13CutRoot: {
                title: { zh: 'L13 / 从根上断', en: 'L13 / Cut the Root' },
                status: { zh: '第二幕接入', en: 'Act II online' },
                bubble: { zh: '……还没出来。', en: '...Still not out.' },
                lines: [
                    { zh: '门后面不是外面。还是墙，就是更大。', en: 'It is not outside. It is more wall. Bigger wall.' },
                    { zh: '这次地上长了东西。我扯断一根，它自己又接上了。', en: 'Something is growing here. I snapped one, and it joined itself back up.' },
                    { zh: '它们总得从哪儿长出来吧。你那边看得到根吗？', en: 'They have to come from somewhere. Can you see the root from your side?' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '你也没料到是吧。行，那我们扯平。', en: 'You did not see this coming either. Good. We are even.' }
                    }
                ]
            },
            l14InnerLayer: {
                title: { zh: 'L14 / 里面那一层', en: 'L14 / The Layer Inside' },
                status: { zh: '根在正中间', en: 'Root in the middle' },
                bubble: { zh: '这株的根在正中间。', en: 'This one is rooted right in the middle.' },
                lines: [
                    { zh: '我绕着它走了一圈，没找到头。', en: 'I walked all the way around it. No loose end.' },
                    { zh: '你刚才晃了一下，它跟着一起晃，一根都没掉。', en: 'You shook the place and it shook along. Did not lose a leaf.' },
                    { zh: '中间那条地，能单独动吗？', en: 'Can the strip in the middle move on its own?' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '你别光笑。我这边是真的在地震。', en: 'Go ahead and smile. On my end it is an actual earthquake.' }
                    }
                ]
            },
            l15WalksThrough: {
                title: { zh: 'L15 / 它不怕藤', en: 'L15 / It Walks Right Through' },
                status: { zh: '它在靠近', en: 'It is getting closer' },
                bubble: { zh: '它从藤里走过来了。', en: 'It just walked through the vines.' },
                lines: [
                    { zh: '等一下。它从藤里走过来了。走过来的。', en: 'Hold on. It walked through the vines. Walked.' },
                    { zh: '我被一片叶子拦在这儿，它连看都没看一眼。', en: 'I am stuck behind a leaf, and it did not even look at it.' },
                    { zh: '这不公平。你想快一点。', en: 'That is not fair. Think faster, please.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '你说藤是我这边的，还是它那边的？算了，别回答。', en: 'So whose side is the plant on? Never mind. Do not answer that.' }
                    }
                ]
            },
            l16ItGrows: {
                title: { zh: 'L16 / 它会长', en: 'L16 / It Grows' },
                status: { zh: '藤在长', en: 'Growing' },
                bubble: { zh: '它刚才没这么长。', en: 'It was not this long a minute ago.' },
                lines: [
                    { zh: '刚才这条路是空的。我没记错。', en: 'This path was clear just now. I am not making that up.' },
                    { zh: '我站着没动，它往前挪了一格。', en: 'I stood still and it moved up a tile.' },
                    { zh: '所以我们现在是在跟一棵草比赛。', en: 'So we are in a race. Against a plant.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '我跑步没赢过几次。别说出去。', en: 'I have not won many races. Keep that to yourself.' }
                    }
                ]
            },
            l17TooEarly: {
                title: { zh: 'L17 / 剪早了', en: 'L17 / Too Early' },
                status: { zh: '又长回来了', en: 'Back again' },
                bubble: { zh: '剪了，又长回来了。', en: 'You cut it. It came back.' },
                lines: [
                    { zh: '你剪过了，我看见的。我一走远，它又来了。', en: 'You did cut it, I saw. I walked off and it was back.' },
                    { zh: '根还在，它就不急。', en: 'As long as the root is there, it is in no hurry.' },
                    { zh: '我们也别急。等它快碰到我了，你再动手。', en: 'Then let us not hurry either. Wait till it is almost on me.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '“等它快碰到我”是我说的。我现在有点后悔。', en: 'Yes, I said "almost on me". I regret it a little.' }
                    }
                ]
            },
            l18BothSides: {
                title: { zh: 'L18 / 两头都在长', en: 'L18 / Both Sides' },
                status: { zh: '三面都有动静', en: 'Three sides at once' },
                bubble: { zh: '左边在长，右边也在长。', en: 'It is growing on the left. And on the right.' },
                lines: [
                    { zh: '左边一株，右边一株，后面还有一个会走路的。', en: 'One on the left, one on the right, and one behind me that walks.' },
                    { zh: '你能不能安排一下，让我一次只怕一样？', en: 'Could you arrange it so I am scared of one thing at a time?' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '笑得出来，说明你有办法。对吧？', en: 'If you can laugh, you have a plan. Right?' }
                    }
                ]
            },
            l19OldVine: {
                title: { zh: 'L19 / 老藤', en: 'L19 / Old Growth' },
                status: { zh: '这根不一样', en: 'This one is different' },
                bubble: { zh: '这根是硬的。', en: 'This one is hard.' },
                lines: [
                    { zh: '这根都成木头了，带刺。我推不动。', en: 'This one has turned to wood. Thorns and all. I cannot move it.' },
                    { zh: '它也过不来。我看见它在那边撞了一下，绕路去了。', en: 'Neither can that thing. It walked into it and had to go around.' },
                    { zh: '……这根能不能先别剪？', en: '...Could you leave this one alone?' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '对，我在替一棵草求情。你记下来也行。', en: 'Yes, I am pleading for a plant. Write it down if you like.' }
                    }
                ]
            },
            l20MovingWall: {
                title: { zh: 'L20 / 会走的墙', en: 'L20 / The Wall That Moves' },
                status: { zh: '墙动了', en: 'The wall moved' },
                bubble: { zh: '墙自己走过来了。', en: 'The wall came to me.' },
                lines: [
                    { zh: '刚才墙还在那边。现在它在我和那个东西中间。', en: 'The wall was over there. Now it is between me and that thing.' },
                    { zh: '它在墙那头。我听得见。', en: 'It is on the other side. I can hear it.' },
                    { zh: '谢谢。我是说谢你，不是谢墙。', en: 'Thanks. You, I mean. Not the wall.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '好吧，也谢一下墙。', en: 'Fine. The wall too.' }
                    }
                ]
            },
            l21KeepOne: {
                title: { zh: 'L21 / 留一条', en: 'L21 / Leave One Standing' },
                status: { zh: '哪根不能剪', en: 'Which one stays' },
                bubble: { zh: '哪根剪，哪根留？', en: 'Which one goes, which one stays?' },
                lines: [
                    { zh: '在我这儿看，它们全缠在一起。', en: 'From down here they are all one tangle.' },
                    { zh: '你那边看得比我全。你说留，我就不碰。', en: 'You see more than I do. If you say keep it, I will not touch it.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '你要是现在说“随便”，我就坐地上不走了。', en: 'If you say "whichever", I am sitting down right here.' }
                    }
                ]
            },
            l22Garden: {
                title: { zh: 'L22 / 花园', en: 'L22 / The Garden' },
                status: { zh: '第二幕终局', en: 'Act II finale' },
                bubble: { zh: '这里有点像我家花园。', en: 'This looks a bit like my garden.' },
                lines: [
                    { zh: '好大一片。乍一看，有点像我家那个小花园。', en: 'It is huge. At first glance it looks like the little garden we have at home.' },
                    { zh: '也是没人管就疯长。不过我家的草不追人。', en: 'Ours goes wild too when nobody looks after it. It does not chase people, though.' },
                    { zh: '叶子缝里有光，一点一点的，很远。你先别告诉我是什么，我自己过去看。', en: 'There are lights between the leaves. Small ones, far off. Do not tell me what they are. I want to go and look.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽回应', en: 'Snarky reply' },
                        tone: 'tease',
                        response: { zh: '等我出去，花园归你除草。说好了。', en: 'When I get out, you are weeding that garden. Deal.' }
                    }
                ]
            },
            eventKeyCollected: {
                title: { zh: '钥匙已取得', en: 'Key Secured' },
                status: { zh: '权限到手', en: 'Permission grabbed' },
                bubble: { zh: '拿到了。快走快走。', en: 'Got it. Move, move.' },
                lines: [
                    { zh: '拿到了。', en: 'Got it.' },
                    { zh: '等一下，这地方刚才是不是抖了一下？', en: 'Wait. Did the cube just twitch?' },
                    { zh: '别站着研究。门。现在。', en: 'Do not study it. Door. Now.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    commonReplies.tease
                ]
            },
            eventFirstRotation: {
                title: { zh: '首次旋转', en: 'First Twist' },
                status: { zh: '空间锁定', en: 'Space locked' },
                bubble: { zh: '你真的拧了？', en: 'You actually twisted it?' },
                lines: [
                    { zh: '卧槽，你居然能直接转动这个空间？！', en: 'Oh my god, you can actually rotate this space?!' },
                    { zh: '我的胃现在还在半空中，下次转之前能不能提前打个招呼？！', en: 'My stomach is still in mid-air. Can you give me a heads-up before rotating next time?!' },
                    { zh: '不过……路确实接上了，行吧，如果你能带路，我暂时假装自己很冷静。', en: 'But... the path did connect. Fine, if you can guide, I\'ll pretend to be calm for now.' }
                ],
                replies: [
                    commonReplies.steady,
                    {
                        face: K.tease,
                        aria: { zh: '坏笑', en: 'Smirk' },
                        tone: 'tease',
                        response: { zh: '你这个表情不太值得信任。手机，帮我记一下。', en: 'That face is not trustworthy. Phone, log this.' }
                    },
                    commonReplies.worry
                ]
            },
            eventGuardianRage: {
                title: { zh: '守钥者狂暴', en: 'Keeper Enraged' },
                status: { zh: '追击升级', en: 'Threat escalated' },
                bubble: { zh: '它急了。它真的急了。', en: 'It is mad. Very mad.' },
                lines: [
                    { zh: '它……它刚才是不是尖叫了一声？', en: 'Did... did it just scream?' },
                    { hardOnly: true, zh: '我拿到钥匙之后，它的眼睛突然变红了，而且飘得比刚才快了一倍！', en: 'The moment I grabbed the key, its eyes turned red and it started floating twice as fast!' },
                    { zh: '快带我跑！它追过来了！！这把钥匙根本就是个警报器！', en: 'Lead me away! It\'s chasing me like crazy!! This key is literally just an alarm!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    commonReplies.tease
                ]
            },
            eventGameOver: {
                title: { zh: '断线回滚', en: 'Link Rolled Back' },
                status: { zh: '信号抖动', en: 'Signal shaking' },
                bubble: { zh: '……我刚才是不是没了？', en: '...Did I just disappear?' },
                lines: [
                    { zh: '……我刚才是不是断线没了？', en: '...Did I just lose connection and disappear?' },
                    { zh: '手机弹窗说可以回滚到上一回合。说得像刚才不疼一样。', en: 'The phone says we can rollback. Speaks as if that didn\'t hurt.' },
                    { zh: '重来可以。但求求你，别把我当无辜的试验品乱送，好吗？', en: 'We can retry. But please, don\'t feed me to monsters like a test subject, okay?' }
                ],
                replies: [
                    {
                        face: K.worry,
                        aria: { zh: '抱歉', en: 'Sorry' },
                        tone: 'warm',
                        response: { zh: '这个表情我收到了。别道歉太久，路还在。', en: 'I got that face. Do not apologize forever. The route is still there.' }
                    },
                    commonReplies.steady,
                    {
                        face: K.quiet,
                        aria: { zh: '沉默', en: 'Silence' },
                        tone: 'warm',
                        response: { zh: '嗯。沉默也算一种回答。', en: 'Yeah. Silence counts as an answer.' }
                    }
                ]
            },
            eventNormalVictory: {
                title: { zh: '门开了', en: 'Door Open' },
                status: { zh: '短暂安全', en: 'Briefly safe' },
                bubble: { zh: '门开了。先别得意。', en: 'Door opened. Do not get smug.' },
                lines: [
                    { zh: '呼……总算过来了。门开了。', en: 'Whew... made it through. The door opened.' },
                    { zh: '我承认，你这次带路指引得还行。', en: 'I admit, your guidance was decent this time.' },
                    { zh: '只许高兴三秒。三、二……算了，先让我喘口气，前面还不知道有什么。', en: 'You get three seconds to celebrate. Three, two... never mind, let me catch my breath.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.tease,
                    {
                        face: K.cheer,
                        aria: { zh: '庆祝', en: 'Celebrate' },
                        tone: 'warm',
                        response: { zh: '别庆祝得太明显，我会以为我们真的安全了。', en: 'Do not celebrate too loudly. I might start believing we are safe.' }
                    }
                ]
            },
            eventActFinale: {
                title: { zh: '第一幕结尾', en: 'Act I Ending' },
                status: { zh: '外壳展开', en: 'Outer shell opened' },
                bubble: { zh: '门后不是外面。', en: 'The door is not outside.' },
                lines: [
                    { zh: '门后不是外面……是更大的立方体！', en: 'It\'s not outside behind the door... it\'s a bigger cube!' },
                    { zh: '这根本不是什么牢房，是个在不断学习我们路线的折叠迷宫！', en: 'This isn\'t a cell, it\'s a folding maze that learns from our escape routes!' },
                    { zh: '它在进化……别摆出那种无能为力的表情，我们还没死呢。继续！', en: 'It\'s learning... don\'t make that helpless face, we aren\'t dead yet. Let\'s go!' }
                ],
                replies: [
                    {
                        face: K.shock,
                        aria: { zh: '震惊', en: 'Shocked' },
                        tone: 'warm',
                        response: { zh: '对，就是这个表情。我也不喜欢“更大的立方体”这几个字。', en: 'Yes, that face. I also hate the phrase “bigger cube.”' }
                    },
                    commonReplies.steady,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你还笑。很好，外侧的人胆子挺大。先别让我后悔这么说。', en: 'You are still laughing. Bold for someone outside the cube. Do not make me regret saying that.' }
                    }
                ]
            }
        }
    };
})();
