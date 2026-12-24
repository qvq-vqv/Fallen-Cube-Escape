/**
 * 维度黑客：魔方追逃 (Dimension Hack: Rubik's Pursuit)
 * WebGL 3D 渲染与物理动画引擎
 */

// Neon glow (bloom). Turned off automatically in low-power mode.
// Selective glow: only objects on `layer` feed the bloom pass (cube borders/edges, rings, key, exit, portals, beacon).
// Cublet glass fills and dark interior panels swap to black-backed unlit materials in the bloom pass so they add no haze.
// Full-res target and only the three finest blur levels: coarser levels smear blocky blotches over the faces.
const BLOOM_SETTINGS = { enabled: true, layer: 1, strength: 0.85, radius: 0, threshold: 0.3, resolutionScale: 1, mipFactors: [1, 0.6, 0.2, 0, 0] };

// Act 1 danger tiles: a clear red (enemy colours are pink/magenta, which read as "not red").
const ACT1_DANGER_COLOR = '#ff2a2a';

class RenderEngine {
    constructor() {
        this.container = null;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        
        this.cublets = []; // 27 个子立方体 meshes
        this.playerMesh = null;
        this.aiMeshes = {}; // ID -> mesh
        this.keyMesh = null;
        this.exitMesh = null;
        this.bridgePortalMeshes = [];
        this.patchMeshes = [];
        this.beaconMesh = null;
        this.voidMarkerMeshes = [];
        this.vineMarkerMeshes = [];
        this.raycaster = null;
        this.pointer = null;
        this.pointerDown = null;
        this.pointerLastCell = null;
        this.interactionMode = 'route';
        this.hoveredCellId = null;
        this.hoverFeedbackGroup = null;
        this.hoverFeedbackCellId = null;
        this.hoverFeedbackKind = null;
        this.boundPointerDown = this.handleBoardPointerDown.bind(this);
        this.boundPointerMove = this.handleBoardPointerMove.bind(this);
        this.boundPointerUp = this.handleBoardPointerUp.bind(this);
        this.boundWheelHandler = this.handleRendererWheel.bind(this);
        this.boundLookPointerDown = () => { this.lookPointerDown = true; };
        this.boundLookPointerUp = () => { this.lookPointerDown = false; };
        this.boardPointerAttached = false;
        this.longPressTwistTimer = null;
        this.longPressTwistDelayMs = 360;
        this.longPressTwistDisabledDelayMs = 1050;
        this.longPressTwistMoveTolerance = 9;
        
        // 游戏引擎实例引用
        this.game = null;
        
        // 缩放因子
        this.cubeRadius = 3.5; // 背景轨道与旧特效的参考半径
        this.cubletSize = 1.95;
        
        // 动画队列与状态
        this.isAnimating = false;
        
        // 路径规划线条
        this.plannedLine = null;
        this.artGroup = null;
        this.faceTextureCache = {};
        this.bloomFaceTextureCache = {};
        this.bloomFaceMaterialCache = {};
        this.badgeTextureCache = {};
        this.animationFrameId = null;
        this.boundAnimate = this.animate.bind(this);
        this.boundResizeHandler = this.onWindowResize.bind(this);
        this.boundVisibilityHandler = this.handleVisibilityChange.bind(this);
        this.resizeListenerAttached = false;
        this.visibilityListenerAttached = false;
        this.lastRenderFrameAt = 0;
        this.visibleFrameIntervalMs = 1000 / 45;
        this.lowPowerFrameIntervalMs = 1000 / 24;
        this.standardMaxPixelRatio = 2;
        this.lowPowerMaxPixelRatio = 0.85;
        this.lowPowerMode = false;
        this.targetIndicator = null;
        this.renderMode = 'webgl';
        this.fallbackCanvas = null;
        this.fallbackCtx = null;
        this.fallbackMessage = '';
        this.hasWarnedFallback = false;
        this.edgeWhite = null;
        this.edgeColorScratch = null;
        this.laserFrame = 0;
        this.presentationMode = 'game';
        this.presentationAngle = 0;
        this.presentationSpeed = 0;
        this.cameraFlight = null;
        this.presentationLookAt = new THREE.Vector3(0, 0, 0);
        this.gameLookAt = new THREE.Vector3(0, 0, 0);
        this.gameLookAtTarget = new THREE.Vector3(0, 0, 0);
        this.threatPreviewMeshes = {};
        this.twistRingMeshes = [];
        this.hoveredTwistRing = null;
        this.hoveredTwistCandidates = [];
        this.twistCrossHint = null;
        this.twistControlRingsEnabled = false;
        this.playerSpeechBubble = null;
        this.lastSpeechBubbleText = '';
        this.lastSpeechBubbleTone = 'info';
        this.tutorialLookBaseline = null;
        this.tutorialLookLastAngles = null;
        this.tutorialLookAccumulated = 0;
        this.activeTutorialCellId = null;
        this.tutorialPointerCone = null;
        this.tutorialCellHighlightRing = null;
        this.tutorialWarningSprite = null;
        this.tutorialArrowMesh = null;
        this.tutorialGreenTileMesh = null;
        this.tutorialObjectHalo = null;
        this.tutorialFocusTimer = null;
        this.tutorialFocusRetryTimer = null;
        this.isOrbitActive = false;
        this.tutorialZoomBaseline = null;
        this.tutorialZoomLastDistance = null;
        this.tutorialZoomDistanceAccumulated = 0;
        this.tutorialZoomCompleted = false;
        this.tutorialZoomWheelOut = false;
        this.tutorialControlLockUntil = 0;
    }

    // 初始化 3D 场景
    init(containerId, gameInstance) {
        this.container = document.getElementById(containerId);
        this.game = gameInstance;
        if (!this.container) return;

        const contextLost = this.renderer?.getContext?.()?.isContextLost?.();
        if (!this.scene || !this.camera || !this.renderer || contextLost) {
            if (contextLost) this.dispose();
            this.createRendererScene();
        } else {
            if (this.renderer.domElement.parentElement !== this.container) {
                this.container.appendChild(this.renderer.domElement);
            }
            this.onWindowResize();
        }

        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            if (!this.resizeListenerAttached) {
                window.addEventListener('resize', this.boundResizeHandler);
                this.resizeListenerAttached = true;
            }
            return;
        }

        this.buildSceneArt();
        this.buildCube3D();
        this.spawnEntities3D();
        this.ensureTargetIndicator();

        if (!this.resizeListenerAttached) {
            window.addEventListener('resize', this.boundResizeHandler);
            this.resizeListenerAttached = true;
        }
        if (!this.visibilityListenerAttached) {
            document.addEventListener('visibilitychange', this.boundVisibilityHandler);
            this.visibilityListenerAttached = true;
        }

