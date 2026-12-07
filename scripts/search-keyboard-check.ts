import { searchKeyboardOpen, searchPaneHeight } from '../lib/scan/searchKeyboard';

if (searchKeyboardOpen({ focused: false, layoutHeight: 824, viewportHeight: 460 })) {
  throw new Error('blurred search stayed compact');
}
if (!searchKeyboardOpen({ focused: true, layoutHeight: 824, viewportHeight: 460 })) {
  throw new Error('44% keyboard was missed');
}
if (!searchKeyboardOpen({ focused: true, layoutHeight: 824, viewportHeight: 650, viewportOffsetTop: 0 })) {
  throw new Error('150px gap was missed');
}
if (searchKeyboardOpen({ focused: true, layoutHeight: 824, viewportHeight: 800, viewportOffsetTop: 0 })) {
  throw new Error('rotation was treated as the keyboard');
}
if (!searchKeyboardOpen({ focused: true, layoutHeight: 824, viewportHeight: null })) {
  throw new Error('missing visualViewport did not use focus');
}
const pane = searchPaneHeight(96, 460);
if (pane !== 364) throw new Error(`pane height ${pane}`);

console.log('search keyboard checks ok');
