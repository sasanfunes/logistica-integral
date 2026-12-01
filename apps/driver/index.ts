import { registerRootComponent } from 'expo';
import { App } from './src/App';
import { initSentry, wrapWithSentry } from './src/sentry';

initSentry();
registerRootComponent(wrapWithSentry(App));
