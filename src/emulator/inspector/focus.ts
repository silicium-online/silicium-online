// Called when the user clicks into an inspector. Buttons don't take the focus. Otherwise, Space and Return would press them
// again, and some browsers don't focus them anyway.
export function takeFocus(e: MouseEvent & { currentTarget: HTMLElement }) {
    if ((e.target as Element).closest('input, select')) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
}
