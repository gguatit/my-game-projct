// stage2/monster.js
import * as THREE from 'three';
import { State } from '../state.js';
import { triggerGameOverByMonster } from '../ui.js';

let timeCount = 0;

export function createMonster(x, z) {
    const parentGroup = new THREE.Group();

    // 기괴한 거인형 실루엣 (검은색)
    const bodyGeo = new THREE.CylinderGeometry(0.5, 1.2, 8, 8);
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0x020202 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 4;
    parentGroup.add(body);

    // 머리 (비이상적으로 김)
    const headGeo = new THREE.BoxGeometry(1.2, 2.5, 1.2);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.y = 9;
    parentGroup.add(head);

    // 심장(붉은 빛 코어)
    const coreGeo = new THREE.OctahedronGeometry(0.6);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff1111, wireframe: true });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.set(0, 5, 0.5);

    const coreLight = new THREE.PointLight(0xff0000, 2, 20);
    core.add(coreLight);
    parentGroup.add(core);

    parentGroup.position.set(x, 0, z);
    State.scene.add(parentGroup);

    State.monster = {
        mesh: parentGroup,
        core: core,
        light: coreLight,
        // 플레이어의 실제 최대 걷기 속도(마찰 적용 후 약 4.0)보다 약간 느린 3.5로 설정하여
        // 걷기만 해도 따돌릴 수 있지만, 잠시라도 멈추거나 헤매면 서서히 따라잡도록 조정.
        speed: 3.5,
        active: true
    };
}

export function updateMonster(delta, playerPos) {
    if (!State.monster || !State.monster.active || State.isGameOver) return;

    timeCount += delta;
    const m = State.monster;

    // 불안한 움직임 연출 (맥박, 회전, 상하 진동)
    m.core.rotation.y += delta * 2;
    m.core.rotation.x += delta * 3;
    m.core.scale.setScalar(1.0 + Math.sin(timeCount * 8) * 0.2);
    m.light.intensity = 2.0 + Math.sin(timeCount * 15);

    m.mesh.position.y = Math.sin(timeCount * 4) * 0.5; // 둥둥 떠다님

    // 무적 상태일 경우 플레이어를 감지하지 못하고 제자리에 대기
    if (State.isInvincible) return;

    // 플레이어 추격 (방향 벡터 계산)
    const tempTarget = playerPos.clone();
    tempTarget.y = 0; // 높이 무시
    const mPos = m.mesh.position.clone();
    mPos.y = 0;

    const dir = new THREE.Vector3().subVectors(tempTarget, mPos);
    const dist = dir.length();

    // 몬스터가 플레이어를 쳐다봄
    m.mesh.lookAt(playerPos.x, m.mesh.position.y, playerPos.z);

    // 이동
    if (dist > 1.5) {
        dir.normalize();
        m.mesh.position.addScaledVector(dir, m.speed * delta);
    } else {
        // 충돌 (게임 오버)
        if (!State.isInvincible) {
            m.active = false;
            triggerGameOverByMonster();
        } else {
            // 무적 상태일 경우 몬스터가 캐릭터를 관통해서 계속 지나가기 위해 강제 밀림 처리
            dir.normalize();
            m.mesh.position.addScaledVector(dir, m.speed * delta);
        }
    }
}
