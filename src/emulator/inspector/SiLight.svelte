<!-- Shows the state of a line -->
<script lang="ts">
    let { name, on, small = false }: { name: string, on: boolean, small?: boolean } = $props();
</script>

<span class="flex items-center gap-1 whitespace-nowrap {small ? 'text-small' : ''}" role="img" aria-label="{name}: {on ? 'on' : 'off'}">
    <span class="{small ? 'size-2.5' : 'size-3'} shrink-0 rounded-[3px] border {on ? 'bg-accent border-accent' : 'bg-inset border-inset-border'}"></span>{name}
</span>
