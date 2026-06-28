// physics.js — Simple AABB physics for player

const GRAVITY = -25;
const JUMP_FORCE = 10;
const PLAYER_HEIGHT = 1.8;
const PLAYER_RADIUS = 0.4;

class Physics {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.onGround = false;
    this.groundY = 0.9; // default floor
  }

  update(position, delta, structures) {
    // gravity
    this.velocity.y += GRAVITY * delta;

    // proposed new position
    const next = position.clone().addScaledVector(this.velocity, delta);

    // floor collision
    let floorY = this.groundY;

    // check structure tops as floors
    for (const box of structures) {
      // is player above this box horizontally?
      if (
        next.x > box.min.x - PLAYER_RADIUS &&
        next.x < box.max.x + PLAYER_RADIUS &&
        next.z > box.min.z - PLAYER_RADIUS &&
        next.z < box.max.z + PLAYER_RADIUS
      ) {
        const top = box.max.y;
        const bottom = box.min.y;
        // landing on top
        if (position.y >= top - 0.1 && next.y < top + PLAYER_HEIGHT) {
          if (top > floorY) floorY = top;
        }
        // hitting side
        if (next.y + PLAYER_HEIGHT > bottom && next.y < box.max.y) {
          // rough side push — just stop horizontal component
          // (handled in player.js move)
        }
      }
    }

    if (next.y <= floorY + PLAYER_HEIGHT / 2) {
      next.y = floorY + PLAYER_HEIGHT / 2;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    position.copy(next);
  }

  jump() {
    if (this.onGround) {
      this.velocity.y = JUMP_FORCE;
      this.onGround = false;
    }
  }
}

window.Physics = Physics;
window.PLAYER_HEIGHT = PLAYER_HEIGHT;
window.GRAVITY = GRAVITY;
window.JUMP_FORCE = JUMP_FORCE;
