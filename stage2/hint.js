// stage2/hint.js
import * as THREE from 'three';
import { State } from '../state.js';

export function createStage2HintParticle() {
    const playerPos = State.controls.getObject().position;

    if (!State.safeHouse) return;
    const targetPos = State.safeHouse.doorPos.clone();

    const geo = new THREE.SphereGeometry(0.2, 8, 8);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    const particle = new THREE.Mesh(geo, mat);
    particle.position.copy(playerPos);
    particle.position.y -= 0.5;

    const light = new THREE.PointLight(0xffaa00, 1.5, 10);
    particle.add(light);
    State.scene.add(particle);

    State.hintParticles.push({
        mesh: particle,
        targetItemPos: targetPos,
        path: [], // 직선 이동이므로 다중 노드 생략
        pathIndex: 0,
        life: 10.0,
        speed: 55.0
    });
}
