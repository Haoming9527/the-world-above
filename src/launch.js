import './style.css';
import {appleDevice} from './base/budget.js';
import {recovery} from './view/recovery.js';

// Select the dependency graph before importing either simulation. A smaller
// framebuffer alone doesn't prevent the desktop city from being allocated.
const query=new URLSearchParams(location.search);
const pocket=query.has('safe')||query.has('phone')||appleDevice().handheld&&!query.has('full');
const start=pocket?import('./pocket/enter.js'):import('./main.js');
start.catch(error=>recovery(document.querySelector('#world'),document.querySelector('#curtain')).problem(error));
