import {
  EventKeyboard,
  EventMouse,
  EventTouch,
  Input,
  KeyCode,
  Vec3,
  input,
} from 'cc';

export interface InputManagerConfig {
  width: number;
  height: number;
  getWidth: () => number;
  getHeight: () => number;
}

export interface InputManagerCallbacks {
  onFire: () => void;
  onLevelChange: (delta: number) => void;
  onLevelDirect: (level: number) => void;
  onResetGame: () => void;
  onAimMoved: () => void;
}

export class InputManager {
  aimPoint: Vec3 = new Vec3(0, 0, 0);
  holdingFire = false;

  private config: InputManagerConfig;
  private callbacks: InputManagerCallbacks | null = null;
  private portraitBlocked = false;
  private blockingOverlayOpen = false;
  private initialized = false;

  constructor(config: InputManagerConfig) {
    this.config = config;
  }

  setCallbacks(callbacks: InputManagerCallbacks): void {
    this.callbacks = callbacks;
  }

  setInitialized(value: boolean): void {
    this.initialized = value;
  }

  enable(): void {
    input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.on(Input.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
  }

  disable(): void {
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.off(Input.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
  }

  setPortraitBlocked(blocked: boolean): void {
    this.portraitBlocked = blocked;
  }

  setBlockingOverlay(open: boolean): void {
    this.blockingOverlayOpen = open;
  }

  toLocal(x: number, y: number): Vec3 {
    const w = this.config.getWidth();
    const h = this.config.getHeight();
    return new Vec3(x - w / 2, y - h / 2, 0);
  }

  isHudControlPoint(point: Vec3): boolean {
    const h = this.config.getHeight();
    const w = this.config.getWidth();
    const bottomSafe = -h / 2 + 132;
    const topSafe = h / 2 - 174;
    const rightSafe = w / 2 - 188;
    const multiplierControls = point.y < bottomSafe && Math.abs(point.x) < 390;
    const skillButton = point.y < bottomSafe && point.x > 330;
    const topRightButtons = point.x > rightSafe && point.y > topSafe - 92;
    const missionPanel = Math.abs(point.x) < 400 && point.y > h / 2 - 170 && point.y < h / 2 - 90;
    return multiplierControls || skillButton || topRightButtons || missionPanel;
  }

  private onMouseMove(event: EventMouse): void {
    if (this.portraitBlocked || this.blockingOverlayOpen) {
      return;
    }
    this.aimPoint = this.toLocal(event.getUILocationX(), event.getUILocationY());
    this.callbacks?.onAimMoved();
  }

  private onMouseDown(event: EventMouse): void {
    if (!this.initialized || this.portraitBlocked || this.blockingOverlayOpen || event.getButton() !== EventMouse.BUTTON_LEFT) {
      return;
    }
    const localPoint = this.toLocal(event.getUILocationX(), event.getUILocationY());
    if (this.isHudControlPoint(localPoint)) {
      return;
    }
    this.aimPoint = localPoint;
    this.callbacks?.onAimMoved();
    this.holdingFire = true;
    this.callbacks?.onFire();
  }

  private onMouseUp(event: EventMouse): void {
    if (event.getButton() === EventMouse.BUTTON_LEFT) {
      this.holdingFire = false;
    }
  }

  private onMouseWheel(event: EventMouse): void {
    if (!this.initialized || this.portraitBlocked || this.blockingOverlayOpen) {
      return;
    }
    this.callbacks?.onLevelChange(event.getScrollY() > 0 ? 1 : -1);
  }

  private onTouchStart(event: EventTouch): void {
    if (!this.initialized || this.portraitBlocked || this.blockingOverlayOpen) {
      return;
    }
    const location = event.getUILocation();
    const localPoint = this.toLocal(location.x, location.y);
    if (this.isHudControlPoint(localPoint)) {
      return;
    }
    this.aimPoint = localPoint;
    this.callbacks?.onAimMoved();
    this.holdingFire = true;
    this.callbacks?.onFire();
  }

  private onTouchMove(event: EventTouch): void {
    if (this.portraitBlocked || this.blockingOverlayOpen) {
      return;
    }
    const location = event.getUILocation();
    this.aimPoint = this.toLocal(location.x, location.y);
    this.callbacks?.onAimMoved();
  }

  private onTouchEnd(): void {
    this.holdingFire = false;
  }

  private onKeyDown(event: EventKeyboard): void {
    if (!this.initialized || this.portraitBlocked || this.blockingOverlayOpen) {
      return;
    }
    if (event.keyCode === KeyCode.KEY_R) {
      this.callbacks?.onResetGame();
      return;
    }

    const levelByKey: Record<number, number> = {
      [KeyCode.DIGIT_1]: 1,
      [KeyCode.DIGIT_2]: 2,
      [KeyCode.DIGIT_3]: 3,
      [KeyCode.DIGIT_4]: 4,
      [KeyCode.DIGIT_5]: 5,
      [KeyCode.DIGIT_6]: 6,
      [KeyCode.DIGIT_7]: 7,
      [KeyCode.DIGIT_8]: 8,
      [KeyCode.DIGIT_9]: 9,
      [KeyCode.DIGIT_0]: 10,
    };

    if (levelByKey[event.keyCode]) {
      this.callbacks?.onLevelDirect(levelByKey[event.keyCode]);
    }
  }
}
