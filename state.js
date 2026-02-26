// state.js
// 게임 내 여러 모듈이 참조하는 글로벌 상태값들을 중앙집중식으로 저장합니다.

export const State = {
    camera: null,
    scene: null,
    renderer: null,
    controls: null,

    // 맵 충돌 정보
    objects: [], // 충돌체(벽) 객체 배열
    collidableFloors: [], // 바닥/계단 충돌체 (Raycaster 용)

    // 플레이어 진행 상황
    items: [], // 수집 목표(기억의 조각) 배열
    triggers: [], // 스토리 존
    collectedItems: 0,
    totalItems: 4,
    isGameOver: false,

    // 조작 제어 값
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    isRunning: false,
    jumpPressed: false,
    isInvincible: false, // 디버그용 무적 플래그

    // 오디오
    isAudioInit: false,
    audioCtx: null,
    droneOsc1: null,
    droneOsc2: null,
    windNoise: null,
    whisperNoise: null,
    whisperGainNode: null,
    whisperLfo: null,

    // 스테이지 2 (추격전) 정보
    currentStage: 1,
    isTransitioning: false,
    monster: null,
    safeHouse: null,
    grassShader: null,

    // 스테이지 2 청크 기반 잔디 렌더링 시스템 변수
    grassChunks: new Map(), // 키: 'x,z' 좌표계열 문자열, 값: { mesh: InstancedMesh, built: boolean }
    currentChunkX: null,
    currentChunkZ: null,
    chunkSize: 80, // 한 청크의 크기 
    renderDist: 2, // 2면 현재 청크 + 주변 상하좌우대각선 2칸씩 (총 5x5 청크)
    globalGrassGeo: null,
    globalGrassMat: null,

    // 힌트 파티클 및 시스템 (깜빡임, 시간 등)
    flickeringLights: [],
    hintParticles: [],
    lastHintTime: 0,
    storyMessageTimer: 0
};
