import { mount } from 'svelte';
import '../app.css';
import SiPlayer from './SiPlayer.svelte';

mount(SiPlayer, { target: document.getElementById('app')! });

// The program is part of the address
addEventListener('hashchange', () => location.reload());
