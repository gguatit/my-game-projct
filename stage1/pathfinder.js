// stage1/pathfinder.js
import * as THREE from 'three';
import { State } from '../state.js';
import { mapGrid, mapStartX, mapStartZ } from './map.js';

function findPath(startPos, targetPos) {
    const getCol = x => Math.floor((x - mapStartX) / 5);
    const getRow = z => Math.floor((z - mapStartZ) / 5);

    const startC = getCol(startPos.x);
    const startR = getRow(startPos.z);
    const targetC = getCol(targetPos.x);
    const targetR = getRow(targetPos.z);

    const queue = [{ r: startR, c: startC, path: [] }];
    const visited = new Set([`${startR},${startC}`]);

    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];

    let bestNode = null;
    let minTargetDist = Infinity;

    while (queue.length > 0) {
        const curr = queue.shift();

        if (curr.r === targetR && curr.c === targetC) {
            return curr.path.map(p => new THREE.Vector3(mapStartX + p.c * 5 + 2.5, startPos.y, mapStartZ + p.r * 5 + 2.5));
        }

        const dist = Math.abs(curr.r - targetR) + Math.abs(curr.c - targetC);
        if (dist < minTargetDist) {
            minTargetDist = dist;
            bestNode = curr;
        }

        for (const [dr, dc] of dirs) {
            const nr = curr.r + dr;
            const nc = curr.c + dc;

            if (nr >= 0 && nr < mapGrid.length && nc >= 0 && nc < mapGrid[0].length) {
                if (mapGrid[nr][nc] !== 'W' && !visited.has(`${nr},${nc}`)) {
                    visited.add(`${nr},${nc}`);
                    queue.push({ r: nr, c: nc, path: [...curr.path, { r: nr, c: nc }] });
                }
            }
        }
    }

    if (bestNode) {
        return bestNode.path.map(p => new THREE.Vector3(mapStartX + p.c * 5 + 2.5, startPos.y, mapStartZ + p.r * 5 + 2.5));
    }
    return [];
}

export function createStage1HintParticle() {
    let nearestItem = null;
    let minTargetDist = Infinity;
    const playerPos = State.controls.getObject().position;

    State.items.forEach(itemObj => {
        if (!itemObj.collected) {
            const dist = playerPos.distanceTo(itemObj.mesh.position);
            if (dist < minTargetDist) {
                minTargetDist = dist;
                nearestItem = itemObj;
            }
        }
    });

    if (nearestItem) {
        const path = findPath(playerPos, nearestItem.mesh.position);
        path.push(nearestItem.mesh.position.clone());

        const geo = new THREE.SphereGeometry(0.15, 8, 8);
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffbb });
        const particle = new THREE.Mesh(geo, mat);

        particle.position.copy(playerPos);
        particle.position.y -= 0.5;

        const light = new THREE.PointLight(0xffffbb, 1.0, 5);
        particle.add(light);

        State.scene.add(particle);

        State.hintParticles.push({
            mesh: particle,
            targetItemPos: nearestItem.mesh.position.clone(),
            path: path,
            pathIndex: 0,
            life: 15.0,
            speed: 3.8
        });
    }
}
