// The state of a chip arrives as a list of numbers. They are read one by one.
export class Values {
    private pos = 0;
    constructor(private readonly values: Float64Array) { }
    next = () => this.values[this.pos++];
    flag = () => !!this.next();
    list = (count: number) => Array.from({ length: count }, this.next);
    color = () => '#' + this.next().toString(16).padStart(6, '0');
}

// Shown until the first values arrive
export const noValues = (size: number) => new Values(new Float64Array(size));

export const times = <T>(count: number, read: () => T) => Array.from({ length: count }, read);
