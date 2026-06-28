// bot.js — Box fight bot AI

const BOT_STATES = { IDLE: 'idle', ENGAGE: 'engage', BUILD: 'build', RETREAT: 'retreat' };

class Bot {
  constructor(scene, building) {
    this.scene = scene;
    this.building = building; // bot has its own building system
    this.hp = 100;
    this.maxHp = 100;
    this.position = new THREE.Vector3(8, 0.9, 8);
    this.velocity = new THREE.Vector3();
    this.onGround = true;
    this.state = BOT_STATES.IDLE;
    this.weapon = WEAPONS['AR'];
    this.lastFire = 0;
    this.lastBuild = 0;
    this.lastStateChange = 0;
    this.stateTimer = 0;
    this.target = null; // player position
    this.mesh = null;
    this.alive = true;
    this.buildCooldown = 1200; // ms between bot builds
    this.aggressionLevel = 0.7; // 0=passive, 1=aggressive
    this.velocity = new THREE.Vector3();
    this._createMesh();
  }

  _createMesh() {
    const group = new THREE.Group();

    // body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.1, 0.4),
      new THREE.MeshLambertMaterial({ color: 0xcc2222 })
    );
    body.position.y = 0.55;
    group.add(body);

    // head
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 0.55),
      new THREE.MeshLambertMaterial({ color: 0xe8a080 })
    );
    head.position.y = 1.4;
    group.add(head);

    // gun
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.5),
      new THREE.MeshLambertMaterial({ color: 0x333333 })
    );
    gun.position.set(0.4, 1.0, -0.4);
    group.add(gun);

    group.position.copy(this.position);
    this.scene.add(group);
    this.mesh = group;
  }

  update(delta, playerPos, playerHp, now, structures) {
    if (!this.alive) return;

    this.target = playerPos.clone();
    const dist = this.position.distanceTo(this.target);

    // State machine
    this._updateState(dist, playerHp, now);

    switch (this.state) {
      case BOT_STATES.ENGAGE:
        this._doEngage(delta, dist, now, structures);
        break;
      case BOT_STATES.BUILD:
        this._doBuild(now);
        break;
      case BOT_STATES.RETREAT:
        this._doRetreat(delta, now);
        break;
      default:
        // approach slowly in idle
        this._moveToward(this.target, delta, 2);
        break;
    }

    // gravity
    this.velocity.y += GRAVITY * delta;
    this.position.addScaledVector(this.velocity, delta);
    if (this.position.y <= 0.9) {
      this.position.y = 0.9;
      this.velocity.y = 0;
      this.onGround = true;
    }

    // keep in arena bounds
    this.position.x = Math.max(-18, Math.min(18, this.position.x));
    this.position.z = Math.max(-18, Math.min(18, this.position.z));

    // sync mesh
    this.mesh.position.copy(this.position);
    // face player
    const angle = Math.atan2(
      this.target.x - this.position.x,
      this.target.z - this.position.z
    );
    this.mesh.rotation.y = angle;
  }

  _updateState(dist, playerHp, now) {
    const cooldown = 800;
    if (now - this.lastStateChange < cooldown) return;

    if (this.hp < 30) {
      if (this.state !== BOT_STATES.RETREAT) {
        this.state = BOT_STATES.RETREAT;
        this.lastStateChange = now;
      }
      return;
    }

    // randomly decide to build for tactical advantage
    const wantsBuild = Math.random() < 0.15 && now - this.lastBuild > this.buildCooldown;

    if (wantsBuild && dist < 14) {
      this.state = BOT_STATES.BUILD;
      this.stateTimer = now + 800;
      this.lastStateChange = now;
    } else if (dist < 20) {
      this.state = BOT_STATES.ENGAGE;
      this.lastStateChange = now;
    } else {
      this.state = BOT_STATES.IDLE;
      this.lastStateChange = now;
    }
  }

  _doEngage(delta, dist, now, structures) {
    const speed = dist > 8 ? 5.5 : 2.5;
    this._moveToward(this.target, delta, speed);

    // strafe perpendicular
    const toPlayer = this.target.clone().sub(this.position).normalize();
    const strafe = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x);
    const strafeDir = Math.sin(now / 400) > 0 ? 1 : -1;
    this.position.addScaledVector(strafe, strafeDir * delta * 3);

    // jump occasionally
    if (this.onGround && Math.random() < 0.008) {
      this.velocity.y = JUMP_FORCE * 0.8;
      this.onGround = false;
    }
  }

  _doBuild(now) {
    if (now > this.stateTimer) {
      this.state = BOT_STATES.ENGAGE;
      return;
    }
    if (now - this.lastBuild > this.buildCooldown) {
      this._placeBotStructure();
      this.lastBuild = now;
    }
  }

  _placeBotStructure() {
    // Bot places a wall between itself and the player
    const toPlayer = this.target.clone().sub(this.position).normalize();
    const wallPos = this.position.clone().addScaledVector(toPlayer, 2.5);
    wallPos.x = Math.round(wallPos.x / PIECE_SIZE) * PIECE_SIZE;
    wallPos.z = Math.round(wallPos.z / PIECE_SIZE) * PIECE_SIZE;
    wallPos.y = 0.9 + PIECE_HEIGHT / 2;

    const geo = new THREE.BoxGeometry(PIECE_SIZE, PIECE_HEIGHT, 0.3);
    const mat = new THREE.MeshLambertMaterial({ color: 0x993333 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(wallPos);
    mesh.lookAt(this.target);
    mesh.rotation.x = 0; mesh.rotation.z = 0;
    mesh.userData.isStructure = true;
    mesh.userData.hp = 150;
    this.scene.add(mesh);
    this.building.pieces.push(mesh);
  }

  _doRetreat(delta, now) {
    if (!this.target) return;
    const away = this.position.clone().sub(this.target).normalize();
    this.position.addScaledVector(away, delta * 6);
    // heal a tiny bit over time while retreating
    if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + delta * 8);
  }

  _moveToward(target, delta, speed) {
    const dir = target.clone().sub(this.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist < 0.5) return;
    dir.normalize();
    this.position.addScaledVector(dir, Math.min(speed * delta, dist));
  }

  canFire(now) {
    return this.alive && (now - this.lastFire) >= this.weapon.fireRate * (1.2 - this.aggressionLevel);
  }

  getFireData(now, playerPos) {
    if (!this.canFire(now)) return null;
    this.lastFire = now;

    const origin = this.position.clone();
    origin.y += 1.4; // head height

    const dir = playerPos.clone().sub(origin);
    const dist = dir.length();
    dir.normalize();

    // add inaccuracy based on distance
    const spread = 0.05 + dist * 0.003;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    return { origin, dir, weapon: this.weapon, dist };
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    if (this.mesh) {
      this.mesh.rotation.z = Math.PI / 2;
      this.mesh.position.y = 0.3;
      // fade out
      setTimeout(() => {
        if (this.mesh) this.scene.remove(this.mesh);
      }, 1200);
    }
  }

  reset(spawnPos) {
    this.hp = this.maxHp;
    this.alive = true;
    this.state = BOT_STATES.IDLE;
    this.lastFire = 0;
    this.lastBuild = 0;
    this.velocity.set(0, 0, 0);
    this.position.copy(spawnPos || new THREE.Vector3(8, 0.9, 8));
    if (this.mesh) {
      this.mesh.rotation.set(0, 0, 0);
      this.mesh.position.copy(this.position);
      this.mesh.visible = true;
    }
  }
}

window.Bot = Bot;
