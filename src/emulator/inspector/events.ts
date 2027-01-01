// The state of an event slot. Only pending events have a trigger.
export type Event = { slot: string, name: string, trigger?: { clock: string, frame: number, line: number, cycle: number, due: number } };

// Reads the table returned by getEvents(). The first row consists of the clocks.
export const readEvents = ([clocks, ...slots]: string[][]) => ({
    clocks,
    slots: slots.map(([slot, name, clock, ...rest]): Event => {
        const [frame, line, cycle, due] = rest.map(Number);
        return { slot, name, trigger: clock ? { clock, frame, line, cycle, due } : undefined };
    })
});
