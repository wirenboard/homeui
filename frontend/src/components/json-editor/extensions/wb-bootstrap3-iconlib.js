import { JSONEditor } from '@wirenboard/json-editor';
import './wb-icons.css';

const wbIconPrefix = 'wb-icon wb-icon-';
const wbIconMapping = {
  collapse: 'chevron-down',
  expand: 'chevron-right',
  delete: 'trash',
  edit: 'edit',
  add: 'plus',
  subtract: 'minus',
  cancel: 'floppy-x',
  save: 'floppy-check',
  moveup: 'arrow-up',
  moveright: 'arrow-right',
  movedown: 'arrow-down',
  moveleft: 'arrow-left',
  copy: 'clipboard-copy',
  clear: 'close-circle',
  time: 'clock',
  calendar: 'calendar',
  edit_properties: 'list',
  warning: 'danger',
};

const fontawesomeMapping = {
  wifi: 'fas fa-wifi',
  ethernet: 'fas fa-network-wired',
  modem: 'fas fa-signal',
  loopback: 'fas fa-sync-alt',
  'old-settings': 'fas fa-bars',
};

export function makeWbBootstrap3Iconlib() {
  return class extends JSONEditor.AbstractIconLib {
    getIconClass(key) {
      if (!key) {
        return null;
      }
      if (fontawesomeMapping[key]) {
        return fontawesomeMapping[key];
      }
      return wbIconMapping[key] ? wbIconPrefix + wbIconMapping[key] : null;
    }
  };
}
