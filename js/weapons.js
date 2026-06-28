// weapons.js — Weapon definitions and fire logic

window.WEAPONS = {
  AR: {
    name: 'Assault Rifle',
    damage: 28,
    fireRate: 150,       // ms between shots
    reloadTime: 2000,
    magSize: 30,
    reserve: 90,
    spread: 0.02,
    range: 200,
    auto: true,
    color: 0x44aaff,
  },
  SG: {
    name: 'Shotgun',
    damage: 18,          // per pellet, 8 pellets
    pellets: 8,
    fireRate: 700,
    reloadTime: 2500,
    magSize: 8,
    reserve: 32,
    spread: 0.12,
    range: 40,
    auto: false,
    color: 0xff8800,
  },
  SMG: {
    name: 'SMG',
    damage: 18,
    fireRate: 80,
    reloadTime: 1500,
    magSize: 35,
    reserve: 105,
    spread: 0.05,
    range: 80,
    auto: true,
    color: 0x00ffaa,
  },
  SNP: {
    name: 'Sniper',
    damage: 100,
    fireRate: 1200,
    reloadTime: 3000,
    magSize: 5,
    reserve: 15,
    spread: 0.003,
    range: 500,
    auto: false,
    color: 0xffee00,
  },
};

window.WEAPON_ORDER = ['AR', 'SG', 'SMG', 'SNP'];

class WeaponSystem {
  constructor() {
    this.current = 0; // index into WEAPON_ORDER
    this.ammo = {};
    this.reserve = {};
    this.lastFire = {};
    this.reloading = false;
    this.reloadTimer = null;
    this._reset();
  }

  _reset() {
    WEAPON_ORDER.forEach(k => {
      const w = WEAPONS[k];
      this.ammo[k] = w.magSize;
      this.reserve[k] = w.reserve;
      this.lastFire[k] = 0;
      this.reloading = false;
    });
  }

  get currentKey() { return WEAPON_ORDER[this.current]; }
  get currentWeapon() { return WEAPONS[this.currentKey]; }
  get currentAmmo() { return this.ammo[this.currentKey]; }
  get currentReserve() { return this.reserve[this.currentKey]; }

  switchTo(index) {
    if (index < 0 || index >= WEAPON_ORDER.length) return;
    if (this.reloading) { clearTimeout(this.reloadTimer); this.reloading = false; }
    this.current = index;
  }

  canFire(now) {
    if (this.reloading) return false;
    if (this.ammo[this.currentKey] <= 0) { this.startReload(); return false; }
    return (now - (this.lastFire[this.currentKey] || 0)) >= this.currentWeapon.fireRate;
  }

  fire(now) {
    if (!this.canFire(now)) return null;
    this.lastFire[this.currentKey] = now;
    this.ammo[this.currentKey]--;
    return this.currentWeapon;
  }

  startReload() {
    const key = this.currentKey;
    if (this.reloading) return;
    if (this.reserve[key] <= 0) return;
    this.reloading = true;
    document.getElementById('reload-indicator').classList.remove('hidden');
    this.reloadTimer = setTimeout(() => {
      const needed = WEAPONS[key].magSize - this.ammo[key];
      const take = Math.min(needed, this.reserve[key]);
      this.ammo[key] += take;
      this.reserve[key] -= take;
      this.reloading = false;
      document.getElementById('reload-indicator').classList.add('hidden');
    }, WEAPONS[key].reloadTime);
  }
}

window.WeaponSystem = WeaponSystem;
