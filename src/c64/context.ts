// Hands the machine of a window over to its components. Several machines may be open at the same time.

import { createContext } from 'svelte';
import type { Actions } from './SiC64Actions.svelte';
import type { C64 } from './c64.svelte';

export const [useC64, provideC64] = createContext<{ c64: C64, actions: Actions }>();
