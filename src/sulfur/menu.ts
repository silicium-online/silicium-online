import type { Icon } from './icons';

// The contents of a menu. An item without a text is a separator.
export type MenuItem = {
    text?: string,
    icon?: Icon,
    checked?: boolean,      // Undefined if the item has no checkmark
    enabled?: boolean,
    action?: () => void
};

export const separator: MenuItem = {};
