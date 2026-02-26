// stage1/map.js
import * as THREE from 'three';
import { State } from '../state.js';

// 맵 구조
export const mapGrid = [
    "WWWWWWWWWWWWWWWWWWWWWWWWW",
    "W DHH    W     I      W W",
    "W        W            W W",
    "W  WWWW  W  WWWWWWWW  W W",
    "W  W     W         W  W W",
    "W  W 1   W         W  W W",
    "W  WWWWWWW  W      W  W W",
    "W           W      W    W",
    "WWWWWWWWWW  WWWWWWWWWW  W",
    "W   2                   W",
    "W   WWWWWWWWWWWWWWWWWW  W",
    "W        I   W          W",
    "W            W  WWWWWWWWW",
    "WWWWWWWWWW   W        3 W",
    "WWWWWWWWWWWWWWWWWWWWWWWWW"
];

// 지하 1층 맵 구조 (D위치에 대응하는 U위치로 통함, 내부는 . 기호로 바닥 표기)
export const mapGridDown = [
    " WWWWWWW                    ",
    " W..U..W                   ",
    " WWWWW.W                   ",
    " W.....WW    WWWWWWWW    ",
    " W......W    W......W    ",
    " W......W    W......W    ",
    " W...WWWWWWWWW......W    ",
    " W..................W    ",
    " WWWWWWWWWW..WWWW...W    ",
    " W........I.....W...W    ",
    " W.......WWWW...W...W    ",
    " W..............W...W    ",
    " WWWWWW.........W...W    ",
    "      WWWWWWWWWWW.I.W    ",
    "                WWWWW    "
];

export const mapStartX = -((mapGrid[0].length * 5) / 2);
export const mapStartZ = -((mapGrid.length * 5) / 2);

let rustTex = null; // 파이프 텍스처 (최초 1회 생성용)

// --- 유틸리티 ---
// 고퀄리티 노이즈 텍스처 생성기
function createNoiseTexture(size, r, g, b, noiseScale) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(size, size);
    for (let i = 0; i < imgData.data.length; i += 4) {
        const noise = (Math.random() - 0.5) * noiseScale;
        imgData.data[i] = Math.max(0, Math.min(255, r + noise));
        imgData.data[i + 1] = Math.max(0, Math.min(255, g + noise));
        imgData.data[i + 2] = Math.max(0, Math.min(255, b + noise));
        imgData.data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.NearestFilter;
    return tex;
}

