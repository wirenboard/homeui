import { makeObservable, computed, observable, action } from 'mobx';
import i18n from '@/i18n/config';
import { languages } from '@/i18n/languages';
import { compareFirmware, firmwareIsNewerOrEqual } from '@/stores/device-manager';
import {
  type JsonSchema,
  type JsonObject,
  ObjectStore,
  type StringStore,
  type ArrayStore,
  StoreBuilder,
  Translator,
} from '@/stores/json-schema-editor';
import { isNumberOrExact } from '@/utils/exact-number';
import type {
  WbDeviceParametersGroup,
  WbDeviceTemplateChannel,
  WbDeviceTemplateParameter,
  WbDeviceTemplate,
  WbDeviceTemplateChannelSettings,
} from '../../types';
import { WbDeviceChannelEditor } from './channel-editor-store';
import { Conditions } from './conditions';
import { WbDeviceParameterEditor } from './parameter-editor-store';

// Template declarations with the same id are variants of one group: they differ in fw and
// description, the rest of the properties is the same, so it is taken from the first declaration
export class WbDeviceParameterEditorsGroup {
  public properties: WbDeviceParametersGroup;
  public subgroups: WbDeviceParameterEditorsGroup[] = [];
  public parameters: WbDeviceParameterEditor[] = [];
  public channels: WbDeviceChannelEditor[] = [];

  private _variants: WbDeviceParametersGroup[];
  // Until the device firmware is read the newest variant is shown
  private _variantForFirmware?: WbDeviceParametersGroup;

  constructor(properties: WbDeviceParametersGroup) {
    this.properties = properties;
    this._variants = [properties];

    makeObservable<WbDeviceParameterEditorsGroup, '_variantForFirmware'>(this, {
      _variantForFirmware: observable.ref,
      description: computed,
      isEnabledByCondition: computed,
      isDirty: computed,
      hasErrors: computed,
      hasBadValuesFromRegisters: computed,
      addVariant: action,
      setFirmwareInDevice: action,
    });
  }

  get description() {
    return (this._variantForFirmware ?? this._variants.at(-1)).description;
  }

  get isEnabledByCondition() {
    return this.parameters.some((param) => param.isEnabledByCondition)
      || this.subgroups.some((group) => group.isEnabledByCondition)
      || this.channels.some((channel) => channel.isEnabledByCondition);
  }

  get hasErrors() {
    return this.parameters.some((param) => param.isEnabledByCondition && param.hasErrors)
      || this.subgroups.some((group) => group.isEnabledByCondition && group.hasErrors)
      || this.channels.some((channel) => channel.isEnabledByCondition && channel.hasErrors);
  }

  get hasBadValuesFromRegisters() {
    return this.parameters.some((param) => param.isEnabledByCondition && param.hasBadValueFromRegisters)
      || this.subgroups.some((group) => group.isEnabledByCondition && group.hasBadValuesFromRegisters);
  }

  get isDirty() {
    return this.parameters.some((param) => param.isConfigChanged)
      || this.subgroups.some((group) => group.isDirty)
      || this.channels.some((channel) => channel.isDirty);
  }

  addSubgroup(group: WbDeviceParameterEditorsGroup) {
    this.subgroups.push(group);
  }

  addParameter(parameter: WbDeviceParameterEditor) {
    this.parameters.push(parameter);
  }

  addChannel(channel: WbDeviceChannelEditor) {
    this.channels.push(channel);
  }

  addVariant(properties: WbDeviceParametersGroup) {
    this._variants.push(properties);
    this._variants.sort((a, b) => compareFirmware(a.fw, b.fw));
  }

  // The newest variant supported by the device firmware, the oldest one when none is supported
  setFirmwareInDevice(fw?: string) {
    const supported = this._variants.filter((variant) => firmwareIsNewerOrEqual(variant.fw, fw));
    this._variantForFirmware = supported.at(-1) ?? this._variants[0];
  }

  setDefault() {
    this.parameters.forEach((param) => param.setDefault());
    this.channels.forEach((channel) => channel.setDefault());
    this.subgroups.forEach((group) => group.setDefault());
  }

  commit() {
    this.parameters.forEach((param) => param.commit());
    this.channels.forEach((channel) => channel.commit());
    this.subgroups.forEach((group) => group.commit());
  }
}

export class DeviceSettingsObjectStore {
  public commonParams: ObjectStore;
  public customChannels?: ArrayStore;
  public topLevelGroup: WbDeviceParameterEditorsGroup;
  public schemaTranslator: Translator;

