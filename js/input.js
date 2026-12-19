export class InputController {
  constructor(joystickBase, joystickStick, sprintBtn, jumpBtn, callbacks = {}) {
    this.keys = new Set();
    this.joystickBase = joystickBase;
    this.joystickStick = joystickStick;
    this.sprintBtn = sprintBtn;
    this.jumpBtn = jumpBtn;
    this.callbacks = callbacks;

    this.joyActive = false;
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.sprintToggled = false;
    this.jumpQueued = false;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onJoyDown = this._handleJoyDown.bind(this);
    this._onJoyMove = this._handleJoyMove.bind(this);
    this._onJoyUp = this._handleJoyUp.bind(this);
    this._onSprintClick = this._handleSprintClick.bind(this);
    this._onJumpClick = this._handleJumpClick.bind(this);

    this.bind();
  }

  bind() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    this.joystickBase.addEventListener('pointerdown', this._onJoyDown);
    window.addEventListener('pointermove', this._onJoyMove);
    window.addEventListener('pointerup', this._onJoyUp);
    window.addEventListener('pointercancel', this._onJoyUp);

    this.sprintBtn.addEventListener('click', this._onSprintClick);
    this.jumpBtn.addEventListener('click', this._onJumpClick);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);

    this.joystickBase.removeEventListener('pointerdown', this._onJoyDown);
    window.removeEventListener('pointermove', this._onJoyMove);
    window.removeEventListener('pointerup', this._onJoyUp);
    window.removeEventListener('pointercancel', this._onJoyUp);

    this.sprintBtn.removeEventListener('click', this._onSprintClick);
    this.jumpBtn.removeEventListener('click', this._onJumpClick);
  }

  _handleKeyDown(event) {
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = event.code;
    if (code === 'Space' || code.startsWith('Arrow')) {
      event.preventDefault();
    }

    if (code === 'Space' && !event.repeat) {
      this.jumpQueued = true;
    } else if (code === 'KeyC' && !event.repeat && this.callbacks.onToggleCamera) {
      this.callbacks.onToggleCamera();
    } else if (code === 'Tab' && !event.repeat && this.callbacks.onSwitchCharacter) {
      event.preventDefault();
      this.callbacks.onSwitchCharacter();
    }

    this.keys.add(code);
  }

  _handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  _handleBlur() {
    this.keys.clear();
    this._resetJoystick();
  }

  _handleJoyDown(event) {
    event.preventDefault();
    event.stopPropagation();
    this.joyActive = true;
    this.joyPointerId = event.pointerId;
    this._updateJoystick(event.clientX, event.clientY);
  }

  _handleJoyMove(event) {
    if (!this.joyActive || event.pointerId !== this.joyPointerId) return;
    this._updateJoystick(event.clientX, event.clientY);
  }

  _handleJoyUp(event) {
    if (!this.joyActive || event.pointerId !== this.joyPointerId) return;
    this._resetJoystick();
  }

  _updateJoystick(clientX, clientY) {
    const rect = this.joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = rect.width * 0.36;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    this.joyX = maxRadius > 0 ? dx / maxRadius : 0;
    this.joyY = maxRadius > 0 ? dy / maxRadius : 0;
    this.joystickStick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  _resetJoystick() {
    this.joyActive = false;
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.joystickStick.style.transform = 'translate(0px, 0px)';
  }

  _handleSprintClick() {
    this.sprintToggled = !this.sprintToggled;
    this.sprintBtn.setAttribute('aria-pressed', String(this.sprintToggled));
  }

  _handleJumpClick() {
    this.jumpQueued = true;
  }

  consumeJump() {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  getMovement() {
    let x = this.joyX;
    let z = this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;

    const mag = Math.hypot(x, z);
    if (mag > 1) {
      x /= mag;
      z /= mag;
    }

    const sprint =
      this.sprintToggled ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');

    return {
      x,
      z,
      magnitude: Math.min(1, mag),
      sprint,
    };
  }
}
