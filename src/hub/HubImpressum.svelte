<!-- The legal notice. It is written in German, because German law requires it. -->
<script lang="ts">
    import SuButton from '../sulfur/SuButton.svelte';

    let { onclose }: { onclose: () => void } = $props();

    let dialog: HTMLDialogElement;
    $effect(() => dialog.showModal());
</script>

{#snippet heading(text: string)}<h2 class="mt-4 mb-1 font-bold first:mt-0">{text}</h2>{/snippet}

<dialog bind:this={dialog} lang="de" aria-labelledby="impressum-title" oncancel={(e) => { e.preventDefault(); onclose(); }}
        class="bg-surface border-surface-border text-primary m-auto max-h-[calc(100dvh-32px)] w-140 max-w-[calc(100vw-32px)] flex-col rounded-su border p-4 shadow-2xl backdrop:bg-black/40 open:flex">
    <div id="impressum-title" class="text-large font-bold">Impressum</div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (makes the text scrollable with the keyboard) -->
    <div tabindex="0" role="region" aria-labelledby="impressum-title" class="border-surface-border my-3 min-h-0 overflow-y-auto border-y py-3 leading-normal outline-none select-text">
        {@render heading('Kontakt')}
        <address class="not-italic">
            Prof. Dr. Dirk W. Hoffmann<br>
            Hochschule Karlsruhe<br>
            Moltkestraße 30<br>
            D - 76133 Karlsruhe<br>
            Germany<br>
            E-Mail: <a href="mailto:dirk.hoffmann@h-ka.de" class="underline">dirk.hoffmann@h-ka.de</a>
        </address>
        {@render heading('Datenschutz')}
        <p>
            Unsere Website kann ohne Registrierung besucht werden. Wir erheben keine personenbezogenen Daten, verwenden keine
            Cookies und erstellen keine Statistiken. Virtuelle Maschinen, Einstellungen und Dateien, die Sie öffnen, werden
            ausschließlich lokal in Ihrem Browser gespeichert und nicht übertragen. Sie können diese Daten jederzeit löschen,
            indem Sie die Websitedaten in Ihrem Browser entfernen.
        </p>
        {@render heading('Hosting')}
        <p>
            Diese Website wird auf Servern der GitHub Inc., 88 Colin P Kelly Jr. Street, San Francisco, CA 94107, USA, gehostet.
            GitHub kann beim Aufruf dieser Website technische Informationen einschließlich Ihrer IP-Adresse aufzeichnen. Weitere
            Informationen zum Umgang mit Nutzerdaten finden Sie in der
            <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener" class="underline">Datenschutzerklärung von GitHub</a>.
        </p>
    </div>
    <div class="flex justify-end"><SuButton accent onclick={onclose}>OK</SuButton></div>
</dialog>