  private _parametersByName = new Map<string, WbDeviceParameterEditor>();
  private _groupsByName = new Map<string, WbDeviceParameterEditorsGroup>();
  private _conditions: Conditions = new Conditions();

  constructor(jsonSchema: JsonSchema, userDefinedConfig: JsonObject) {
    const deviceTemplate = (jsonSchema.device as WbDeviceTemplate) ?? {};
    this.schemaTranslator = new Translator();
    this.schemaTranslator.addTranslations(jsonSchema.translations);
    this.schemaTranslator.addTranslations(deviceTemplate.translations);
    this.schemaTranslator.addTranslations(Object.fromEntries(languages.map(({ code }) => [code, {
      'using Fast Modbus': i18n.t('device-manager.labels.using-fast-modbus', { lng: code }),
    }])));
    let customChannels: unknown[] = [];
    let templateChannels: unknown[] = [];
    if (
      typeof userDefinedConfig === 'object' &&
      userDefinedConfig !== null &&
      Array.isArray(userDefinedConfig.channels)
    ) {
      const channels = userDefinedConfig.channels as unknown[];
      channels.forEach((ch) => {
        const channelAsObject = ch as Record<string, any>;
        if (typeof channelAsObject === 'object' && channelAsObject !== null) {
          if (Object.hasOwn(channelAsObject, 'address') || Object.hasOwn(channelAsObject, 'write_address')) {
            customChannels.push(channelAsObject);
          } else {
            templateChannels.push(channelAsObject);
          }
        }
      });
    }

    const configForCommonParams = { ...userDefinedConfig, channels: customChannels };
    this.commonParams = new ObjectStore(jsonSchema, configForCommonParams, false, new StoreBuilder());
    this.customChannels = this.commonParams.getParamByKey('channels')?.store as ArrayStore;
    this.commonParams.removeParamByKey('channels');

    this._buildGroups(deviceTemplate);
    this._buildParameters(deviceTemplate, userDefinedConfig);
    this._buildChannels(deviceTemplate, templateChannels);

    makeObservable(this, {
      value: computed,
      hasErrors: computed,
      hasBadValuesFromRegisters: computed,
      isDirty: computed,
    });
  }

  _buildGroups(deviceTemplate: WbDeviceTemplate) {
    this.topLevelGroup = new WbDeviceParameterEditorsGroup({ id: 'topLevelGroup' });

    deviceTemplate.groups?.forEach((groupProps) => {
      const group = this._groupsByName.get(groupProps.id);
      if (group) {
        group.addVariant(groupProps);
        return;
      }
      this._groupsByName.set(groupProps.id, new WbDeviceParameterEditorsGroup(groupProps));
    });

    this._groupsByName.forEach((group, _name) => {
      if (group.properties.group) {
        const parentGroup = this._groupsByName.get(group.properties.group);
        if (parentGroup) {
          parentGroup.addSubgroup(group);
          return;
        }
      }
      this.topLevelGroup.addSubgroup(group);
    });

    this._groupsByName.set(this.topLevelGroup.properties.id, this.topLevelGroup);

    this._groupsByName.forEach((group, _name) => {
      group.subgroups.sort((a, b) => {
        return (a.properties.order ?? 0) - (b.properties.order ?? 0);
      });
    });
  }

  _addParameter(parameter: WbDeviceTemplateParameter, userDefinedConfig: unknown) {
    let parameterEditor = this._parametersByName.get(parameter.id);
    if (parameterEditor) {
      parameterEditor.addVariant(parameter, userDefinedConfig, this._parametersByName, this._conditions);
      return;
    }
    parameterEditor = new WbDeviceParameterEditor(
      parameter,
      userDefinedConfig,
      this._parametersByName,
      this._conditions,
    );
    this._parametersByName.set(parameter.id, parameterEditor);
    if (parameter.group && this._groupsByName.has(parameter.group)) {
      this._groupsByName.get(parameter.group)?.addParameter(parameterEditor);
    } else {
      this.topLevelGroup.addParameter(parameterEditor);
    }
  }

  _buildParameters(deviceTemplate: WbDeviceTemplate, userDefinedConfig: unknown) {
    if (!deviceTemplate.parameters) {
      return;
    }
    deviceTemplate.parameters.forEach((parameter) => {
      this._addParameter(parameter, userDefinedConfig);
    });

    this._groupsByName.forEach((group, _name) => {
      group.parameters.sort((a, b) => a.order - b.order);
    });
  }

