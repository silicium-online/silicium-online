// What the frame of an inspector has to know about an emulator

// The ways to continue for a moment while the machine is paused. The numbers are the ones of the core.
export const steps = { into: 0, over: 1, cycle: 2, line: 3, frame: 4 };
export type Step = keyof typeof steps;

export type Position = { line: number, cycle: number };

export interface Debugger {
    readonly poweredOn: boolean;
    readonly paused: boolean;
    runOrPause(): void;
    step(kind: Step): void;
    readonly stepsCycles: boolean;                              // The core can stop in the middle of an instruction
    releaseKeys(): void;                                        // From now on, the keys belong to the inspector
    readonly inspector: {
        readonly beam: Position & { frame: number },
        readonly trap: Position & { enabled: boolean },         // Pauses the machine when the beam reaches the position
        setTrap(trap: Partial<Position & { enabled: boolean }>): void
    };
}
