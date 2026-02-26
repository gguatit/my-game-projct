// main.js
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { State } from './state.js';
import { UI, checkEndGame, setOnStageChange } from './ui.js';
import { initAudio, playFootstep, playChaseMusic, playDoorOpenSound } from './audio.js';
import { setupControls, checkCollision } from './controls.js';
import { createMap } from './stage1/map.js';
import { createStage2Map } from './stage2/map.js';
import { createMonster, updateMonster } from './stage2/monster.js';
import { initDebug } from './debug.js';

let prevTime = performance.now();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

let footstepTimer = 0;
let timeCount = 0;

let playerBaseY = 2.0;
let canJump = true;

init();
animate();

function init() {
    // 1. 씬 및 카메라 설정
    State.scene = new THREE.Scene();
    State.scene.background = new THREE.Color(0x050505);
    State.scene.fog = new THREE.FogExp2(0x050505, 0.05);

    State.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    State.camera.position.y = 2;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    State.scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xa3ffb4, 1.2, 16);
    State.camera.add(pointLight);
    State.scene.add(State.camera);

    // 2. 컨트롤러 설정
    State.controls = new PointerLockControls(State.camera, document.body);

    document.addEventListener('mousemove', (event) => {
        if (document.pointerLockElement === document.body) {
            if (Math.abs(event.movementX) > 100 || Math.abs(event.movementY) > 100) {
                event.stopImmediatePropagation();
            }
        }
    }, true);

    UI.startButton.addEventListener('click', () => {
        State.controls.lock();
        if (!State.isAudioInit) {
            initAudio();
            State.isAudioInit = true;
        }
    });

    State.controls.addEventListener('lock', () => {
        UI.startScreen.classList.add('hidden');
        UI.uiLayer.classList.remove('hidden');
    });

    State.controls.addEventListener('unlock', () => {
        if (!State.isGameOver) {
            // 게임 도중 ESC를 눌러 잠금이 해제됐을 때 기본 화면을 가림
            UI.startScreen.classList.add('hidden');
            // 대신 마우스를 클릭하면 다시 잠금(재개)되도록 이벤트 추가
            document.body.addEventListener('click', () => {
                if (!State.isGameOver && !State.controls.isLocked) {
                    State.controls.lock();
                }
            }, { once: true });
        }
    });

    State.scene.add(State.controls.getObject());

    // 3. 모듈별 초기화 함수 호출
    setupControls();
    createMap();
    initDebug(); // 개발자용 백도어(순간이동 명령) 활성화
    setOnStageChange(startStage2); // 스테이지 변경 구독

    // 4. 렌더러 설정
    State.renderer = new THREE.WebGLRenderer({ antialias: true });
    State.renderer.setPixelRatio(window.devicePixelRatio);
    State.renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(State.renderer.domElement);

    window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
    State.camera.aspect = window.innerWidth / window.innerHeight;
    State.camera.updateProjectionMatrix();
    State.renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();

    if (State.controls.isLocked === true && !State.isGameOver) {
        let delta = (time - prevTime) / 1000;
        if (delta > 0.1) delta = 0.1;
        timeCount += delta;

        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        // 중력 적용
        velocity.y -= 40.0 * delta;

        direction.z = Number(State.moveForward) - Number(State.moveBackward);
        direction.x = Number(State.moveRight) - Number(State.moveLeft);
        direction.normalize();

        // 플레이어 기본 이동속도 대폭 상향
        const speed = State.isRunning ? 70.0 : 40.0;

        if (State.moveForward || State.moveBackward) velocity.z -= direction.z * speed * delta;
        if (State.moveLeft || State.moveRight) velocity.x -= direction.x * speed * delta;

        // 점프 입력 처리
        if (State.jumpPressed && canJump) {
            velocity.y = 15.0; // 점프 상승력
            canJump = false;
        }

        // 플레이어 임시 높이 업데이트 (아직 바닥 충돌 처리 전)
        playerBaseY += velocity.y * delta;

        const oldPos = State.controls.getObject().position.clone();

        State.controls.moveForward(-velocity.z * delta);
        if (checkCollision(State.controls.getObject().position)) {
            State.controls.getObject().position.x = oldPos.x;
            State.controls.getObject().position.z = oldPos.z;
            velocity.z = 0;
        }

        const midPos = State.controls.getObject().position.clone();

        State.controls.moveRight(-velocity.x * delta);
        if (checkCollision(State.controls.getObject().position)) {
            State.controls.getObject().position.x = midPos.x;
            State.controls.getObject().position.z = midPos.z;
            velocity.x = 0;
        }

        // [동적 바닥 탐지] 현재 x,z 평면 위치에서 아래로 Raycast를 쏴서 가장 가까운 물리 바닥 높이 계산
        let targetFloorY = (State.currentStage === 1) ? -25.0 : 2.0; // 기본 최하단 나락
        if (State.collidableFloors && State.collidableFloors.length > 0) {
            const rayStart = State.controls.getObject().position.clone();
            rayStart.y = playerBaseY + 10.0; // 캐릭터 눈높이보다 훨씬 위에서 빔을 쏨 (계단 오르기 스냅용)
            const raycaster = new THREE.Raycaster(rayStart, new THREE.Vector3(0, -1, 0), 0, 100);
            const intersects = raycaster.intersectObjects(State.collidableFloors, false);
            if (intersects.length > 0) {
                targetFloorY = intersects[0].point.y + 2.0; // 충돌한 발판 지점 + 플레이어 키(2.0)
            }
        } else {
            // Stage 2 평원처럼 collidableFloors가 따로 없는 경우 평평한 2.0 높이 고정
            targetFloorY = 2.0;
        }

        // 중력으로 떨어지다가 실제 바닥(targetFloorY)에 닿았을 경우
        if (playerBaseY <= targetFloorY) {
            velocity.y = 0;
            playerBaseY = targetFloorY;
            canJump = true;
        }

        const isMoving = (Math.abs(velocity.x) > 0.1 || Math.abs(velocity.z) > 0.1) &&
            (State.moveForward || State.moveBackward || State.moveLeft || State.moveRight);

        // 점프 중(공중)이 아닐 때만 걷기(Head Bobbing) 애니메이션 적용
        if (isMoving && canJump) {
            const runMult = State.isRunning ? 1.6 : 1.0;
            footstepTimer += delta * runMult;
            State.camera.position.y = playerBaseY + Math.sin(timeCount * 12 * runMult) * 0.05 * runMult;

            if (footstepTimer > 0.5) {
                playFootstep();
                footstepTimer = 0;
            }
        } else if (canJump) {
            State.camera.position.y = playerBaseY + Math.sin(timeCount * 2) * 0.02;
            footstepTimer = 0.5;
        } else {
            // 공중일 때는 카메라 높이를 playerBaseY로 고정
            State.camera.position.y = playerBaseY;
        }

        const playerPos = State.controls.getObject().position;

        State.flickeringLights.forEach(fl => {
            fl.timer -= delta;
            if (fl.timer <= 0) {
                const isOff = Math.random() > 0.8;
                fl.light.intensity = isOff ? 0 : fl.baseIntensity;
                fl.mesh.material.color.setHex(isOff ? 0x222222 : 0xffffee);
                fl.timer = isOff ? Math.random() * 0.2 : Math.random() * 2.0;
            }
        });

        // 스테이지 2 전용 애니메이션 (바람에 풀 흔들림, 청크 로딩, 몬스터 추적)
        if (State.grassShader) {
            State.grassShader.uniforms.time.value = timeCount;
        }

        if (State.currentStage === 2) {
            updateGrassChunks(playerPos);
            updateMonster(delta, playerPos);

            // 오디오 압박감(속삭임) 동적 조절
            if (State.whisperGainNode && State.monster && State.monster.active && State.audioCtx) {
                const distToMonster = playerPos.distanceTo(State.monster.mesh.position);
                const threatTarget = Math.max(0, 1.0 - Math.min(distToMonster / 100.0, 1.0));

                // 몬스터가 근접할수록 속삭임 볼륨 폭증 (최대 4.0 ~ 5.0)
                State.whisperGainNode.gain.setTargetAtTime(threatTarget * 5.0, State.audioCtx.currentTime, 0.1);

                // 몬스터가 근접할수록 속삭이는 속도(떨림)가 매우 기괴하게 빨라지도록 스케일링
                if (State.whisperLfo) {
                    State.whisperLfo.frequency.setTargetAtTime(7.0 + threatTarget * 25.0, State.audioCtx.currentTime, 0.1);
                }
            }

            // 안식처 피신 성공
            if (State.safeHouse) {
                if (playerPos.distanceTo(State.safeHouse.doorPos) < 5.0) {
                    State.collectedItems = 4; // 게임 오버 우회
                    checkEndGame();
                }
            }
        }

        if (State.storyMessageTimer > 0) {
            State.storyMessageTimer -= delta;
        }

        for (let i = State.hintParticles.length - 1; i >= 0; i--) {
            const p = State.hintParticles[i];
            p.life -= delta;

            if (p.life <= 0) {
                State.scene.remove(p.mesh);
                State.hintParticles.splice(i, 1);
            } else {
                if (p.pathIndex < p.path.length) {
                    const currentTarget = p.path[p.pathIndex];
                    const tempTarget = currentTarget.clone();
                    tempTarget.y = p.mesh.position.y;

                    const dir = new THREE.Vector3().subVectors(tempTarget, p.mesh.position);
                    const dist = dir.length();
                    const moveDist = p.speed * delta;

                    // 이동 거리 내에 도달했다면 꼼수를 방지하기 위해 해당 격자 중앙(노드)으로 위치를 정렬시킴
                    if (dist <= moveDist) {
                        p.mesh.position.copy(tempTarget);
                        p.pathIndex++;
                    } else {
                        dir.normalize();
                        p.mesh.position.addScaledVector(dir, moveDist);
                    }
                } else {
                    const tempTarget = p.targetItemPos.clone();
                    tempTarget.y = p.mesh.position.y;
                    const dir = new THREE.Vector3().subVectors(tempTarget, p.mesh.position);
                    const dist = dir.length();
                    const moveDist = p.speed * delta;

                    if (dist <= moveDist) {
                        p.mesh.position.copy(tempTarget);
                    } else {
                        dir.normalize();
                        p.mesh.position.addScaledVector(dir, moveDist);
                    }
                }

                p.mesh.position.y = 1.5 + Math.sin(p.life * 15) * 0.1;

                if (p.mesh.position.distanceTo(p.targetItemPos) < 1.0) {
                    State.scene.remove(p.mesh);
                    State.hintParticles.splice(i, 1);
                }
            }
        }

        State.items.forEach(itemObj => {
            if (!itemObj.collected) {
                itemObj.mesh.rotation.y += delta;
                itemObj.mesh.rotation.x += delta * 0.5;
                // 각 아이템이 생성될 때의 고유 높이(baseY) 위탁받아 일정한 범위 안에서만 위아래로 둥둥 뜨게 수정
                itemObj.mesh.position.y = itemObj.baseY + Math.sin(timeCount * 3 + itemObj.mesh.position.x) * 0.2;

                const dist = playerPos.distanceTo(itemObj.mesh.position);
                if (dist < 2.0) {
                    itemObj.collected = true;
                    State.scene.remove(itemObj.mesh);
                    State.collectedItems++;
                    UI.itemCountSpan.innerText = State.collectedItems;

                    if (State.collectedItems === 1) {
                        UI.storyText.innerText = "분명 이곳에 더 많은 조각이 있을 것이다...";
                        UI.storyText.style.opacity = 1;
                        State.storyMessageTimer = 4.0;
                    } else if (State.collectedItems === 2) {
                        // 1층 기억 다 수집 -> 빈틈 메시지 및 계단 개방
                        UI.storyText.innerText = "기억에 빈틈이 생겼습니다... \n[육중한 무언가가 무너져내리는 소리가 들립니다]";
                        UI.storyText.style.opacity = 1;
                        State.storyMessageTimer = 6.0;

                        // 무전 힌트 메시지 컬러 변경 효과 (스토리 강조)
                        UI.storyText.style.color = "#ffdddd";

                        // 문 개방 오디오 재생
                        playDoorOpenSound();

                        // 지하 계단 잠금 문(가짜 바닥) 파괴
                        if (State.lockedStairDoor) {
                            State.scene.remove(State.lockedStairDoor);
                            // Raycast 충돌체 배열에서도 가짜 바닥을 제거하여, 비로소 플레이어가 구멍 아래로 떨어질 수 있게 함
                            const idx = State.collidableFloors.indexOf(State.lockedStairDoor);
                            if (idx > -1) State.collidableFloors.splice(idx, 1);
                            State.lockedStairDoor = null;
                        }
                    } else if (State.collectedItems === 3) {
                        UI.storyText.innerText = "지하의 서늘한 기운... 한 조각 남았다.";
                        UI.storyText.style.color = "#white";
                        UI.storyText.style.opacity = 1;
                        State.storyMessageTimer = 4.0;
                    }

                    checkEndGame();
                }
            }
        });

        let inTrigger = false;
        State.triggers.forEach(trigger => {
            const dx = trigger.x - playerPos.x;
            const dz = trigger.z - playerPos.z;
            const distSq = dx * dx + dz * dz;

            if (distSq < trigger.radius * trigger.radius) {
                if (!trigger.active) {
                    if (State.storyMessageTimer <= 0) {
                        UI.storyText.innerText = trigger.text;
                        UI.storyText.style.opacity = 1;
                    }
                    trigger.active = true;
                }
                inTrigger = true;
            } else {
                trigger.active = false;
            }
        });

        if (!inTrigger && State.storyMessageTimer <= 0 && UI.storyText.style.opacity === "1") {
            UI.storyText.style.opacity = 0;
        }
    }

    prevTime = time;
    State.renderer.render(State.scene, State.camera);
}