// --- 레벨 객체 생성 ---
export function createMap() {
    const wallTex = createNoiseTexture(256, 180, 170, 130, 40);
    wallTex.repeat.set(2, 6); // 늘어난 벽 높이에 맞게 텍스처 반복 조정
    const wallGeo = new THREE.BoxGeometry(5, 15, 5); // 높이를 5에서 15로 대폭 상향
    const wallMat = new THREE.MeshLambertMaterial({
        map: wallTex,
        color: 0xddddcc
    });

    const floorTex = createNoiseTexture(256, 40, 40, 30, 30);
    floorTex.repeat.set(1, 1);
    const floorGeo = new THREE.BoxGeometry(5, 1, 5);
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });

    // [최적화 & 충돌 추가] 큰 평면 1개 대신 물리 바닥 타일을 깔기 위한 재질과 1층 천장 재질 선언
    const ceilingTex = createNoiseTexture(128, 20, 20, 20, 10);
    ceilingTex.repeat.set(20, 20);
    const ceilingGeo = new THREE.PlaneGeometry(200, 200);
    const ceilingMat = new THREE.MeshLambertMaterial({ map: ceilingTex });

    // 1층 전체를 덮는 천장
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 15.01; // 천장 높이를 0.01 띄워서 1층 벽상단(y=15)과의 물리적 Z-Fighting 방지
    State.scene.add(ceiling);

    // 지하 벽 용 지오메트리 (높이 14, y=-15 ~ -1) (경사 완화를 위해 지하 깊이 재조정)
    const wallB1Geo = new THREE.BoxGeometry(5, 14, 5);

    // 1층(y=0) 타일 및 벽, 아이템 생성
    for (let r = 0; r < mapGrid.length; r++) {
        for (let c = 0; c < mapGrid[r].length; c++) {
            const char = mapGrid[r][c];
            const px = mapStartX + c * 5 + 2.5;
            const pz = mapStartZ + r * 5 + 2.5;

            // 계단 홀(D, H)이 아니면 무조건 1층 물리 바닥(y=0)을 타일 단위로 심음
            if (char !== 'D' && char !== 'H' && char !== ' ') {
                const floor = new THREE.Mesh(floorGeo, floorMat);
                floor.position.set(px, -0.5, pz); // 윗면 y=0
                State.scene.add(floor);
                State.collidableFloors.push(floor);
            } else if (char === ' ') {
                // 단순 빈 공간이라도 1층 바닥은 채움 (계단 구멍 제외)
                const floor = new THREE.Mesh(floorGeo, floorMat);
                floor.position.set(px, -0.5, pz);
                State.scene.add(floor);
                State.collidableFloors.push(floor);
            }

            if (char === 'W') {
                const wall = new THREE.Mesh(wallGeo, wallMat);
                wall.position.set(px, 7.5, pz); // 높이 15, 시작 y=0
                State.scene.add(wall);
                State.objects.push(wall);
            } else if (char === 'H') {
                // 빈 입구 (아무것도 설치하지 않음)
            } else if (char === 'D') {
                // 완만한 계단 (지하 -15 깊이, 3칸으로 내려감)
                const stairGeo = new THREE.BoxGeometry(21.21, 0.2, 5); // Math.hypot(15, 15) = 21.21
                const stair = new THREE.Mesh(stairGeo, floorMat);
                stair.position.set(px + 5, -7.6, pz); // 중심 위치 이동 
                stair.rotation.z = -Math.PI / 4; // -45도 완만한 경사
                State.scene.add(stair);
                State.collidableFloors.push(stair); // 물리 경사로

                // [퍼즐 요소] 입구를 가짜 바닥(잠긴 문)으로 처음엔 막아둠 (아이템 2개 먹으면 열림)
                // 문 크기를 구멍 3칸을 덮는 폭(15)으로 확장
                const lockedDoorGeo = new THREE.BoxGeometry(14.99, 1, 4.99);
                const lockedDoorFloor = new THREE.Mesh(lockedDoorGeo, floorMat);
                lockedDoorFloor.position.set(px + 5, -0.49, pz);
                State.scene.add(lockedDoorFloor);
                State.collidableFloors.push(lockedDoorFloor); // 복구

                // 전역 상태에 저장하여 나중에 문이 열릴 때 삭제 가능하도록 함
                State.lockedStairDoor = lockedDoorFloor;

                // 기존 S 역할을 D 타일(가짜 문)이 대신함 (게임 시작 지점: 잠긴 문 위에 서있게 됨)
                State.controls.getObject().position.set(px, 2, pz);
            } else {
                if (char === 'I') createItem(px, 2, pz);
                else if (char === '1') createTrigger(px, pz, "누군가 나를 지켜보는 것 같다...");
                else if (char === '2') createTrigger(px, pz, "언제부터 이곳에 있었더라?");
                else if (char === '3') createTrigger(px, pz, "이 복도에는 끝이 없다.");

                if (Math.random() > 0.6) createCeilingPipe(px, pz, 14.8);
                if (Math.random() > 0.8) createFlickeringLight(px, pz, 14.9);
            }
        }
    }

    // 지하 1층(y=-5) 타일 및 벽, 아이템 생성
    for (let r = 0; r < mapGridDown.length; r++) {
        for (let c = 0; c < mapGridDown[r].length; c++) {
            const char = mapGridDown[r][c];
            if (char === ' ') continue; // 지하 배열 빈공간은 완전히 뚫려있는 나락

            const px = mapStartX + c * 5 + 2.5;
            const pz = mapStartZ + r * 5 + 2.5;

            // 빈칸이 아니면 지하 바닥 심음
            const floorB1 = new THREE.Mesh(floorGeo, floorMat);
            floorB1.position.set(px, -15.5, pz); // 윗면 y=-15
            State.scene.add(floorB1);
            State.collidableFloors.push(floorB1);

            if (char === 'W') {
                const wallB1 = new THREE.Mesh(wallB1Geo, wallMat);
                wallB1.position.set(px, -8.0, pz); // 높이 14, 지하 바닥(-15)부터 1층 단면 밑(-1)까지
                State.scene.add(wallB1);
                State.objects.push(wallB1);
            } else {
                if (char === 'I') createItem(px, -13, pz); // 아이템 높이는 바닥(-15) + 2 = -13

                // 지하실 분위기를 위한 조명과 파이프 (1층 바닥 밑면, 즉 지하 천장 y=-1 좌표 기준 약간 아래 부착)
                if (Math.random() > 0.8) createCeilingPipe(px, pz, -1.2);
                if (Math.random() > 0.9) createFlickeringLight(px, pz, -1.1);
            }
        }
    }
}

