// Expone el núcleo de cálculos y la mezcla de datos a la app antigua (app.js) como window.FPCore.
import * as finance from './finance';
import { mergeStates, same } from './sync';
const core = { ...finance, mergeStates, same };
(window as unknown as { FPCore: typeof core }).FPCore = core;