function startStage2() {
    // 1. 기존 리소스 (스테이지 1) 청소
    State.scene.children = State.scene.children.filter(child =>
        child === State.controls.getObject() || child === State.camera || child.type === 'AmbientLight'
    );

    // 잔디 청크 시스템 초기화
    if (State.grassChunks) {
        for (let chunk of State.grassChunks.values()) {
            State.scene.remove(chunk.mesh);
        }
        State.grassChunks.clear();
    }
    State.currentChunkX = null;
    State.currentChunkZ = null;

    // [테스트 수정] 배경색 및 안개색 밝기를 더 뚜렷하게 상향 (0x060c14 -> 0x152230)
    State.scene.background = new THREE.Color(0x152230);
    State.scene.fog = new THREE.FogExp2(0x152230, 0.012);

    State.objects = [];
    State.items = [];
    State.triggers = [];
    State.hintParticles = [];
    State.flickeringLights = [];

    // 시작 지점 및 물리 엔진 상태 초기화
    State.controls.getObject().position.set(0, 2, 0);
    playerBaseY = 2.0;
    velocity.set(0, 0, 0);

    // 2. 평원(잔디)과 최종 목표 오두막 생성
    createStage2Map();

    // 3. 등 뒤(뒷부분) 아주 먼 곳에서 추격자 스폰 (재가동)
    createMonster((Math.random() - 0.5) * 50, 200);

    // 4. 스테이지 2 전용 추격 오디오 재생
    if (State.droneOsc1) State.droneOsc1.stop();
    if (State.droneOsc2) State.droneOsc2.stop();
    playChaseMusic();
}

