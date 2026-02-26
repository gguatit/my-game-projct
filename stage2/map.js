// stage2/map.js
import * as THREE from 'three';
import { State } from '../state.js';

// --- 스테이지 2 (잔디 평원) 매핑 ---
export function createStage2Map() {
    // 1. 아주 넓은 잔디 바닥
    const floorGeo = new THREE.PlaneGeometry(1200, 1200);
    // [난이도/요청 수정] 밝기를 높임
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x122216 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    State.scene.add(floor);

    // [요청 수정] 달빛 달무리 강도를 대폭 상승시킴 (0.4 -> 1.0)
    const ambientMoon = new THREE.AmbientLight(0x22354c, 1.0);
    State.scene.add(ambientMoon);

    // 2. 바람에 흔들리는 극도로 촘촘한 3D 풀 (InstancedMesh 청크 로딩 시스템)
    // 메모리와 프레임 최적화를 위해 전체 1200만 개를 한 번에 그리지 않고, 구역(청크) 단위로 쪼개어 플레이어 주변만 그립니다.
    State.globalGrassGeo = new THREE.ConeGeometry(0.015, 0.45, 3);
    State.globalGrassGeo.translate(0, 0.225, 0);

    State.globalGrassMat = new THREE.MeshLambertMaterial({ color: 0x1c4a1c });
    State.globalGrassMat.onBeforeCompile = (shader) => {
        shader.uniforms.time = { value: 0 };
        shader.vertexShader = `
            uniform float time;
            ${shader.vertexShader}
        `.replace(
            `#include <begin_vertex>`,
            `
            #include <begin_vertex>
            // 사용자 요청: 한쪽 방향으로 파도치듯 눕는 효과
            
            // 1. 단일 바람 방향 벡터 (비슷한 대각선 방향으로 일정하게 바람이 붐)
            vec2 windDir = normalize(vec2(1.0, 1.2));
            
            // 2. 현재 정점(잔디의 밑동)의 위치를 바람 방향과 내적하여 물결의 '위상(Phase)'을 계산
            float phase = dot(vec2(position.x, position.z), windDir);
            
            // 3. 커다랗게 덮쳐오는 파도 진동 (바람 방향을 타고 같은 타이밍에 훅 눕도록 조절)
            // - sin파를 0.0 ~ 1.0 범위로 바꾸고 거듭제곱하여, 바람장벽이 올 때만 훅 눕도록 덩어리감 극대화
            float windWave = sin(time * 3.5 - phase * 0.12);
            float intensity = pow(windWave * 0.5 + 0.5, 2.0);
            
            // 4. 아주 짧고 빠른 잔떨림 (파도 속에서도 이파리 자체는 빠르게 파르르 떨림)
            float flutter = sin(time * 12.0 + position.x * 0.8) * 0.05;
            
            // 5. 최종 강도를 적용 (기본적으로 살짝(0.1) 눕혀있고, 파도(intensity)가 덮치면 크게 눕음)
            float finalSway = (intensity * 0.8 + 0.1 + flutter) * position.y;
            
            // 바람이 부는 방향인 windDir로만 x, z축이 눕도록 방향 강제 고정
            transformed.x += windDir.x * finalSway;
            transformed.z += windDir.y * finalSway;
            `
        );
        State.grassShader = shader;
    };

    // (참고) 실제 청크 갱신(Grass 생성/소멸 로직)은 main.js 의 애니메이션 루프 내 updateGrassChunks() 에서 수행됩니다.

    // 3. 안전지대(피난처) 생성
    const safeHouseGroup = new THREE.Group();

    // 오두막 벽체 (실루엣)
    const cabinGeo = new THREE.BoxGeometry(10, 8, 10);
    const cabinMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.y = 4;
    safeHouseGroup.add(cabin);

    // 열린 문에서 새어나오는 강렬한 따스한 빛 (안전한 느낌 극대화)
    const doorGeo = new THREE.PlaneGeometry(3, 6);
    const doorMat = new THREE.MeshBasicMaterial({ color: 0xffebaa, side: THREE.DoubleSide });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 3, 5.01);
    safeHouseGroup.add(door);

    const safeLight = new THREE.PointLight(0xffebaa, 5.0, 100);
    safeLight.position.set(0, 4, 6);
    safeHouseGroup.add(safeLight);

    // 플레이어 시작 위치에서 완전히 등 뒤의 매우 먼 곳에 배치
    const safeX = (Math.random() - 0.5) * 80; // 살짝 엇나가게
    const safeZ = -400; // 매우 먼 곳
    safeHouseGroup.position.set(safeX, 0, safeZ);
    State.scene.add(safeHouseGroup);

    // 힌트 파티클 타겟팅을 위한 정보 등록
    State.safeHouse = {
        mesh: safeHouseGroup,
        doorPos: new THREE.Vector3(safeX, 2, safeZ + 5)
    };
}
