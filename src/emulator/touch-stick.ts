// The on-screen joystick (see SiTouchJoystick.svelte)

import type { StickAction } from '../preferences.svelte';

// The numbers of the actions in the core
export type StickActions = Record<StickAction, { press: number, release: number }>;

// At the moment, the page is made for computers. The on-screen joystick is complete, but not offered.
export const offersTouchStick: boolean = false;

// Devices without a mouse or a trackpad most likely have no keyboard either. They start with the on-screen joystick.
export const defaultJoystick = () => offersTouchStick && matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'keys';

// Turns the position of the stick into the actions of a joystick. Only reports changes.
export class TouchStick {

    private x = 0;
    private y = 0;
    private fire = false;

    constructor(private actions: StickActions, private trigger: (action: number) => void) { }

    // Both values are -1, 0, or 1
    move(x: number, y: number) {
        const { left, right, up, down } = this.actions;
        if (x !== this.x) this.trigger(x < 0 ? left.press : x > 0 ? right.press : left.release);
        if (y !== this.y) this.trigger(y < 0 ? up.press : y > 0 ? down.press : up.release);
        this.x = x;
        this.y = y;
    }

    press(down: boolean) {
        if (down !== this.fire) this.trigger(down ? this.actions.fire.press : this.actions.fire.release);
        this.fire = down;
    }

    release() {
        this.move(0, 0);
        this.press(false);
    }
}
