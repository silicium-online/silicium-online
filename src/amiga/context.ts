// Hands the machine of a window over to its components. Several machines may be open at the same time.

import { createContext } from 'svelte';
import type { Actions } from './SiAmActions.svelte';
import type { Amiga } from './amiga.svelte';

export const [useAmiga, provideAmiga] = createContext<{ amiga: Amiga, actions: Actions }>();