function createCeilingPipe(px, pz, yPos) {
    if (!rustTex) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(128, 128);
        for (let i = 0; i < imgData.data.length; i += 4) {
            const noise = (Math.random() - 0.5) * 60;
            imgData.data[i] = Math.max(0, Math.min(255, 90 + noise));
            imgData.data[i + 1] = Math.max(0, Math.min(255, 45 + noise));
            imgData.data[i + 2] = Math.max(0, Math.min(255, 30 + (noise * 0.5)));
            imgData.data[i + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);
        rustTex = new THREE.CanvasTexture(canvas);
        rustTex.wrapS = THREE.RepeatWrapping;
        rustTex.wrapT = THREE.RepeatWrapping;
        rustTex.repeat.set(1, 10);
    }

    const pipeGeo = new THREE.CylinderGeometry(0.12, 0.12, 5, 16);
    const jointGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.3, 16);
    const pipeMat = new THREE.MeshLambertMaterial({
        map: rustTex,
        color: 0x888888
    });

    const pipeGroup = new THREE.Group();
    const isHorizontal = Math.random() > 0.5;

    const mainPipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipeGroup.add(mainPipe);

    const joint1 = new THREE.Mesh(jointGeo, pipeMat); joint1.position.y = 2.4;
    const joint2 = new THREE.Mesh(jointGeo, pipeMat); joint2.position.y = -2.4;
    const joint3 = new THREE.Mesh(jointGeo, pipeMat); joint3.position.y = 0;

    pipeGroup.add(joint1);
    pipeGroup.add(joint2);
    pipeGroup.add(joint3);

    if (isHorizontal) pipeGroup.rotateZ(Math.PI / 2);
    else pipeGroup.rotateX(Math.PI / 2);

    pipeGroup.position.set(px, yPos, pz);

    if (Math.random() > 0.4) {
        const pipeGroup2 = pipeGroup.clone();
        pipeGroup2.position.set(px + (Math.random() - 0.5) * 0.8, yPos + 0.1, pz + (Math.random() - 0.5) * 0.8);
        State.scene.add(pipeGroup2);
    }

    State.scene.add(pipeGroup);
}

function createFlickeringLight(px, pz, yPos) {
    const lampGeo = new THREE.BoxGeometry(1.2, 0.1, 0.3);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffee });
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(px, yPos, pz);

    const light = new THREE.PointLight(0xffffee, 1.0, 10);
    light.position.set(px, yPos - 0.3, pz);

    State.scene.add(lamp);
    State.scene.add(light);

    State.flickeringLights.push({
        mesh: lamp,
        light: light,
        baseIntensity: 0.8 + Math.random() * 0.5,
        timer: Math.random() * 5
    });
}

function createItem(x, y, z) {
    const geo = new THREE.OctahedronGeometry(0.3);
    const mat = new THREE.MeshBasicMaterial({ color: 0xa3ffb4, wireframe: true });
    const item = new THREE.Mesh(geo, mat);
    item.position.set(x, y, z);

    const light = new THREE.PointLight(0xa3ffb4, 1.5, 4);
    item.add(light);

    State.scene.add(item);
    State.items.push({ mesh: item, collected: false, baseY: y });
}

function createTrigger(x, z, text) {
    State.triggers.push({ x, z, text, radius: 4, active: false });
}
