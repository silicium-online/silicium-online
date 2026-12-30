// Controls a mouse with the fingers. The screen works like a trackpad:
//
//     Slide                        Moves the mouse
//     Tap                          Clicks the left button
//     Tap, then touch and slide    Holds the left button down while moving
//     Tap with two fingers         Clicks the right button
//     Slide with two fingers       Holds the right button down while moving, e.g., to use the menus of the Amiga

const left = 0;
const right = 2;

const tolerance = 8;            // A finger never lies completely still
const tapTime = 300;            // Milliseconds
const minClickTime = 60;        // Programs may overlook a click that is shorter than a few frames

export class TouchMouse {

    private fingers = new Map<number, { x: number, y: number }>();
    private count = 0;                  // The highest number of fingers since the screen has been touched
    private start = 0;
    private lastTap = -Infinity;
    private isMoving = false;
    private distance = { x: 0, y: 0 };  // Covered before the finger was considered to be moving
    private lastMove = 0;
    private held?: number;              // The button that is held down as long as a finger touches the screen
    private pressed = new Map<number, { since: number, timer?: number }>();

    constructor(private onmove: (dx: number, dy: number) => void, private onbutton: (button: number, down: boolean) => void) { }

    down({ pointerId, clientX: x, clientY: y, timeStamp }: PointerEvent) {

        this.fingers.set(pointerId, { x, y });
        this.count = Math.max(this.count, this.fingers.size);
        if (this.fingers.size > 1) return;

        this.count = 1;
        this.start = this.lastMove = timeStamp;
        this.isMoving = false;
        this.distance = { x: 0, y: 0 };
        if (timeStamp - this.lastTap < tapTime) this.hold(left);
    }

    move({ pointerId, clientX: x, clientY: y, timeStamp }: PointerEvent) {

        const finger = this.fingers.get(pointerId);
        if (!finger) return;
        let [dx, dy] = [x - finger.x, y - finger.y];
        finger.x = x;
        finger.y = y;

        // The other fingers only select the button
        if (pointerId !== this.fingers.keys().next().value) return;

        if (!this.isMoving) {
            this.distance = { x: this.distance.x + dx, y: this.distance.y + dy };
            ({ x: dx, y: dy } = this.distance);
            if (Math.hypot(dx, dy) < tolerance) return;
            this.isMoving = true;
            if (this.count > 1 && this.held === undefined) this.hold(right);
        }

        // Quick movements cover a longer distance
        const speed = Math.hypot(dx, dy) / Math.max(1, timeStamp - this.lastMove);
        const factor = Math.max(1, Math.min(2.5, 0.8 + speed));
        this.lastMove = timeStamp;
        this.onmove(dx * factor, dy * factor);
    }

    // Also called if the browser has taken over the gesture. This is no tap.
    up({ pointerId, timeStamp }: PointerEvent, cancelled = false) {

        if (!this.fingers.delete(pointerId) || this.fingers.size > 0) return;
        const isTap = !cancelled && !this.isMoving && timeStamp - this.start < tapTime;
        const button = this.held ?? (isTap ? this.count > 1 ? right : left : undefined);
        if (this.held === undefined && button !== undefined) this.press(button);
        if (button !== undefined) this.release(button);
        this.held = undefined;
        this.lastTap = isTap && button === left ? timeStamp : -Infinity;
    }

    private hold(button: number) {
        this.held = button;
        this.press(button);
    }

    private press(button: number) {

        // The previous click may not be finished yet
        const previous = this.pressed.get(button);
        if (previous) {
            clearTimeout(previous.timer);
            this.onbutton(button, false);
        }
        this.pressed.set(button, { since: performance.now() });
        this.onbutton(button, true);
    }

    private release(button: number) {
        const state = this.pressed.get(button);
        if (!state) return;
        state.timer = window.setTimeout(() => {
            this.pressed.delete(button);
            this.onbutton(button, false);
        }, Math.max(0, minClickTime - (performance.now() - state.since)));
    }
}
