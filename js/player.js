// player.js — First-person player controller

const MOVE_SPEED = 7;
const SPRINT_SPEED = 11;
const MOUSE_SENS = 0.002;

class Player {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;
    this.physics = new Physics();
    this.weapons = new WeaponSystem();
    this.buildMode = false;
    this.yaw = 0;
    this.pitch = 0;

    // input state
    this.keys = {};
    this.mouseButtons = {};
    this.mouseDelta = { x: 0, y: 0 };

    this._setupInput();
    this.spawn();
  }

  spawn(pos) {
    const p = pos || new THREE.Vector3(0, 2, 0);
    this.camera.position.copy(p);
    this.physics.velocity.set(0, 0, 0);
    this.physics.onGround = false;
    this.hp = this.maxHp;
    this.alive = true;
    this.weapons._reset();
    this.buildMode = false;
  }

  _setupInput() {
    document.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (e.code === 'KeyF') this._toggleBuildMode();
      if (e.code === 'Digit1') this.weapons.switchTo(0);
      if (e.code === 'Digit2') this.weapons.switchTo(1);
      if (e.code === 'Digit3') this.weapons.switchTo(2);
      if (e.code === 'Digit4') this.weapons.switchTo(3);
      if (e.code === 'KeyQ') { this._selectBuildPiece('wall'); }
      if (e.code === 'KeyE') { this._selectBuildPiece('ramp'); }
      if (e.code === 'KeyC') { this._selectBuildPiece('floor'); }
      if (e.code === 'KeyR') {
        if (this.buildMode) this._selectBuildPiece('roof');
        else if (!this.weapons.reloading) this.weapons.startReload();
      }
      if (e.code === 'Space') { e.preventDefault(); this.physics.jump(); }
    });
    document.addEventListener('keyup', e => { this.keys[e.code] = false; });
    document.addEventListener('mousedown', e => {
      this.mouseButtons[e.button] = true;
    });
    document.addEventListener('mouseup', e => { this.mouseButtons[e.button] = false; });
    document.addEventListener('mousemove', e => {
      this.mouseDelta.x += e.movementX;
      this.mouseDelta.y += e.movementY;
    });
  }

  _toggleBuildMode() {
    this.buildMode = !this.buildMode;
    const ind = document.getElementById('build-mode-indicator');
    if (this.buildMode) ind.classList.remove('hidden');
    else ind.classList.add('hidden');
  }

  _selectBuildPiece(type) {
    if (!this.buildMode) this.buildMode = true;
    document.getElementById('build-mode-indicator').classList.remove('hidden');
    window._game && window._game.building.setPiece(type);
    // update UI
    ['wall','ramp','floor','roof'].forEach(t => {
      document.getElementById('bs-' + t).classList.toggle('active', t === type);
    });
  }

  consumeMouseDelta() {
    const d = { ...this.mouseDelta };
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return d;
  }

  update(delta, structures) {
    if (!this.alive) return;

    // look
    const md = this.consumeMouseDelta();
    this.yaw -= md.x * MOUSE_SENS;
    this.pitch -= md.y * MOUSE_SENS;
    this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch));
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // movement
    const speed = this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? SPRINT_SPEED : MOVE_SPEED;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();
    if (this.keys['KeyW'] || this.keys['ArrowUp']) move.addScaledVector(forward, speed);
    if (this.keys['KeyS'] || this.keys['ArrowDown']) move.addScaledVector(forward, -speed);
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) move.addScaledVector(right, -speed);
    if (this.keys['KeyD'] || this.keys['ArrowRight']) move.addScaledVector(right, speed);

    this.physics.velocity.x = move.x;
    this.physics.velocity.z = move.z;
    this.physics.update(this.camera.position, delta, structures);

    // arena bounds
    this.camera.position.x = Math.max(-18, Math.min(18, this.camera.position.x));
    this.camera.position.z = Math.max(-18, Math.min(18, this.camera.position.z));
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
  }

  get position() { return this.camera.position; }
}

window.Player = Player;
