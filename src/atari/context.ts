// Hands the machine of a window over to its components. Several machines may be open at the same time.

import { createContext } from 'svelte';
import type { Actions } from './Si2600Actions.svelte';
import type { Atari } from './atari.svelte';

export const [useAtari, provideAtari] = createContext<{ atari: Atari, actions: Actions }>();
