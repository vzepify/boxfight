// game.js — Main game orchestrator

const ARENA_SIZE = 20;
const ROUND_WIN_SCORE = 5;

class Game {
  constructor() {
    this.mode = 'practice'; // 'practice' | 'private'
    this.playerScore = 0;
    this.botScore = 0;
    this.round = 1;
    this.running = false;
    this.raycaster = new THREE.Raycaster();

    this._initRenderer();
    this._initScene();
    this._initMenu();
    this._loop();

    window._game = this;
  }

  // ── RENDERER & SCENE ──────────────────────────────────────────────────────

  _initRenderer() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 40, 80);

    // camera
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);

    // lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfff8e7, 1.2);
    sun.position.set(20, 40, 20);
    sun.castShadow = true;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 150;
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(sun);

    this._buildArena();
  }

  _buildArena() {
    // floor
    const floorGeo = new THREE.PlaneGeometry(ARENA_SIZE * 2, ARENA_SIZE * 2);
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x4a7c3f });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // floor grid lines for depth
    const grid = new THREE.GridHelper(ARENA_SIZE * 2, 20, 0x2d5a27, 0x2d5a27);
    grid.position.y = 0.01;
    this.scene.add(grid);

    // arena walls (invisible collision barriers, visible low walls)
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x8b7355 });
    const wallH = 1.5;
    const wallThick = 0.5;
    const s = ARENA_SIZE;
    const wallDefs = [
      { pos: [0, wallH/2, -s], size: [s*2, wallH, wallThick] },
      { pos: [0, wallH/2,  s], size: [s*2, wallH, wallThick] },
      { pos: [-s, wallH/2, 0], size: [wallThick, wallH, s*2] },
      { pos: [ s, wallH/2, 0], size: [wallThick, wallH, s*2] },
    ];
    wallDefs.forEach(w => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(...w.size),
        wallMat
      );
      mesh.position.set(...w.pos);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.userData.isWall = true;
      this.scene.add(mesh);
    });

    // some cover boxes
    const boxMat = new THREE.MeshLambertMaterial({ color: 0x8b7355 });
    const covers = [
      [-6, 0, -6], [6, 0, -6], [-6, 0, 6], [6, 0, 6],
      [0, 0, -10], [0, 0, 10], [-10, 0, 0], [10, 0, 0],
    ];
    covers.forEach(([x, y, z]) => {
      const h = 2 + Math.random() * 2;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2, h, 2),
        new THREE.MeshLambertMaterial({ color: 0x6b5a3e })
      );
      box.position.set(x, h / 2, z);
      box.castShadow = true;
      box.receiveShadow = true;
      this.scene.add(box);
    });

    // sky gradient spheres (distant)
    const skyGeo = new THREE.SphereGeometry(100, 16, 8);
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x5ba3d9, side: THREE.BackSide });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  // ── MENU ──────────────────────────────────────────────────────────────────

  _initMenu() {
    document.getElementById('btn-practice').addEventListener('click', () => this._startGame('practice'));
    document.getElementById('btn-private').addEventListener('click', () => this._startGame('private'));
    document.getElementById('btn-next-round').addEventListener('click', () => this._nextRound());
    document.getElementById('btn-quit').addEventListener('click', () => this._quitToMenu());
  }

  _startGame(mode) {
    this.mode = mode;
    this.playerScore = 0;
    this.botScore = 0;
    this.round = 1;
    document.getElementById('menu').style.display = 'none';
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('mode-label').textContent = mode === 'private' ? 'VS BOT' : 'PRACTICE';
    this._startRound();
    this.canvas.requestPointerLock();
  }

  _startRound() {
    this.running = true;

    // clean up old entities
    if (this.player) {
      // just reset
    }
    if (this.bot) {
      if (this.bot.mesh) this.scene.remove(this.bot.mesh);
      this.bot = null;
    }
    if (this.building) this.building.reset();
    if (this.botBuilding) this.botBuilding.reset();

    // building systems
    if (!this.building) this.building = new BuildingSystem(this.scene);
    else this.building.reset();

    this.botBuilding = new BuildingSystem(this.scene);

    // player
    if (!this.player) {
      this.player = new Player(this.camera, this.scene);
    }
    this.player.spawn(new THREE.Vector3(0, 2, 0));

    // bot (only in private mode)
    if (this.mode === 'private') {
      this.bot = new Bot(this.scene, this.botBuilding);
      document.getElementById('enemy-health-wrap').style.display = 'flex';
    } else {
      document.getElementById('enemy-health-wrap').style.display = 'none';
    }

    // bullet tracers array
    this.bullets = [];

    this._updateHUD();
    document.getElementById('round-over').classList.add('hidden');
    document.getElementById('round-label').textContent = `Round ${this.round}`;
  }

  _nextRound() {
    this.round++;
    document.getElementById('round-over').classList.add('hidden');
    this._startRound();
    this.canvas.requestPointerLock();
  }

  _quitToMenu() {
    this.running = false;
    if (this.bot && this.bot.mesh) this.scene.remove(this.bot.mesh);
    if (this.building) this.building.reset();
    if (this.botBuilding) this.botBuilding.reset();
    document.getElementById('round-over').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menu').style.display = 'flex';
    document.exitPointerLock();
  }

  _endRound(playerWon) {
    this.running = false;
    if (playerWon) this.playerScore++;
    else this.botScore++;

    const resultEl = document.getElementById('round-result-text');
    const scoreEl = document.getElementById('round-score-text');

    resultEl.textContent = playerWon ? '🏆 You Win!' : '💀 You Died!';
    resultEl.className = playerWon ? '' : 'lose';
    scoreEl.textContent = `Score: ${this.playerScore} — ${this.botScore}`;

    document.getElementById('round-over').classList.remove('hidden');

    const matchOver = this.playerScore >= ROUND_WIN_SCORE || this.botScore >= ROUND_WIN_SCORE;
    if (matchOver) {
      document.getElementById('btn-next-round').textContent = '▶ Play Again';
      resultEl.textContent = playerWon
        ? `🏆 Match Won! ${this.playerScore}—${this.botScore}`
        : `💀 Match Lost! ${this.playerScore}—${this.botScore}`;
      // reset scores next time
      document.getElementById('btn-next-round').onclick = () => {
        this.playerScore = 0; this.botScore = 0; this.round = 1;
        document.getElementById('btn-next-round').textContent = '▶ Next Round';
        document.getElementById('btn-next-round').onclick = () => this._nextRound();
        this._startRound();
        this.canvas.requestPointerLock();
      };
    }
  }

  // ── SHOOTING ──────────────────────────────────────────────────────────────

  _playerShoot(now) {
    const w = this.player.weapons;
    const weaponData = w.fire(now);
    if (!weaponData) return;

    const pellets = weaponData.pellets || 1;
    let hit = false;

    for (let i = 0; i < pellets; i++) {
      // build ray from center of screen
      const dir = new THREE.Vector3(0, 0, -1)
        .applyQuaternion(this.camera.quaternion)
        .normalize();

      // spread
      const spread = weaponData.spread;
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();

      this.raycaster.set(this.camera.position, dir);
      this.raycaster.far = weaponData.range;

      // check bot hit
      if (this.bot && this.bot.alive && this.bot.mesh) {
        const hits = this.raycaster.intersectObject(this.bot.mesh, true);
        if (hits.length > 0) {
          hit = true;
          const dmg = weaponData.damage;
          this.bot.takeDamage(dmg);
          this._showHitMarker();
          this._addKillFeed(`You hit bot for ${dmg}`);
          this._spawnImpact(hits[0].point, 0xff4400);
          if (!this.bot.alive) {
            this._addKillFeed('You eliminated Bot!');
            this._endRound(true);
          }
        }
      }

      // check structure hit
      const structMeshes = this.building.pieces.concat(this.botBuilding.pieces);
      const sHits = this.raycaster.intersectObjects(structMeshes);
      if (sHits.length > 0) {
        this._spawnImpact(sHits[0].point, 0xffcc44);
        this.building.damageAt(sHits[0].point, 2);
        this.botBuilding.damageAt(sHits[0].point, 2);
      }

      // visual tracer
      this._spawnBulletTracer(this.camera.position.clone(), dir, weaponData.range);
    }

    this._updateHUD();
  }

  _botShoot(now) {
    if (!this.bot || !this.bot.alive) return;
    const fire = this.bot.getFireData(now, this.camera.position);
    if (!fire) return;

    // check if line of sight blocked by player structures
    this.raycaster.set(fire.origin, fire.dir);
    this.raycaster.far = fire.weapon.range;

    const structMeshes = this.building.pieces;
    const blocked = this.raycaster.intersectObjects(structMeshes).length > 0;

    if (!blocked) {
      // check hit on player
      const playerBox = new THREE.Box3().setFromCenterAndSize(
        this.camera.position,
        new THREE.Vector3(0.8, 1.8, 0.8)
      );
      const ray = new THREE.Ray(fire.origin, fire.dir);
      if (ray.intersectsBox(playerBox)) {
        const dmg = fire.weapon.damage * (0.6 + Math.random() * 0.4);
        this.player.takeDamage(Math.round(dmg));
        this._addKillFeed(`Bot hit you for ${Math.round(dmg)}`);
        this._updateHUD();
        if (!this.player.alive) {
          this._addKillFeed('Bot eliminated You!');
          this._endRound(false);
        }
      }
    }

    this._spawnBulletTracer(fire.origin, fire.dir, 40, 0xff4444);
  }

  // ── VFX ──────────────────────────────────────────────────────────────────

  _spawnBulletTracer(origin, dir, range, color = 0xffff88) {
    const len = Math.min(range, 30);
    const end = origin.clone().addScaledVector(dir, len);
    const mid = origin.clone().lerp(end, 0.5);
    const geo = new THREE.BufferGeometry().setFromPoints([origin, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    setTimeout(() => this.scene.remove(line), 120);
  }

  _spawnImpact(point, color = 0xffaa00) {
    const geo = new THREE.SphereGeometry(0.12, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(point);
    this.scene.add(mesh);
    setTimeout(() => this.scene.remove(mesh), 200);
  }

  _showHitMarker() {
    const hm = document.getElementById('hit-marker');
    hm.classList.remove('hidden');
    clearTimeout(this._hmTimer);
    this._hmTimer = setTimeout(() => hm.classList.add('hidden'), 280);
  }

  _addKillFeed(msg) {
    const kf = document.getElementById('kill-feed');
    const el = document.createElement('div');
    el.className = 'kill-entry';
    el.textContent = msg;
    kf.prepend(el);
    setTimeout(() => el.remove(), 3500);
  }

  // ── HUD ──────────────────────────────────────────────────────────────────

  _updateHUD() {
    if (!this.player) return;

    // player hp
    const php = this.player.hp / this.player.maxHp * 100;
    document.getElementById('player-hp-bar').style.width = php + '%';
    document.getElementById('player-hp-text').textContent = Math.ceil(this.player.hp);

    // bot hp
    if (this.bot) {
      const bhp = this.bot.hp / this.bot.maxHp * 100;
      document.getElementById('enemy-hp-bar').style.width = bhp + '%';
      document.getElementById('enemy-hp-text').textContent = Math.ceil(this.bot.hp);
    }

    // ammo
    const w = this.player.weapons;
    document.getElementById('ammo-count').textContent = w.currentAmmo;
    document.getElementById('ammo-reserve').textContent = w.currentReserve;

    // weapon slots
    WEAPON_ORDER.forEach((k, i) => {
      document.getElementById('ws' + (i + 1)).classList.toggle('active', i === w.current);
    });

    // materials
    document.getElementById('mat-count').textContent = this.building.materials;

    // score
    document.getElementById('score-display').textContent = `${this.playerScore} — ${this.botScore}`;
  }

  // ── GAME LOOP ─────────────────────────────────────────────────────────────

  _loop() {
    const clock = new THREE.Clock();

    const tick = () => {
      requestAnimationFrame(tick);
      const delta = Math.min(clock.getDelta(), 0.05); // cap delta at 50ms
      const now = performance.now();

      if (this.running && document.pointerLockElement === this.canvas) {
        const structures = [
          ...(this.building ? this.building.getBoundingBoxes() : []),
          ...(this.botBuilding ? this.botBuilding.getBoundingBoxes() : []),
        ];

        // player update
        this.player.update(delta, structures);

        // building ghost
        if (this.building) {
          this.building.updateGhost(this.camera, this.player.buildMode);
        }

        // player shoot / place
        if (this.player.mouseButtons[0]) {
          if (this.player.buildMode) {
            if (this.building && !this._lastPlace) {
              this.building.place(this.camera);
              this._updateHUD();
            }
            this._lastPlace = true;
          } else {
            this._playerShoot(now);
          }
        } else {
          this._lastPlace = false;
        }

        // auto-fire (held mouse for auto weapons)
        if (this.player.mouseButtons[0] && !this.player.buildMode) {
          const w = this.player.weapons.currentWeapon;
          if (w && w.auto) {
            // already handled above each frame
          }
        }

        // bot update
        if (this.bot && this.bot.alive) {
          this.bot.update(delta, this.camera.position, this.player.hp, now, structures);
          this._botShoot(now);
          this._updateHUD();
        }
      }

      this.renderer.render(this.scene, this.camera);
    };

    tick();
  }
}

// pointer lock on click
document.getElementById('gameCanvas').addEventListener('click', () => {
  if (window._game && window._game.running) {
    document.getElementById('gameCanvas').requestPointerLock();
  }
});

// ESC back to menu feel (pointer lock exit)
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && window._game && window._game.running) {
    // still running, just unlocked — show a "click to resume" feel
  }
});

// init
window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
