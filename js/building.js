// building.js — Building placement system

const PIECE_SIZE = 4;   // each piece is 4x4 units
const PIECE_HEIGHT = 4;
const MAX_MATS = 999;

const PIECE_DEFS = {
  wall: {
    geo: () => new THREE.BoxGeometry(PIECE_SIZE, PIECE_HEIGHT, 0.3),
    color: 0x8b6914,
    cost: 10,
  },
  ramp: {
    geo: () => {
      // wedge shape via custom geometry
      const g = new THREE.BufferGeometry();
      const v = new Float32Array([
        // front face (sloped)
        -2,0,-2,  2,0,-2,  2,PIECE_HEIGHT,2,
        -2,0,-2,  2,PIECE_HEIGHT,2, -2,PIECE_HEIGHT,2,
        // back face (vertical)
        -2,0,2,  2,PIECE_HEIGHT,2,  2,0,2,
        -2,0,2, -2,PIECE_HEIGHT,2,  2,PIECE_HEIGHT,2,
        // left
        -2,0,-2, -2,PIECE_HEIGHT,2, -2,0,2,
        // right
        2,0,-2,  2,0,2,  2,PIECE_HEIGHT,2,
        // bottom
        -2,0,-2,  2,0,2,  2,0,-2,
        -2,0,-2, -2,0,2,  2,0,2,
        // top
        -2,PIECE_HEIGHT,2,  2,PIECE_HEIGHT,2, -2,PIECE_HEIGHT,2,
      ]);
      g.setAttribute('position', new THREE.BufferAttribute(v, 3));
      g.computeVertexNormals();
      return g;
    },
    color: 0x6b5010,
    cost: 10,
  },
  floor: {
    geo: () => new THREE.BoxGeometry(PIECE_SIZE, 0.25, PIECE_SIZE),
    color: 0x7a6020,
    cost: 10,
  },
  roof: {
    geo: () => new THREE.BoxGeometry(PIECE_SIZE, 0.25, PIECE_SIZE),
    color: 0x5a4510,
    cost: 10,
  },
};

class BuildingSystem {
  constructor(scene) {
    this.scene = scene;
    this.pieces = [];
    this.materials = 500;
    this.ghostMesh = null;
    this.activePiece = 'wall';
    this._buildGhost();
  }

  _buildGhost() {
    if (this.ghostMesh) this.scene.remove(this.ghostMesh);
    const def = PIECE_DEFS[this.activePiece];
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostMesh = new THREE.Mesh(def.geo(), mat);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
  }

  setPiece(type) {
    this.activePiece = type;
    this._buildGhost();
  }

  updateGhost(camera, buildMode) {
    if (!buildMode) { this.ghostMesh.visible = false; return; }
    this.ghostMesh.visible = true;
    // Place ghost 6 units in front of camera
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const pos = camera.position.clone().add(dir.multiplyScalar(6));
    // snap to grid
    pos.x = Math.round(pos.x / PIECE_SIZE) * PIECE_SIZE;
    pos.z = Math.round(pos.z / PIECE_SIZE) * PIECE_SIZE;
    if (this.activePiece === 'wall') {
      pos.y = Math.round(pos.y / PIECE_HEIGHT) * PIECE_HEIGHT + PIECE_HEIGHT / 2;
      // face toward camera
      this.ghostMesh.rotation.y = Math.round(camera.rotation.y / (Math.PI/2)) * (Math.PI/2);
    } else if (this.activePiece === 'ramp') {
      pos.y = Math.round(pos.y / PIECE_HEIGHT) * PIECE_HEIGHT;
      this.ghostMesh.rotation.y = Math.round(camera.rotation.y / (Math.PI/2)) * (Math.PI/2);
    } else {
      pos.y = Math.round(pos.y / PIECE_HEIGHT) * PIECE_HEIGHT;
      this.ghostMesh.rotation.y = 0;
    }
    this.ghostMesh.position.copy(pos);
  }

  place(camera) {
    const def = PIECE_DEFS[this.activePiece];
    if (this.materials < def.cost) return false;
    this.materials -= def.cost;

    const mat = new THREE.MeshLambertMaterial({ color: def.color });
    const mesh = new THREE.Mesh(def.geo(), mat);
    mesh.position.copy(this.ghostMesh.position);
    mesh.rotation.copy(this.ghostMesh.rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.isStructure = true;
    mesh.userData.hp = 150;
    this.scene.add(mesh);
    this.pieces.push(mesh);
    return true;
  }

  damageAt(point, radius = 2) {
    // damage structures near impact point
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      if (p.position.distanceTo(point) < radius) {
        p.userData.hp -= 30;
        if (p.userData.hp <= 0) {
          this.scene.remove(p);
          this.pieces.splice(i, 1);
        }
      }
    }
  }

  reset() {
    this.pieces.forEach(p => this.scene.remove(p));
    this.pieces = [];
    this.materials = 500;
  }

  getBoundingBoxes() {
    return this.pieces.map(p => new THREE.Box3().setFromObject(p));
  }
}

window.BuildingSystem = BuildingSystem;
window.PIECE_SIZE = PIECE_SIZE;
window.PIECE_HEIGHT = PIECE_HEIGHT;
