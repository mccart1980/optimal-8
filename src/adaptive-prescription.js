// Browser wrapper validates the exercise catalogue against the real library.
// The exact same deterministic prescription generator is used by the local
// authenticated coach authoring service; it has no Vite/raw-file imports.
import {libEntry} from './library.js';
import {createAdaptivePrescription as createPrescription} from './adaptive-prescription-core.js';
import {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
export {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
export {suggestProgress,doseForReadiness} from './adaptive-prescription-core.js';
export function validateAdaptiveCatalogue(){for(const ex of ADAPTIVE_CATALOG)if(!libEntry(ex.name))throw Error('Missing exercise-library entry: '+ex.name);return true;}
export function createAdaptivePrescription(raw){validateAdaptiveCatalogue();return createPrescription(raw);}
