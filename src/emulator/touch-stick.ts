// The on-screen joystick (see SiTouchJoystick.svelte)

type Actions = Record<string, { press: number, release: number }>;

// Devices without a mouse or a trackpad most likely have no keyboard either. They start with the on-screen joystick.
export const defaultJoystick = () => matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys';

// Turns the position of the stick into the actions of a joystick. Only reports changes.
export class TouchStick {

    private x = 0;
    private y = 0;
    private fire = false;

    // The actions are the ones of the cursor keys and the space bar
    constructor(private actions: Actions, private trigger: (action: number) => void) { }

    // Both values are -1, 0, or 1
    move(x: number, y: number) {
        const { ArrowLeft, ArrowRight, ArrowUp, ArrowDown } = this.actions;
        if (x !== this.x) this.trigger(x < 0 ? ArrowLeft.press : x > 0 ? ArrowRight.press : ArrowLeft.release);
        if (y !== this.y) this.trigger(y < 0 ? ArrowUp.press : y > 0 ? ArrowDown.press : ArrowUp.release);
        this.x = x;
        this.y = y;
    }

    press(down: boolean) {
        if (down !== this.fire) this.trigger(down ? this.actions.Space.press : this.actions.Space.release);
        this.fire = down;
    }

    release() {
        this.move(0, 0);
        this.press(false);
    }
}