  _buildChannels(deviceTemplate: WbDeviceTemplate, configuredChannels: unknown[]) {
    if (!deviceTemplate.channels) {
      return;
    }
    const initialChannelsByName: Record<string, WbDeviceTemplateChannel> = {};
    if (Array.isArray(configuredChannels)) {
      configuredChannels.forEach((channel) => {
        if (typeof channel === 'object' && channel !== null && Object.hasOwn(channel, 'name')) {
          initialChannelsByName[(channel as WbDeviceTemplateChannel).name] = channel as WbDeviceTemplateChannel;
        }
      });
    }
    deviceTemplate.channels.forEach((channel) => {
      if (channel.hidden) {
        return;
      }
      const channelEditor = new WbDeviceChannelEditor(
        channel,
        initialChannelsByName[channel.name],
        this._parametersByName,
        this.schemaTranslator.find(channel.name, i18n.language));
      if (channel.group === undefined || !this._groupsByName.has(channel.group)) {
        this.topLevelGroup.addChannel(channelEditor);
      } else {
        this._groupsByName.get(channel.group)?.addChannel(channelEditor);
      }
    });
  }

  get hasErrors() {
    return this.commonParams.hasErrors || this.topLevelGroup.hasErrors || (this.customChannels?.hasErrors ?? false);
  }

  get hasBadValuesFromRegisters() {
    return this.topLevelGroup.hasBadValuesFromRegisters;
  }

  get isDirty() {
    return this.commonParams.isDirty || this.topLevelGroup.isDirty || (this.customChannels?.isDirty ?? false);
  }

  get value() : JsonObject | undefined {
    let res : Record<string, any> = this.commonParams.value;
    this._parametersByName.forEach((param, _name) => {
      if (param.shouldStoreInConfig) {
        const value = param.value;
        if (isNumberOrExact(value)) {
          res[param.id] = value;
        }
      }
    });
    let tempChannels: Array<WbDeviceTemplateChannelSettings> = [];
    this._groupsByName.forEach((group, _name) => {
      group.channels.forEach((channel) => {
        if (channel.isEnabledByCondition && !channel.hasErrors) {
          const channelValue = channel.customProperties;
          if (channelValue !== undefined) {
            tempChannels.push(channelValue);
          }
        }
      });
    });

    res['channels'] = [...(this.customChannels?.value ?? []), ...tempChannels];
    if (!res['channels'].length) {
      delete res['channels'];
    }
    return res;
  }

  setSlaveId(id: string | undefined) {
    const param = this.commonParams.getParamByKey('slave_id');
    if (id !== undefined) {
      param?.enable();
    }
    (param?.store as StringStore)?.setValue(id);
  }

  // When switching to another template the params store is rebuilt from scratch, so the
  // device identity (name, MQTT id, slave_id) must be re-applied from the previous config —
  // otherwise these fields are reset to the new template's defaults.
  restoreIdentity(previousConfig: JsonObject) {
    const slaveId = previousConfig?.slave_id;
    this.setSlaveId(slaveId === undefined || slaveId === '' ? undefined : (slaveId as string));
    this._restoreOptionalParam('name', previousConfig?.name as string);
    this._restoreOptionalParam('id', previousConfig?.id as string);
  }

  setDefault() {
    this.commonParams.setDefault();
    this.topLevelGroup.setDefault();
  }

  commit() {
    this.commonParams.commit();
    this.topLevelGroup.commit();
    this.customChannels?.commit();
  }

  setFromDeviceRegisters(value: unknown, fw: string, isForce?: boolean){
    this._groupsByName.forEach((group, _name) => {
      group.setFirmwareInDevice(fw);
      group.channels.forEach((channel) => {
        channel.setFirmwareInDevice(fw);
      });
    });
    const valueAsObject = value as Record<string, any>;
    if (!valueAsObject) {
      return;
    }
    this._parametersByName.forEach((param, _name) => {
      param.setFirmwareInDevice(fw);
      if (Object.hasOwn(valueAsObject, param.id)) {
        param.setFromDeviceRegister(valueAsObject[param.id], isForce);
      }
    });
  }

  _restoreOptionalParam(key: string, value: string | undefined) {
    if (value === undefined) {
      return;
    }
    const param = this.commonParams.getParamByKey(key);
    if (param) {
      // May be an opt-in param (e.g. id), disabled in a freshly built store; enable it
      // so the restored value is kept and shown in the editor.
      param.enable();
      (param.store as StringStore).setValue(value);
    }
  }
}