        if (!document.hidden && this.animationFrameId === null) {
            this.animate();
        }
    }

    createRendererScene() {
        this.cleanupFallback();
        this.renderMode = 'webgl';

        if (!this.canCreateWebGLContext()) {
            this.createFallbackScene();
            return;
        }

        // 1. 初始化 Scene, Camera, Renderer
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x08090f, 0.04);
        
        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        
        this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
        this.camera.position.set(10.8, 10.0, 15.9);
        
        const standardRenderer = { antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false };
        const lowPowerRenderer = { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: false };
        const preferLowPower = this.lowPowerMode || window.dawnCubeSettings?.lowPowerMode;
        const rendererOptions = preferLowPower
            ? [lowPowerRenderer, standardRenderer]
            : [standardRenderer, lowPowerRenderer];
        let rendererError = null;
        for (const options of rendererOptions) {
            try {
                this.renderer = new THREE.WebGLRenderer(options);
                break;
            } catch (error) {
                rendererError = error;
            }
        }
        if (!this.renderer) {
            this.scene = null;
            this.camera = null;
            this.controls = null;
            this.createFallbackScene(rendererError);
            return;
        }

        this.renderer.setPixelRatio(this.getTargetPixelRatio());
        this.renderer.setSize(width, height);
        this.renderer.shadowMap.enabled = false;
        if (THREE.sRGBEncoding) {
            this.renderer.outputEncoding = THREE.sRGBEncoding;
        }
        if (THREE.ACESFilmicToneMapping) {
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.08;
        }
        this.edgeWhite = this.edgeWhite || new THREE.Color(0xffffff);
        this.edgeColorScratch = this.edgeColorScratch || new THREE.Color();
        this.container.appendChild(this.renderer.domElement);
        
        // 2. 摄像机轨道控制器
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxDistance = 28;
        this.controls.minDistance = 6.8;
        this.isOrbitActive = false;
        this.controls.addEventListener('start', () => {
            this.isOrbitActive = true;
        });
        this.controls.addEventListener('end', () => {
            this.isOrbitActive = false;
        });
        this.renderer.domElement.addEventListener('wheel', this.boundWheelHandler, { passive: true });
        this.attachBoardPointerHandlers();
        
        // 3. 添加光源：读图层不依赖光照，光源只负责空间质感
        const ambientLight = new THREE.AmbientLight(0xd8e7ff, 0.68);
        this.scene.add(ambientLight);

        const hemisphereLight = new THREE.HemisphereLight(0xe6fbff, 0x251a3a, 0.72);
        this.scene.add(hemisphereLight);
        
        const dirLight1 = new THREE.DirectionalLight(0x00f0ff, 0.42);
        dirLight1.position.set(5, 10, 7);
        this.scene.add(dirLight1);
        
        const dirLight2 = new THREE.DirectionalLight(0xff6dd8, 0.32);
        dirLight2.position.set(-5, -5, -5);
        this.scene.add(dirLight2);

        const fillLight = new THREE.DirectionalLight(0xffffff, 0.28);
        fillLight.position.set(-4, 6, -8);
        this.scene.add(fillLight);

        const rimLight = new THREE.PointLight(0xffb700, 0.55, 15);
        rimLight.position.set(-4, 3, 5);
        this.scene.add(rimLight);
        this.lights = { ambientLight, hemisphereLight, dirLight1, dirLight2, fillLight, rimLight };
        Object.values(this.lights).forEach(light => this.markBloomLight(light));
    }

    getMaxAnisotropy() {
        if (this.maxAnisotropy) return this.maxAnisotropy;
        const value = this.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
        if (this.renderer) this.maxAnisotropy = value;
        return value;
    }

    getTargetPixelRatio() {
        const maxPixelRatio = this.lowPowerMode ? this.lowPowerMaxPixelRatio : this.standardMaxPixelRatio;
        return Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    }

    applyPerformanceSettings(settings = {}) {
        this.lowPowerMode = Boolean(settings.lowPowerMode);
        if (this.renderer) {
            this.renderer.setPixelRatio(this.getTargetPixelRatio());
            this.onWindowResize();
        }
        if (!document.hidden && this.animationFrameId === null && this.renderMode === 'webgl') {
            this.animate();
        }
    }

    handleVisibilityChange() {
        if (document.hidden) {
            if (this.animationFrameId !== null) {
                cancelAnimationFrame(this.animationFrameId);
                this.animationFrameId = null;
            }
            this.lastRenderFrameAt = 0;
            return;
        }
        this.lastRenderFrameAt = 0;
        if (this.animationFrameId === null && this.renderMode === 'webgl') {
            this.animate();
        }
    }

    attachBoardPointerHandlers() {
        if (!this.renderer?.domElement || this.boardPointerAttached) return;
        this.raycaster = this.raycaster || new THREE.Raycaster();
        this.pointer = this.pointer || new THREE.Vector2();
        this.lookPointerDown = false;
        this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
        this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
        this.renderer.domElement.addEventListener('pointerup', this.boundPointerUp);
        this.renderer.domElement.addEventListener('pointerleave', this.boundPointerUp);
        this.renderer.domElement.addEventListener('pointerdown', this.boundLookPointerDown);
        window.addEventListener('pointerup', this.boundLookPointerUp);
        window.addEventListener('pointercancel', this.boundLookPointerUp);
        this.boardPointerAttached = true;
    }

    handleRendererWheel(e) {
        if (!this.game?.tutorialActive) return;
        const step = this.game.activeTutorialSteps?.[this.game.currentTutorialStepIndex];
        if (!step || step.type !== 'zoom' || this.tutorialZoomCompleted) return;
        this.tutorialZoomWheelOut = true;
    }

    setInteractionMode(mode = 'route') {
        const canTwist = mode === 'twist' && Boolean(this.game?.rotationEnabled);
        this.interactionMode = canTwist ? 'twist' : 'route';
        if (this.controls) {
            this.controls.enableRotate = this.interactionMode === 'route';
        }
        if (this.interactionMode !== 'twist') {
            this.clearLayerHighlight();
            this.clearTwistControlRings();
            this.hideTwistCrossHint();
        } else {
            this.clearBoardHoverFeedback();
            this.ensureTwistControlRings();
        }
    }

    ensureTwistCrossHint() {
        if (!this.container || this.twistCrossHint) return this.twistCrossHint;
        const hint = document.createElement('div');
        hint.className = 'twist-cross-hint is-hidden';
        hint.setAttribute('aria-hidden', 'true');
        hint.innerHTML = `
            <span class="twist-cross-arm twist-cross-up">↑</span>
            <span class="twist-cross-arm twist-cross-right">→</span>
            <span class="twist-cross-arm twist-cross-down">↓</span>
            <span class="twist-cross-arm twist-cross-left">←</span>
            <span class="twist-cross-core"></span>
        `;
        this.container.appendChild(hint);
        this.twistCrossHint = hint;
        return hint;
    }

    showTwistCrossHint(clientX, clientY, candidates = []) {
        if (!this.game?.rotationEnabled || this.game?.gameState !== 'playing') {
            this.hideTwistCrossHint();
            return;
        }
        const hint = this.ensureTwistCrossHint();
        if (!hint || !this.container) return;
        const rect = this.container.getBoundingClientRect();
        hint.style.left = `${clientX - rect.left}px`;
        hint.style.top = `${clientY - rect.top}px`;
        hint.classList.remove('is-hidden', 'is-horizontal', 'is-vertical', 'is-up', 'is-right', 'is-down', 'is-left', 'is-blocked');
        hint.classList.toggle('is-disabled', !candidates.length);
    }

    setTwistCrossIntent(intent = null) {
        const hint = this.twistCrossHint;
        if (!hint || hint.classList.contains('is-hidden')) return;
        hint.classList.remove('is-horizontal', 'is-vertical', 'is-up', 'is-right', 'is-down', 'is-left', 'is-blocked');
        if (!intent) return;
        const normalized = String(intent);
        if (normalized.includes('up')) hint.classList.add('is-up');
        else if (normalized.includes('right')) hint.classList.add('is-right');
        else if (normalized.includes('down')) hint.classList.add('is-down');
        else if (normalized.includes('left')) hint.classList.add('is-left');
        else if (normalized.includes('horizontal')) hint.classList.add('is-right');
        else if (normalized.includes('vertical')) hint.classList.add('is-down');
        if (normalized.includes('blocked')) hint.classList.add('is-blocked');
    }

    hideTwistCrossHint() {
        window.audioFeedback?.setMuffled?.(false);
        if (!this.twistCrossHint) return;
        this.twistCrossHint.classList.add('is-hidden');
        this.twistCrossHint.classList.remove('is-horizontal', 'is-vertical', 'is-up', 'is-right', 'is-down', 'is-left', 'is-blocked', 'is-disabled');
    }

    getTwistCrossDirectionFromDelta(dx = 0, dy = 0, deadZone = 6) {
        if (Math.hypot(dx, dy) <= deadZone) return null;
        return Math.abs(dx) >= Math.abs(dy)
            ? (dx > 0 ? 'right' : 'left')
            : (dy > 0 ? 'down' : 'up');
    }

    clearLongPressTwistTimer() {
        if (!this.longPressTwistTimer) return;
        window.clearTimeout(this.longPressTwistTimer);
        this.longPressTwistTimer = null;
    }

    beginLongPressTwist() {
        const down = this.pointerDown;
        if (!down || down.mode !== 'route' || !down.longPressTwistArmed) return;
        if (!this.game?.rotationEnabled || this.game?.gameState !== 'playing') return;
        if (down.cellId === null || down.cellId === undefined) return;

        const candidates = this.getViewTwistCandidatesFromCell(down.cellId);
        if (!candidates.length && !this.getActiveTutorialTwistLayer()) {
            down.longPressTwistArmed = false;
            down.longPressTwistBlocked = true;
            this.showTwistCrossHint(down.x, down.y, []);
            this.setTwistCrossIntent('right-blocked');
            return;
        }

        down.mode = 'twist';
        down.longPressTwist = true;
        down.twistCandidates = candidates;
        this.interactionMode = 'twist';
        if (this.controls) this.controls.enabled = false;
        this.game.clearPlannedPath?.();
        this.clearBoardHoverFeedback();
        document.body?.classList.add('twist-interaction-active');
        this.showTwistCrossHint(down.x, down.y, candidates);
        const layer = this.getActiveTutorialTwistLayer() || this.getPrimaryTwistCandidate(candidates);
        if (layer) this.highlightLayer(layer.axis, layer.layer);
        window.audioFeedback?.play('twistArm');
        window.audioFeedback?.setMuffled?.(true);
    }

    cancelLongPressTwist() {
        this.clearLongPressTwistTimer();
        if (this.pointerDown) {
            this.pointerDown.longPressTwistArmed = false;
            this.pointerDown.longPressTwistDisabledArmed = false;
        }
    }

    endLongPressTwist() {
        this.clearLongPressTwistTimer();
        this.interactionMode = 'route';
        document.body?.classList.remove('twist-interaction-active');
        if (this.controls) {
            this.controls.enabled = true;
            this.controls.enableRotate = true;
        }
        this.hideTwistCrossHint();
        this.clearLayerHighlight();
    }

    handleBoardPointerDown(event) {
        if (!this.game || this.isAnimating) return;
        const cellId = this.pickBoardCell(event);
        const ringHit = this.interactionMode === 'twist' && cellId === null ? this.pickTwistRing(event) : null;
        this.pointerDown = {
            x: event.clientX,
            y: event.clientY,
            cellId,
            mode: this.interactionMode,
            twistRing: ringHit
        };
        this.pointerLastCell = cellId;
        if (this.renderer?.domElement?.setPointerCapture) {
            this.renderer.domElement.setPointerCapture(event.pointerId);
        }
        if (this.interactionMode === 'route' &&
            this.game.gameState === 'playing' &&
            cellId !== null &&
            cellId !== undefined) {
            this.clearLongPressTwistTimer();
            if (this.game.rotationEnabled) {
                this.pointerDown.longPressTwistArmed = true;
            } else {
                this.pointerDown.longPressTwistDisabledArmed = true;
            }
            this.longPressTwistTimer = window.setTimeout(() => {
                this.longPressTwistTimer = null;
                if (this.game.rotationEnabled) {
                    this.beginLongPressTwist();
                    return;
                }
                this.pointerDown.longPressTwistBlocked = true;
                this.pointerDown.longPressTwistDisabledArmed = false;
                this.hideTwistCrossHint();
                this.clearLayerHighlight();
                this.game.playFeel?.('invalid');
                this.game.showFeel?.(this.game.t('note.rotationMissing', '本关禁用旋转'), 'warn', true);
            }, this.game.rotationEnabled ? this.longPressTwistDelayMs : this.longPressTwistDisabledDelayMs);
        }
        if (this.interactionMode === 'twist') {
            event.preventDefault();
            if (this.controls) this.controls.enabled = false;
            const twistCandidates = ringHit ? [] : this.getViewTwistCandidatesFromCell(cellId);
            this.pointerDown.twistCandidates = twistCandidates;
            if (ringHit) {
                this.hideTwistCrossHint();
            } else {
                this.showTwistCrossHint(event.clientX, event.clientY, twistCandidates);
            }
            const layer = ringHit || this.getActiveTutorialTwistLayer() || this.getPrimaryTwistCandidate(twistCandidates);
            if (layer) this.highlightLayer(layer.axis, layer.layer);
        }
    }

    handleBoardPointerMove(event) {
        if (!this.game || this.isAnimating) return;
        if ((this.pointerDown?.longPressTwistArmed || this.pointerDown?.longPressTwistDisabledArmed) && !this.pointerDown.longPressTwist) {
            const moved = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
            if (moved > this.longPressTwistMoveTolerance) {
                this.cancelLongPressTwist();
            }
        }
        if (this.interactionMode === 'twist') {
            this.clearBoardHoverFeedback();
            if (this.pointerDown?.mode === 'twist') {
                const down = this.pointerDown;
                if (down.twistRing) {
                    this.hideTwistCrossHint();
                    this.highlightLayer(down.twistRing.axis, down.twistRing.layer);
                    return;
                }
                const tutorialLayer = this.getActiveTutorialTwistLayer();
                if (tutorialLayer && !this.getActiveTutorialTwistStep()?.allowAnyTwist) {
                    const tutorialIntent = this.getTwistCrossDirectionFromDelta(event.clientX - down.x, event.clientY - down.y)
                        || (Math.abs(event.clientX - down.x) >= Math.abs(event.clientY - down.y) ? 'right' : 'down');
                    this.setTwistCrossIntent(tutorialIntent);
                    this.highlightLayer(tutorialLayer.axis, tutorialLayer.layer);
                    return;
                }
                const dx = event.clientX - down.x;
                const dy = event.clientY - down.y;
                if (Math.hypot(dx, dy) > 6) {
                    const absDx = Math.abs(dx);
                    const absDy = Math.abs(dy);
                    const dragCandidate = this.getBestTwistCandidateForDrag(down.twistCandidates || [], dx, dy);
                    down.dragCandidate = dragCandidate;
                    if (dragCandidate) {
                        this.setTwistCrossIntent(dragCandidate.dragIntent);
                        this.highlightLayer(dragCandidate.axis, dragCandidate.layer);
                    } else {
                        const blockedIntent = this.getTwistCrossDirectionFromDelta(dx, dy) || (absDx >= absDy ? 'right' : 'down');
                        this.setTwistCrossIntent(`${blockedIntent}-blocked`);
                        this.clearLayerHighlight();
                    }
                    return;
                }
                this.setTwistCrossIntent(null);
                const layer = this.getPrimaryTwistCandidate(down.twistCandidates || []);
                if (layer) this.highlightLayer(layer.axis, layer.layer);
                return;
            }

            const cellId = this.pickBoardCell(event);
            const ringHit = cellId === null ? this.pickTwistRing(event) : null;
            this.setHoveredTwistRing(ringHit);
            if (ringHit) {
                this.highlightLayer(ringHit.axis, ringHit.layer);
                return;
            }
            if (cellId !== this.hoveredCellId) {
                this.hoveredCellId = cellId;
                const twistCandidates = this.getViewTwistCandidatesFromCell(cellId);
                this.hoveredTwistCandidates = twistCandidates;
                const layer = this.getActiveTutorialTwistLayer() || this.getPrimaryTwistCandidate(twistCandidates);
                if (layer) {
                    this.highlightLayer(layer.axis, layer.layer);
                } else {
                    this.clearLayerHighlight();
                }
            }
            return;
        }

        const cellId = this.pickBoardCell(event);
        this.updateBoardHoverFeedback(cellId);
        if (!this.pointerDown || this.pointerDown.mode !== 'route') return;
        this.pointerLastCell = cellId;
    }

    handleBoardPointerUp(event) {
        this.clearLongPressTwistTimer();
        if (event?.type === 'pointerleave') {
            this.clearBoardHoverFeedback();
        }
        if (!this.pointerDown || !this.game || this.isAnimating || this.game.l03CutsceneActive) return;
        const moved = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
        const down = this.pointerDown;
        this.pointerDown = null;
        this.pointerLastCell = null;
        this.hideTwistCrossHint();
        if (down.longPressTwist) {
            this.endLongPressTwist();
        }
        if (this.renderer?.domElement?.hasPointerCapture?.(event.pointerId)) {
            this.renderer.domElement.releasePointerCapture(event.pointerId);
        }
        if (this.controls) {
            this.controls.enabled = true;
        }

        const activeTutorialTwist = this.getActiveTutorialTwistStep();
        const twistDragThreshold = activeTutorialTwist ? 8 : 18;
        if (down.mode === 'twist' && moved > twistDragThreshold) {
            const dx = event.clientX - down.x;
            const dy = event.clientY - down.y;
            const twistCandidates = down.twistCandidates?.length
                ? down.twistCandidates
                : this.getViewTwistCandidatesFromCell(down.cellId);
            const tutorialLayer = this.getActiveTutorialTwistLayer();
            const dragCandidate = (activeTutorialTwist?.allowAnyTwist ? null : tutorialLayer) || this.getBestTwistCandidateForDrag(twistCandidates, dx, dy);
            if (!down.twistRing && twistCandidates.length && !dragCandidate) {
                this.showTwistViewWarning();
                return;
            }
            const layer = down.twistRing || dragCandidate;
            if (!layer) {
                this.showTwistViewWarning();
                return;
            }
            this.highlightLayer(layer.axis, layer.layer);
            const direction = activeTutorialTwist?.allowAnyTwist
                ? this.getScreenProjectedTwistDirection(layer, down.x, down.y, dx, dy, down.cellId)
                : (activeTutorialTwist?.direction || this.getScreenProjectedTwistDirection(layer, down.x, down.y, dx, dy, down.cellId));
            this.game.rotateLayer(layer.axis, layer.layer, direction);
            return;
        }

        if (down.mode === 'route' && !down.longPressTwistBlocked && moved <= 18) {
            const cellId = this.pickBoardCell(event);
            if (cellId === null || cellId === undefined) return;
            this.game.handleBoardCellClick(cellId);
        }
    }

    getActiveTutorialTwistLayer() {
        const step = this.getActiveTutorialTwistStep();
        if (!step || !step.axis || !Number.isInteger(step.layer)) return null;
        return { axis: step.axis, layer: step.layer };
    }

    getActiveTutorialTwistStep() {
        const step = this.game?.tutorialActive
            ? this.game.activeTutorialSteps?.[this.game.currentTutorialStepIndex]
            : null;
        if (!step || step.type !== 'twist') return null;
        return step;
    }

    getLayerIndexForCellAxis(cell, axis) {
        const coord = cell?.pos?.[axis.toLowerCase()];
        if (!Number.isFinite(coord) || !this.game?.N) return null;
        const idx = Math.floor((Math.max(-1, Math.min(1, coord)) + 1) / 2 * this.game.N);
        return Math.min(this.game.N - 1, Math.max(0, idx));
    }

    getDominantNormalAxis(cell) {
        if (!cell?.normal) return null;
        return ['X', 'Y', 'Z']
            .map(axis => ({
                axis,
                value: Math.abs(cell.normal[axis.toLowerCase()] || 0)
            }))
            .sort((a, b) => b.value - a.value)[0]?.axis || null;
    }

    getViewTwistCandidatesFromCell(cellId) {
        const cell = this.game?.cells?.[cellId];
        if (!cell || !this.camera || !this.renderer) return [];
        const cellPointWorld = this.getCellWorldPosition(cellId, 'route');
        const cellPoint = this.getClientPointFromWorld(cellPointWorld);
        if (!cellPoint) return [];
        const normalAxis = this.getDominantNormalAxis(cell);
        const axes = ['X', 'Y', 'Z'].filter(axis => axis !== normalAxis);
        return axes.map(axis => {
            const layer = this.getLayerIndexForCellAxis(cell, axis);
            if (layer === null) return null;
            const axisVector = new THREE.Vector3(
                axis === 'X' ? 1 : 0,
                axis === 'Y' ? 1 : 0,
                axis === 'Z' ? 1 : 0
            );
            const H = ((this.game?.N || 3) - 1) / 2;
            const coord = (layer - H) * 2;
            const centerWorld = axisVector.clone().multiplyScalar(coord);
            const radiusWorld = cellPointWorld.clone().sub(centerWorld);
            radiusWorld.addScaledVector(axisVector, -radiusWorld.dot(axisVector));
            if (radiusWorld.lengthSq() < 0.0001) return null;
            const tangentEnd = this.getClientPointFromWorld(
                radiusWorld.clone().applyAxisAngle(axisVector, Math.PI / 18).add(centerWorld)
            );
            if (!tangentEnd) return null;
            const sx = tangentEnd.x - cellPoint.x;
            const sy = tangentEnd.y - cellPoint.y;
            const length = Math.hypot(sx, sy);
            if (length < 2.5) return null;
            const cameraFacing = Math.abs(axisVector.dot(this.camera.position.clone().sub(centerWorld).normalize()));
            return {
                axis,
                layer,
                screenX: sx / length,
                screenY: sy / length,
                normalAxis,
                visibility: length * (0.35 + cameraFacing)
            };
        }).filter(Boolean).sort((a, b) => b.visibility - a.visibility);
    }

    getPrimaryTwistCandidate(candidates = []) {
        return candidates[0] || null;
    }

    getBestTwistCandidateForDrag(candidates = [], dx = 0, dy = 0) {
        const dragLength = Math.hypot(dx, dy);
        if (!candidates.length || dragLength < 1) return null;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        const intentSeparation = Math.abs(absDx - absDy) / dragLength;
        if (intentSeparation < 0.18) return null;
        const horizontalIntent = absDx >= absDy;
        const dragIntent = this.getTwistCrossDirectionFromDelta(dx, dy, 1) || (horizontalIntent ? 'right' : 'down');
        const nx = dx / dragLength;
        const ny = dy / dragLength;
        const scored = candidates
            .map(candidate => ({
                ...candidate,
                dragIntent,
                dragScore: Math.abs(candidate.screenX * nx + candidate.screenY * ny),
                intentScore: horizontalIntent
                    ? Math.abs(candidate.screenX)
                    : Math.abs(candidate.screenY)
            }))
            .map(candidate => ({
                ...candidate,
                score: candidate.dragScore * 0.72 + candidate.intentScore * 0.28
            }))
            .sort((a, b) => b.score - a.score);
        const best = scored[0];
        const second = scored[1];
        if (!best || best.dragScore < 0.5 || best.intentScore < 0.48) return null;
        if (second && best.score - second.score < 0.08) return null;
        return best;
    }

    showTwistViewWarning() {
        const lang = typeof window !== 'undefined' && window.currentLang === 'en' ? 'en' : 'zh';
        const text = lang === 'en'
            ? 'The view is too tilted. Turn the camera a bit, then drag again.'
            : '镜头太斜了。先把视角转正一点，再拖。';
        this.game?.showFeel?.(text, 'warn');
    }

    getClientPointFromWorld(worldPoint) {
        if (!this.camera || !this.renderer || !worldPoint) return null;
        const rect = this.renderer.domElement.getBoundingClientRect();
        const projected = worldPoint.clone().project(this.camera);
        if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) return null;
        return {
            x: rect.left + (projected.x + 1) * 0.5 * rect.width,
            y: rect.top + (1 - (projected.y + 1) * 0.5) * rect.height
        };
    }

    getCellScreenFocusPercent(cellId, role = 'route') {
        if (!Number.isInteger(cellId)) return null;
        const point = this.getClientPointFromWorld(this.getCellWorldPosition(cellId, role));
        if (!point || typeof window === 'undefined') return null;
        return {
            x: Math.max(8, Math.min(92, (point.x / window.innerWidth) * 100)),
            y: Math.max(8, Math.min(92, (point.y / window.innerHeight) * 100))
        };
    }

    getScreenProjectedTwistDirection(layer, startX, startY, dx, dy, cellId = null) {
        if (!this.camera || !this.renderer) {
            return Math.abs(dx) >= Math.abs(dy)
                ? (dx > 0 ? 'CW' : 'CCW')
                : (dy > 0 ? 'CCW' : 'CW');
        }
        const axisVector = new THREE.Vector3(
            layer.axis === 'X' ? 1 : 0,
            layer.axis === 'Y' ? 1 : 0,
            layer.axis === 'Z' ? 1 : 0
        );
        const H = ((this.game?.N || 3) - 1) / 2;
        const coord = (layer.layer - H) * 2;
        const centerWorld = axisVector.clone().multiplyScalar(coord);
        const cellPointWorld = Number.isInteger(cellId)
            ? this.getCellWorldPosition(cellId, 'route')
            : null;

        if (cellPointWorld) {
            const radiusWorld = cellPointWorld.clone().sub(centerWorld);
            radiusWorld.addScaledVector(axisVector, -radiusWorld.dot(axisVector));
            if (radiusWorld.lengthSq() > 0.0001) {
                const tangentStart = this.getClientPointFromWorld(cellPointWorld);
                const tangentEnd = this.getClientPointFromWorld(
                    radiusWorld.clone().applyAxisAngle(axisVector, Math.PI / 18).add(centerWorld)
                );
                if (tangentStart && tangentEnd) {
                    const tangentX = tangentEnd.x - tangentStart.x;
                    const tangentY = tangentEnd.y - tangentStart.y;
                    const tangentDot = tangentX * dx + tangentY * dy;
                    if (Math.abs(tangentDot) > 0.5) return tangentDot > 0 ? 'CCW' : 'CW';
                }
            }
        }

        const centerPoint = this.getClientPointFromWorld(centerWorld);
        if (!centerPoint) {
            return Math.abs(dx) >= Math.abs(dy)
                ? (dx > 0 ? 'CW' : 'CCW')
                : (dy > 0 ? 'CCW' : 'CW');
        }
        const cellPoint = cellPointWorld ? this.getClientPointFromWorld(cellPointWorld) : null;
        const radiusX = (cellPoint?.x ?? startX) - centerPoint.x;
        const radiusY = (cellPoint?.y ?? startY) - centerPoint.y;
        const cross = radiusX * dy - radiusY * dx;
        if (Math.abs(cross) < 10) {
            return Math.abs(dx) >= Math.abs(dy)
                ? (dx > 0 ? 'CW' : 'CCW')
                : (dy > 0 ? 'CCW' : 'CW');
        }
        const cameraFacing = axisVector.dot(this.camera.position.clone().sub(centerWorld).normalize()) >= 0 ? 1 : -1;
        return cross * cameraFacing > 0 ? 'CCW' : 'CW';
    }

    ensureTwistControlRings() {
        if (this.renderMode === 'fallback' || !this.scene || !this.game || !this.game.rotationEnabled) return;
        if (!this.twistControlRingsEnabled) return;
        if (this.twistRingMeshes.length) return;
        const axisConfigs = [
            { axis: 'X', color: 0xff2d73, normal: new THREE.Vector3(1, 0, 0) },
            { axis: 'Y', color: 0x00f0ff, normal: new THREE.Vector3(0, 1, 0) },
            { axis: 'Z', color: 0xbd00ff, normal: new THREE.Vector3(0, 0, 1) }
        ];
        const N = this.game.N;
        const H = (N - 1) / 2;
        const radius = this.getCubletSize() * (N * 0.66 + 0.5);
        axisConfigs.forEach(config => {
            for (let layer = 0; layer < N; layer++) {
                const coord = (layer - H) * 2;
                const group = new THREE.Group();
                const visible = new THREE.Mesh(
                    new THREE.TorusGeometry(radius, 0.14, 10, 112),
                    new THREE.MeshBasicMaterial({
                        color: config.color,
                        transparent: true,
                        opacity: 0.13,
                        depthWrite: false,
                        blending: THREE.AdditiveBlending
                    })
                );
                const hitbox = new THREE.Mesh(
                    new THREE.TorusGeometry(radius, 1.08, 10, 96),
                    new THREE.MeshBasicMaterial({
                        color: config.color,
                        transparent: true,
                        opacity: 0,
                        depthWrite: false
                    })
                );
                const axisVector = config.normal.clone();
                group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axisVector);
                group.position.copy(axisVector.multiplyScalar(coord));
                group.add(visible);
                group.add(hitbox);
                group.userData.twistRing = {
                    axis: config.axis,
                    layer,
                    visible,
                    hitbox,
                    normal: config.normal.clone(),
                    baseOpacity: 0.13,
                    hoverOpacity: 0.95,
                    color: config.color
                };
                visible.userData.twistRingHost = group;
                this.markBloom(visible);
                hitbox.userData.twistRingHost = group;
                this.scene.add(group);
                this.twistRingMeshes.push(group);
            }
        });
    }

    clearTwistControlRings() {
        if (!this.twistRingMeshes?.length) return;
        this.twistRingMeshes.forEach(group => {
            this.scene?.remove(group);
            this.disposeObject(group);
        });
        this.twistRingMeshes = [];
        this.hoveredTwistRing = null;
    }

    pickTwistRing(event) {
        if (!this.twistControlRingsEnabled) return null;
        if (!this.raycaster || !this.pointer || !this.camera || !this.renderer || !this.twistRingMeshes.length) return null;
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hitboxes = this.twistRingMeshes
            .map(group => group.userData.twistRing?.hitbox)
            .filter(Boolean);
        const hits = this.raycaster.intersectObjects(hitboxes, false);
        const hit = hits
            .map(item => {
                const host = item.object?.userData?.twistRingHost;
                const data = host?.userData?.twistRing;
                if (!host || !data) return null;
                const projected = item.point.clone().project(this.camera);
                const dx = projected.x - this.pointer.x;
                const dy = projected.y - this.pointer.y;
                const screenDistance = Math.hypot(dx, dy);
                const worldPos = new THREE.Vector3();
                host.getWorldPosition(worldPos);
                const cameraFacing = data.normal
                    ? data.normal.clone().dot(this.camera.position.clone().sub(worldPos).normalize())
                    : 1;
                const rearPenalty = cameraFacing < -0.15 ? 0.18 : 0;
                return {
                    item,
                    score: screenDistance + item.distance * 0.002 + rearPenalty
                };
            })
            .filter(Boolean)
            .sort((a, b) => a.score - b.score)[0]?.item;
        const host = hit?.object?.userData?.twistRingHost;
        if (!host?.userData?.twistRing) return null;
        return {
            axis: host.userData.twistRing.axis,
            layer: host.userData.twistRing.layer,
            host
        };
    }

    setHoveredTwistRing(ringHit) {
        const host = ringHit?.host || null;
        if (host === this.hoveredTwistRing) return;
        this.twistRingMeshes.forEach(group => {
            const data = group.userData.twistRing;
            if (!data?.visible) return;
            data.visible.material.opacity = group === host ? data.hoverOpacity : data.baseOpacity;
            data.visible.scale.setScalar(group === host ? 1.045 : 1);
        });
        this.hoveredTwistRing = host;
    }

    ensureBoardHoverFeedback() {
        if (this.hoverFeedbackGroup || !this.scene) return this.hoverFeedbackGroup;

        const group = new THREE.Group();
        group.visible = false;
        group.renderOrder = 12;

        const plate = new THREE.Mesh(
            new THREE.PlaneGeometry(0.86, 0.86),
            new THREE.MeshBasicMaterial({
                color: 0x8bdcff,
                transparent: true,
                opacity: 0.16,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true
            })
        );
        plate.userData.hoverPart = 'plate';
        group.add(plate);

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.31, 0.48, 64),
            new THREE.MeshBasicMaterial({
                color: 0xdffbff,
                transparent: true,
                opacity: 0.82,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true,
                blending: THREE.AdditiveBlending
            })
        );
        ring.position.z = 0.018;
        ring.userData.hoverPart = 'ring';
        group.add(ring);

        const inner = new THREE.Mesh(
            new THREE.RingGeometry(0.1, 0.18, 48),
            new THREE.MeshBasicMaterial({
                color: 0xdffbff,
                transparent: true,
                opacity: 0.36,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true,
                blending: THREE.AdditiveBlending
            })
        );
        inner.position.z = 0.024;
        inner.userData.hoverPart = 'inner';
        group.add(inner);

        const cross = new THREE.Group();
        const crossMat = new THREE.MeshBasicMaterial({
            color: 0xff4d7d,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending
        });
        const barGeo = new THREE.PlaneGeometry(0.76, 0.11);
        const barA = new THREE.Mesh(barGeo, crossMat);
        const barB = new THREE.Mesh(barGeo, crossMat.clone());
        barA.rotation.z = Math.PI / 4;
        barB.rotation.z = -Math.PI / 4;
        cross.position.z = 0.034;
        cross.add(barA, barB);
        cross.visible = false;
        cross.userData.hoverPart = 'cross';
        group.add(cross);

        group.userData = { plate, ring, inner, cross, baseScale: 1, pulseSeed: Math.random() * Math.PI * 2 };
        this.scene.add(group);
        this.hoverFeedbackGroup = group;
        return group;
    }

    classifyBoardHoverFeedback(cellId) {
        if (!this.game || this.game.gameState !== 'playing') return null;
        if (cellId === null || cellId === undefined || !this.game.cells?.[cellId]) return null;
        if (this.pointerDown?.longPressTwist || this.interactionMode === 'twist') return null;
        if (cellId === this.game.playerPos) return null;

        const step = this.game.tutorialActive
            ? this.game.activeTutorialSteps?.[this.game.currentTutorialStepIndex]
            : null;
        const toolMode = this.game.toolMode || 'route';

        if (toolMode === 'patch') {
            const legal = this.game.isLegalPatchTarget?.(cellId);
            const allowed = !step || step.type !== 'tool' || step.tool !== 'patch' || cellId === step.targetCellId;
            return legal && allowed ? { kind: 'tool-patch' } : { kind: 'invalid' };
        }
        if (toolMode === 'beacon') {
            const legal = this.game.isLegalBeaconTarget?.(cellId);
            const allowed = !step || step.type !== 'tool' || step.tool !== 'beacon' || cellId === step.targetCellId;
            return legal && allowed ? { kind: 'tool-beacon' } : { kind: 'invalid' };
        }
        if (toolMode === 'break') {
            const legal = this.game.isLegalBreakTarget?.(cellId);
            const allowed = !step || step.type !== 'tool' || step.tool !== 'break' || cellId === step.targetCellId;
            return legal && allowed ? { kind: 'tool-break' } : { kind: 'invalid' };
        }

        if (step?.type === 'move' && Number.isInteger(step.targetCellId) && cellId !== step.targetCellId) {
            return { kind: 'invalid-soft' };
        }

        const walkable = this.game.isWalkableForPlayer?.(cellId);
        const directNeighbors = Object.values(this.game.cells?.[this.game.playerPos]?.neighbors || {})
            .filter(id => id !== null && id !== undefined);
        const adjacent = walkable && directNeighbors.includes(cellId);
        const threatCells = this.game.getThreatCells?.();
        const threatened = threatCells?.has?.(cellId);
        if (adjacent) {
            return threatened ? { kind: 'danger' } : { kind: 'move' };
        }

        return { kind: walkable ? 'invalid-soft' : 'invalid' };
    }

    getBoardHoverStyle(kind = 'move') {
        const styles = {
            move: {
                color: 0xdffbff,
                fill: 0x8bdcff,
                plateOpacity: 0.18,
                ringOpacity: 0.84,
                innerOpacity: 0.42,
                cross: false,
                scale: 1
            },
            danger: {
                color: 0xff4d7d,
                fill: 0xff2d73,
                plateOpacity: 0.14,
                ringOpacity: 0.76,
                innerOpacity: 0.18,
                cross: true,
                scale: 1.04
            },
            'tool-patch': {
                color: 0xdffbff,
                fill: 0x8bdcff,
                plateOpacity: 0.2,
                ringOpacity: 0.9,
                innerOpacity: 0.44,
                cross: false,
                scale: 1.02
            },
            'tool-beacon': {
                color: 0xfff36b,
                fill: 0xffb700,
                plateOpacity: 0.18,
                ringOpacity: 0.86,
                innerOpacity: 0.4,
                cross: false,
                scale: 1.02
            },
            'tool-break': {
                color: 0x7dffd8,
                fill: 0x00ff88,
                plateOpacity: 0.16,
                ringOpacity: 0.82,
                innerOpacity: 0.36,
                cross: false,
                scale: 1.02
            },
            invalid: {
                color: 0xff4d7d,
                fill: 0xff2d73,
                plateOpacity: 0.11,
                ringOpacity: 0,
                innerOpacity: 0,
                cross: true,
                scale: 0.98
            },
            'invalid-soft': {
                color: 0xff5f87,
                fill: 0xff2d73,
                plateOpacity: 0.08,
                ringOpacity: 0,
                innerOpacity: 0,
                cross: true,
                scale: 0.94
            }
        };
        return styles[kind] || styles.move;
    }

    updateBoardHoverFeedback(cellId) {
        const feedback = this.classifyBoardHoverFeedback(cellId);
        if (!feedback) {
            this.clearBoardHoverFeedback();
            return;
        }
        const group = this.ensureBoardHoverFeedback();
        if (!group) return;

        const normal = this.getCellNormalVector(cellId);
        const pos = this.getCellWorldPosition(cellId, 'portal').clone().addScaledVector(normal, 0.045);
        group.position.copy(pos);
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        group.visible = true;

        if (this.hoverFeedbackCellId !== cellId || this.hoverFeedbackKind !== feedback.kind) {
            const style = this.getBoardHoverStyle(feedback.kind);
            const { plate, ring, inner, cross } = group.userData;
            plate.material.color.setHex(style.fill);
            plate.material.opacity = style.plateOpacity;
            ring.material.color.setHex(style.color);
            ring.material.opacity = style.ringOpacity;
            inner.material.color.setHex(style.color);
            inner.material.opacity = style.innerOpacity;
            cross.visible = Boolean(style.cross);
            cross.children.forEach(mesh => {
                mesh.material.color.setHex(style.color);
                mesh.material.opacity = feedback.kind === 'invalid-soft' ? 0.68 : 0.9;
            });
            group.userData.baseScale = style.scale;
            group.userData.kind = feedback.kind;
            group.scale.setScalar(style.scale);
            this.hoverFeedbackCellId = cellId;
            this.hoverFeedbackKind = feedback.kind;
        }
    }

    clearBoardHoverFeedback() {
        if (this.hoverFeedbackGroup) this.hoverFeedbackGroup.visible = false;
        this.hoverFeedbackCellId = null;
        this.hoverFeedbackKind = null;
    }

    updateBoardHoverFeedbackAnimation() {
        const group = this.hoverFeedbackGroup;
        if (!group?.visible) return;
        const time = Date.now() * 0.006 + (group.userData.pulseSeed || 0);
        const pulse = Math.sin(time);
        const baseScale = group.userData.baseScale || 1;
        group.scale.setScalar(baseScale * (1 + pulse * 0.035));
        if (group.userData.ring) {
            group.userData.ring.rotation.z += 0.012;
        }
        if (group.userData.inner) {
            group.userData.inner.rotation.z -= 0.018;
        }
    }

    pickBoardCell(event) {
        if (!this.raycaster || !this.pointer || !this.camera || !this.renderer) return null;
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const targets = [
            ...this.voidMarkerMeshes,
            ...this.patchMeshes,
            ...this.vineMarkerMeshes,
            ...this.cublets
        ];
        const intersections = this.raycaster
            .intersectObjects(targets, true)
            .filter(hit => {
                if (!hit.object || hit.object.type !== 'Mesh' || !hit.face) return false;
                if (hit.object.userData?.isLayerOverlay) return false;
                let node = hit.object;
                while (node) {
                    if (node.userData?.layerOverlay === hit.object) return false;
                    node = node.parent;
                }
                return true;
            });
        if (!intersections.length) return null;

        const firstHit = intersections[0];
        let hit = firstHit.object;
        while (hit && hit.parent && hit.userData.cellId === undefined && hit.userData.gridX === undefined) {
            hit = hit.parent;
        }
        if (hit?.userData?.cellId !== undefined) return hit.userData.cellId;

        const cublet = hit?.userData?.gridX !== undefined ? hit : hit?.parent;
        if (!cublet || cublet.userData.gridX === undefined) return null;
        return this.getCellIdFromCubletHit(cublet, firstHit);
    }

    getCellIdFromCubletHit(cublet, intersection) {
        if (!this.game || !intersection?.face) return null;
        const N = this.game.N || 3;
        const x = this.getLayerVal(cublet.position, 'X');
        const y = this.getLayerVal(cublet.position, 'Y');
        const z = N - 1 - this.getLayerVal(cublet.position, 'Z');
        const worldNormal = intersection.face.normal.clone().transformDirection(cublet.matrixWorld).normalize();
        const abs = {
            x: Math.abs(worldNormal.x),
            y: Math.abs(worldNormal.y),
            z: Math.abs(worldNormal.z)
        };

        if (abs.x >= abs.y && abs.x >= abs.z) {
            return worldNormal.x > 0
                ? this.game.cellId(3, N - 1 - y, z)
                : this.game.cellId(2, N - 1 - y, N - 1 - z);
        }
        if (abs.y >= abs.x && abs.y >= abs.z) {
            return worldNormal.y > 0
                ? this.game.cellId(0, N - 1 - z, x)
                : this.game.cellId(1, z, x);
        }
        return worldNormal.z > 0
            ? this.game.cellId(4, N - 1 - y, x)
            : this.game.cellId(5, N - 1 - y, N - 1 - x);
    }

    getCellIdFromCubletFace(grid, materialIndex) {
        const N = this.game?.N || 3;
        const x = grid.gridX;
        const y = grid.gridY;
        const z = grid.gridZ;
        if (materialIndex === 0 && x === N - 1) return this.game.cellId(3, N - 1 - y, z);
        if (materialIndex === 1 && x === 0) return this.game.cellId(2, N - 1 - y, N - 1 - z);
        if (materialIndex === 2 && y === N - 1) return this.game.cellId(0, N - 1 - z, x);
        if (materialIndex === 3 && y === 0) return this.game.cellId(1, z, x);
        if (materialIndex === 4 && z === 0) return this.game.cellId(4, N - 1 - y, x);
        if (materialIndex === 5 && z === N - 1) return this.game.cellId(5, N - 1 - y, N - 1 - x);
        return null;
    }

    createFallbackScene(error = null) {
        this.renderMode = 'fallback';
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.cublets = [];
        this.playerMesh = null;
        this.aiMeshes = {};
        this.keyMesh = null;
        this.exitMesh = null;
        this.bridgePortalMeshes = [];
        this.patchMeshes = [];
        this.beaconMesh = null;
        this.voidMarkerMeshes = [];
        this.plannedLine = null;
        this.artGroup = null;
        this.targetIndicator = null;
        this.hoverFeedbackGroup = null;
        this.hoverFeedbackCellId = null;
        this.hoverFeedbackKind = null;
        this.fallbackMessage = window.t?.('webgl.fallbackMessage') || 'Chrome WebGL 暂时不可用，已启用安全视图';

        if (!this.fallbackCanvas) {
            this.fallbackCanvas = document.createElement('canvas');
            this.fallbackCanvas.className = 'fallback-render-canvas';
            this.fallbackCanvas.setAttribute('aria-label', window.t?.('webgl.safeView') || '安全视图');
            this.fallbackCanvas.style.width = '100%';
            this.fallbackCanvas.style.height = '100%';
            this.fallbackCanvas.style.display = 'block';
            this.fallbackCtx = this.fallbackCanvas.getContext('2d');
        }
        if (this.fallbackCanvas.parentElement !== this.container) {
            this.container.appendChild(this.fallbackCanvas);
        }
        if (error && !this.hasWarnedFallback) {
            console.warn('WebGL renderer failed; using 2D fallback view.', error);
            this.hasWarnedFallback = true;
        }
        this.resizeFallbackCanvas();
        this.drawFallbackScene();
    }

    canCreateWebGLContext() {
        if (!window.WebGLRenderingContext) return false;
        try {
            const canvas = document.createElement('canvas');
            const options = { antialias: false, alpha: false, failIfMajorPerformanceCaveat: false };
            const gl = canvas.getContext('webgl2', options)
                || canvas.getContext('webgl', options)
                || canvas.getContext('experimental-webgl', options);
            if (!gl) return false;
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            return true;
        } catch (error) {
            return false;
        }
    }

    cleanupFallback() {
        if (this.fallbackCanvas?.parentElement) {
            this.fallbackCanvas.parentElement.removeChild(this.fallbackCanvas);
        }
    }

    resizeFallbackCanvas() {
        if (!this.fallbackCanvas || !this.container) return;

        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        const ratio = Math.min(window.devicePixelRatio || 1, this.lowPowerMode ? this.lowPowerMaxPixelRatio : this.standardMaxPixelRatio);
        const targetWidth = Math.max(1, Math.floor(width * ratio));
        const targetHeight = Math.max(1, Math.floor(height * ratio));
        if (this.fallbackCanvas.width !== targetWidth || this.fallbackCanvas.height !== targetHeight) {
            this.fallbackCanvas.width = targetWidth;
            this.fallbackCanvas.height = targetHeight;
        }
        if (this.fallbackCtx) {
            this.fallbackCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        }
    }

    drawFallbackScene() {
        if (this.renderMode !== 'fallback' || !this.fallbackCtx || !this.container || !this.game) return;

        this.resizeFallbackCanvas();

        const ctx = this.fallbackCtx;
        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        ctx.clearRect(0, 0, width, height);

        const bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, '#070b13');
        bg.addColorStop(0.55, '#10131f');
        bg.addColorStop(1, '#05070d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#173849';
        ctx.lineWidth = 1;
        const grid = Math.max(34, Math.min(width, height) / 18);
        for (let x = -grid; x < width + grid; x += grid) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x - height * 0.32, height);
            ctx.stroke();
        }
        for (let y = 0; y < height + grid; y += grid) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y + width * 0.2);
            ctx.stroke();
        }
        ctx.restore();

        const N = this.game.N || 3;
        const scale = Math.min(width, height) / (N * 3.05);
        const centerX = width * 0.5;
        const centerY = height * 0.54;
        const faceColors = this.game.faceColors || {};
        const visibleCells = (this.game.cells || [])
            .map(cell => {
                const projected = this.projectFallbackCell(cell, centerX, centerY, scale);
                const normal = cell.normal || { x: 0, y: 0, z: 1 };
                const light = normal.x * 0.38 + normal.y * 0.54 - normal.z * 0.18 + 0.5;
                return {
                    cell,
                    ...projected,
                    light: Math.max(0.22, Math.min(1, light)),
                    color: faceColors[cell.face] || '#00f0ff'
                };
            })
            .sort((a, b) => a.depth - b.depth);

        const cellSize = Math.max(12, scale * 0.82);
        visibleCells.forEach(item => {
            const alpha = 0.28 + item.light * 0.36;
            ctx.save();
            ctx.translate(item.x, item.y);
            ctx.rotate(item.angle);
            ctx.fillStyle = this.hexToRgba(item.color, alpha);
            ctx.strokeStyle = this.hexToRgba(item.color, 0.9);
            ctx.lineWidth = 1.4;
            ctx.shadowColor = item.color;
            ctx.shadowBlur = 7;
            this.roundRect(ctx, -cellSize / 2, -cellSize / 2, cellSize, cellSize, 3);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = this.hexToRgba('#ffffff', 0.46);
            ctx.font = `${Math.max(8, cellSize * 0.34)}px Orbitron, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.game.faceMarks?.[item.cell.face] || '', 0, 0);
            ctx.restore();
        });

        const projectedByCell = new Map(visibleCells.map(item => [item.cell.id, item]));
        const drawLink = (fromId, toId, color, widthFactor = 1) => {
            const from = projectedByCell.get(fromId);
            const to = projectedByCell.get(toId);
            if (!from || !to) return;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 10;
            ctx.lineWidth = Math.max(2, cellSize * 0.18 * widthFactor);
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
            ctx.stroke();
            ctx.restore();
        };

        (this.game.bridges || []).forEach(link => drawLink(link.a, link.b, '#35e6ff', 1.4));
        const route = [this.game.playerPos, ...(this.game.plannedPath || [])];
        for (let i = 0; i < route.length - 1; i++) {
            drawLink(route[i], route[i + 1], '#00ff88', 1.2);
        }

        const drawToken = (cellId, label, color, radiusFactor = 0.52) => {
            const projected = projectedByCell.get(cellId);
            if (!projected) return;
            const radius = cellSize * radiusFactor;
            ctx.save();
            ctx.translate(projected.x, projected.y - cellSize * 0.1);
            ctx.fillStyle = this.hexToRgba(color, 0.92);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.shadowColor = color;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#061018';
            ctx.font = `700 ${Math.max(10, radius * 0.95)}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 0, 0);
            ctx.restore();
        };

        drawToken(this.game.exitPos, this.game.hasKey ? 'GO' : 'EX', this.game.hasKey ? '#00ff88' : '#ffb700', 0.48);
        if (!this.game.hasKey && this.game.keyPos !== null) drawToken(this.game.keyPos, 'K', '#ffb700', 0.48);
        (this.game.ais || []).forEach(ai => drawToken(ai.pos, ai.type === 'guardian' ? 'G' : '!', ai.color || '#ff0055', 0.52));
        drawToken(this.game.playerPos, 'D', '#00ff88', 0.56);

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8bdcff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 12;
        ctx.font = '700 14px Inter, sans-serif';
        ctx.fillText(this.fallbackMessage, width / 2, Math.max(46, height - 54));
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(223, 247, 255, 0.68)';
        ctx.font = '12px Inter, sans-serif';
        ctx.fillText(window.t?.('webgl.restoreHint') || '请恢复 WebGL 后使用 3D 直控；安全视图只保留局面状态。', width / 2, Math.max(68, height - 32));
        ctx.restore();
    }

    projectFallbackCell(cell, centerX, centerY, scale) {
        const pos = cell.pos || { x: 0, y: 0, z: 0 };
        const x = centerX + (pos.x - pos.z) * scale * 0.92;
        const y = centerY + (pos.x + pos.z) * scale * 0.32 - pos.y * scale * 0.82;
        const normal = cell.normal || { x: 0, y: 0, z: 1 };
        let angle = 0;
        if (Math.abs(normal.y) > 0.7) angle = Math.PI / 4;
        else if (Math.abs(normal.x) > 0.7) angle = -0.15;
        else if (Math.abs(normal.z) > 0.7) angle = 0.15;
        return { x, y, angle, depth: pos.x + pos.y + pos.z };
    }

    hexToRgba(hex, alpha = 1) {
        const clean = String(hex).replace('#', '');
        const value = parseInt(clean.length === 3
            ? clean.split('').map(ch => ch + ch).join('')
            : clean, 16);
        const r = (value >> 16) & 255;
        const g = (value >> 8) & 255;
        const b = value & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    roundRect(ctx, x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + width, y, x + width, y + height, r);
        ctx.arcTo(x + width, y + height, x, y + height, r);
        ctx.arcTo(x, y + height, x, y, r);
        ctx.arcTo(x, y, x + width, y, r);
        ctx.closePath();
    }

    ensureTargetIndicator() {
        if (this.targetIndicator) {
            if (this.targetIndicator.parent !== this.scene) {
                this.scene.add(this.targetIndicator);
            }
            this.targetIndicator.visible = false;
            return;
        }

        // 创建路径终点高亮指示器 (黄框)
        const indicatorGeo = new THREE.BoxGeometry(2.05, 2.05, 2.05);
        const indicatorMat = new THREE.MeshBasicMaterial({
            color: 0xffd700,
            wireframe: true,
            transparent: true,
            opacity: 0.8
        });
        this.targetIndicator = new THREE.Mesh(indicatorGeo, indicatorMat);
        this.targetIndicator.visible = false;
        this.scene.add(this.targetIndicator);
    }

    dispose() {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }

        window.removeEventListener('resize', this.boundResizeHandler);
        this.resizeListenerAttached = false;
        document.removeEventListener('visibilitychange', this.boundVisibilityHandler);
        this.visibilityListenerAttached = false;

        if (this.scene) {
            this.disposeObject(this.scene);
        }

        Object.values(this.faceTextureCache).forEach(texture => texture.dispose?.());
        Object.values(this.bloomFaceMaterialCache || {}).forEach(mat => mat.dispose?.());
        Object.values(this.bloomFaceTextureCache || {}).forEach(texture => texture.dispose?.());
        Object.values(this.badgeTextureCache).forEach(texture => texture.dispose?.());
        this.faceTextureCache = {};
        this.bloomFaceTextureCache = {};
        this.bloomFaceMaterialCache = {};
        this.badgeTextureCache = {};
        this.bloomBlackMaterial?.dispose?.();
        this.bloomBlackMaterial = null;
        this.bloomCubeBlackMaterial?.dispose?.();
        this.bloomCubeBlackMaterial = null;
        if (this.bloom) {
            this.bloom.target?.dispose?.();
            this.bloom.pass?.dispose?.();
            this.bloom = null;
        }
        this.bloomOccluders = null;
        this.cleanupFallback();

        if (this.renderer) {
            if (this.renderer.domElement?.parentElement) {
                this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
            }
            this.renderer.domElement?.removeEventListener?.('pointerdown', this.boundPointerDown);
            this.renderer.domElement?.removeEventListener?.('pointermove', this.boundPointerMove);
            this.renderer.domElement?.removeEventListener?.('pointerup', this.boundPointerUp);
            this.renderer.domElement?.removeEventListener?.('pointerleave', this.boundPointerUp);
            this.renderer.domElement?.removeEventListener?.('pointerdown', this.boundLookPointerDown);
            this.renderer.domElement?.removeEventListener?.('wheel', this.boundWheelHandler);
            window.removeEventListener('pointerup', this.boundLookPointerUp);
            window.removeEventListener('pointercancel', this.boundLookPointerUp);
            this.renderer.dispose();
        }

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.cublets = [];
        this.playerMesh = null;
        this.aiMeshes = {};
        this.keyMesh = null;
        this.exitMesh = null;
        this.plannedLine = null;
        this.artGroup = null;
        this.targetIndicator = null;
        this.hoverFeedbackGroup = null;
        this.hoverFeedbackCellId = null;
        this.hoverFeedbackKind = null;
        this.bridgePortalMeshes = [];
        this.renderMode = 'webgl';
        this.isAnimating = false;
        this.boardPointerAttached = false;
    }

    getCameraDistance() {
        const levelIndex = this.game?.currentLevelIndex || 0;
        if (levelIndex === 0) {
            return 21.5;
        }
        if (levelIndex >= 12) {
            return 20.5;
        }
        return 18.5;
    }

    // 3/4 view of a cube face: mostly along the face normal, tilted toward two neighbouring
    // faces so three faces are visible (designer choice 2026-11-19: no flat face-on start view).
    getThreeQuarterDirection(vec) {
        const v = vec.clone();
        const ax = Math.abs(v.x), ay = Math.abs(v.y), az = Math.abs(v.z);
        const n = new THREE.Vector3();
        if (ay >= ax && ay >= az) n.set(0, Math.sign(v.y) || 1, 0);
        else if (ax >= az) n.set(Math.sign(v.x) || 1, 0, 0);
        else n.set(0, 0, Math.sign(v.z) || 1);
        const dir = n.clone();
        if (n.y !== 0) {
            dir.add(new THREE.Vector3(0.5, 0, 0.62));
        } else {
            dir.add(new THREE.Vector3(0, 0.62, 0));
            if (n.x !== 0) dir.z += 0.5; else dir.x += 0.5;
        }
        return dir.normalize();
    }

    getGameCameraPosition(playerPosition) {
        const length = Math.hypot(this.getCameraDistance(), 9.5);
        return this.getThreeQuarterDirection(playerPosition).multiplyScalar(length);
    }

    resetCamera() {
        if (!this.camera || !this.controls) return;
        
        let targetLookAt = new THREE.Vector3(0, 0, 0);
        let targetPosition = new THREE.Vector3(10.8, 10.0, 15.9);
        
        if (this.playerMesh) {
            // A level may open facing the tile its puzzle is about instead of facing Dawn.
            const viewCell = this.game?.currentLevel?.viewCell;
            const pPos = viewCell
                ? this.getCellCubletCenter(this.game.resolveCoord(viewCell))
                : this.playerMesh.position.clone();
            if (pPos.length() > 0.1) {
                targetPosition.copy(this.getGameCameraPosition(pPos));
                targetLookAt.copy(this.getGameplayOrbitPivot(pPos));
            }
        }
        
        const biasX = this.getViewportBiasX();
        targetLookAt.x += biasX;
        
        this.camera.position.copy(targetPosition);
        this.controls.target.copy(targetLookAt);
        this.gameLookAt.copy(targetLookAt);
        this.gameLookAtTarget.copy(targetLookAt);
        this.controls.update();
    }

    setGameViewportBias(phoneOpen = true) {
        const targetX = phoneOpen ? -1.55 : 0;
        if (this.playerMesh) {
            this.gameLookAtTarget.copy(this.getGameplayOrbitPivot(this.playerMesh.position));
            this.gameLookAtTarget.x += targetX;
        } else {
            this.gameLookAtTarget.set(targetX, 0, 0);
        }
    }

    getViewportBiasX() {
        if (!this.gameLookAtTarget) return 0;
        if (this.playerMesh) {
            const pivot = this.getGameplayOrbitPivot(this.playerMesh.position);
            return this.gameLookAtTarget.x - pivot.x;
        }
        return this.gameLookAtTarget.x;
    }

    getGameplayOrbitPivot(playerPosition) {
        if (!playerPosition) return new THREE.Vector3(0, 0, 0);
        // Keep Dawn visually prioritized, but orbit around an internal point so camera drags can cross opposite faces.
        return playerPosition.clone().multiplyScalar(0.35);
    }

    setPresentationMode(mode = 'game') {
        this.presentationMode = ['landing', 'setup', 'constellation', 'game'].includes(mode) ? mode : 'game';
        this.presentationSpeed = this.presentationMode === 'landing'
            ? 0.005
            : (this.presentationMode === 'constellation' ? 0.0024 : (this.presentationMode === 'setup' ? 0.0018 : 0));
        if (this.controls) {
            this.controls.enabled = this.presentationMode === 'game';
            this.controls.enableRotate = this.presentationMode === 'game';
        }
        if (this.presentationMode !== 'game') {
            this.cameraFlight = null;
            this.applyPresentationCamera(true);
        }
    }

    applyPresentationCamera(force = false) {
        if (!this.camera || this.presentationMode === 'game') return;
        if (!force) this.presentationAngle += this.presentationSpeed;
        const isLanding = this.presentationMode === 'landing';
        const isConstellation = this.presentationMode === 'constellation';
        const radius = isLanding ? 16.8 : (isConstellation ? 24.2 : 15.2);
        const height = isLanding ? 10.4 : (isConstellation ? 12.2 : 8.8);
        const drift = isConstellation
            ? new THREE.Vector3(
                Math.sin(this.presentationAngle * 2.2) * 0.9,
                Math.sin(this.presentationAngle * 1.45) * 0.36,
                Math.cos(this.presentationAngle * 1.7) * 0.55
            )
            : new THREE.Vector3(0, 0, 0);
        const lookAt = isLanding
            ? new THREE.Vector3(1.85, -0.62, 0.45)
            : (isConstellation 
                ? new THREE.Vector3(2.4, -0.5, 0.65).add(drift.multiplyScalar(0.35)) 
                : (this.playerMesh 
                    ? this.playerMesh.position.clone() 
                    : new THREE.Vector3(0.65, -0.28, 0.2)));
        const angle = this.presentationAngle;
        this.camera.position.set(
            Math.cos(angle) * radius + lookAt.x * 0.48 + (isConstellation ? drift.x : 0),
            height + Math.sin(angle * 0.7) * (isConstellation ? 0.95 : 0.45) + (isConstellation ? drift.y : 0),
            Math.sin(angle) * radius + lookAt.z * 0.48 + (isConstellation ? drift.z : 0)
        );
        this.camera.lookAt(lookAt);
        if (this.controls) {
            this.controls.target.copy(lookAt);
            this.controls.update();
        }
    }

    flyToGameCamera(duration = 950) {
        if (!this.camera) return Promise.resolve();
        
        let targetPosition = new THREE.Vector3(10.8, 10.0, 15.9);
        if (this.playerMesh) {
            const pPos = this.playerMesh.position.clone();
            if (pPos.length() > 0.1) {
                targetPosition.copy(this.getGameCameraPosition(pPos));
            }
        }
        
        const targetLookAt = this.playerMesh
            ? this.getGameplayOrbitPivot(this.playerMesh.position)
            : (this.gameLookAtTarget?.clone?.() || new THREE.Vector3(0, 0, 0));
        targetLookAt.x += this.getViewportBiasX();
        this.gameLookAtTarget.copy(targetLookAt);
        const startPosition = this.camera.position.clone();
        const startTime = performance.now();
        this.presentationMode = 'game';
        if (this.controls) {
            this.controls.enabled = false;
            this.controls.enableRotate = false;
        }
        return new Promise(resolve => {
            this.cameraFlight = {
                startPosition,
                targetPosition,
                targetLookAt,
                startTime,
                duration,
                resolve
            };
        });
    }

    updateCameraFlight() {
        if (!this.cameraFlight || !this.camera) return;
        const { startPosition, targetPosition, targetLookAt, startTime, duration, resolve } = this.cameraFlight;
        const raw = Math.min(1, (performance.now() - startTime) / duration);
        const eased = 1 - Math.pow(1 - raw, 3);
        this.camera.position.lerpVectors(startPosition, targetPosition, eased);
        this.camera.lookAt(targetLookAt);
        if (raw >= 1) {
            this.cameraFlight = null;
            if (this.controls) {
                this.controls.target.copy(targetLookAt);
                this.controls.enabled = true;
                this.controls.enableRotate = true;
                this.controls.update();
            }
            resolve?.();
        }
    }

    isCachedTexture(value) {
        if (!value || typeof value !== 'object') return false;
        return Object.values(this.faceTextureCache || {}).includes(value)
            || Object.values(this.bloomFaceTextureCache || {}).includes(value)
            || Object.values(this.badgeTextureCache || {}).includes(value);
    }

    disposeMaterial(material) {
        const materials = Array.isArray(material) ? material : [material];
        materials.forEach(mat => {
            if (!mat) return;
            Object.keys(mat).forEach(key => {
                const value = mat[key];
                if (value && typeof value === 'object' && typeof value.dispose === 'function' && !this.isCachedTexture(value)) {
                    value.dispose();
                }
            });
            if (mat.uniforms) {
                Object.values(mat.uniforms).forEach(uniform => {
                    const value = uniform?.value;
                    if (value && typeof value.dispose === 'function' && !this.isCachedTexture(value)) {
                        value.dispose();
                    }
                });
            }
            mat.dispose?.();
        });
    }

    disposeObject(object) {
        if (!object) return;
        object.traverse(child => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) this.disposeMaterial(child.material);
        });
    }

    // 构建 3D 魔方
    buildCube3D() {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        const N = this.game.N;
        const cubletSize = this.getCubletSize(); // 子方块边长
        this.clearTwistControlRings();
        this.hideTutorialPointer();
        this.clearBoardHoverFeedback();
        
        // 材质库 (黑色底座 + 半透霓虹贴面)
        const createFaceMaterial = (colorHex, faceId) => {
            const faceColor = new THREE.Color(colorHex);
            const baseColor = faceColor.clone().multiplyScalar(0.42);
            const material = new THREE.MeshPhongMaterial({
                color: baseColor,
                emissive: colorHex,
                emissiveIntensity: 0.34,
                map: this.getFaceTexture(colorHex, faceId),
                specular: 0x8a96ba,
                shininess: 82,
                transparent: true,
                opacity: 0.88
            });
            material.userData = {
                readableFace: true,
                baseColor: baseColor.getHex(),
                laserColor: faceColor.getHex(),
                baseOpacity: 0.88,
                baseEmissiveIntensity: 0.34
            };
            return material;
        };
        
        // 默认暗色材质
        const darkMaterial = new THREE.MeshPhongMaterial({ color: 0x0c0d12, shininess: 10 });
        
        // 各个面的高亮贴色：U, D, L, R, F, B
        const fallbackFaceColors = {
            0: 0x00f0ff,
            1: 0xbd00ff,
            2: 0xff7700,
            3: 0xff0055,
            4: 0x00ff88,
            5: 0xffdd00
        };
        const faceColors = {};
        for (let face = 0; face < 6; face++) {
            faceColors[face] = this.game.faceColors && this.game.faceColors[face]
                ? new THREE.Color(this.game.faceColors[face]).getHex()
                : fallbackFaceColors[face];
        }
        
        // 清理旧物体
        this.cublets.forEach(c => {
            this.scene.remove(c);
            this.disposeObject(c);
        });
        this.cublets = [];
        
        // 魔方坐标范围 [-H, H]，步长为 2
        const H = (N - 1) / 2;
        
        for (let x = 0; x < N; x++) {
            for (let y = 0; y < N; y++) {
                for (let z = 0; z < N; z++) {
                    // 只渲染外壳块，跳过最中心块
                    if (x > 0 && x < N - 1 && y > 0 && y < N - 1 && z > 0 && z < N - 1) {
                        continue;
                    }
                    // 计算子立方体 3D 相对中心位置
                    const posX = (x - H) * 2;
                    const posY = (y - H) * 2;
                    const posZ = -(z - H) * 2; // Three.js -Z 为后方
                    const faceCellIds = this.getCubletFaceCellIds(x, y, z);
                    
                    // 确定每个子立方体 6 个面的材质
                    const materials = Array(6).fill(darkMaterial);
                    const bloomMaterials = Array(6).fill(this.getBloomCubeBlackMaterial());
                    
                    // 检查子方块是否暴露在外面，如果是，赋予对应的霓虹材质
                    if (x === N - 1 && !this.isVoidCellId(faceCellIds[0])) { materials[0] = createFaceMaterial(faceColors[3], 3); bloomMaterials[0] = this.getBloomFaceMaterial(faceColors[3]); } // R (+X)
                    if (x === 0 && !this.isVoidCellId(faceCellIds[1]))     { materials[1] = createFaceMaterial(faceColors[2], 2); bloomMaterials[1] = this.getBloomFaceMaterial(faceColors[2]); } // L (-X)
                    if (y === N - 1 && !this.isVoidCellId(faceCellIds[2])) { materials[2] = createFaceMaterial(faceColors[0], 0); bloomMaterials[2] = this.getBloomFaceMaterial(faceColors[0]); } // U (+Y)
                    if (y === 0 && !this.isVoidCellId(faceCellIds[3]))     { materials[3] = createFaceMaterial(faceColors[1], 1); bloomMaterials[3] = this.getBloomFaceMaterial(faceColors[1]); } // D (-Y)
                    if (z === 0 && !this.isVoidCellId(faceCellIds[4]))     { materials[4] = createFaceMaterial(faceColors[4], 4); bloomMaterials[4] = this.getBloomFaceMaterial(faceColors[4]); } // F (+Z)
                    if (z === N - 1 && !this.isVoidCellId(faceCellIds[5])) { materials[5] = createFaceMaterial(faceColors[5], 5); bloomMaterials[5] = this.getBloomFaceMaterial(faceColors[5]); } // B (-Z)
                    
                    const geometry = new THREE.BoxGeometry(cubletSize, cubletSize, cubletSize);
                    this.removeVoidFaceGroups(geometry, faceCellIds);
                    const mesh = new THREE.Mesh(geometry, materials);
                    mesh.position.set(posX, posY, posZ);
                    
                    // 增加赛博霓虹边缘框线
                    const edges = new THREE.EdgesGeometry(geometry);
                    const readableFace = materials.find(mat => mat && mat.userData && mat.userData.readableFace);
                    const edgeColor = readableFace?.userData?.laserColor || 0x00f0ff;
                    const lineMaterial = this.createLaserLineMaterial(edgeColor, 0.86, 0.5, 0.22);
                    const line = new THREE.LineSegments(edges, lineMaterial);
                    line.computeLineDistances();
                    line.userData = {
                        baseColor: edgeColor,
                        baseColorObject: new THREE.Color(edgeColor),
                        baseOpacity: 0.86,
                        baseDashSize: 0.5,
                        baseGapSize: 0.22,
                        laserPhase: x * 0.91 + y * 1.37 + z * 1.73,
                        isLayerHighlight: false
                    };
                    mesh.add(line);
                    this.markBloom(mesh);
                    this.markBloom(line);
                    
                    // 挂载局部网格索引以便旋转计算
                    mesh.userData = { gridX: x, gridY: y, gridZ: z, normalMaterials: materials, bloomMaterials };
                    
                    this.scene.add(mesh);
                    this.cublets.push(mesh);
                }
            }
        }
        if (this.interactionMode === 'twist') {
            this.ensureTwistControlRings();
        }
    }

    getCubletFaceCellIds(x, y, z) {
        const ids = Array(6).fill(null);
        if (!this.game) return ids;
        const N = this.game.N;
        if (x === N - 1) ids[0] = this.game.cellId(3, N - 1 - y, z);
        if (x === 0)     ids[1] = this.game.cellId(2, N - 1 - y, N - 1 - z);
        if (y === N - 1) ids[2] = this.game.cellId(0, N - 1 - z, x);
        if (y === 0)     ids[3] = this.game.cellId(1, z, x);
        if (z === 0)     ids[4] = this.game.cellId(4, N - 1 - y, x);
        if (z === N - 1) ids[5] = this.game.cellId(5, N - 1 - y, N - 1 - x);
        return ids;
    }

    isVoidCellId(cellId) {
        return cellId !== null && this.game?.voidCells?.has(cellId);
    }

    removeVoidFaceGroups(geometry, faceCellIds) {
        if (!geometry?.groups?.length || !faceCellIds?.length) return;
        geometry.groups = geometry.groups.filter(group => !this.isVoidCellId(faceCellIds[group.materialIndex]));
    }

    getFaceTexture(colorHex, faceId = 0) {
        const textureKey = `${colorHex}-${faceId}`;
        if (this.faceTextureCache[textureKey]) return this.faceTextureCache[textureKey];

        const canvas = document.createElement('canvas');
        // Draw at 128-unit coordinates, rasterise at 4x so tiles stay sharp at 1080p+.
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.scale(4, 4);

        ctx.clearRect(0, 0, 128, 128);
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        ctx.fillRect(0, 0, 128, 128);

        const rgba = this.hexToRgb(colorHex);
        ctx.strokeStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.86)`;
        ctx.lineWidth = 5;
        ctx.strokeRect(8, 8, 112, 112);

        ctx.lineWidth = 1.4;
        ctx.strokeStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.28)`;
        for (let i = 24; i <= 104; i += 24) {
            ctx.beginPath();
            ctx.moveTo(i, 18);
            ctx.lineTo(i, 110);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(18, i);
            ctx.lineTo(110, i);
            ctx.stroke();
        }

        ctx.strokeStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.46)`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(32, 82);
        ctx.lineTo(54, 82);
        ctx.lineTo(54, 48);
        ctx.lineTo(92, 48);
        ctx.stroke();

        ctx.fillStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.55)`;
        [[32, 82], [54, 82], [54, 48], [92, 48], [96, 92], [28, 34]].forEach(([x, y]) => {
            ctx.beginPath();
            ctx.arc(x, y, 3.2, 0, Math.PI * 2);
            ctx.fill();
        });

        const glow = ctx.createLinearGradient(16, 18, 112, 112);
        glow.addColorStop(0, `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0)`);
        glow.addColorStop(0.48, `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.18)`);
        glow.addColorStop(0.54, `rgba(255,255,255,0.32)`);
        glow.addColorStop(0.6, `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.18)`);
        glow.addColorStop(1, `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0)`);
        ctx.strokeStyle = glow;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, 108);
        ctx.lineTo(108, 20);
        ctx.stroke();

        this.drawFaceIdentityTexture(ctx, faceId, rgba);

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = this.getMaxAnisotropy();
        this.faceTextureCache[textureKey] = texture;
        return texture;
    }

    drawFaceIdentityTexture(ctx, faceId, rgba) {
        ctx.save();
        ctx.fillStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.88)`;
        ctx.strokeStyle = 'rgba(5,8,14,0.72)';
        ctx.lineWidth = 4;
        ctx.font = 'bold 24px Orbitron, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const letters = ['U', 'D', 'L', 'R', 'F', 'B'];
        ctx.strokeText(letters[faceId] || '?', 22, 24);
        ctx.fillText(letters[faceId] || '?', 22, 24);

        ctx.strokeStyle = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0.24)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12, 44);
        ctx.lineTo(12, 14);
        ctx.lineTo(44, 14);
        ctx.stroke();
        ctx.restore();
    }

    hexToRgb(colorHex) {
        if (typeof colorHex === 'number') {
            return {
                r: (colorHex >> 16) & 255,
                g: (colorHex >> 8) & 255,
                b: colorHex & 255
            };
        }

        const clean = String(colorHex).replace('#', '');
        return {
            r: parseInt(clean.slice(0, 2), 16),
            g: parseInt(clean.slice(2, 4), 16),
            b: parseInt(clean.slice(4, 6), 16)
        };
    }

    createLaserLineMaterial(color, opacity = 0.82, dashSize = 0.48, gapSize = 0.2) {
        return new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                diffuse: { value: new THREE.Color(color) },
                opacity: { value: opacity },
                dashSize: { value: dashSize },
                gapSize: { value: gapSize },
                dashOffset: { value: 0 },
                scale: { value: 1 }
            },
            vertexShader: `
                attribute float lineDistance;
                varying float vLineDistance;
                uniform float scale;

                void main() {
                    vLineDistance = lineDistance * scale;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 diffuse;
                uniform float opacity;
                uniform float dashSize;
                uniform float gapSize;
                uniform float dashOffset;
                varying float vLineDistance;

                void main() {
                    float totalSize = dashSize + gapSize;
                    float dist = mod(vLineDistance + dashOffset, totalSize);
                    if (dist > dashSize) discard;

                    float center = abs(dist - dashSize * 0.5) / max(dashSize * 0.5, 0.0001);
                    float core = 1.0 - smoothstep(0.08, 1.0, center);
                    vec3 laserColor = mix(diffuse, vec3(1.0), 0.22 + core * 0.48);
                    gl_FragColor = vec4(laserColor, opacity * (0.72 + core * 0.28));
                }
            `
        });
    }

    createTokenMaterial(color, emissiveIntensity = 0.7) {
        return new THREE.MeshPhongMaterial({
            color,
            emissive: color,
            emissiveIntensity,
            shininess: 90
        });
    }

    createTokenBase(color, radius = 0.4) {
        const group = new THREE.Group();
        const tokenColor = new THREE.Color(color);
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.82, radius, 0.14, 28),
            new THREE.MeshPhongMaterial({
                color: 0x10131c,
                emissive: tokenColor,
                emissiveIntensity: 0.22,
                shininess: 80
            })
        );
        base.position.y = 0.02;
        group.add(base);

        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(radius, 0.018, 8, 44),
            new THREE.MeshBasicMaterial({
                color: tokenColor,
                transparent: true,
                opacity: 0.78,
                depthWrite: false
            })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.1;
        this.markBloom(rim);
        group.add(rim);

        const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 0.22, radius * 0.28, 0.34, 16),
            new THREE.MeshPhongMaterial({
                color: tokenColor.clone().multiplyScalar(0.68),
                emissive: tokenColor,
                emissiveIntensity: 0.32,
                shininess: 70
            })
        );
        stem.position.y = 0.26;
        group.add(stem);

        return group;
    }

    createBadgeSprite(type, color) {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.getBadgeTexture(type, color),
            transparent: true,
            depthWrite: false
        }));
        sprite.scale.set(0.58, 0.58, 1);
        sprite.position.y = 0.78;
        sprite.renderOrder = 8;
        return sprite;
    }

    getBadgeTexture(type, color) {
        const key = `${type}-${new THREE.Color(color).getHexString()}`;
        if (this.badgeTextureCache[key]) return this.badgeTextureCache[key];

        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        const rgb = this.hexToRgb(new THREE.Color(color).getHex());
        const accent = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.96)`;
        const softAccent = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`;

        ctx.clearRect(0, 0, 128, 128);
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 36;
        ctx.fillStyle = 'rgba(5, 8, 14, 0.92)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(64, 64, 45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = softAccent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(64, 64, 54, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;

        if (type === 'player') {
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(42, 70);
            ctx.lineTo(64, 42);
            ctx.lineTo(86, 70);
            ctx.stroke();

            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(64, 44);
            ctx.lineTo(64, 88);
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.beginPath();
            ctx.arc(64, 57, 5, 0, Math.PI * 2);
            ctx.fill();
        } else if (type === 'chaser') {
            ctx.beginPath();
            ctx.moveTo(64, 30);
            ctx.lineTo(94, 92);
            ctx.lineTo(64, 78);
            ctx.lineTo(34, 92);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.beginPath();
            ctx.arc(64, 58, 6, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(5, 8, 14, 0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(48, 84);
            ctx.lineTo(80, 84);
            ctx.stroke();
        } else if (type === 'guardian') {
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.arc(64, 55, 18, Math.PI, 0);
            ctx.stroke();

            ctx.fillRect(42, 58, 44, 34);
            ctx.fillStyle = 'rgba(5, 8, 14, 0.94)';
            ctx.beginPath();
            ctx.arc(64, 74, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(61, 78, 6, 12);
        } else {
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(64, 64, 24, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(64, 34);
            ctx.lineTo(64, 94);
            ctx.moveTo(34, 64);
            ctx.lineTo(94, 64);
            ctx.stroke();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = this.getMaxAnisotropy();
        this.badgeTextureCache[key] = texture;
        return texture;
    }

    getExitTexture(color, unlocked) {
        const tokenColor = new THREE.Color(color);
        const key = `exit-${tokenColor.getHexString()}-${unlocked ? 'open' : 'locked'}`;
        if (this.badgeTextureCache[key]) return this.badgeTextureCache[key];

        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        const rgb = this.hexToRgb(tokenColor.getHex());
        const accent = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.96)`;
        const softAccent = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.26)`;

        ctx.clearRect(0, 0, 128, 128);
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 32;
        ctx.fillStyle = 'rgba(5, 8, 14, 0.88)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(30, 18);
        ctx.lineTo(98, 18);
        ctx.quadraticCurveTo(110, 18, 110, 30);
        ctx.lineTo(110, 98);
        ctx.quadraticCurveTo(110, 110, 98, 110);
        ctx.lineTo(30, 110);
        ctx.quadraticCurveTo(18, 110, 18, 98);
        ctx.lineTo(18, 30);
        ctx.quadraticCurveTo(18, 18, 30, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = softAccent;
        ctx.lineWidth = 2;
        ctx.strokeRect(28, 28, 72, 72);

        ctx.strokeStyle = accent;
        ctx.fillStyle = accent;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 自制“安全出口”读法：门框 + 逃离箭头，避免照搬现实标准图标。
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(42, 86);
        ctx.lineTo(42, 38);
        ctx.lineTo(72, 38);
        ctx.stroke();

        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(56, 66);
        ctx.lineTo(88, 66);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(76, 50);
        ctx.lineTo(92, 66);
        ctx.lineTo(76, 82);
        ctx.stroke();

        if (!unlocked) {
            ctx.fillStyle = 'rgba(255, 183, 0, 0.95)';
            ctx.fillRect(48, 76, 32, 22);
            ctx.strokeStyle = 'rgba(5, 8, 14, 0.95)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(64, 77, 11, Math.PI, 0);
            ctx.stroke();
            ctx.fillStyle = 'rgba(5, 8, 14, 0.95)';
            ctx.beginPath();
            ctx.arc(64, 87, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = this.getMaxAnisotropy();
        this.badgeTextureCache[key] = texture;
        return texture;
    }

    createKeyProp() {
        const group = new THREE.Group();
        const gold = 0xffb700;
        const paleGold = 0xffee8a;
        const metal = new THREE.MeshPhongMaterial({
            color: gold,
            emissive: gold,
            emissiveIntensity: 0.78,
            shininess: 100
        });
        const bright = new THREE.MeshBasicMaterial({
            color: paleGold,
            transparent: true,
            opacity: 0.68,
            depthWrite: false
        });

        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 10, 36), metal);
        bow.position.set(-0.24, 0.04, 0.02);
        group.add(bow);

        const innerBow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 36), bright);
        innerBow.position.copy(bow.position);
        group.add(innerBow);

        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.06), metal);
        shaft.position.set(0.08, 0.04, 0.02);
        group.add(shaft);

        const toothA = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.06), metal);
        toothA.position.set(0.34, -0.03, 0.02);
        group.add(toothA);

        const toothB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.06), metal);
        toothB.position.set(0.46, -0.005, 0.02);
        group.add(toothB);

        const glow = new THREE.Mesh(
            new THREE.RingGeometry(0.38, 0.43, 38),
            new THREE.MeshBasicMaterial({
                color: gold,
                transparent: true,
                opacity: 0.28,
                side: THREE.DoubleSide,
                depthWrite: false
            })
        );
        glow.position.z = -0.01;
        group.add(glow);

        group.userData.spinTarget = group;
        return group;
    }

    createPlayerBody(color) {
        const group = this.createTokenBase(color, 0.41);
        const tokenColor = new THREE.Color(color);

        const core = new THREE.Mesh(
            new THREE.SphereGeometry(0.2, 18, 14),
            this.createTokenMaterial(tokenColor, 0.86)
        );
        core.position.y = 0.52;
        group.add(core);

        const visor = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.05, 0.12),
            new THREE.MeshBasicMaterial({
                color: 0xcffff0,
                transparent: true,
                opacity: 0.88,
                depthWrite: false
            })
        );
        visor.position.set(0, 0.56, 0.16);
        group.add(visor);

        const wingMat = new THREE.MeshBasicMaterial({
            color: tokenColor,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const wingGeo = new THREE.BufferGeometry();
        wingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
            -0.12, 0.48, 0.02,
            -0.48, 0.34, -0.15,
            -0.18, 0.38, -0.28,
            0.12, 0.48, 0.02,
            0.48, 0.34, -0.15,
            0.18, 0.38, -0.28
        ]), 3));
        wingGeo.computeVertexNormals();
        group.add(new THREE.Mesh(wingGeo, wingMat));
        group.add(this.createBadgeSprite('player', tokenColor));
        return group;
    }

    createChaserBody(color) {
        const group = this.createTokenBase(color, 0.39);
        const tokenColor = new THREE.Color(color);
        const mat = this.createTokenMaterial(tokenColor, 0.82);
        const core = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 4), mat);
        core.rotation.x = Math.PI / 2;
        core.position.set(0, 0.52, 0.08);
        group.add(core);

        const clawMat = new THREE.MeshBasicMaterial({
            color: tokenColor,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const clawGeo = new THREE.BufferGeometry();
        clawGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
            0.00, 0.00, 0.42,
            -0.34, 0.00, -0.18,
            -0.12, 0.00, -0.08,
            0.00, 0.00, 0.42,
            0.34, 0.00, -0.18,
            0.12, 0.00, -0.08,
            -0.20, 0.00, -0.08,
            -0.46, 0.00, -0.36,
            -0.10, 0.00, -0.24,
            0.20, 0.00, -0.08,
            0.46, 0.00, -0.36,
            0.10, 0.00, -0.24
        ]), 3));
        clawGeo.computeVertexNormals();
        const claws = new THREE.Mesh(clawGeo, clawMat);
        claws.position.y = 0.42;
        group.add(claws);

        const eye = new THREE.Mesh(
            new THREE.SphereGeometry(0.07, 10, 8),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        eye.position.set(0, 0.55, 0.33);
        group.add(eye);
        group.add(this.createBadgeSprite('chaser', tokenColor));
        return group;
    }

    createGuardianBody(color) {
        const group = this.createTokenBase(color, 0.43);
        const tokenColor = new THREE.Color(color);
        const mat = this.createTokenMaterial(tokenColor, 0.72);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.46, 6), mat);
        body.position.y = 0.52;
        group.add(body);

        const lockPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 0.08, 0.26),
            new THREE.MeshPhongMaterial({
                color: 0xffdd66,
                emissive: 0xffb700,
                emissiveIntensity: 0.45,
                shininess: 90
            })
        );
        lockPlate.position.y = 0.78;
        group.add(lockPlate);

        const keyhole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.035, 12),
            new THREE.MeshBasicMaterial({ color: 0x08090f })
        );
        keyhole.rotation.x = Math.PI / 2;
        keyhole.position.set(0, 0.84, 0.135);
        group.add(keyhole);

        const shoulderMat = new THREE.MeshBasicMaterial({
            color: tokenColor,
            transparent: true,
            opacity: 0.42,
            depthWrite: false
        });
        const shoulder = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 36), shoulderMat);
        shoulder.rotation.x = Math.PI / 2;
        shoulder.position.y = 0.5;
        group.add(shoulder);
        group.add(this.createBadgeSprite('guardian', tokenColor));

        return group;
    }

    buildSceneArt() {
        if (this.renderMode === 'fallback') return;

        if (this.artGroup) {
            this.scene.remove(this.artGroup);
            this.disposeObject(this.artGroup);
        }
        this.artGroup = new THREE.Group();

        const particleCount = 220;
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const colorA = new THREE.Color(0x00f0ff);
        const colorB = new THREE.Color(0xbd00ff);
        for (let i = 0; i < particleCount; i += 1) {
            const radius = 5.2 + Math.random() * 1.6;
            const angle = Math.random() * Math.PI * 2;
            positions[i * 3] = Math.cos(angle) * radius;
            positions[i * 3 + 1] = -4.8 + Math.random() * 9.6;
            positions[i * 3 + 2] = Math.sin(angle) * radius;
            const c = i % 3 === 0 ? colorB : colorA;
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        const particleGeo = new THREE.BufferGeometry();
        particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const particleMat = new THREE.PointsMaterial({
            size: 0.038,
            transparent: true,
            opacity: 0.46,
            vertexColors: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const dataRain = new THREE.Points(particleGeo, particleMat);
        dataRain.userData.isDataRain = true;
        this.artGroup.add(dataRain);

        this.scene.add(this.artGroup);
    }

    // 渲染角色、钥匙与逃生门
    spawnEntities3D() {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        // 清理旧物体
        if (this.playerMesh) {
            this.scene.remove(this.playerMesh);
            this.disposeObject(this.playerMesh);
            this.playerSpeechBubble = null;
        }
        Object.values(this.aiMeshes).forEach(m => {
            this.scene.remove(m);
            this.disposeObject(m);
        });
        if (this.keyMesh) {
            this.scene.remove(this.keyMesh);
            this.disposeObject(this.keyMesh);
        }
        if (this.exitMesh) {
            this.scene.remove(this.exitMesh);
            this.disposeObject(this.exitMesh);
        }
        this.bridgePortalMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            this.disposeObject(mesh);
        });
        this.patchMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            this.disposeObject(mesh);
        });
        this.voidMarkerMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            this.disposeObject(mesh);
        });
        this.vineMarkerMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            this.disposeObject(mesh);
        });
        if (this.beaconMesh) {
            this.scene.remove(this.beaconMesh);
            this.disposeObject(this.beaconMesh);
        }
        this.clearThreatPreviewMeshes();
        
        this.aiMeshes = {};
        this.playerMesh = null;
        this.keyMesh = null;
        this.exitMesh = null;
        this.bridgePortalMeshes = [];
        this.patchMeshes = [];
        this.voidMarkerMeshes = [];
        this.vineMarkerMeshes = [];
        this.beaconMesh = null;
        this.threatPreviewMeshes = {};
        
        // 1. 玩家：逃脱者棋座 + 方向翼 + 镜头徽章
        this.playerMesh = this.createPlayerBody(0x00ff88);
        const playerPos3D = this.getCellWorldPosition(this.game.playerPos, 'token');
        this.playerMesh.position.copy(playerPos3D);
        this.orientTokenToCell(this.playerMesh, this.game.playerPos);
        
        // 玩家光晕
        const playerLight = this.markBloomLight(new THREE.PointLight(0x00ff88, 1, 3));
        this.playerMesh.add(playerLight);
        this.attachRealtimeTimerVisual(this.playerMesh, '#8bdcff', 'GO', 'player', { showLabel: false });
        if (this.lastSpeechBubbleText) {
            this.setPlayerSpeechBubble(this.lastSpeechBubbleText, this.lastSpeechBubbleTone);
        }
        this.scene.add(this.playerMesh);
        
        // 2. AI 敌人
        this.game.ais.forEach(ai => {
            const mesh = new THREE.Group();
            let body;
            if (ai.type === 'chaser') {
                body = this.createChaserBody(ai.color);
            } else if (ai.type === 'ambusher') {
                // 伏击者 (圆环结构)
                const aiGeo = new THREE.TorusGeometry(0.22, 0.08, 8, 24);
                body = new THREE.Mesh(aiGeo, this.createTokenMaterial(ai.color, 0.68));
            } else {
                body = this.createGuardianBody(ai.color);
            }

            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(ai.type === 'guardian' ? 0.42 : 0.36, 0.018, 6, 30),
                new THREE.MeshBasicMaterial({
                    color: ai.color,
                    transparent: true,
                    opacity: ai.type === 'guardian' ? 0.72 : 0.44,
                    depthWrite: false
                })
            );
            ring.rotation.x = Math.PI / 2;
            this.markBloom(ring);
            mesh.add(body);
            mesh.add(ring);
            
            const aiPos3D = this.getCellWorldPosition(ai.pos, 'token');
            mesh.position.copy(aiPos3D);
            this.orientTokenToCell(mesh, ai.pos);
            
            // AI 光晕
            const aiLight = this.markBloomLight(new THREE.PointLight(ai.color, 0.8, 2.5));
            mesh.add(aiLight);
            this.attachRealtimeTimerVisual(mesh, ai.color || '#ff0055', '...', 'ai', { showLabel: false });
            
            this.scene.add(mesh);
            this.aiMeshes[ai.id] = mesh;
        });
        this.collectBloomOccluders();
        
        // 3. 钥匙：直接做成可识别的钥匙轮廓
        if (!this.game.hasKey && this.game.keyPos !== null) {
            this.keyMesh = new THREE.Group();
            const keyProp = this.createKeyProp();
            this.keyMesh.add(keyProp);
            this.keyMesh.position.copy(this.getCellWorldPosition(this.game.keyPos, 'key'));
            const keyCell = this.game.cells[this.game.keyPos];
            const keyNormal = new THREE.Vector3(keyCell.normal.x, keyCell.normal.y, keyCell.normal.z);
            this.keyMesh.position.addScaledVector(keyNormal, 0.04);
            const alignKey = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), keyNormal);
            const keyTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 3.2);
            this.keyMesh.quaternion.copy(alignKey).multiply(keyTilt);
            this.keyMesh.userData.spinTarget = keyProp;

            const keyLight = new THREE.PointLight(0xffb700, 0.8, 2.4);
            this.keyMesh.add(keyLight);
            this.markBloomTree(this.keyMesh);
            this.scene.add(this.keyMesh);
        }

        // 4. 逃生门从开局可见，拿到钥匙后变为绿色
        this.spawnExitPortal(this.game.exitPos);
        this.spawnBridgePortals();
        this.spawnToolAndVoidMarkers();
        this.updateDoorState();
    }

    spawnToolAndVoidMarkers() {
        if (!this.game) return;

        this.game.activePatchCells.forEach(cellId => {
            const patch = this.createPatchPlate(cellId);
            this.scene.add(patch);
            this.patchMeshes.push(patch);
        });

        if (this.game.beaconCell !== null && this.game.beaconCell !== undefined) {
            this.beaconMesh = this.markBloomTree(this.createBeaconProp(this.game.beaconCell));
            this.scene.add(this.beaconMesh);
        }

        this.refreshVines();
    }

    // ---- Vines (chapter 2) -------------------------------------------------
    // Every vine tile is one merged mesh: a stem runs from the tile centre to each
    // neighbour that is also vine, so players can trace a plant back to its root.

    getVineKind(cellId) {
        if (this.game.vineSources?.has(cellId)) return 'source';
        return this.game.hardVineCells?.has(cellId) ? 'hard' : 'vine';
    }

    // Direction from a tile to a neighbour, in the tile's own flat (x, y) frame.
    getVineLocalDirection(cellId, neighborId, inverseQuaternion) {
        const from = this.getCellCubletCenter(cellId);
        const to = this.getCellCubletCenter(neighborId);
        const normal = this.getCellNormalVector(cellId);
        const other = this.getCellNormalVector(neighborId);
        // Around an edge the neighbour lies on another face: head for that edge.
        const dir = normal.dot(other) > 0.9 ? to.sub(from) : other.clone();
        dir.addScaledVector(normal, -dir.dot(normal)).normalize().applyQuaternion(inverseQuaternion);
        return { x: dir.x, y: dir.y };
    }

    buildVineGeometry(directions, kind, seed) {
        const palette = {
            vine: { top: 0x7dfff0, side: 0x04917f, leaf: 0x18d8b4 },
            hard: { top: 0xfff1c9, side: 0x8a6a3c, leaf: 0xf0c987 },
            source: { top: 0xff9db0, side: 0xa3122f, leaf: 0xff5f7f }
        }[kind];
        const width = { vine: 0.13, hard: 0.24, source: 0.17 }[kind];
        const height = { vine: 0.1, hard: 0.24, source: 0.15 }[kind];
        const half = this.getCubletSize() / 2;
        const positions = [];
        const colors = [];
        // Vertex colours skip tone mapping, so give them in linear space to match the palette on screen.
        const [top, side, leaf] = [palette.top, palette.side, palette.leaf]
            .map(hex => new THREE.Color(hex).convertSRGBToLinear());
        const rand = n => {
            const v = Math.sin((seed + 1) * 127.1 + n * 311.7) * 43758.5453;
            return v - Math.floor(v);
        };
        const tri = (p, q, r, cp, cq, cr) => {
            positions.push(...p, ...q, ...r);
            [cp, cq, cr].forEach(c => colors.push(c.r, c.g, c.b));
        };
        // A stem piece with a raised, lit ridge.
        const ridge = (ax, ay, bx, by, w) => {
            const len = Math.hypot(bx - ax, by - ay) || 1;
            const nx = -(by - ay) / len * w;
            const ny = (bx - ax) / len * w;
            const a0 = [ax + nx, ay + ny, 0], a1 = [ax - nx, ay - ny, 0], a2 = [ax, ay, height];
            const b0 = [bx + nx, by + ny, 0], b1 = [bx - nx, by - ny, 0], b2 = [bx, by, height];
            tri(a0, b0, b2, side, side, top); tri(a0, b2, a2, side, top, top);
            tri(a1, b2, b1, side, top, side); tri(a1, a2, b2, side, top, top);
        };
        const blade = (x, y, angle, length, w, lift) => {
            const dx = Math.cos(angle), dy = Math.sin(angle);
            const mid = [x + dx * length * 0.5, y + dy * length * 0.5, height + lift];
            const tip = [x + dx * length, y + dy * length, height * 0.4];
            const l = [mid[0] - dy * w, mid[1] + dx * w, height * 0.5];
            const r = [mid[0] + dy * w, mid[1] - dx * w, height * 0.5];
            tri([x, y, height * 0.6], l, mid, side, leaf, top); tri(l, tip, mid, leaf, leaf, top);
            tri([x, y, height * 0.6], mid, r, side, top, leaf); tri(r, mid, tip, leaf, top, leaf);
        };
        const dirs = directions.length ? directions : [{ x: 0, y: 1 }];
        dirs.forEach((d, i) => {
            const reach = directions.length ? half + 0.03 : half * 0.45;
            const bend = (rand(i) - 0.5) * 0.36;
            const mx = d.x * reach * 0.5 - d.y * bend;
            const my = d.y * reach * 0.5 + d.x * bend;
            ridge(0, 0, mx, my, width);
            ridge(mx, my, d.x * reach, d.y * reach, width);
            const angle = Math.atan2(d.y, d.x);
            if (kind === 'hard') {
                // Thorns say "nobody gets through", without a word of text.
                [-1, 1].forEach(sign => {
                    const tx = mx - d.y * sign * 0.3, ty = my + d.x * sign * 0.3;
                    tri([mx - d.x * 0.14, my - d.y * 0.14, 0], [mx + d.x * 0.14, my + d.y * 0.14, 0], [tx, ty, 0.5], side, side, top);
                    tri([mx + d.x * 0.14, my + d.y * 0.14, 0], [mx - d.x * 0.14, my - d.y * 0.14, 0], [tx, ty, 0.5], side, side, top);
                });
            } else {
                blade(mx, my, angle + 0.85, 0.42 + rand(i + 9) * 0.14, 0.12, 0.05);
                blade(mx, my, angle - 0.95, 0.38 + rand(i + 17) * 0.14, 0.11, 0.05);
            }
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        return geometry;
    }

    createVineMarker(cellId, kind = 'vine') {
        const group = new THREE.Group();
        group.userData.cellId = cellId;
        group.userData.kind = kind;
        const normal = this.getCellNormalVector(cellId);
        group.position.copy(this.getCellWorldPosition(cellId, 'portal').clone().addScaledVector(normal, 0.02));
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        const size = this.getCubletSize();
        const flat = (geometry, color, opacity, z = 0) => {
            const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
                color: new THREE.Color(color).convertSRGBToLinear(), transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false
            }));
            mesh.position.z = z;
            group.add(mesh);
            return mesh;
        };

        if (kind === 'next') {
            // Growth telegraph: where the vines will be after their next growth beat.
            const urgent = this.game.getVineBeatsLeft?.() === 1;
            // A sprout: three small leaves. Faint while there is time, bright on the last beat.
            const leaf = size * (urgent ? 0.3 : 0.22);
            const points = [];
            [90, 205, 335].forEach(degrees => {
                const a = degrees * Math.PI / 180;
                const [dx, dy] = [Math.cos(a), Math.sin(a)];
                const w = leaf * 0.3;
                points.push(0, 0, 0, dx * leaf * 0.55 - dy * w, dy * leaf * 0.55 + dx * w, 0, dx * leaf, dy * leaf, 0);
                points.push(0, 0, 0, dx * leaf, dy * leaf, 0, dx * leaf * 0.55 + dy * w, dy * leaf * 0.55 - dx * w, 0);
            });
            const sprout = new THREE.BufferGeometry();
            sprout.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
            const ghost = flat(sprout, 0x5dffdc, urgent ? 0.95 : 0.4, 0.03);
            group.userData.pulse = urgent ? 0.3 : 0;
            group.userData.baseOpacity = ghost.material.opacity;
            group.userData.pulseMesh = ghost;
            return group;
        }

        if (kind === 'immune') {
            // Firewall tile: a copper frame. Dawn can stand on it, vines cannot.
            flat(new THREE.PlaneGeometry(size * 0.92, size * 0.92), 0xc67a2c, 0.2);
            const frame = flat(new THREE.RingGeometry(size * 0.5, size * 0.61, 4), 0xffa24a, 0.92, 0.015);
            frame.rotation.z = Math.PI / 4;
            for (let i = -1; i <= 1; i += 1) {
                const bar = flat(new THREE.PlaneGeometry(size * 0.6, size * 0.05), 0xffb870, 0.6, 0.02);
                bar.position.y = i * size * 0.2;
            }
            return group;
        }

        flat(new THREE.PlaneGeometry(size * 0.94, size * 0.94), kind === 'hard' ? 0x5b4522 : (kind === 'source' ? 0x4a0716 : 0x013f3a), kind === 'hard' ? 0.62 : 0.46);
        const inverse = group.quaternion.clone().invert();
        const directions = this.game.getVineNeighbors(cellId)
            .filter(id => this.game.vineCells.has(id))
            .map(id => this.getVineLocalDirection(cellId, id, inverse));
        const plant = new THREE.Mesh(
            this.buildVineGeometry(directions, kind, cellId),
            new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1, toneMapped: false, fog: false })
        );
        plant.position.z = 0.02;
        group.add(plant);
        group.userData.plant = plant;

        if (kind === 'source') {
            const core = new THREE.Mesh(
                new THREE.SphereGeometry(size * 0.2, 16, 12),
                new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff335f).convertSRGBToLinear(), toneMapped: false, fog: false })
            );
            core.scale.z = 0.7;
            core.position.z = 0.16;
            this.markBloom(core);
            group.add(core);
            const halo = flat(new THREE.RingGeometry(size * 0.27, size * 0.33, 28), 0xff6f8e, 0.85, 0.05);
            group.userData.pulse = 0.35;
            group.userData.baseOpacity = 0.85;
            group.userData.pulseMesh = halo;
            const light = this.markBloomLight(new THREE.PointLight(0xff335f, 0.5, 1.6));
            light.position.z = 0.4;
            group.add(light);
        }
        return group;
    }

    // Rebuild only the plants (cheap, keeps Dawn's walk animation running).
    refreshVines() {
        if (!this.game || !this.scene || this.renderMode === 'fallback') return;
        this.vineMarkerMeshes.forEach(mesh => {
            mesh.parent?.remove(mesh);
            this.disposeObject(mesh);
        });
        this.vineMarkerMeshes = [];
        const add = (cellId, kind) => {
            const marker = this.createVineMarker(cellId, kind);
            this.scene.add(marker);
            this.vineMarkerMeshes.push(marker);
        };
        this.game.immuneToVineCells?.forEach(cellId => add(cellId, 'immune'));
        this.game.vineCells?.forEach(cellId => add(cellId, this.getVineKind(cellId)));
        this.game.previewVineGrowth?.().forEach(cellId => add(cellId, 'next'));
        if (this.vineCutPreviewKey) {
            const [axis, layer] = this.vineCutPreviewKey.split(':');
            this.vineCutPreviewKey = null;
            this.showVineCutPreview(axis, Number(layer));
        }
    }

    // While a layer is being dragged: vines that would lose their root turn pale.
    showVineCutPreview(axis, layerIdx) {
        const key = `${axis}:${layerIdx}`;
        if (this.vineCutPreviewKey === key) return;
        this.clearVineCutPreview();
        if (!this.game?.vineCells?.size) return;
        this.vineCutPreviewKey = key;
        const other = this.game.previewVineCut(axis, layerIdx, 'CCW');
        const doomed = [...this.game.previewVineCut(axis, layerIdx, 'CW')].filter(id => other.has(id));
        const set = new Set(doomed);
        this.vineMarkerMeshes.forEach(mesh => {
            if (!mesh.userData.plant || !set.has(mesh.userData.cellId)) return;
            mesh.userData.plant.material.vertexColors = false;
            mesh.userData.plant.material.color.setHex(0xf4f7ff);
            mesh.userData.plant.material.opacity = 0.7;
            mesh.userData.plant.material.needsUpdate = true;
        });
    }

    clearVineCutPreview() {
        if (!this.vineCutPreviewKey) return;
        this.vineCutPreviewKey = null;
        this.vineMarkerMeshes.forEach(mesh => {
            const material = mesh.userData.plant?.material;
            if (!material || material.vertexColors) return;
            material.vertexColors = true;
            material.color.setHex(0xffffff);
            material.opacity = 1;
            material.needsUpdate = true;
        });
    }

    // Cut vines dry out, lift off and fade, starting next to the cut.
    witherVines(cellIds = []) {
        if (!this.scene || this.renderMode === 'fallback') return;
        const start = performance.now();
        const husks = cellIds.map((cellId, index) => {
            const mesh = this.createVineMarker(cellId, this.game.hardVineCells?.has(cellId) ? 'hard' : 'vine');
            const material = mesh.userData.plant?.material;
            if (material) {
                material.vertexColors = false;
                material.color.setHex(0xd9e6e2);
            }
            this.scene.add(mesh);
            return { mesh, normal: this.getCellNormalVector(cellId), origin: mesh.position.clone(), delay: Math.min(260, index * 26) };
        });
        const step = () => {
            const now = performance.now();
            let alive = false;
            husks.forEach(husk => {
                if (!husk.mesh) return;
                const p = Math.max(0, Math.min(1, (now - start - husk.delay) / 620));
                husk.mesh.position.copy(husk.origin).addScaledVector(husk.normal, p * p * 0.9);
                husk.mesh.scale.setScalar(Math.max(0.01, 1 - p * 0.75));
                husk.mesh.children.forEach(child => { if (child.material) child.material.opacity = 0.9 * (1 - p); });
                if (p < 1) {
                    alive = true;
                } else {
                    this.scene.remove(husk.mesh);
                    this.disposeObject(husk.mesh);
                    husk.mesh = null;
                }
            });
            if (alive) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    updateVineAnimation() {
        const time = Date.now() * 0.005;
        this.vineMarkerMeshes.forEach(mesh => {
            const target = mesh.userData.pulseMesh;
            if (!target || !mesh.userData.pulse) return;
            target.material.opacity = mesh.userData.baseOpacity * (1 - mesh.userData.pulse * (0.5 + 0.5 * Math.sin(time)));
        });
    }

    createVoidMarker(cellId) {
        const group = new THREE.Group();
        group.userData.cellId = cellId;
        const normal = this.getCellNormalVector(cellId);
        const pos = this.getCellWorldPosition(cellId, 'portal').clone().addScaledVector(normal, 0.018);
        group.position.copy(pos);
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

        const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(0.72, 0.72),
            new THREE.MeshBasicMaterial({
                color: 0x9ff7ff,
                transparent: true,
                opacity: 0.16,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true
            })
        );
        glass.userData.isVoidGlass = true;
        group.add(glass);

        const rim = new THREE.Mesh(
            new THREE.RingGeometry(0.42, 0.49, 4),
            new THREE.MeshBasicMaterial({
                color: 0xffd45a,
                transparent: true,
                opacity: 0.62,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true
            })
        );
        rim.rotation.z = Math.PI / 4;
        rim.position.z = 0.006;
        group.add(rim);

        const crackPoints = [
            0, 0, 0.014, 0.24, 0.12, 0.014,
            0, 0, 0.014, -0.22, 0.16, 0.014,
            0, 0, 0.014, 0.1, -0.26, 0.014,
            0.08, -0.08, 0.014, 0.28, -0.24, 0.014,
            -0.08, 0.06, 0.014, -0.3, -0.08, 0.014,
            0.12, 0.04, 0.014, 0.28, 0.28, 0.014
        ];
        const crackGeo = new THREE.BufferGeometry();
        crackGeo.setAttribute('position', new THREE.Float32BufferAttribute(crackPoints, 3));
        const cracks = new THREE.LineSegments(
            crackGeo,
            new THREE.LineBasicMaterial({
                color: 0xf8feff,
                transparent: true,
                opacity: 0.74,
                depthWrite: false,
                depthTest: true
            })
        );
        group.add(cracks);

        const crack = new THREE.Mesh(
            new THREE.RingGeometry(0.12, 0.23, 5),
            new THREE.MeshBasicMaterial({
                color: 0xffb700,
                transparent: true,
                opacity: 0.28,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: true
            })
        );
        crack.rotation.z = 0.4;
        crack.position.z = 0.012;
        group.add(crack);
        return group;
    }

    createPatchPlate(cellId) {
        const group = new THREE.Group();
        group.userData.cellId = cellId;
        const normal = this.getCellNormalVector(cellId);
        group.position.copy(this.getCellWorldPosition(cellId, 'portal'));
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);

        const mat = new THREE.MeshBasicMaterial({
            color: 0x8bdcff,
            transparent: true,
            opacity: 0.54,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), mat);
        plate.rotation.z = 0.18;
        group.add(plate);

        const rim = new THREE.Mesh(
            new THREE.RingGeometry(0.36, 0.43, 4),
            new THREE.MeshBasicMaterial({
                color: 0xd9fbff,
                transparent: true,
                opacity: 0.72,
                side: THREE.DoubleSide,
                depthWrite: false
            })
        );
        rim.rotation.z = Math.PI / 4;
        rim.position.z = 0.015;
        group.add(rim);

        const light = this.markBloomLight(new THREE.PointLight(0x8bdcff, 0.45, 2.2));
        light.position.z = 0.12;
        group.add(light);
        return group;
    }

    createBeaconProp(cellId) {
        const group = new THREE.Group();
        group.userData.cellId = cellId;
        const normal = this.getCellNormalVector(cellId);
        group.position.copy(this.getCellWorldPosition(cellId, 'token'));
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

        const mat = this.createTokenMaterial(0xffb700, 0.78);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 12), mat);
        pole.position.y = 0.24;
        group.add(pole);

        const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat);
        head.position.y = 0.55;
        group.add(head);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.28, 0.012, 6, 36),
            new THREE.MeshBasicMaterial({
                color: 0xffb700,
                transparent: true,
                opacity: 0.68,
                depthWrite: false
            })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.53;
        group.add(ring);
        group.userData.spinTarget = ring;

        const light = new THREE.PointLight(0xffb700, 0.75, 2.8);
        light.position.y = 0.64;
        group.add(light);
        return group;
    }

    updateDoorState() {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }
        if (!this.exitMesh) return;
        const unlocked = this.game && this.game.hasKey;
        const wasInitialized = Boolean(this.exitMesh.userData.stateInitialized);
        const previouslyUnlocked = Boolean(this.exitMesh.userData.unlocked);
        const color = unlocked ? 0x00ff88 : 0xffb700;
        if (this.exitMesh.userData.iconMaterial) {
            this.exitMesh.userData.iconMaterial.map = this.getExitTexture(0x00ff88, unlocked);
            this.exitMesh.userData.iconMaterial.needsUpdate = true;
        }
        (this.exitMesh.userData.detailMaterials || []).forEach(mat => {
            mat.color.setHex(color);
            mat.opacity = unlocked ? 0.72 : 0.48;
            if (mat.emissive) {
                mat.emissive.setHex(color);
                mat.emissiveIntensity = unlocked ? 0.9 : 0.52;
            }
        });
        this.exitMesh.userData.unlocked = unlocked;
        this.exitMesh.userData.stateInitialized = true;

        if (wasInitialized && !previouslyUnlocked && unlocked) {
            this.spawnCellPulse(this.game.exitPos, '#00ff88', 1.25);
            if (window.audioFeedback) window.audioFeedback.play('door');
        }
    }

    // 兼容旧调用名：当前它生成的是逃生门
    spawnExitPortal(exitPos) {
        if (this.exitMesh) {
            this.scene.remove(this.exitMesh);
            this.disposeObject(this.exitMesh);
        }

        this.exitMesh = new THREE.Group();
        
        const pos3D = this.getCellWorldPosition(exitPos, 'exit');
        this.exitMesh.position.copy(pos3D);
        
        const cell = this.game.cells[exitPos];
        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        this.exitMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        
        const signMat = new THREE.MeshBasicMaterial({
            map: this.getExitTexture(0x00ff88, false),
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), signMat);
        sign.position.z = 0.06;
        this.exitMesh.add(sign);

        const portalGeo = new THREE.TorusGeometry(0.48, 0.045, 8, 36);
        const portalMat = new THREE.MeshPhongMaterial({
            color: 0xffb700,
            emissive: 0xffb700,
            emissiveIntensity: 0.52,
            shininess: 100,
            transparent: true,
            opacity: 0.78
        });
        const portalRing = new THREE.Mesh(portalGeo, portalMat);
        portalRing.position.z = 0.03;
        this.exitMesh.add(portalRing);

        const outerRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.62, 0.018, 8, 44),
            new THREE.MeshBasicMaterial({
                color: 0xffb700,
                transparent: true,
                opacity: 0.48,
                depthWrite: false
            })
        );
        outerRing.position.z = 0.04;
        this.exitMesh.add(outerRing);

        const portalLight = new THREE.PointLight(0xffb700, 1, 3);
        this.exitMesh.add(portalLight);
        this.exitMesh.userData.unlocked = false;
        this.exitMesh.userData.stateInitialized = false;
        this.exitMesh.userData.iconMaterial = signMat;
        this.exitMesh.userData.detailMaterials = [portalMat, outerRing.material];
        this.markBloomTree(this.exitMesh);
        this.scene.add(this.exitMesh);
    }

    spawnBridgePortals() {
        this.bridgePortalMeshes.forEach(mesh => {
            this.scene.remove(mesh);
            this.disposeObject(mesh);
        });
        this.bridgePortalMeshes = [];

        (this.game.bridges || []).forEach((link, index) => {
            [
                { cellId: link.a, color: 0x35e6ff, label: 'A' },
                { cellId: link.b, color: 0xffb700, label: 'B' }
            ].forEach(config => {
                const portal = this.createBridgePortalEndpoint(config.color, config.label);
                portal.position.copy(this.getCellWorldPosition(config.cellId, 'portal'));
                const normal = this.getCellNormalVector(config.cellId);
                portal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
                portal.userData.cellId = config.cellId;
                portal.userData.bridgeIndex = index;
                portal.userData.spinTarget = portal.userData.spinTarget || portal;
                this.markBloomTree(portal);
                this.scene.add(portal);
                this.bridgePortalMeshes.push(portal);
            });
        });
    }

    createBridgePortalEndpoint(color, label) {
        const group = new THREE.Group();
        const portalColor = new THREE.Color(color);
        const hotColor = portalColor.clone().lerp(new THREE.Color(0xffffff), 0.22);
        const ringMat = new THREE.MeshBasicMaterial({
            color: portalColor,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.017, 10, 72), ringMat);
        outerRing.scale.set(0.58, 1.58, 1);
        outerRing.position.z = 0.045;
        group.add(outerRing);

        const innerRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.27, 0.008, 8, 64),
            new THREE.MeshBasicMaterial({
                color: hotColor,
                transparent: true,
                opacity: 0.52,
                side: THREE.DoubleSide,
                depthWrite: false
            })
        );
        innerRing.scale.set(0.54, 1.48, 1);
        innerRing.position.z = 0.055;
        group.add(innerRing);

        const aperture = new THREE.Mesh(
            new THREE.CircleGeometry(0.34, 64),
            new THREE.MeshBasicMaterial({
                color: 0x07111d,
                transparent: true,
                opacity: 0.48,
                side: THREE.DoubleSide,
                depthWrite: false
            })
        );
        aperture.scale.set(0.56, 1.52, 1);
        aperture.position.z = 0.025;
        group.add(aperture);

        const shimmer = new THREE.Mesh(
            new THREE.RingGeometry(0.1, 0.35, 56),
            new THREE.MeshBasicMaterial({
                color: portalColor,
                transparent: true,
                opacity: 0.24,
                side: THREE.DoubleSide,
                depthWrite: false
            })
        );
        shimmer.scale.set(0.6, 1.5, 1);
        shimmer.position.z = 0.035;
        group.add(shimmer);

        const flameGroup = new THREE.Group();
        const flameMat = new THREE.MeshBasicMaterial({
            color: hotColor,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        for (let i = 0; i < 14; i++) {
            const angle = (i / 14) * Math.PI * 2;
            const length = 0.08 + (i % 4) * 0.018;
            const lick = new THREE.Mesh(new THREE.PlaneGeometry(0.028, length), flameMat);
            lick.position.set(Math.cos(angle) * 0.2, Math.sin(angle) * 0.54, 0.065);
            lick.rotation.z = angle + Math.PI / 2;
            lick.userData.baseAngle = angle;
            flameGroup.add(lick);
        }
        group.add(flameGroup);

        const arcMat = new THREE.LineBasicMaterial({
            color: hotColor,
            transparent: true,
            opacity: 0.55
        });
        const makeArc = (offset, radiusX, radiusY) => {
            const points = [];
            for (let i = 0; i <= 20; i++) {
                const t = offset + (i / 20) * Math.PI * 1.08;
                points.push(new THREE.Vector3(Math.cos(t) * radiusX, Math.sin(t) * radiusY, 0.07));
            }
            return new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), arcMat);
        };
        const arcGroup = new THREE.Group();
        arcGroup.add(makeArc(0.1, 0.18, 0.47));
        arcGroup.add(makeArc(2.25, 0.16, 0.41));
        group.add(arcGroup);

        const light = new THREE.PointLight(color, 0.66, 2.6);
        light.position.z = 0.11;
        group.add(light);
        group.userData.spinTarget = outerRing;
        group.userData.innerSpinTarget = innerRing;
        group.userData.shimmerTarget = shimmer;
        group.userData.apertureTarget = aperture;
        group.userData.flameTarget = flameGroup;
        group.userData.arcTarget = arcGroup;
        return group;
    }

    createPortalLabelSprite(label, color) {
        const canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        const rgb = this.hexToRgb(new THREE.Color(color).getHex());
        ctx.clearRect(0, 0, 96, 96);
        ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24)`;
        ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.95)`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(48, 48, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(245, 252, 255, 0.96)';
        ctx.font = '900 44px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 48, 51);

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = this.getMaxAnisotropy();
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthWrite: false
        }));
        sprite.scale.set(0.34, 0.34, 1);
        sprite.renderOrder = 9;
        return sprite;
    }

    // 绘制规划路径引导线 (绿色光带) 与终点高亮
    drawPlannedPath(path) {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        if (this.plannedLine) {
            this.scene.remove(this.plannedLine);
            this.disposeObject(this.plannedLine);
            this.plannedLine = null;
        }
        
        if (path.length === 0) {
            if (this.targetIndicator) this.targetIndicator.visible = false;
            return;
        }
        
        // 收集路径世界坐标
        const points = [this.getCellWorldPosition(this.game.playerPos, 'route')];
        path.forEach(cellId => {
            points.push(this.getCellWorldPosition(cellId, 'route'));
        });

        this.plannedLine = new THREE.Group();
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
            color: 0x00ff88,
            linewidth: 3,
            transparent: true,
            opacity: 0.8
        });
        this.plannedLine.add(new THREE.Line(geometry, material));
        for (let i = 0; i < points.length - 1; i++) {
            const arrow = this.createRouteArrow(points[i], points[i + 1]);
            if (arrow) this.plannedLine.add(arrow);
        }
        this.scene.add(this.plannedLine);

        // 更新终点高亮指示器
        const targetId = path[path.length - 1];
        const targetPos = this.getCellCubletCenter(targetId);
        this.targetIndicator.position.copy(targetPos);
        
        const cell = this.game.cells[targetId];
        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        this.targetIndicator.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
        this.targetIndicator.visible = true;
    }

    createRouteArrow(from, to) {
        const direction = new THREE.Vector3().subVectors(to, from);
        if (direction.lengthSq() < 0.0001) return null;
        const midpoint = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.09, 0.24, 18),
            new THREE.MeshBasicMaterial({
                color: 0x00ff88,
                transparent: true,
                opacity: 0.86,
                depthWrite: false
            })
        );
        cone.position.copy(midpoint);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        return cone;
    }

    // 钥匙收集溶解特效
    collectKeyEffect(cellId = null) {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        const mesh = this.keyMesh;
        if (!mesh) return;

        this.spawnCellPulse(cellId, '#ffb700', 1.25);
        const floatNormal = this.getCellNormalVector(cellId);
        
        // 播放渐隐和浮空效果
        let opacity = 1;
        const fade = () => {
            opacity -= 0.1;
            mesh.position.addScaledVector(floatNormal, 0.08);
            mesh.scale.multiplyScalar(0.9);
            
            if (opacity > 0) {
                requestAnimationFrame(fade);
            } else {
                this.scene.remove(mesh);
                this.disposeObject(mesh);
                this.keyMesh = null;
            }
        };
        fade();
    }

    collectChipEffect(chipId) {
        this.collectKeyEffect(chipId);
    }

    getCubletSize() {
        return this.cubletSize || 1.95;
    }

    getCellNormalVector(cellOrId) {
        const cell = typeof cellOrId === 'number'
            ? this.game?.cells?.[cellOrId]
            : cellOrId;
        if (!cell) return new THREE.Vector3(0, 1, 0);

        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        return normal.lengthSq() > 0 ? normal.normalize() : new THREE.Vector3(0, 1, 0);
    }

    getCellCubletCenter(cellId) {
        const cell = this.game.cells[cellId];
        if (!cell) return new THREE.Vector3(0,0,0);

        const N = this.game?.N || 3;
        const normal = this.getCellNormalVector(cell);
        const base = new THREE.Vector3();
        ['x', 'y', 'z'].forEach(axis => {
            base[axis] = Math.abs(normal[axis]) > 0.5
                ? normal[axis] * (N - 1)
                : cell.pos[axis] * N;
        });

        return base;
    }

    getCellLift(role = 'token') {
        const lifts = {
            token: 0.12,
            key: 0.21,
            exit: 0.1,
            portal: 0.11,
            route: 0.22,
            pulse: 0.16
        };
        return lifts[role] ?? lifts.token;
    }

    // 计算格子的 3D 世界坐标：小方块中心 + 真实外表面高度 + 类型悬浮量。
    getCellWorldPosition(cellId, role = 'token') {
        const cell = this.game.cells[cellId];
        if (!cell) return new THREE.Vector3(0,0,0);

        const base = this.getCellCubletCenter(cellId);
        const normal = this.getCellNormalVector(cell);
        base.addScaledVector(normal, this.getCubletSize() / 2 + this.getCellLift(role));

        return base;
    }

    orientTokenToCell(mesh, cellId) {
        const cell = this.game.cells[cellId];
        if (!mesh || !cell) return;

        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    }

    // 平滑位移棋子 (带球面弧度插值)
    movePlayer(targetCellId) {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        this.spawnCellPulse(targetCellId, '#00ff88', 0.42);
        this.interpolateMeshPosition(this.playerMesh, targetCellId);
    }

    moveAI(aiId, targetCellId) {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        const mesh = this.aiMeshes[aiId];
        if (mesh) {
            this.interpolateMeshPosition(mesh, targetCellId);
        }
    }

    animateBridgeTransit(kind, aiId, fromCellId, targetCellId) {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }
        const mesh = kind === 'player' ? this.playerMesh : this.aiMeshes[aiId];
        if (!mesh) return;

        const from = this.getCellWorldPosition(fromCellId, 'token');
        const to = this.getCellWorldPosition(targetCellId, 'token');
        const originalScale = mesh.scale.clone();
        const duration = 560;
        const startedAt = performance.now();
        this.spawnCellPulse(fromCellId, '#35e6ff', 0.72);
        this.spawnCellPulse(targetCellId, '#ffb700', 0.72);

        const animateTransit = () => {
            const now = performance.now();
            const t = Math.min(1, (now - startedAt) / duration);
            const half = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
            const ease = half < 0.5
                ? 4 * half * half * half
                : 1 - Math.pow(-2 * half + 2, 3) / 2;

            if (t < 0.5) {
                mesh.position.copy(from);
                const scale = 1 - ease * 0.76;
                mesh.scale.set(
                    originalScale.x * scale,
                    originalScale.y * Math.max(0.12, scale * 0.72),
                    originalScale.z * scale
                );
            } else {
                mesh.position.copy(to);
                this.orientTokenToCell(mesh, targetCellId);
                const scale = 0.24 + ease * 0.76;
                mesh.scale.set(
                    originalScale.x * scale,
                    originalScale.y * Math.max(0.12, originalScale.y * scale),
                    originalScale.z * scale
                );
            }

            if (t < 1) {
                requestAnimationFrame(animateTransit);
            } else {
                mesh.position.copy(to);
                this.orientTokenToCell(mesh, targetCellId);
                mesh.scale.copy(originalScale);
            }
        };
        requestAnimationFrame(animateTransit);
    }

    attachRealtimeTimerVisual(group, color, label, kind, options = {}) {
        if (!group) return;
        const showLabel = options.showLabel !== false;
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(kind === 'player' ? 0.52 : 0.39, kind === 'player' ? 0.024 : 0.018, 8, 48),
            new THREE.MeshBasicMaterial({
                color: new THREE.Color(color),
                transparent: true,
                opacity: kind === 'player' ? 0.36 : 0.24,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = kind === 'player' ? 0.02 : 0.04;
        this.markBloom(ring);
        group.add(ring);
        const labelSprite = showLabel ? this.createTimerLabelSprite(label, color) : null;
        if (labelSprite) {
            labelSprite.position.set(0, kind === 'player' ? 1.34 : 1.24, 0);
            labelSprite.scale.set(kind === 'player' ? 0.96 : 0.9, kind === 'player' ? 0.34 : 0.32, 1);
            group.add(labelSprite);
        }
        group.userData.realtimeTimer = {
            ring,
            labelSprite,
            color,
            label,
            kind,
            showLabel
        };
    }

    createTimerLabelSprite(text, color) {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 64;
        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            opacity: 0.92
        });
        const sprite = new THREE.Sprite(material);
        sprite.userData.timerCanvas = canvas;
        sprite.userData.timerTexture = texture;
        sprite.userData.timerColor = color;
        this.updateTimerLabelSprite(sprite, text);
        return sprite;
    }

    updateTimerLabelSprite(sprite, text, urgency = 0) {
        const urgencyKey = Math.round(urgency * 10);
        if (!sprite || (sprite.userData.timerText === text && sprite.userData.timerUrgencyKey === urgencyKey)) return;
        const canvas = sprite.userData.timerCanvas;
        const texture = sprite.userData.timerTexture;
        const color = sprite.userData.timerColor || '#8bdcff';
        const ctx = canvas?.getContext?.('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const danger = urgency > 0.72;
        const hot = danger ? '#ff2d73' : color;
        ctx.font = '900 38px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = hot;
        ctx.shadowBlur = danger ? 24 : 18;
        ctx.fillStyle = danger ? 'rgba(38, 0, 16, 0.9)' : 'rgba(1, 8, 16, 0.88)';
        this.roundRect(ctx, 10, 8, 140, 48, 18);
        ctx.fill();
        ctx.lineWidth = danger ? 4 : 3;
        ctx.strokeStyle = hot;
        this.roundRect(ctx, 10, 8, 140, 48, 18);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.86)';
        ctx.strokeText(text, canvas.width / 2, canvas.height / 2 + 1);
        ctx.fillStyle = danger ? '#fff2f6' : '#f5fbff';
        ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
        texture.needsUpdate = true;
        sprite.userData.timerText = text;
        sprite.userData.timerUrgencyKey = urgencyKey;
    }

    roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
    }

    updateRealtimeTimerVisuals() {
        if (!this.game?.realtimeMode || this.renderMode === 'fallback') return;
        const state = this.game.getRealtimeVisualState?.();
        if (!state) return;
        this.applyTimerState(this.playerMesh, state.player, '#8bdcff');
        state.ais.forEach(aiState => {
            this.applyTimerState(this.aiMeshes[aiState.id], aiState, aiState.color || '#ff0055');
        });
        this.updateThreatPreviewMeshes(this.getThreatMarkerEntries(state.ais));
    }

    // Act 1: one red marker on every tile where Dawn would be caught next turn.
    // Act 2 (real-time clocks): one marker per enemy on the tile it is about to enter.
    getThreatMarkerEntries(aiStates) {
        if (this.game?.isActOneStepUndo?.()) {
            return [...this.game.getActOneDangerCells()].map(cellId => ({
                key: `cell-${cellId}`,
                cellId,
                color: ACT1_DANGER_COLOR,
                progress: 0.6,
                solid: true
            }));
        }
        return aiStates
            .filter(aiState => aiState.nextCell !== null && aiState.nextCell !== undefined)
            .map(aiState => ({
                key: String(aiState.id),
                cellId: aiState.nextCell,
                color: aiState.color || '#ff0055',
                progress: aiState.progress
            }));
    }

    applyTimerState(mesh, state, color) {
        const visual = mesh?.userData?.realtimeTimer;
        if (!visual || !state) return;
        const urgency = 1 - Math.max(0, Math.min(1, state.remainingMs / Math.max(1, state.intervalMs || this.game.playerMoveCooldownMs)));
        visual.ring.material.opacity = 0.22 + urgency * 0.58;
        const scale = 0.78 + urgency * 0.34;
        visual.ring.scale.set(scale, scale, scale);
        visual.ring.rotation.z += 0.018 + urgency * 0.03;
        if (!visual.labelSprite) return;
        this.updateTimerLabelSprite(visual.labelSprite, state.label, urgency);
        visual.labelSprite.material.opacity = state.remainingMs > 0 ? 1 : 0.78;
        visual.labelSprite.userData.timerColor = color;
        const labelScale = visual.kind === 'player' ? 1.04 : 1;
        const pulse = 1 + urgency * 0.18;
        visual.labelSprite.scale.set(
            (visual.kind === 'player' ? 0.96 : 0.9) * labelScale * pulse,
            (visual.kind === 'player' ? 0.34 : 0.32) * labelScale * pulse,
            1
        );
    }

    updateThreatPreviewMeshes(entries) {
        if (window.dawnCubeSettings?.threatPreviewEnabled === false) {
            this.clearThreatPreviewMeshes();
            return;
        }
        const active = new Set();
        entries.forEach(entry => {
            const key = entry.key;
            active.add(key);
            if (!this.threatPreviewMeshes[key]) {
                const mesh = this.createThreatPreviewMesh(entry.cellId, entry.color, { solid: entry.solid });
                this.threatPreviewMeshes[key] = mesh;
                this.scene.add(mesh);
            }
            const mesh = this.threatPreviewMeshes[key];
            const normal = this.getCellNormalVector(this.game.cells[entry.cellId]);
            mesh.position.copy(this.getCellWorldPosition(entry.cellId, 'pulse').clone().addScaledVector(normal, 0.045));
            mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
            const urgency = Math.max(0, Math.min(1, entry.progress));
            if (mesh.userData?.fillMaterial) {
                mesh.userData.fillMaterial.opacity = 0.52 + urgency * 0.32;
            }
            if (mesh.userData?.outerMaterial) {
                mesh.userData.outerMaterial.opacity = 0.82 + urgency * 0.16;
            }
            if (mesh.userData?.innerMaterial) {
                mesh.userData.innerMaterial.opacity = 0.34 + urgency * 0.24;
            }
            if (mesh.userData?.slashMaterial) {
                mesh.userData.slashMaterial.opacity = 0.74 + urgency * 0.2;
            }
            const scale = 0.98 + urgency * 0.26 + Math.sin(Date.now() * (0.008 + urgency * 0.02)) * 0.09;
            mesh.scale.set(scale, scale, 1);
        });
        Object.keys(this.threatPreviewMeshes).forEach(key => {
            if (active.has(key)) return;
            const mesh = this.threatPreviewMeshes[key];
            this.scene.remove(mesh);
            this.disposeObject(mesh);
            delete this.threatPreviewMeshes[key];
        });
    }

    clearThreatPreviewMeshes() {
        Object.values(this.threatPreviewMeshes || {}).forEach(mesh => {
            this.scene?.remove(mesh);
            this.disposeObject(mesh);
        });
        this.threatPreviewMeshes = {};
    }

    // solid: normal blending so the marker stays red on bright glass (additive turns it pale pink).
    createThreatPreviewMesh(cellId, color, { solid = false } = {}) {
        const normal = this.getCellNormalVector(this.game.cells[cellId]);
        const markerColor = new THREE.Color(color || '#ff0055');
        const warningColor = markerColor.clone().lerp(new THREE.Color(0xffffff), solid ? 0 : 0.08);
        const dangerFill = markerColor.clone().lerp(new THREE.Color(0x050814), solid ? 0.38 : 0.22);
        const markerBlending = solid ? THREE.NormalBlending : THREE.AdditiveBlending;
        const slashColor = markerColor.clone().lerp(new THREE.Color(0xffffff), 0.34);
        const group = new THREE.Group();
        const fillMaterial = new THREE.MeshBasicMaterial({
            color: dangerFill,
            transparent: true,
            opacity: 0.58,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: markerBlending,
            toneMapped: !solid
        });
        const outerMaterial = new THREE.MeshBasicMaterial({
            color: warningColor,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: markerBlending,
            toneMapped: !solid
        });
        const innerMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const slashMaterial = new THREE.MeshBasicMaterial({
            color: slashColor,
            transparent: true,
            opacity: 0.82,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const fill = new THREE.Mesh(new THREE.CircleGeometry(0.52, 72), fillMaterial);
        const outer = new THREE.Mesh(new THREE.RingGeometry(0.31, 0.55, 64), outerMaterial);
        const inner = new THREE.Mesh(new THREE.CircleGeometry(0.18, 48), innerMaterial);
        const slash = new THREE.Mesh(
            new THREE.PlaneGeometry(0.76, 0.055),
            slashMaterial
        );
        slash.rotation.z = Math.PI / 4;
        group.add(fill);
        group.add(outer);
        group.add(inner);
        group.add(slash);
        group.userData.fillMaterial = fillMaterial;
        group.userData.outerMaterial = outerMaterial;
        group.userData.innerMaterial = innerMaterial;
        group.userData.slashMaterial = slashMaterial;
        group.position.copy(this.getCellWorldPosition(cellId, 'pulse').clone().addScaledVector(normal, 0.045));
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        return group;
    }

    getRealtimeEntityDistance(aiId) {
        const aiMesh = this.aiMeshes?.[aiId];
        if (!this.playerMesh || !aiMesh) return Infinity;
        return this.playerMesh.position.distanceTo(aiMesh.position);
    }

    setPlayerSpeechBubble(text, tone = 'info') {
        const headBubblesEnabled = false;
        this.lastSpeechBubbleText = headBubblesEnabled ? (text || '') : '';
        this.lastSpeechBubbleTone = tone || 'info';
        if (!this.lastSpeechBubbleText) {
            if (this.playerSpeechBubble?.parent) this.playerSpeechBubble.parent.remove(this.playerSpeechBubble);
            this.disposeObject(this.playerSpeechBubble);
            this.playerSpeechBubble = null;
            return;
        }
        if (!this.playerMesh) return;
        if (!this.playerSpeechBubble) {
            this.playerSpeechBubble = this.createSpeechBubbleSprite();
            this.playerSpeechBubble.position.set(1.16, 1.78, 0.08);
            this.playerSpeechBubble.scale.set(2.18, 0.66, 1);
            this.playerMesh.add(this.playerSpeechBubble);
        } else if (this.playerSpeechBubble.parent !== this.playerMesh) {
            this.playerMesh.add(this.playerSpeechBubble);
        }
        this.drawSpeechBubble(this.playerSpeechBubble, this.lastSpeechBubbleText, this.lastSpeechBubbleTone);
    }

    createSpeechBubbleSprite() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 160;
        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            opacity: 0.96
        });
        const sprite = new THREE.Sprite(material);
        sprite.userData.speechCanvas = canvas;
        sprite.userData.speechTexture = texture;
        return sprite;
    }

    createTutorialArrowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.clearRect(0, 0, 128, 128);
        ctx.shadowColor = '#00ff88';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#00ff88';
        ctx.beginPath();
        ctx.moveTo(64, 16);
        ctx.lineTo(104, 60);
        ctx.lineTo(76, 60);
        ctx.lineTo(76, 112);
        ctx.lineTo(52, 112);
        ctx.lineTo(52, 60);
        ctx.lineTo(24, 60);
        ctx.closePath();
        ctx.fill();
        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    getTutorialHighlightKind(cellId, step = {}) {
        if (step.highlightTarget) return step.highlightTarget;
        if (cellId === this.game?.exitPos) return 'exit';
        if (cellId === this.game?.keyPos) return 'key';
        const aiAtCell = this.game?.ais?.find(ai => ai.pos === cellId);
        if (aiAtCell?.type === 'guardian') return 'guardian';
        if (aiAtCell) return 'enemy';
        return null;
    }

    getTutorialHighlightHost(kind, cellId) {
        if (kind === 'exit') return this.exitMesh;
        if (kind === 'key') return this.keyMesh;
        if (kind === 'player') return this.playerMesh;
        if (kind === 'guardian' || kind === 'enemy') {
            const ai = this.game?.ais?.find(item => item.pos === cellId || (kind === 'guardian' && item.type === 'guardian'));
            return ai ? this.aiMeshes?.[ai.id] : null;
        }
        return null;
    }

    hideTutorialObjectHighlight() {
        if (!this.tutorialObjectHalo) return;
        this.scene?.remove(this.tutorialObjectHalo);
        this.disposeObject(this.tutorialObjectHalo);
        this.tutorialObjectHalo = null;
    }

    showTutorialObjectHighlight(kind, cellId) {
        this.hideTutorialObjectHighlight();
        if (!kind || !this.scene || !this.game) return;
        const host = this.getTutorialHighlightHost(kind, cellId);
        const cell = this.game.cells[cellId];
        if (!host || !cell) return;

        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        const color = kind === 'exit'
            ? 0x00ff88
            : (kind === 'key' ? 0xffdf6e : (kind === 'guardian' ? 0xffd54d : 0xff2d73));
        const hostPos = new THREE.Vector3();
        host.getWorldPosition(hostPos);

        const group = new THREE.Group();
        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(kind === 'exit' ? 0.74 : (kind === 'key' ? 0.58 : 0.5), 0.055, 8, 72),
            new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.95,
                depthTest: false,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        halo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        halo.position.copy(hostPos.clone().addScaledVector(normal, kind === 'exit' ? 0.15 : 0.34));
        group.add(halo);

        const arrow = new THREE.Mesh(
            new THREE.ConeGeometry(0.22, 0.58, 28),
            new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.96,
                depthTest: false,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            })
        );
        arrow.geometry.rotateX(Math.PI);
        arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), normal.clone().negate());
        arrow.position.copy(hostPos.clone().addScaledVector(normal, 1.05));
        group.add(arrow);

        group.userData.tutorialObject = { halo, arrow, kind, cellId };
        group.renderOrder = 30;
        this.tutorialObjectHalo = group;
        this.scene.add(group);
    }

    showTutorialPointer(cellId, step = {}) {
        if (cellId === null || cellId === undefined || !this.scene || !this.game) return;
        this.activeTutorialCellId = cellId;

        // Create Pointer Cone
        if (!this.tutorialPointerCone) {
            const geometry = new THREE.ConeGeometry(0.24, 0.62, 20);
            geometry.rotateX(Math.PI); // tip points down (-Y)
            const material = new THREE.MeshBasicMaterial({
                color: 0xfff36b,
                transparent: true,
                opacity: 0.98,
                blending: THREE.AdditiveBlending,
                depthTest: false,
                depthWrite: false
            });
            this.tutorialPointerCone = new THREE.Mesh(geometry, material);
            this.scene.add(this.tutorialPointerCone);
        }
        this.orientTokenToCell(this.tutorialPointerCone, cellId);

        // Create Highlight Ring
        if (!this.tutorialCellHighlightRing) {
            const ringGeo = new THREE.RingGeometry(0.3, 0.62, 48);
            const ringMat = new THREE.MeshBasicMaterial({
                color: 0xfff36b,
                transparent: true,
                opacity: 0.95,
                side: THREE.DoubleSide,
                depthWrite: false,
                depthTest: false
            });
            this.tutorialCellHighlightRing = new THREE.Mesh(ringGeo, ringMat);
        }
        
        const cell = this.game.cells[cellId];
        if (cell) {
            const highlightKind = this.getTutorialHighlightKind(cellId, step);
            const isExitTarget = highlightKind === 'exit';
            const targetRingColor = isExitTarget ? 0x00ff88 : 0xfff36b;
            const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
            const pos = this.getCellWorldPosition(cellId, 'pulse').clone().addScaledVector(normal, 0.02);
            this.tutorialPointerCone.material.color.setHex(targetRingColor);
            this.tutorialPointerCone.scale.setScalar(isExitTarget ? 1.22 : 1);
            this.tutorialCellHighlightRing.position.copy(pos);
            this.tutorialCellHighlightRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
            this.tutorialCellHighlightRing.material.color.setHex(targetRingColor);
            this.tutorialCellHighlightRing.material.opacity = isExitTarget ? 1 : 0.95;
            if (this.tutorialCellHighlightRing.parent !== this.scene) {
                this.scene.add(this.tutorialCellHighlightRing);
            }

            // Create solid green passable tile base
            if (!this.tutorialGreenTileMesh) {
                const geometry = new THREE.PlaneGeometry(0.88, 0.88);
                const material = new THREE.MeshBasicMaterial({
                    color: 0x00ff88,
                    transparent: true,
                    opacity: 0.4,
                    depthWrite: false
                });
                this.tutorialGreenTileMesh = new THREE.Mesh(geometry, material);
                this.scene.add(this.tutorialGreenTileMesh);
            }
            this.tutorialGreenTileMesh.position.copy(pos.clone().addScaledVector(normal, 0.01));
            this.tutorialGreenTileMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
            this.tutorialGreenTileMesh.material.opacity = isExitTarget ? 0.68 : 0.4;
            this.showTutorialObjectHighlight(highlightKind, cellId);

            // Create dynamic green arrow if player is adjacent to the cell (valid direction of travel)
            const playerCell = this.game.cells[this.game.playerPos];
            if (playerCell && cellId !== this.game.playerPos) {
                const playerPos = this.getCellWorldPosition(this.game.playerPos, 'token');
                const targetPos = this.getCellWorldPosition(cellId, 'token');
                const moveDir = targetPos.clone().sub(playerPos);
                if (moveDir.lengthSq() > 0.0001) {
                    if (!this.tutorialArrowMesh) {
                        const texture = this.createTutorialArrowTexture();
                        const geometry = new THREE.PlaneGeometry(0.92, 0.92);
                        const material = new THREE.MeshBasicMaterial({
                            map: texture,
                            transparent: true,
                            opacity: 1,
                            blending: THREE.AdditiveBlending,
                            depthWrite: false
                        });
                        this.tutorialArrowMesh = new THREE.Mesh(geometry, material);
                        this.scene.add(this.tutorialArrowMesh);
                    }
                    this.tutorialArrowMesh.position.copy(pos.clone().addScaledVector(normal, 0.025));
                    
                    const zAxis = normal.clone().normalize();
                    const yAxis = moveDir.projectOnPlane(normal).normalize();
                    const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
                    const mat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
                    this.tutorialArrowMesh.quaternion.setFromRotationMatrix(mat);
                }
            }
        }
    }

    flyToTutorialFocus(cellId, duration = 850, lockInputMs = 0) {
        if (!this.camera || !this.controls) return;
        const target = this.getCellWorldPosition(cellId, 'pulse');
        const normal = this.getCellNormalVector(cellId);
        
        // Dynamic camera focal distance: keep target clear
        // Same view direction as before, but ended at the normal play distance so the whole cube face stays in view.
        const flyDir = this.getThreeQuarterDirection(normal);
        const minD = Number.isFinite(this.controls.minDistance) ? this.controls.minDistance : 6.8;
        const maxD = Number.isFinite(this.controls.maxDistance) ? this.controls.maxDistance : 28;
        const flyDistance = Math.min(maxD, Math.max(minD, Math.hypot(this.getCameraDistance(), 9.5)));
        const position = target.clone().addScaledVector(flyDir, flyDistance);
        
        // Remember the pre-tutorial camera once per level so it can be restored when the tutorial ends.
        if (!this.tutorialCameraMemo) {
            const fl = this.cameraFlight;
            this.tutorialCameraMemo = {
                position: (fl ? fl.targetPosition : this.camera.position).clone(),
                target: (fl ? fl.targetLookAt : this.controls.target).clone()
            };
        }

        const startPosition = this.camera.position.clone();
        const startTime = performance.now();
        
        this.presentationMode = 'game';
        this.tutorialControlLockUntil = Math.max(
            this.tutorialControlLockUntil || 0,
            performance.now() + duration + Math.max(0, lockInputMs)
        );
        
        if (this.controls) {
            this.controls.enabled = false;
        }
        
        this.cameraFlight = {
            startPosition,
            targetPosition: position,
            targetLookAt: target,
            startTime,
            duration,
            resolve: () => {
                if (this.controls) {
                    this.controls.target.copy(target);
                    this.controls.enabled = performance.now() >= this.tutorialControlLockUntil;
                    this.controls.update();
                }
            }
        };
    }

    clearTutorialCameraMemo() {
        this.tutorialCameraMemo = null;
    }

    // Fly back to the camera state saved before the first tutorial fly (once), then forget it.
    restoreTutorialCamera(duration = 850) {
        const memo = this.tutorialCameraMemo;
        this.tutorialCameraMemo = null;
        if (this.tutorialFocusTimer) { clearTimeout(this.tutorialFocusTimer); this.tutorialFocusTimer = null; }
        if (this.tutorialFocusRetryTimer) { clearTimeout(this.tutorialFocusRetryTimer); this.tutorialFocusRetryTimer = null; }
        if (!memo || !this.camera || !this.controls) return;
        const target = memo.target.clone();
        this.presentationMode = 'game';
        this.tutorialControlLockUntil = Math.max(this.tutorialControlLockUntil || 0, performance.now() + duration);
        this.controls.enabled = false;
        this.cameraFlight = {
            startPosition: this.camera.position.clone(),
            targetPosition: memo.position.clone(),
            targetLookAt: target,
            startTime: performance.now(),
            duration,
            resolve: () => {
                if (this.controls) {
                    this.controls.target.copy(target);
                    this.controls.enabled = performance.now() >= this.tutorialControlLockUntil;
                    this.controls.update();
                }
            }
        };
    }

    focusTutorialStep(step) {
        if (!step || !this.camera || !this.controls || !this.game) return;
        if (this.tutorialFocusTimer) {
            clearTimeout(this.tutorialFocusTimer);
            this.tutorialFocusTimer = null;
        }
        if (this.tutorialFocusRetryTimer) {
            clearTimeout(this.tutorialFocusRetryTimer);
            this.tutorialFocusRetryTimer = null;
        }
        if (step.type === 'look') {
            this.tutorialLookBaseline = this.getCameraOrbitAngles();
            this.tutorialLookLastAngles = null;
            this.tutorialLookAccumulated = 0;
            if (typeof window !== 'undefined') window.updateTutorialLookProgress?.(0);
            this.hideTutorialWarning();
            return;
        }
        this.tutorialLookBaseline = null;
        this.tutorialLookLastAngles = null;
        this.tutorialLookAccumulated = 0;

        const cellId = step.focusCellId ?? step.targetCellId;
        if (cellId === null || cellId === undefined) return;
        
        this.flyToTutorialFocus(cellId, 850, Number(step.lockInputMs || 0));
        if (step.secondaryFocusCellId !== null && step.secondaryFocusCellId !== undefined) {
            const expectedStep = this.game.currentTutorialStepIndex;
            const secondaryStep = {
                ...step,
                highlightTarget: step.secondaryHighlightTarget || step.highlightTarget
            };
            const switchToSecondaryFocus = () => {
                if (!this.game?.tutorialActive || this.game.currentTutorialStepIndex !== expectedStep) return;
                this.showTutorialPointer(step.secondaryFocusCellId, secondaryStep);
                this.flyToTutorialFocus(step.secondaryFocusCellId, 850, Number(step.lockInputMs || 0));
            };
            this.tutorialFocusTimer = setTimeout(() => {
                this.tutorialFocusTimer = null;
                switchToSecondaryFocus();
                this.tutorialFocusRetryTimer = setTimeout(() => {
                    this.tutorialFocusRetryTimer = null;
                    switchToSecondaryFocus();
                }, 700);
            }, 1000);
        }

        if (step.warning) this.showTutorialWarning(step.warningText || window.t?.('tutorial.warningChaser') || '⚠ 追踪者：你动一步它动一步');
        else this.hideTutorialWarning();
    }

    showTutorialWarning(text) {
        const firstAi = this.game?.ais?.[0];
        const host = firstAi ? this.aiMeshes?.[firstAi.id] : null;
        if (!host) return;
        if (!this.tutorialWarningSprite) this.tutorialWarningSprite = this.createTutorialWarningSprite();
        if (this.tutorialWarningSprite.parent !== host) host.add(this.tutorialWarningSprite);
        this.tutorialWarningSprite.position.set(0, 1.85, 0);
        this.drawTutorialWarningSprite(this.tutorialWarningSprite, text);
    }

    hideTutorialWarning() {
        if (this.tutorialWarningSprite?.parent) this.tutorialWarningSprite.parent.remove(this.tutorialWarningSprite);
    }

    createTutorialWarningSprite() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 128;
        const texture = new THREE.CanvasTexture(canvas);
        const material = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            depthWrite: false
        });
        const sprite = new THREE.Sprite(material);
        sprite.scale.set(2.25, 0.58, 1);
        sprite.renderOrder = 22;
        sprite.userData.warningCanvas = canvas;
        sprite.userData.warningTexture = texture;
        return sprite;
    }

    drawTutorialWarningSprite(sprite, text) {
        const canvas = sprite.userData.warningCanvas;
        const texture = sprite.userData.warningTexture;
        const ctx = canvas?.getContext?.('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(20, 4, 12, 0.86)';
        ctx.strokeStyle = 'rgba(255, 0, 85, 0.92)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(10, 16, 492, 82, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd866';
        ctx.font = '700 28px Noto Sans SC, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 256, 58);
        texture.needsUpdate = true;
    }

    getCameraOrbitAngles() {
        if (!this.camera || !this.controls) return null;
        const offset = this.camera.position.clone().sub(this.controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        return { theta: spherical.theta, phi: spherical.phi };
    }

    updateTutorialLookGate() {
        if (!this.game?.tutorialActive) return;
        const step = this.game.activeTutorialSteps?.[this.game.currentTutorialStepIndex];
        if (step?.type !== 'look') return;
        if (!this.isOrbitActive || this.cameraFlight) {
            this.tutorialLookLastAngles = null;
            return;
        }
        const current = this.getCameraOrbitAngles();
        if (!current) return;
        if (!this.tutorialLookLastAngles) {
            this.tutorialLookLastAngles = current;
            return;
        }
        let deltaTheta = Math.abs(current.theta - this.tutorialLookLastAngles.theta) % (Math.PI * 2);
        if (deltaTheta > Math.PI) deltaTheta = Math.PI * 2 - deltaTheta;
        const deltaPhi = Math.abs(current.phi - this.tutorialLookLastAngles.phi);
        this.tutorialLookLastAngles = current;

        // Accumulate rotated angle (radians) rather than held time: a normal drag
        // sweeps well past the threshold in under a second.
        const angleDelta = deltaTheta + deltaPhi;
        if (angleDelta < 0.0005) return;

        const threshold = Number(step.angleThreshold || 1.2);
        this.tutorialLookAccumulated = (this.tutorialLookAccumulated || 0) + angleDelta;
        if (typeof window !== 'undefined') {
            window.updateTutorialLookProgress?.(this.tutorialLookAccumulated / threshold);
        }
        if (this.tutorialLookAccumulated >= threshold) {
            this.tutorialLookLastAngles = null;
            this.tutorialLookAccumulated = 0;
            if (typeof window !== 'undefined' && window.advanceTutorialStep) {
                window.advanceTutorialStep();
            }
        }
    }

    updateTutorialZoomGate() {
        if (!this.game?.tutorialActive || !this.controls) return;
        const step = this.game.activeTutorialSteps?.[this.game.currentTutorialStepIndex];
        if (step?.type !== 'zoom') {
            this.tutorialZoomBaseline = null;
            this.tutorialZoomLastDistance = null;
            this.tutorialZoomDistanceAccumulated = 0;
            this.tutorialZoomCompleted = false;
            this.tutorialZoomWheelOut = false;
            return;
        }
        if (this.tutorialZoomCompleted) return;
        if (this.cameraFlight) {
            this.tutorialZoomBaseline = null;
            this.tutorialZoomLastDistance = null;
            this.tutorialZoomDistanceAccumulated = 0;
            return;
        }
        const currentDistance = this.camera.position.distanceTo(this.controls.target);
        if (this.tutorialZoomBaseline === null || this.tutorialZoomBaseline === undefined) {
            this.tutorialZoomBaseline = currentDistance;
            this.tutorialZoomLastDistance = currentDistance;
            this.tutorialZoomDistanceAccumulated = 0;
            this.tutorialZoomWheelOut = false;
            return;
        }
        // Only count outward movement: the step asks the player to zoom out.
        const zoomOutDelta = currentDistance - (this.tutorialZoomLastDistance ?? currentDistance);
        if (zoomOutDelta > 0.006) {
            this.tutorialZoomDistanceAccumulated = (this.tutorialZoomDistanceAccumulated || 0) + zoomOutDelta;
        }
        this.tutorialZoomLastDistance = currentDistance;

        const distanceTarget = Number(step.distanceThreshold || 1.5);
        const maxDistance = Number(this.controls.maxDistance);
        // tutorialZoomWheelOut is a latch set by the wheel handler and cleared when
        // the step changes/completes: it means the player actually scrolled out.
        const reachedMaxDistance = this.tutorialZoomWheelOut === true
            && Number.isFinite(maxDistance)
            && maxDistance - currentDistance <= 0.3;
        const progress = reachedMaxDistance
            ? 1
            : Math.min(1, (this.tutorialZoomDistanceAccumulated || 0) / distanceTarget);

        if (typeof window !== 'undefined' && window.updateTutorialLookProgress) {
            window.updateTutorialLookProgress(Math.min(1, progress));
        }
        if (progress >= 1.0) {
            this.tutorialZoomCompleted = true;
            this.tutorialZoomBaseline = null;
            this.tutorialZoomLastDistance = null;
            this.tutorialZoomDistanceAccumulated = 0;
            this.tutorialZoomWheelOut = false;
            if (typeof window !== 'undefined' && window.advanceTutorialStep) {
                window.advanceTutorialStep();
            }
        }
    }

    hideTutorialPointer() {
        this.activeTutorialCellId = null;
        this.tutorialLookBaseline = null;
        this.tutorialLookLastAngles = null;
        this.tutorialLookAccumulated = 0;
        this.tutorialZoomBaseline = null;
        this.tutorialZoomLastDistance = null;
        this.hideTutorialWarning();
        this.hideTutorialObjectHighlight();
        if (this.tutorialFocusTimer) {
            clearTimeout(this.tutorialFocusTimer);
            this.tutorialFocusTimer = null;
        }
        if (this.tutorialFocusRetryTimer) {
            clearTimeout(this.tutorialFocusRetryTimer);
            this.tutorialFocusRetryTimer = null;
        }
        if (this.tutorialPointerCone) {
            this.scene.remove(this.tutorialPointerCone);
            this.disposeObject(this.tutorialPointerCone);
            this.tutorialPointerCone = null;
        }
        if (this.tutorialCellHighlightRing) {
            this.scene.remove(this.tutorialCellHighlightRing);
            this.disposeObject(this.tutorialCellHighlightRing);
            this.tutorialCellHighlightRing = null;
        }
        if (this.tutorialArrowMesh) {
            this.scene.remove(this.tutorialArrowMesh);
            this.disposeObject(this.tutorialArrowMesh);
            this.tutorialArrowMesh = null;
        }
        if (this.tutorialGreenTileMesh) {
            this.scene.remove(this.tutorialGreenTileMesh);
            this.disposeObject(this.tutorialGreenTileMesh);
            this.tutorialGreenTileMesh = null;
        }
    }

    drawSpeechBubble(sprite, text, tone = 'info') {
        if (!sprite || (sprite.userData.speechText === text && sprite.userData.speechTone === tone)) return;
        const canvas = sprite.userData.speechCanvas;
        const texture = sprite.userData.speechTexture;
        const ctx = canvas?.getContext?.('2d');
        if (!ctx) return;
        const accent = tone === 'danger' ? '#ff4d7d' : (tone === 'warn' ? '#ffdd66' : '#8bdcff');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(4, 9, 16, 0.78)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        this.roundRect(ctx, 22, 18, 468, 104, 28);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(78, 118);
        ctx.lineTo(112, 118);
        ctx.lineTo(72, 146);
        ctx.closePath();
        ctx.fillStyle = 'rgba(4, 9, 16, 0.78)';
        ctx.fill();
        ctx.stroke();

        ctx.font = '700 30px "Noto Sans SC", Inter, system-ui, sans-serif';
        ctx.fillStyle = '#e8fbff';
        ctx.textBaseline = 'top';
        const lines = this.wrapCanvasText(ctx, text, 420, 2);
        lines.forEach((line, index) => {
            ctx.fillText(line, 48, 40 + index * 38);
        });
        texture.needsUpdate = true;
        sprite.userData.speechText = text;
        sprite.userData.speechTone = tone;
    }

    wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
        const source = String(text || '').replace(/\s+/g, ' ').trim();
        if (!source) return [''];
        const chars = [...source];
        const lines = [];
        let line = '';
        chars.forEach(char => {
            const next = `${line}${char}`;
            if (ctx.measureText(next).width > maxWidth && line) {
                lines.push(line);
                line = char;
            } else {
                line = next;
            }
        });
        if (line) lines.push(line);
        if (lines.length > maxLines) {
            const clipped = lines.slice(0, maxLines);
            clipped[maxLines - 1] = `${clipped[maxLines - 1].slice(0, 15)}...`;
            return clipped;
        }
        return lines;
    }

    spawnCellPulse(cellId, color = '#00f0ff', intensity = 1) {
        if (cellId === null || cellId === undefined || !this.scene || !this.game) return;

        const cell = this.game.cells[cellId];
        if (!cell) return;

        const normal = new THREE.Vector3(cell.normal.x, cell.normal.y, cell.normal.z);
        const pos = this.getCellWorldPosition(cellId, 'pulse').clone().addScaledVector(normal, 0.035);
        const ringGeo = new THREE.RingGeometry(0.34, 0.43, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(color),
            transparent: true,
            opacity: 0.45 * intensity,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.copy(pos);
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        this.scene.add(ring);

        const start = performance.now();
        const duration = 420;
        const animatePulse = () => {
            const time = performance.now();
            const progress = Math.min(1, (time - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            const scale = 1 + eased * (0.9 + intensity * 0.35);
            ring.scale.setScalar(scale);
            ring.material.opacity = Math.max(0, (0.45 * intensity) * (1 - eased));

            if (progress < 1) {
                requestAnimationFrame(animatePulse);
            } else {
                this.scene.remove(ring);
                ring.geometry.dispose();
                ring.material.dispose();
            }
        };

        requestAnimationFrame(animatePulse);
    }

    // 棋子沿真实魔方面外侧移动，避免 4x4 时被旧球面半径拉进方块内部。
    interpolateMeshPosition(mesh, targetCellId) {
        if (!mesh) {
            this.drawFallbackScene();
            return;
        }

        const startPos = mesh.position.clone();
        const endPos = this.getCellWorldPosition(targetCellId, 'token');
        
        const cell = this.game.cells[targetCellId];
        const startQuat = mesh.quaternion.clone();
        const endQuat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            this.getCellNormalVector(cell)
        );
        
        let progress = 0;
        const duration = 200; // 动画时长 200ms
        const startTime = performance.now();
        const animationToken = Symbol('moveAnimation');
        mesh.userData.moveAnimationToken = animationToken;
        
        const animatePos = () => {
            if (mesh.userData.moveAnimationToken !== animationToken) return;
            const time = performance.now();
            progress = (time - startTime) / duration;
            if (progress > 1) progress = 1;
            
            const eased = 1 - Math.pow(1 - progress, 3);
            const currentPos = new THREE.Vector3().lerpVectors(startPos, endPos, eased);
            mesh.position.copy(currentPos);
            
            mesh.quaternion.copy(startQuat).slerp(endQuat, eased);
            
            if (progress < 1) {
                requestAnimationFrame(animatePos);
            } else {
                mesh.position.copy(endPos);
                if (mesh.userData.moveAnimationToken === animationToken) {
                    delete mesh.userData.moveAnimationToken;
                }
            }
        };
        
        requestAnimationFrame(animatePos);
    }

    // ==========================================
    // 💡 三维魔方扭动物理动画 (Dynamic Layer Twisting)
    // ==========================================
    playRotateAnimation(axis, layerIdx, direction, callback) {
        if (this.renderMode === 'fallback' || !this.scene) {
            this.isAnimating = true;
            setTimeout(() => {
                if (callback) callback();
                this.isAnimating = false;
                this.drawFallbackScene();
            }, 120);
            return;
        }

        if (this.isAnimating) return;
        this.isAnimating = true;
        
        const N = this.game.N;
        const perm = this.game.rotationPermutations[axis][layerIdx][direction];
        
        // 创建临时旋转组
        const pivotGroup = new THREE.Group();
        this.scene.add(pivotGroup);
        
        // 定位属于该旋转层的所有 3D 物体
        const rotatingMeshes = [];
        
        this.cublets.forEach(cublet => {
            // 注意：当魔方旋转后，子块的位置发生了物理改变，我们需要根据其当前 3D position 来确定层
            const currentLayer = this.getLayerVal(cublet.position, axis);
            if (currentLayer === layerIdx) {
                rotatingMeshes.push(cublet);
            }
        });
        
        // B. 判定实体（玩家、AI、钥匙、逃生门）是否在旋转层内
        // 实体的位置由它们所站在的 cell 的 index 确定。我们直接查阅 perm 置换表，
        // 凡是在置换表中 index 发生变化的实体，都属于该旋转层！
        const checkEntityInLayer = (cellId) => {
            return perm[cellId] !== cellId;
        };
        
        if (checkEntityInLayer(this.game.playerPos)) rotatingMeshes.push(this.playerMesh);
        
        this.game.ais.forEach(ai => {
            if (checkEntityInLayer(ai.pos)) {
                rotatingMeshes.push(this.aiMeshes[ai.id]);
            }
        });
        
        if (!this.game.hasKey && this.game.keyPos !== null && checkEntityInLayer(this.game.keyPos)) {
            rotatingMeshes.push(this.keyMesh);
        }
        
        if (this.exitMesh && checkEntityInLayer(this.game.exitPos)) {
            rotatingMeshes.push(this.exitMesh);
        }

        this.bridgePortalMeshes.forEach(mesh => {
            if (mesh && checkEntityInLayer(mesh.userData.cellId)) {
                rotatingMeshes.push(mesh);
            }
        });
        this.patchMeshes.forEach(mesh => {
            if (mesh && checkEntityInLayer(mesh.userData.cellId)) {
                rotatingMeshes.push(mesh);
            }
        });
        this.voidMarkerMeshes.forEach(mesh => {
            if (mesh && checkEntityInLayer(mesh.userData.cellId)) {
                rotatingMeshes.push(mesh);
            }
        });
        if (this.beaconMesh && checkEntityInLayer(this.game.beaconCell)) {
            rotatingMeshes.push(this.beaconMesh);
        }
        
        // C. 将所有选中的 Mesh 挂载到临时旋转组上
        rotatingMeshes.forEach(mesh => {
            if (mesh) {
                pivotGroup.attach(mesh);
            }
        });
        
        // D. 扭动插值动画
        let progress = 0;
        const duration = 500; // 500ms 旋转动画
        const startTime = performance.now();
        
        // 确定旋转轴向量与弧度
        const rotAxisVec = new THREE.Vector3();
        rotAxisVec[axis.toLowerCase()] = 1;
        
        // 顺时针/逆时针对应的弧度
        const totalAngle = (direction === 'CW') ? -Math.PI / 2 : Math.PI / 2;
        
        const animateRotation = () => {
            const time = performance.now();
            progress = (time - startTime) / duration;
            if (progress > 1) progress = 1;
            
            // Easing: Cubic Out
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            
            // 设置当前旋转量
            const currentAngle = totalAngle * easeProgress;
            
            if (axis === 'X') pivotGroup.rotation.x = currentAngle;
            if (axis === 'Y') pivotGroup.rotation.y = currentAngle;
            if (axis === 'Z') pivotGroup.rotation.z = currentAngle;
            
            if (progress < 1) {
                requestAnimationFrame(animateRotation);
            } else {
                // E. 旋转结束，将所有 Mesh 重新挂载回 Scene 节点下
                const tempArray = [...pivotGroup.children];
                tempArray.forEach(mesh => {
                    this.scene.attach(mesh);
                });
                
                // 销毁临时组
                this.scene.remove(pivotGroup);
                this.spawnRotationLockPulse(rotatingMeshes);
                this.bridgePortalMeshes.forEach(mesh => {
                    if (mesh?.userData && Number.isInteger(mesh.userData.cellId)) {
                        mesh.userData.cellId = perm[mesh.userData.cellId];
                    }
                });
                [...this.patchMeshes, ...this.voidMarkerMeshes, this.beaconMesh].forEach(mesh => {
                    if (mesh?.userData && Number.isInteger(mesh.userData.cellId)) {
                        mesh.userData.cellId = perm[mesh.userData.cellId];
                    }
                });
                
                this.isAnimating = false;
                
                // 回调 game.js 触发核心数组置换更新
                if (callback) callback();
            }
        };
        
        requestAnimationFrame(animateRotation);
    }

    spawnRotationLockPulse(meshes) {
        const uniqueCells = new Set();
        meshes.forEach(mesh => {
            if (!mesh || !mesh.userData) return;
            if (Number.isInteger(mesh.userData.gridX)) return;
            const pos = mesh.position;
            let bestCell = null;
            let bestDistance = Infinity;
            this.game.cells.forEach(cell => {
                const cellPos = this.getCellWorldPosition(cell.id, 'token');
                const dist = cellPos.distanceTo(pos);
                if (dist < bestDistance) {
                    bestDistance = dist;
                    bestCell = cell.id;
                }
            });
            if (bestCell !== null && bestDistance < 0.7) {
                uniqueCells.add(bestCell);
            }
        });

        uniqueCells.forEach(cellId => this.spawnCellPulse(cellId, '#00f0ff', 0.55));
    }

    // 窗口尺寸自适应
    onWindowResize() {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        if (!this.container || !this.camera || !this.renderer) return;

        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(width, height);
        this.resizeBloom();
    }

    // Neon glow: the scene is still drawn to screen untouched (keeps MSAA and colour);
    // a second copy feeds UnrealBloomPass and only its glow is added on top.
    // Put a mesh/line on the glow layer (it stays on layer 0 for the normal render).
    markBloom(object) {
        if (object && (object.isMesh || object.isLine)) object.layers.enable(BLOOM_SETTINGS.layer);
        return object;
    }

    // Mark every mesh/line under a prop. Sprites and flat sign planes (badge-like icons) are skipped.
    markBloomTree(root) {
        if (!root) return root;
        root.traverse(child => {
            if (child.isLight) child.layers.enable(BLOOM_SETTINGS.layer);
            if (child.isSprite || child.geometry?.type === 'PlaneGeometry') return;
            this.markBloom(child);
        });
        return root;
    }

    // Lights must be visible to the glow camera too, or lit faces lose their texture in the glow pass.
    markBloomLight(light) {
        if (light) light.layers.enable(BLOOM_SETTINGS.layer);
        return light;
    }

    // Cublet faces swap to cached unlit materials during the glow pass: pure black everywhere except the
    // saturated neon tile border, with polygonOffset so edge LineSegments never z-fight while back-faces stay occluded.
    getBloomCubeBlackMaterial() {
        if (!this.bloomCubeBlackMaterial) {
            this.bloomCubeBlackMaterial = new THREE.MeshBasicMaterial({
                color: 0x000000,
                polygonOffset: true,
                polygonOffsetFactor: 1,
                polygonOffsetUnits: 1
            });
        }
        return this.bloomCubeBlackMaterial;
    }

    getBloomFaceTexture(colorHex) {
        const key = String(colorHex);
        if (this.bloomFaceTextureCache[key]) return this.bloomFaceTextureCache[key];

        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.scale(4, 4);

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 128, 128);

        const rgba = this.hexToRgb(colorHex);
        ctx.strokeStyle = `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;
        ctx.lineWidth = 5;
        ctx.strokeRect(8, 8, 112, 112);

        const texture = new THREE.CanvasTexture(canvas);
        texture.anisotropy = this.getMaxAnisotropy();
        this.bloomFaceTextureCache[key] = texture;
        return texture;
    }

    getBloomFaceMaterial(colorHex) {
        const key = String(colorHex);
        if (this.bloomFaceMaterialCache[key]) return this.bloomFaceMaterialCache[key];

        const material = new THREE.MeshBasicMaterial({
            map: this.getBloomFaceTexture(colorHex),
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        });
        this.bloomFaceMaterialCache[key] = material;
        return material;
    }

    swapBloomCublets(on) {
        const cublets = this.cublets;
        if (!cublets?.length) return;
        for (let i = 0; i < cublets.length; i++) {
            const cublet = cublets[i];
            const next = on ? cublet.userData?.bloomMaterials : cublet.userData?.normalMaterials;
            if (next) cublet.material = next;
        }
    }

    // Character bodies are off the glow layer, so they would not block glow from tiles behind them.
    // During the glow pass they are drawn in flat black instead (official selective-bloom approach).
    collectBloomOccluders() {
        const layer = BLOOM_SETTINGS.layer;
        const list = [];
        [this.playerMesh, ...Object.values(this.aiMeshes || {})].forEach(root => {
            root?.traverse(child => {
                if (!child.isMesh || child.isSprite) return;
                if ((child.layers.mask & (1 << layer)) !== 0) return;
                list.push(child);
            });
        });
        this.bloomOccluders = list;
    }

    swapBloomOccluders(on) {
        const list = this.bloomOccluders;
        if (!list?.length) return;
        const layer = BLOOM_SETTINGS.layer;
        if (!this.bloomBlackMaterial) this.bloomBlackMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
        for (let i = 0; i < list.length; i++) {
            const mesh = list[i];
            if (on) {
                mesh.userData.bloomSavedMaterial = mesh.material;
                mesh.material = this.bloomBlackMaterial;
                mesh.layers.enable(layer);
            } else if (mesh.userData.bloomSavedMaterial) {
                mesh.material = mesh.userData.bloomSavedMaterial;
                mesh.userData.bloomSavedMaterial = null;
                mesh.layers.disable(layer);
            }
        }
    }

    setupBloom() {
        if (this.bloom || !this.renderer || !THREE.UnrealBloomPass || !THREE.WebGLRenderTarget) return;
        try {
            const size = this.getBloomSize();
            const target = new THREE.WebGLRenderTarget(size.x, size.y, {
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                format: THREE.RGBAFormat
            });
            const pass = new THREE.UnrealBloomPass(size.clone(), BLOOM_SETTINGS.strength, BLOOM_SETTINGS.radius, BLOOM_SETTINGS.threshold);
            pass.compositeMaterial.uniforms.bloomFactors.value = BLOOM_SETTINGS.mipFactors.slice();
            const overlayScene = new THREE.Scene();
            const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
            // Direct shader copy avoids renderer.outputEncoding (LinearTosRGB) lifting tiny blur tails into grey haze.
            const overlayMaterial = new THREE.ShaderMaterial({
                uniforms: { tBloom: { value: pass.renderTargetsHorizontal[0].texture } },
                vertexShader: `
                    varying vec2 vUv;
                    void main() {
                        vUv = uv;
                        gl_Position = vec4(position.xy, 0.0, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform sampler2D tBloom;
                    varying vec2 vUv;
                    void main() {
                        gl_FragColor = vec4(texture2D(tBloom, vUv).rgb, 1.0);
                    }
                `,
                // Add glow to colour only; keep the canvas alpha so the page background still shows.
                blending: THREE.CustomBlending,
                blendEquation: THREE.AddEquation,
                blendSrc: THREE.OneFactor,
                blendDst: THREE.OneFactor,
                blendEquationAlpha: THREE.AddEquation,
                blendSrcAlpha: THREE.ZeroFactor,
                blendDstAlpha: THREE.OneFactor,
                transparent: true,
                depthTest: false,
                depthWrite: false,
                toneMapped: false
            });
            overlayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overlayMaterial));
            this.bloom = { target, pass, overlayScene, overlayCamera, clearColor: new THREE.Color() };
        } catch (error) {
            console.warn('Bloom disabled:', error);
            this.bloom = null;
            this.bloomFailed = true;
        }
    }

    getBloomSize() {
        const buffer = this.renderer.getDrawingBufferSize(new THREE.Vector2());
        const scale = BLOOM_SETTINGS.resolutionScale;
        return new THREE.Vector2(Math.max(1, Math.floor(buffer.x * scale)), Math.max(1, Math.floor(buffer.y * scale)));
    }

    resizeBloom() {
        if (!this.bloom) return;
        const size = this.getBloomSize();
        this.bloom.target.setSize(size.x, size.y);
        this.bloom.pass.setSize(size.x, size.y);
    }

    isBloomActive() {
        return BLOOM_SETTINGS.enabled && !this.lowPowerMode && !this.bloomFailed;
    }

    renderBloomOverlay() {
        if (!this.bloom) this.setupBloom();
        if (!this.bloom) return;
        const renderer = this.renderer;
        const { target, pass, overlayScene, overlayCamera, clearColor } = this.bloom;
        const background = this.scene.background;
        const fog = this.scene.fog;
        renderer.getClearColor(clearColor);
        const clearAlpha = renderer.getClearAlpha();
        try {
            this.swapBloomCublets(true);
            this.swapBloomOccluders(true);
            this.camera.layers.set(BLOOM_SETTINGS.layer);
            this.scene.background = null;
            this.scene.fog = null;
            renderer.setClearColor(0x000000, 0);
            renderer.setRenderTarget(target);
            renderer.clear();
            renderer.render(this.scene, this.camera);
        } finally {
            this.swapBloomOccluders(false);
            this.swapBloomCublets(false);
            this.camera.layers.set(0);
            this.scene.background = background;
            this.scene.fog = fog;
            renderer.setClearColor(clearColor, clearAlpha);
            renderer.setRenderTarget(null);
        }
        pass.render(renderer, null, target, 0, false);
        renderer.setRenderTarget(null);
        const autoClear = renderer.autoClear;
        renderer.autoClear = false;
        renderer.render(overlayScene, overlayCamera);
        renderer.autoClear = autoClear;
    }

    // 渲染主循环
    animate() {
        if (document.hidden) {
            this.animationFrameId = null;
            return;
        }
        this.animationFrameId = requestAnimationFrame(this.boundAnimate);
        const frameNow = performance.now();
        const frameInterval = this.lowPowerMode ? this.lowPowerFrameIntervalMs : this.visibleFrameIntervalMs;
        if (this.lastRenderFrameAt && frameNow - this.lastRenderFrameAt < frameInterval) {
            return;
        }
        this.lastRenderFrameAt = frameNow;

        if (this.presentationMode !== 'game') {
            this.applyPresentationCamera();
        } else {
            this.updateCameraFlight();
            if (this.controls && !this.cameraFlight) {
                if (!this.controls.enabled && this.tutorialControlLockUntil && performance.now() >= this.tutorialControlLockUntil) {
                    this.controls.enabled = true;
                    this.tutorialControlLockUntil = 0;
                }
                this.gameLookAt.lerp(this.gameLookAtTarget, 0.075);
                this.controls.target.copy(this.gameLookAt);
            }
        }

        const pauseDecorativeMotion = this.lowPowerMode;

        if (!pauseDecorativeMotion && this.artGroup) {
            this.artGroup.children.forEach(child => {
                if (!child.userData?.isDataRain) return;
                child.rotation.y += 0.0008;
                const attr = child.geometry?.attributes?.position;
                if (!attr) return;
                for (let i = 1; i < attr.array.length; i += 3) {
                    attr.array[i] -= 0.006;
                    if (attr.array[i] < -4.9) attr.array[i] = 4.9;
                }
                attr.needsUpdate = true;
            });
        }
        
        // 更新 OrbitControls 摄像机控制器
        if (this.controls && !this.cameraFlight) this.controls.update();
        this.updateTutorialLookGate();
        this.updateTutorialZoomGate();
        if (this.game?.updateRealtime) {
            this.game.updateRealtime(performance.now());
            this.updateRealtimeTimerVisuals();
        }
        
        // 自转动画，增加精致感
        // A. 悬浮钥匙自转
        if (!pauseDecorativeMotion && this.keyMesh) {
            if (this.keyMesh.userData.spinTarget) {
                this.keyMesh.userData.spinTarget.rotation.z += 0.018;
            }
            this.keyMesh.position.y += Math.sin(Date.now() * 0.003) * 0.002;
        }
        
        // B. 出口环的自转
        if (this.exitMesh) {
            // 逃生门是路标，图标保持稳定；发光状态由 updateDoorState 处理。
        }

        if (!pauseDecorativeMotion) this.bridgePortalMeshes.forEach((portal, index) => {
            const spin = portal.userData?.spinTarget;
            const inner = portal.userData?.innerSpinTarget;
            const shimmer = portal.userData?.shimmerTarget;
            const aperture = portal.userData?.apertureTarget;
            const flame = portal.userData?.flameTarget;
            const arc = portal.userData?.arcTarget;
            if (spin) spin.rotation.z += index % 2 === 0 ? 0.012 : -0.012;
            if (inner) inner.rotation.z -= index % 2 === 0 ? 0.018 : -0.018;
            if (shimmer) {
                const shimmerPulse = 1 + Math.sin(Date.now() * 0.004 + index) * 0.08;
                shimmer.scale.set(0.6 * shimmerPulse, 1.5 * shimmerPulse, 1);
            }
            if (aperture) {
                const breathe = 1 + Math.sin(Date.now() * 0.003 + index * 0.7) * 0.035;
                aperture.scale.set(0.56 * breathe, 1.52 * breathe, 1);
            }
            if (flame) {
                flame.rotation.z += index % 2 === 0 ? 0.006 : -0.006;
                flame.children.forEach((lick, lickIndex) => {
                    const lickPulse = 1 + Math.sin(Date.now() * 0.006 + lickIndex) * 0.16;
                    lick.scale.y = lickPulse;
                });
            }
            if (arc) arc.rotation.z -= index % 2 === 0 ? 0.01 : -0.01;
        });

        if (!pauseDecorativeMotion && this.beaconMesh?.userData?.spinTarget) {
            this.beaconMesh.userData.spinTarget.rotation.z += 0.028;
            const bob = Math.sin(Date.now() * 0.005) * 0.01;
            this.beaconMesh.userData.spinTarget.position.y = 0.53 + bob;
        }
        
        // C. 棋子轻微呼吸，保留站位方向，不做整组乱转
        if (!pauseDecorativeMotion) {
            const pulse = 1 + Math.sin(Date.now() * 0.004) * 0.018;
            if (this.playerMesh) {
                this.playerMesh.scale.setScalar(pulse);
            }
            Object.values(this.aiMeshes).forEach((mesh, index) => {
                const aiPulse = 1 + Math.sin(Date.now() * 0.0035 + index) * 0.012;
                mesh.scale.setScalar(aiPulse);
            });
        }

        // D. 教程引导动画
        if (this.game && this.game.tutorialActive) {
            const step = this.game.activeTutorialSteps[this.game.currentTutorialStepIndex];
            
            // 1. 3D 指针 Cone 旋转与起伏
            if (this.tutorialPointerCone && this.activeTutorialCellId !== null) {
                const bob = Math.sin(Date.now() * 0.006) * 0.15;
                const basePos = this.getCellWorldPosition(this.activeTutorialCellId, 'token');
                const normal = this.getCellNormalVector(this.activeTutorialCellId);
                this.tutorialPointerCone.position.copy(basePos.clone().addScaledVector(normal, 0.9 + bob));
                this.tutorialPointerCone.rotateY(0.02);
            }

            // 2. 目标单元格呼吸高亮环
            if (this.tutorialCellHighlightRing) {
                const pulseSpeed = Date.now() * 0.012;
                const ringOpacity = 0.5 + 0.4 * Math.sin(pulseSpeed);
                const ringScale = 1.0 + 0.08 * Math.sin(pulseSpeed);
                this.tutorialCellHighlightRing.material.opacity = ringOpacity;
                this.tutorialCellHighlightRing.scale.setScalar(ringScale);
            }

            // 2.5 目标单元格呼吸方向箭头
            if (this.tutorialArrowMesh && this.activeTutorialCellId !== null) {
                const pulse = 1.0 + Math.sin(Date.now() * 0.009) * 0.08;
                this.tutorialArrowMesh.scale.set(pulse, pulse, 1);
            }

            if (this.tutorialObjectHalo?.userData?.tutorialObject) {
                const pulse = 1.0 + Math.sin(Date.now() * 0.011) * 0.1;
                const data = this.tutorialObjectHalo.userData.tutorialObject;
                if (data.halo) {
                    data.halo.scale.setScalar(pulse);
                    data.halo.material.opacity = 0.72 + Math.sin(Date.now() * 0.01) * 0.22;
                }
                if (data.arrow) {
                    data.arrow.scale.setScalar(0.95 + Math.sin(Date.now() * 0.013) * 0.08);
                }
            }

            // 3. Twist 旋转层高亮
            if (step && step.type === 'twist' && this.twistRingMeshes?.length) {
                const twistPulse = 0.5 + 0.45 * Math.sin(Date.now() * 0.012);
                this.twistRingMeshes.forEach(group => {
                    const data = group.userData.twistRing;
                    if (data) {
                        if (data.axis === step.axis && data.layer === step.layer) {
                            data.visible.material.opacity = twistPulse;
                        } else {
                            if (group !== this.hoveredTwistRing) {
                                data.visible.material.opacity = 0.05;
                            }
                        }
                    }
                });
            }
        }

        if (!pauseDecorativeMotion) this.updateCubeLaserEdges();
        this.updateBoardHoverFeedbackAnimation();
        if (!pauseDecorativeMotion) this.updateVineAnimation();
        
        // 执行 WebGL 渲染
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
            if (this.isBloomActive()) this.renderBloomOverlay();
        }
    }

    updateCubeLaserEdges() {
        if (!this.cublets || this.cublets.length === 0) return;

        this.laserFrame = (this.laserFrame + 1) % 2;
        if (this.laserFrame !== 0) return;

        const time = performance.now() * 0.001;
        const white = this.edgeWhite || new THREE.Color(0xffffff);

        this.cublets.forEach(cublet => {
            const line = cublet.children[0];
            if (!line || !line.material || line.userData?.isLayerHighlight) return;

            const baseColor = this.edgeColorScratch || new THREE.Color();
            baseColor.copy(line.userData?.baseColorObject || new THREE.Color(line.userData?.baseColor || 0x00f0ff));
            const baseOpacity = line.userData?.baseOpacity || 0.72;
            const phase = line.userData?.laserPhase || 0;
            const wave = (Math.sin(time * 3.6 + phase) + 1) / 2;
            const laser = Math.pow(wave, 2.8);

            if (line.material.uniforms?.diffuse) {
                line.material.uniforms.diffuse.value.copy(baseColor.lerp(white, 0.16 + laser * 0.5));
                line.material.uniforms.opacity.value = Math.min(1, baseOpacity * (0.78 + laser * 0.55));
                line.material.uniforms.dashOffset.value = -(time * 1.28 + phase * 0.14);
            } else {
                line.material.color.copy(baseColor.lerp(white, 0.16 + laser * 0.5));
                line.material.opacity = Math.min(1, baseOpacity * (0.78 + laser * 0.55));
            }
        });
    }

    // 获取子块当前坐标在指定轴向上的层数索引
    getLayerVal(pos, ax) {
        const N = this.game.N;
        const val = pos[ax.toLowerCase()];
        const H = (N - 1) / 2;
        // 将真实 3D 坐标映射回 [0, N-1] 的格数索引
        const idx = Math.round((val / 2) + H);
        return Math.min(N - 1, Math.max(0, idx));
    }

    // 旋转层高亮已禁用：长按十字箭头是唯一旋转引导，避免整层发光误导玩家。
    highlightLayer(axis, layerIdx) {
        this.clearLayerHighlight();
        // Only while the player is choosing a turn; the level start also picks a default layer.
        if (this.interactionMode === 'twist') this.showVineCutPreview(axis, layerIdx);
        return;
    }

    clearLayerHighlight() {
        if (this.renderMode === 'fallback') {
            this.drawFallbackScene();
            return;
        }

        this.clearVineCutPreview();
        this.cublets.forEach(cublet => {
            if (cublet.userData.layerOverlay) {
                cublet.userData.layerOverlay.visible = false;
            }

            const line = cublet.children[0];
            if (line && line.material) {
                line.userData.isLayerHighlight = false;
                if (line.material.uniforms?.diffuse) {
                    line.material.uniforms.diffuse.value.setHex(line.userData?.baseColor || 0x00f0ff);
                    line.material.uniforms.opacity.value = line.userData?.baseOpacity || 0.72;
                    line.material.uniforms.dashSize.value = line.userData?.baseDashSize || 0.42;
                    line.material.uniforms.gapSize.value = line.userData?.baseGapSize || 0.18;
                } else {
                    line.material.color.setHex(line.userData?.baseColor || 0x00f0ff);
                    line.material.opacity = line.userData?.baseOpacity || 0.72;
                    if ('dashSize' in line.material) {
                        line.material.dashSize = line.userData?.baseDashSize || 0.42;
                        line.material.gapSize = line.userData?.baseGapSize || 0.18;
                    }
                }
            }

            cublet.material.forEach(mat => {
                if (mat && mat.userData && mat.userData.readableFace) {
                    mat.color.setHex(mat.userData.baseColor);
                    if (mat.emissive) {
                        mat.emissiveIntensity = mat.userData.baseEmissiveIntensity || 0.34;
                    }
                    mat.opacity = mat.userData.baseOpacity;
                } else if (mat && mat.emissive && mat.emissive.getHex() !== 0) {
                    mat.emissiveIntensity = 0.15;
                }
            });
        });
    }
}

// 挂载到全局
window.RenderEngine = RenderEngine;
