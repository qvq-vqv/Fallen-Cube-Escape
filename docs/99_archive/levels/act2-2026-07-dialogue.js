/**
 * Archived Dec 24 2026: Dawn's lines for the first version of Act 2 (L13-L40). Not loaded by the game.
 * K and commonReplies are the constants of the same name in dialogue.js.
 */
module.exports = ({ K, commonReplies }) => ({
            l13OuterShell: {
                title: { zh: 'L13 / 外壳醒来', en: 'L13 / Outer Shell Wakes' },
                status: { zh: '第二幕接入', en: 'Act II online' },
                bubble: { zh: '……门后是更大的魔方。', en: '...It\'s a bigger cube behind the door.' },
                lines: [
                    { zh: '果然门后面不是什么出口……我们只是一颗更大魔方上的灰尘罢了。', en: 'Of course the door wasn\'t an exit... we\'re just specks of dust on a larger cube.' },
                    { zh: '外壳展开后，格子变成了 4x4。路中间居然出现了断裂的漆黑缺口。', en: 'The shell expanded to 4x4. And there are broken pitch-black gaps in the path.' },
                    { zh: '不过我终端上亮起了一个叫『补片』的工具。这地板……它能用贴纸补上？', en: 'But a tool called "Patch" lit up on my terminal. Can we... patch this floor with stickers?' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你也觉得这地方补天很离谱吧？行，用它铺路试试。', en: 'You think patching the sky here is ridiculous too? Fine, let\'s try building a path.' }
                    }
                ]
            },
            l14FourRotate: {
                title: { zh: 'L14 / 宽场夹击', en: 'L14 / Wide Pincer' },
                status: { zh: '宽场追击', en: 'Wide-field chase' },
                bubble: { zh: '空间变大，怪物也包抄我。', en: 'Board got bigger, monsters are surrounding me.' },
                lines: [
                    { zh: '好吧，我收回刚才的话。面积变大并不好玩。', en: 'Okay, I take it back. A larger area isn\'t fun.' },
                    { zh: '两只追击者隔空包抄我。别复读三阶那种小步挪法了。', en: 'Two chasers are flanking me. Don\'t replay the 3x3 tiny step strategies.' },
                    { zh: '这里空间宽一点，我们得在更宽的面上“换线”避开它们！', en: 'The space is wider here, we have to "change lanes" on a wider surface to dodge them!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你要是看错层把我拧进怪里，我就记恨你一辈子。', en: 'If you read the layers wrong and twist me into a monster, I\'ll hate you forever.' }
                    }
                ]
            },
            l15FourChase: {
                title: { zh: 'L15 / 宽场遛锁', en: 'L15 / Kite the Keeper' },
                status: { zh: '守钥追击', en: 'Keeper pursuit' },
                bubble: { zh: '锁变聪明了？', en: 'Did the lock get smart?' },
                lines: [
                    { zh: '在 4x4 的大面上，守钥者看起来有更多空档可以绕。', en: 'On a 4x4 face, the keeper seems to leave more gaps to loop around.' },
                    { zh: '但别忘了，空间大了，追击者绕过我的路线也变多了。', en: 'But don\'t forget, with more space, the chasers have more paths to flank me.' },
                    { zh: '在空旷的地方遛它，别跑进死胡同里！', en: 'Kite it in the open areas, don\'t run into a dead end!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你笑得像是心里有数。行，指路吧。', en: 'You smile like you have a plan. Fine, point the way.' }
                    }
                ]
            },
            l16FoldBridge: {
                title: { zh: 'L16 / 空间折跃', en: 'L16 / Space Jump' },
                status: { zh: '传送接入', en: 'Portal linked' },
                bubble: { zh: '蓝色圈圈……是门吗？', en: 'Blue rings... is it a door?' },
                lines: [
                    { zh: '等下，我两边脚下亮起了两个泛着蓝光的传送圆环。', en: 'Wait, two glowing blue teleportation rings just lit up on both sides.' },
                    { zh: '它们好像把空间直接对折了，踩进去能瞬间飞到另一端。', en: 'They seem to fold space directly. Stepping in teleports me to the other side instantly.' },
                    { zh: '好消息是能抄捷径，坏消息是——希望我被传送过去时零件还是全的。', en: 'The good news is we can take shortcuts. The bad news... hopefully I teleport in one piece.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '你又笑。你确定对面没有守卫蹲着等我吗？', en: 'You\'re laughing again. Are you sure there isn\'t a guard waiting for me on the other side?' }
                    }
                ]
            },
            l17PortalChase: {
                title: { zh: 'L17 / 门后惊魂', en: 'L17 / Door Shock' },
                status: { zh: '传送追击', en: 'Portal pursuit' },
                bubble: { zh: '门边还有个红光怪！', en: 'There\'s a red monster by the portal!' },
                lines: [
                    { zh: '传送门虽然能抄近道，但那个红色追击者就守在门旁边。', en: 'Teleportation portals are nice shortcuts, but that red chaser is guarding right next to the portal.' },
                    { zh: '如果我冒失穿过去，大概会直接撞进它怀里。', en: 'If I jump through blindly, I\'ll walk right into its embrace.' },
                    { zh: '仔细算好脚步，让它背对着我的时候再钻！', en: 'Calculate the steps carefully. Step through only when its back is turned!' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '要是被抓住了，我一定会从终端里爬出来找你算账。', en: 'If I get caught, I\'ll crawl out of the terminal and settle the score.' }
                    }
                ]
            },
            l18BridgeExam: {
                title: { zh: 'L18 / 双面传送门', en: 'L18 / Two-way Portals' },
                status: { zh: '折叠压测', en: 'Fold stress test' },
                bubble: { zh: '两个追击者夹击……', en: 'Two chasers flanking...' },
                lines: [
                    { zh: '这次两个怪物一左一右包抄，传送门也分成了两对。', en: 'This time two monsters are flanking from left and right, and portals are split into two pairs.' },
                    { zh: '我们需要先拧层改变传送门的位置，再折跃逃跑。', en: 'We need to twist the layer to change portal positions first, then jump to escape.' },
                    { zh: '这根本就是个空间拼图！别发呆，快动脑子。', en: 'This is literally a spatial puzzle! Don\'t space out, use your brain.' }
                ],
                replies: [
                    commonReplies.steady,
                    commonReplies.worry,
                    {
                        face: K.tease,
                        aria: { zh: '吐槽', en: 'Snark' },
                        tone: 'tease',
                        response: { zh: '“问题不大”是吧？行，我信你，这次。', en: '"No big deal" right? Fine, I\'ll trust you, for now.' }
                    }
                ]
            },
            l19Void: {
                title: { zh: 'L19 / 空洞悬崖', en: 'L19 / Void Cliffs' },
                status: { zh: '地面缺失', en: 'Missing floor' },
                bubble: { zh: '那大片空格是深渊。', en: 'Those empty tiles are an abyss.' },
                lines: [
                    { zh: '前面碎了非常多格子，连成了一片深渊。', en: 'Many tiles ahead are broken, forming an abyss.' },
                    { zh: '好消息是怪物也跨不过去，坏消息是我们也没有直达的路了。', en: 'Good news is the monsters can\'t cross it either. Bad news is we have no direct route left.' },
                    { zh: '我们得贴着边缘绕行，你千万指准了别让我踩空掉下去！', en: 'We have to loop around the edge. Look carefully and don\'t let me step off the cliff!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l20VoidRotate: {
                title: { zh: 'L20 / 偏转悬崖', en: 'L20 / Rotating Abysses' },
                status: { zh: '破面偏转', en: 'Broken-face drift' },
                bubble: { zh: '洞也跟着转啊！', en: 'The hole rotates too!' },
                lines: [
                    { zh: '当我以为缺口只是障碍时，你拧层居然连缺口也一起拧走了！', en: 'Just when I thought the gaps were only obstacles, you twisted the layer and rotated the gaps too!' },
                    { zh: '不过把缺口转到怪物脚下，好像能直接把它们堵死？', en: 'But rotating the gap under a monster\'s feet seems to block them completely?' },
                    { zh: '很好，第一次觉得这地方的垃圾建筑有点用处。', en: 'Great. First time feeling the garbage architecture here has a use.' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l21Patch: {
                title: { zh: 'L21 / 铺路演练', en: 'L21 / Bridge Patching' },
                status: { zh: '一次性地面', en: 'One-use floor' },
                bubble: { zh: '这纸糊的地板靠谱吗？', en: 'Is this paper-thin floor safe?' },
                lines: [
                    { zh: '这块补片铺上去之后，我一走过去它就会碎掉。', en: 'Once this patch is placed, it will crumble the moment I step off.' },
                    { zh: '这代表后面的怪物也过不来，算是个一次性防御桥梁。', en: 'Which means the monsters behind can\'t cross either. A one-time defensive bridge.' },
                    { zh: '用它把前面的孤岛钥匙连起来！', en: 'Use it to connect the isolated key ahead!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l22BrokenCorner: {
                title: { zh: 'L22 / 角落残局', en: 'L22 / Corner Endgame' },
                status: { zh: '缺角遛锁', en: 'Corner-cut kiting' },
                bubble: { zh: '角被咬掉了，路更窄。', en: 'The corner is bitten off, narrower road.' },
                lines: [
                    { zh: '这个魔方缺了一整个角，路线变得非常狭窄。', en: 'This cube is missing an entire corner, making the route extremely narrow.' },
                    { zh: '我和怪物都只能在独木桥上挤。你必须通过旋转改变对齐方式。', en: 'The monster and I are squeezed on a single plank. You must rotate to change alignment.' },
                    { zh: '别让我和它在死角里撞衫。', en: 'Just don\'t let me corner-block with it.' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l23Beacon: {
                title: { zh: 'L23 / 诱饵调度', en: 'L23 / Baiting Control' },
                status: { zh: '敌人调度', en: 'Enemy scheduling' },
                bubble: { zh: '我们来耍一下它。', en: 'Let\'s trick it.' },
                lines: [
                    { zh: '那个红光怪物把出路堵得死死的。直接走是送货上门。', en: 'That red light monster is choking the exit. Walking straight in is delivery service.' },
                    { zh: '但我手上的终端亮起了『诱饵信标』。扔出去它就会傻傻挪过去。', en: 'But the "Decoy Beacon" lit up on my terminal. Throw it and it dumbly moves towards it.' },
                    { zh: '把它引开，别让它注意到我！', en: 'Bait it away, don\'t let it spot me!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l24BrokenExam: {
                title: { zh: 'L24 / 工具大混战', en: 'L24 / Tool Mayhem' },
                status: { zh: '工具混合', en: 'Tool mix' },
                bubble: { zh: '补片和信标，别按错。', en: 'Patch and beacon, don\'t misclick.' },
                lines: [
                    { zh: '这次缺口、补片、信标全都在控制面板上亮了。', en: 'This time, gaps, patches, and beacons are all active on the panel.' },
                    { zh: '我先警告你，胡乱按一通只会让我死得很有节奏感。', en: 'I warning you, mashing buttons will only make me die in a rhythmic fashion.' },
                    { zh: '看清它们的动作，先引诱，再铺路逃跑！', en: 'Watch their moves. Bait first, then patch to escape!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l25DoublePortal: {
                title: { zh: 'L25 / 多维选路', en: 'L25 / Multi-dimensional Paths' },
                status: { zh: '多门判断', en: 'Multi-portal read' },
                bubble: { zh: '两个门，通向哪里？', en: 'Two doors, leading where?' },
                lines: [
                    { zh: '场上有两个不同颜色的传送门，各自连着不同的折叠面。', en: 'There are two different-colored portals on the board, leading to different folded faces.' },
                    { zh: '进错门就会直接被怪物迎面撞飞。', en: 'Stepping into the wrong one gets me vaporized by a monster.' },
                    { zh: '看清楚出口线的终点，别走错！', en: 'Trace the exit route to its end, don\'t mess up!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l26PatchTail: {
                title: { zh: 'L26 / 过河拆桥', en: 'L26 / Burn the Bridge' },
                status: { zh: '补片断追', en: 'Patch cuts pursuit' },
                bubble: { zh: '铺路，走完，碎掉。', en: 'Patch, walk, shatter.' },
                lines: [
                    { zh: '这次追击者追得太紧了。', en: 'The chasers are too close this time.' },
                    { zh: '我们必须利用补片踩完即碎的特性，在逃跑时“断尾”！', en: 'We must use the step-and-break patch to "cut the tail" as we escape!' },
                    { zh: '把桥踩断，看它们在悬崖对岸急得直打转！', en: 'Break the bridge, and watch them panic on the other side of the cliff!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l27BeaconGuard: {
                title: { zh: 'L27 / 骗走门卫', en: 'L27 / Trick the Guard' },
                status: { zh: '骗开守钥者', en: 'Bait the keeper away' },
                bubble: { zh: '把那个大黄色引开。', en: 'Lure that big yellow guy away.' },
                lines: [
                    { zh: '那个黄色保安堵在必经之路上。', en: 'That yellow guard is blocking the path.' },
                    { zh: '把信标丢到死角，骗它转头挪开。', en: 'Throw the beacon into a dead corner to trick it into looking away.' },
                    { zh: '只要它挪开一格，我就能直接抢进内圈！', en: 'As long as it moves one tile, I can sprint into the inner circle!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l28VoidPortal: {
                title: { zh: 'L28 / 深渊传送', en: 'L28 / Abyss Teleport' },
                status: { zh: '破面捷径', en: 'Broken-face shortcut' },
                bubble: { zh: '没路了，只能传送。', en: 'No path left, portal only.' },
                lines: [
                    { zh: '前面的整条路都被悬崖撕开了，常规走法根本通不过。', en: 'The entire road ahead is torn by a cliff. Regular steps won\'t connect.' },
                    { zh: '我们必须利用传送门实现跨深渊的“折跃”。', en: 'We must use portals to execute a cross-abyss jump.' },
                    { zh: '这地方逼我学会飞。虽然只是传送的那种飞。', en: 'This place is forcing me to learn how to fly. Well, teleportation-flying.' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l29PatchGate: {
                title: { zh: 'L29 / 终点补路', en: 'L29 / Final Tile Patch' },
                status: { zh: '撤离线', en: 'Escape line' },
                bubble: { zh: '补片必须留到最后。', en: 'The patch must be saved.' },
                lines: [
                    { zh: '这里缺口很多，但我们的补片次数非常有限。', en: 'Many gaps here, but our patch charges are very limited.' },
                    { zh: '别在前面乱花。如果把补片用完了，门口的断桥我们拿头过去？', en: 'Don\'t waste them early. If we run out, how are we crossing the broken bridge at the exit?' },
                    { zh: '看准逃跑的最后一格再补！', en: 'Save the patch for the final step of the escape!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l30PortalPincer: {
                title: { zh: 'L30 / 门端夹击战', en: 'L30 / Portal Flank Fight' },
                status: { zh: '门端夹击', en: 'Portal-end pincer' },
                bubble: { zh: '传送门另一端有怪！', en: 'Monster at portal exit!' },
                lines: [
                    { zh: '两个追击者从两头堵门，逼我们必须钻门。', en: 'Two chasers are blocking the paths, forcing us to use the portal.' },
                    { zh: '但是门另一端也守着一只。这根本就是个双头陷阱！', en: 'But another chaser is guarding the exit. This is a double-ended trap!' },
                    { zh: '转动空间，把门那一端的怪转走再穿！', en: 'Twist the space to rotate the monster away from the exit before jumping!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l31VoidLock: {
                title: { zh: 'L31 / 把悬崖当盾牌', en: 'L31 / Shielding Abyss' },
                status: { zh: '缺口调位', en: 'Gap positioning' },
                bubble: { zh: '把悬崖转过去挡住它们。', en: 'Twist the abyss to block them.' },
                lines: [
                    { zh: '这一关我们要把破碎的悬崖拧过去，变成阻挡敌人的墙。', en: 'This level we need to twist the broken abyss to act as a wall against enemies.' },
                    { zh: '如果路连不通，就把怪物的路直接断掉。', en: 'If the route won\'t connect, cut the monster\'s route instead.' },
                    { zh: '只要我过得去，它们过不来，那就算我们赢。', en: 'As long as I can cross and they can\'t, we win.' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l32BeaconPortal: {
                title: { zh: 'L32 / 诱引跳跃', en: 'L32 / Lure and Leap' },
                status: { zh: '骗一拍再穿', en: 'Bait, then portal' },
                bubble: { zh: '先丢信标，再进门。', en: 'Throw beacon first, then enter.' },
                lines: [
                    { zh: '怪死死守在传送门出口。', en: 'The monster is camping the portal exit.' },
                    { zh: '往反方向丢一个诱饵，引开它的一瞬间，我们直接穿门跑路！', en: 'Throw a decoy in the opposite direction. The moment it turns away, we warp!' },
                    { zh: '时机要抓得极其精准，别慢了！', en: 'The timing has to be split-second. Don\'t lag!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l33PatchPortal: {
                title: { zh: 'L33 / 补路折跃', en: 'L33 / Patch & Warp' },
                status: { zh: '补洞接门', en: 'Patch into portal' },
                bubble: { zh: '先补上地，再穿门。', en: 'Patch the floor first, then warp.' },
                lines: [
                    { zh: '传送门浮在一个孤立的碎格子上。', en: 'The portal is floating on an isolated broken tile.' },
                    { zh: '我必须先在它脚下补上一块地板，才能踩进传送阵里。', en: 'I must patch a floor under it first before I can step into the portal.' },
                    { zh: '动作要快，怪已经到背后了！', en: 'Be quick, the monsters are right behind us!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l34PortalTrap: {
                title: { zh: 'L34 / 传送迷宫', en: 'L34 / Teleport Maze' },
                status: { zh: '门序判断', en: 'Portal order read' },
                bubble: { zh: '门很多，走错就死。', en: 'Many portals, wrong choice is death.' },
                lines: [
                    { zh: '这层摆了四五个传送门，像个大型万花筒。', en: 'This layer has four or five portals, like a giant kaleidoscope.' },
                    { zh: '绝对不能闭着眼睛乱进，有的门通往出口，有的门通往怪物嘴里。', en: 'You absolutely cannot blindly enter. Some lead to the exit, some lead to a monster\'s mouth.' },
                    { zh: '在大脑里把路线理清楚再走！', en: 'Trace the path in your head before moving!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l35VoidGate: {
                title: { zh: 'L35 / 绝境防线', en: 'L35 / Desperate Line' },
                status: { zh: '门线被抢', en: 'Door lane contested' },
                bubble: { zh: '它狂暴以后要抢门！', en: 'It\'s going to rush the door after key!' },
                lines: [
                    { zh: '钥匙拿到后，那只大黄色守门怪会以两格的速度抄近道去堵出口。', en: 'After picking up the key, the yellow guard will rush the door at 2-tile speed.' },
                    { zh: '加上地表缺口，我们撤离的路线只有一条。', en: 'With the floor gaps, there is only one exit route.' },
                    { zh: '必须提前计算好它的合围时间，指引我的路线绝对不能出错！', en: 'Calculate its intercept time beforehand. The path must be perfect!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l36BeaconPincer: {
                title: { zh: 'L36 / 诱引夹击者', en: 'L36 / Distract Chasers' },
                status: { zh: '夹击诱导', en: 'Pincer baiting' },
                bubble: { zh: '用信标调度两只怪。', en: 'Use the beacon to redirect both.' },
                lines: [
                    { zh: '两只红色追击者把我卡在角落。', en: 'Two red chasers have me pinned in a corner.' },
                    { zh: '把信标丢在它们合流的地方，一次性改变两者轨道！', en: 'Throw the beacon at their intersection point to change both paths at once!' },
                    { zh: '只要争取到这一回合，就能直接溜出重围！', en: 'Gain just this one turn, and we can slip out!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l37PatchExam: {
                title: { zh: 'L37 / 终极铺路', en: 'L37 / Ultimate Patching' },
                status: { zh: '唯一补片', en: 'One patch only' },
                bubble: { zh: '别把桥铺错了。', en: 'Don\'t patch the wrong bridge.' },
                lines: [
                    { zh: '这里只有一个空位可以补，而且补完之后怪会从别处包抄。', en: 'There is only one gap we can patch, and once patched, monsters flank from elsewhere.' },
                    { zh: '这代表铺路不仅是为了我，也是在给怪搭桥。', en: 'Which means patching isn\'t just for me, it build a bridge for them too.' },
                    { zh: '想清楚哪条桥最安全！', en: 'Figure out which bridge is safest!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l38PortalGuard: {
                title: { zh: 'L38 / 门后拉扯', en: 'L38 / Gateway Kiting' },
                status: { zh: '钓开守卫', en: 'Lure the keeper off' },
                bubble: { zh: '利用传送门遛大黄色。', en: 'Use the portal to kite the big yellow guy.' },
                lines: [
                    { zh: '黄色保安死守在出口的传送门上。', en: 'The yellow guard is camped on the exit portal.' },
                    { zh: '我先去反方向把它钓出来，你再通过传送门把我拉回去！', en: 'I\'ll draw it out in the opposite direction, then you warp me back through portals!' },
                    { zh: '听起来像战术，可别把我当风筝放飞了！', en: 'Sounds like a tactic. Just don\'t snap the string!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l39BeaconExam: {
                title: { zh: 'L39 / 诱引大考', en: 'L39 / Decoy Exam' },
                status: { zh: '诱饵考试', en: 'Beacon exam' },
                bubble: { zh: '这是最后一关诱引了。', en: 'This is the final decoy test.' },
                lines: [
                    { zh: '这一关的追击者和守卫混合分布。诱饵必须在最关键的回合调动核心敌人。', en: 'Chasers and guards are mixed here. Decoys must redirect the key threat at the critical turn.' },
                    { zh: '一旦用错时机，就没有任何挽回余地。', en: 'Misuse the timing and there\'s no room for recovery.' },
                    { zh: '别慌，盯着全局图，看清楚它们的威胁线！', en: 'Don\'t panic. Watch the map and read the threat lines!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            },
            l40ActTwoFinale: {
                title: { zh: 'L40 / 终点大门', en: 'L40 / The Final Exit' },
                status: { zh: '第二幕终局', en: 'Act II finale' },
                bubble: { zh: '这扇门，会是出口吗？', en: 'Will this door be the exit?' },
                lines: [
                    { zh: '我们终于又走到一扇终点大门前了。', en: 'We finally reached another exit door.' },
                    { zh: '虽然我已经不太相信门了，但我们没有别的选择。', en: 'Though I don\'t really trust doors anymore, we have no other choice.' },
                    { zh: '你看好轴向，我踩稳最后一步。要是门后面还是魔方，我真的要崩溃了！', en: 'Watch the rotation axis, I\'ll step the final step. If it\'s more cube behind the door, I\'m going to lose it!' }
                ],
                replies: [commonReplies.steady, commonReplies.worry, commonReplies.tease]
            }
});