// 플레이어 위치 기반 동적 잔디 청크 로딩 시스템
function updateGrassChunks(playerPos) {
    if (!State.globalGrassGeo || !State.globalGrassMat) return;

    // 현재 플레이어가 서 있는 청크 좌표 계산 (예: 80x80 단위)
    const chunkX = Math.floor(playerPos.x / State.chunkSize);
    const chunkZ = Math.floor(playerPos.z / State.chunkSize);

    // 플레이어가 같은 청크에 머물러 있다면 갱신 안함 (부하 방지)
    if (chunkX === State.currentChunkX && chunkZ === State.currentChunkZ) return;

    State.currentChunkX = chunkX;
    State.currentChunkZ = chunkZ;

    // 1. 유지해야 할(렌더 거리 내의) 청크 키 목록 생성
    const activeKeys = new Set();
    const range = State.renderDist; // 2 (총 5x5 반경)

    for (let x = chunkX - range; x <= chunkX + range; x++) {
        for (let z = chunkZ - range; z <= chunkZ + range; z++) {
            activeKeys.add(`${x},${z}`);
        }
    }

    // 2. 범위를 벗어난 이전 청크들 삭제 (메모리 해제)
    for (let [key, chunkData] of State.grassChunks.entries()) {
        if (!activeKeys.has(key)) {
            State.scene.remove(chunkData.mesh);
            State.grassChunks.delete(key);
        }
    }

    // 3. 아직 없는 새 청크들 생성
    // 1개 청크(80x80) 당 심어질 풀의 개수 정의 
    // 사용자 요청사항 "더 많이 촘촘하게": 기존 10만 개 -> 25만 개로 2.5배 2차 폭발상향 
    // (이제 플레이어 주변 5x5 반경 시야에는 625만 개의 극도로 빽빽한 풀이 실시간 로딩됩니다!)
    const grassPerChunk = 250000;
    const dummy = new THREE.Object3D();

    for (let key of activeKeys) {
        if (!State.grassChunks.has(key)) {
            const coords = key.split(',');
            const cx = parseInt(coords[0]);
            const cz = parseInt(coords[1]);

            // 이 구역(Chunk)만의 InstancedMesh 생성
            const instancedGrass = new THREE.InstancedMesh(State.globalGrassGeo, State.globalGrassMat, grassPerChunk);

            const baseX = cx * State.chunkSize;
            const baseZ = cz * State.chunkSize;

            for (let i = 0; i < grassPerChunk; i++) {
                // 해당 청크 박스(기본 80x80) 내부에 랜덤 배치
                const lx = baseX + (Math.random() - 0.5) * State.chunkSize;
                const lz = baseZ + (Math.random() - 0.5) * State.chunkSize;

                dummy.position.set(lx, 0.1, lz);
                dummy.rotation.y = Math.random() * Math.PI;

                const scaleY = 0.5 + Math.random() * 0.6;
                const scaleXZ = 1.5 + Math.random() * 2.0;
                dummy.scale.set(scaleXZ, scaleY, scaleXZ);

                dummy.updateMatrix();
                instancedGrass.setMatrixAt(i, dummy.matrix);
            }

            // [GPU 최적화]: 매 프레임 위치를 확인하는 연산을 끕니다. (잔디는 움직이지 않음)
            instancedGrass.matrixAutoUpdate = false;

            // [GPU 최적화]: 각 청크에 커다란 가상의 '경계 구(Bounding Sphere)'를 씌워줍니다.
            // 플레이어가 카메라를 돌려 시야에서 이 구역이 넘어가면 (등 뒤로 가면),
            // 해당 청크의 잔디 25만 개 GPU 모델 렌더링을 완전히 계산하지 않고 무시(Culling)합니다.
            instancedGrass.geometry.computeBoundingSphere(); // 기본 중심 계산
            instancedGrass.boundingSphere = new THREE.Sphere(
                new THREE.Vector3(baseX, 0, baseZ),
                State.chunkSize * 0.8 // 청크 박스를 덮는 넉넉한 반지름
            );

            State.scene.add(instancedGrass);
            State.grassChunks.set(key, { mesh: instancedGrass });
        }
    }
}
