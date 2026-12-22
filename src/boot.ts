// Entry point: brings in the shared preview data first, because some modules read it once on load
// (for example the signed-in account), then starts the app.
import { startSharedStore } from './sharedStore'

startSharedStore().finally(() => import('./main'))
