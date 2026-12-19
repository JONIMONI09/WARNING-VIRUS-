export class InputController {
  constructor(elements, callbacks = {}) {
    this.keys = new Set();
    this.el = elements;
    this.callbacks = callbacks;

    this.joyActive = false;
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.sprintToggled = false;
    this.jumpQueued = false;
    this.attackQueued = false;
    this.attackHeld = false;
    this.ultraQueued = false;
    this.interactQueued = false;

    this._canvasDownPos = null;
    this._canvasDownTime = 0;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onJoyDown = this._handleJoyDown.bind(this);
    this._onJoyMove = this._handleJoyMove.bind(this);
    this._onJoyUp = this._handleJoyUp.bind(this);
    this._onSprintClick = this._handleSprintClick.bind(this);
    this._onJumpClick = this._handleJumpClick.bind(this);
    this._onAttackDown = this._handleAttackDown.bind(this);
    this._onAttackUp = this._handleAttackUp.bind(this);
    this._onUltraClick = this._handleUltraClick.bind(this);
    this._onTalkClick = this._handleTalkClick.bind(this);
    this._onCanvasPointerDown = this._handleCanvasPointerDown.bind(this);
    this._onCanvasPointerUp = this._handleCanvasPointerUp.bind(this);

    this.bind();
  }

  bind() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    this.el.joystickBase.addEventListener('pointerdown', this._onJoyDown);
    window.addEventListener('pointermove', this._onJoyMove);
    window.addEventListener('pointerup', this._onJoyUp);
    window.addEventListener('pointercancel', this._onJoyUp);

    this.el.btnSprint.addEventListener('click', this._onSprintClick);
    this.el.btnJump.addEventListener('click', this._onJumpClick);
    this.el.btnAttack.addEventListener('pointerdown', this._onAttackDown);
    window.addEventListener('pointerup', this._onAttackUp);
    window.addEventListener('pointercancel', this._onAttackUp);
    this.el.btnUltra.addEventListener('click', this._onUltraClick);
    this.el.btnTalk.addEventListener('click', this._onTalkClick);

    this.el.canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
    this.el.canvas.addEventListener('pointerup', this._onCanvasPointerUp);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);

    this.el.joystickBase.removeEventListener('pointerdown', this._onJoyDown);
    window.removeEventListener('pointermove', this._onJoyMove);
    window.removeEventListener('pointerup', this._onJoyUp);
    window.removeEventListener('pointercancel', this._onJoyUp);

    this.el.btnSprint.removeEventListener('click', this._onSprintClick);
    this.el.btnJump.removeEventListener('click', this._onJumpClick);
    this.el.btnAttack.removeEventListener('pointerdown', this._onAttackDown);
    window.removeEventListener('pointerup', this._onAttackUp);
    window.removeEventListener('pointercancel', this._onAttackUp);
    this.el.btnUltra.removeEventListener('click', this._onUltraClick);
    this.el.btnTalk.removeEventListener('click', this._onTalkClick);

    this.el.canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
    this.el.canvas.removeEventListener('pointerup', this._onCanvasPointerUp);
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
    } else if ((code === 'KeyJ' || code === 'KeyF') && !event.repeat) {
      this.attackQueued = true;
    } else if ((code === 'KeyU' || code === 'KeyQ') && !event.repeat) {
      this.ultraQueued = true;
    } else if (code === 'KeyR' && !event.repeat && this.callbacks.onMissile) {
      this.callbacks.onMissile();
    } else if (code === 'KeyV' && !event.repeat && this.callbacks.onToggleVehicle) {
      this.callbacks.onToggleVehicle();
    } else if (code === 'KeyE' && !event.repeat) {
      this.interactQueued = true;
    } else if (code === 'KeyC' && !event.repeat && this.callbacks.onToggleCamera) {
      this.callbacks.onToggleCamera();
    } else if (code === 'KeyB' && !event.repeat && this.callbacks.onToggleUpgrades) {
      this.callbacks.onToggleUpgrades();
    } else if (code === 'Tab' && !event.repeat && this.callbacks.onSwitchCharacter) {
      event.preventDefault();
      this.callbacks.onSwitchCharacter();
    } else if (code === 'KeyM' && !event.repeat && this.callbacks.onToggleMenu) {
      this.callbacks.onToggleMenu();
    } else if (code === 'Escape' && !event.repeat && this.callbacks.onEscape) {
      this.callbacks.onEscape();
    } else if (!event.repeat && this.callbacks.onWeaponHotkey) {
      if (code === 'Digit1') this.callbacks.onWeaponHotkey(1);
      else if (code === 'Digit2') this.callbacks.onWeaponHotkey(2);
      else if (code === 'Digit3') this.callbacks.onWeaponHotkey(3);
      else if (code === 'Digit4') this.callbacks.onWeaponHotkey(4);
    }

    this.keys.add(code);
  }

  _handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  _handleBlur() {
    this.keys.clear();
    this.attackHeld = false;
    this._canvasDownPos = null;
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
    const rect = this.el.joystickBase.getBoundingClientRect();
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
    this.el.joystickStick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  _resetJoystick() {
    this.joyActive = false;
    this.joyPointerId = null;
    this.joyX = 0;
    this.joyY = 0;
    this.el.joystickStick.style.transform = 'translate(0px, 0px)';
  }

  _handleSprintClick() {
    this.sprintToggled = !this.sprintToggled;
    this.el.btnSprint.setAttribute('aria-pressed', String(this.sprintToggled));
  }

  _handleJumpClick() {
    this.jumpQueued = true;
  }

  _handleAttackDown(event) {
    event.preventDefault();
    this.attackQueued = true;
    this.attackHeld = true;
  }

  _handleAttackUp() {
    this.attackHeld = false;
  }

  _handleUltraClick() {
    this.ultraQueued = true;
  }

  _handleTalkClick() {
    this.interactQueued = true;
  }

  _handleCanvasPointerDown(event) {
    if (event.button !== 0) return;
    this._canvasDownPos = { x: event.clientX, y: event.clientY };
    this._canvasDownTime = performance.now();
  }

  _handleCanvasPointerUp(event) {
    if (!this._canvasDownPos || event.button !== 0) return;
    const dist = Math.hypot(
      event.clientX - this._canvasDownPos.x,
      event.clientY - this._canvasDownPos.y
    );
    const dt = performance.now() - this._canvasDownTime;
    this._canvasDownPos = null;
    // Quick left click (not a camera drag) fires immediately on PC & tap-to-shoot on touch
    if (dist < 7 && dt < 280) {
      this.attackQueued = true;
    }
  }

  consumeJump() {
    const v = this.jumpQueued;
    this.jumpQueued = false;
    return v;
  }

  consumeAttack() {
    const held = this.attackHeld || this.keys.has('KeyF') || this.keys.has('KeyJ');
    const v = this.attackQueued || held;
    this.attackQueued = false;
    return v;
  }

  consumeUltra() {
    const v = this.ultraQueued;
    this.ultraQueued = false;
    return v;
  }

  consumeInteract() {
    const v = this.interactQueued;
    this.interactQueued = false;
    return v;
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
