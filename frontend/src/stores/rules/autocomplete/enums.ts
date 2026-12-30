import type { CompletionSource } from '@codemirror/autocomplete';
import { type Device, commonCellTypes, type DevicesStore } from '@/stores/devices';
import { controlMetaKeys } from './meta-keys';
import { makeRuleTopicsSource } from './rule-topics';

const devMetaSource: CompletionSource = (context) => {
  const before = context.matchBefore(/dev\[\s*['"][^'"#/]+\/[^'"#/]+#\w*$/);
  if (!before) {
    return null;
  }

  return {
    from: before.from + before.text.indexOf('#') + 1,
    to: context.pos,
    options: controlMetaKeys,
  };
};

const makeDevTopicsSource = (topics: string[]): CompletionSource => {
  return (context) => {
    const before = context.matchBefore(/dev\[\s*(['"]?)([^'"]*)$/);
    if (!before) {
      return null;
    }

    const quote = before.text.match(/['"]/)?.[0];
    const from = before.from + before.text.lastIndexOf(quote ?? '[') + 1;

    return {
      from,
      to: context.pos,
      options: topics.map((topic) => ({
        label: topic,
        type: 'property',
        apply: quote ? topic : `"${topic}"`,
      })),
    };
  };
};

const makeDeviceSource = (devices: string[]): CompletionSource => {
  return (context) => {
    const before = context.matchBefore(/(?:getDevice|removeVirtualDevice)\(\s*(['"]?)([^'"]*)$/);
    if (!before) {
      return null;
    }

    const quote = before.text.match(/['"]/)?.[0];
    const from = before.from + before.text.lastIndexOf(quote ?? '(') + 1;

    return {
      from,
      to: context.pos,
      options: devices.map((dev) => ({
        label: dev,
        type: 'variable',
        apply: quote ? dev : `"${dev}"`,
      })),
    };
  };
};

const makeControlSource = (
  devices: Map<string, Device>,
  topics: string[] = [],
): CompletionSource => {
  const pattern
    = /(?:getDevice\(\s*(['"])([^'"]+)\1\)\??\.(?:getControl|removeControl)|(\.\s*)?getControl)\(\s*(['"]?)([^'"]*)$/;
  return (context) => {
    const before = context.matchBefore(pattern);
    if (!before) return null;

    const m = before.text.match(pattern);
    // The device in a variable is unknown here, its controls come from the types
    if (!m || m[3]) {
      return null;
    }

    const deviceId = m[2] || null;
    const quote = m[4] || null;

    let controls = [];
    if (!deviceId) {
      controls = topics;
    } else if (devices.get(deviceId)) {
      controls = devices.get(deviceId)!.getControls();
    }

    return {
      from: before.from + before.text.lastIndexOf(quote ?? '(') + 1,
      to: context.pos,
      options: controls.map((label) => ({
        label,
        type: 'property',
        apply: quote ? label : `"${label}"`,
      })),
    };
  };
};

const typeCompletionSource: CompletionSource = (context) => {
  const before = context.matchBefore(/(['"]?type['"]?\s*:\s*)(['"]?)([\w-]*)?$/);
  if (!before) {
    return null;
  }

  const match = before.text.match(/:\s*(['"]?)/);
  const quote = match ? match[1] : null;

  const from = before.from + before.text.lastIndexOf(quote || ':') + 1;

  return {
    from,
    to: context.pos,
    options: Array.from(commonCellTypes.keys()).map((label) => ({ label, type: 'enum' }))
      .map((c) => ({
        ...c,
        apply: quote ? c.label : ` "${c.label}"`,
      })),
  };
};

const makeTopicSource = (fnName: string, topics: string[]): CompletionSource => {
  return (context) => {
    const before = context.matchBefore(
      new RegExp(`${fnName}\\(\\s*(['"]?)([^'",)]*)$`),
    );
    if (!before) {
      return null;
    }

    const m = before.text.match(/['"]/);
    const quote = m ? m[0] : null;
    const from = before.from + before.text.lastIndexOf(quote || '(') + 1;

    return {
      from,
      to: context.pos,
      options: topics.map((topic) => ({
        label: topic,
        type: 'variable',
        apply: quote ? topic : `"${topic}"`,
      })),
    };
  };
};

export const getEnums = (devicesStore: DevicesStore) => {
  const devices = Array.from(devicesStore.filteredDevices.keys());
  const topics = devicesStore.filteredTopics.flatMap((g) => g.options.map((o) => o.value));

  return [
    typeCompletionSource,
    makeDeviceSource(devices),
    makeControlSource(devicesStore.devices, topics),
    // Must precede makeDevTopicsSource, which also matches text after "#".
    devMetaSource,
    makeDevTopicsSource(topics),
    makeRuleTopicsSource(topics),
    makeTopicSource('publish', topics),
    makeTopicSource('trackMqtt', topics),
    makeTopicSource('controlChanges(?:<[^()]*>)?', topics),
  ];
};
