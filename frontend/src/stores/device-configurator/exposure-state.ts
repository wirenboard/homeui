import { makeAutoObservable, runInAction } from 'mobx';
import { fetchExposure } from './api';
import { deviceName, exposureBeforeEdit } from './model';
import type {
  ConnectorExposure, BuiltConfig, Device, ExposureEdits, ExposureReading, RefusedExposure, SaveBody,
} from './types';

// Own field by key; `in` makes MobX track a key that does not exist yet.
const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  (key in record && Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);

// Connectors that were sent switches and did not take them; a missing answer is a refusal.
// After a re-read, an ok connector holding the sent value took it; newOn names new devices switched on it did not take.
const refusedOf = (
  body: SaveBody, written: BuiltConfig['written'], outcome: ConnectorExposure[], reread?: ExposureState,
) =>
  Object.entries(body.connectors).flatMap(([connectorId, change]): RefusedExposure[] => {
    const answer = outcome.find(({ id }) => id === connectorId) ?? { id: connectorId, state: 'error' as const };
    if (answer.state === 'ok') {
      return [];
    }
    const isLeft = (device: Device) =>
      !reread || reread.of(connectorId)?.state !== 'ok'
      || own(reread.pending[connectorId] ?? {}, device.id) !== undefined;
    const sent = [
      ...Object.keys(change.devices).map((did) => written.find(({ device }) => device.did === did)?.device),
      ...Object.keys(change.new_devices).map((index) => written[Number(index)].device),
    ];
    if (reread && !sent.some((device) => device && isLeft(device))) {
      return [];
    }
    const newOn = Object.entries(change.new_devices)
      .filter(([index, record]) => record.exposure_enabled === true && isLeft(written[Number(index)].device))
      .map(([index]) => deviceName(written[Number(index)].device));
    return [{ id: connectorId, state: answer.state, ...(answer.error ? { error: answer.error } : {}), newOn }];
  });

// Device switches: what connectors hold and what the user changed, kept apart from the device model.
export default class ExposureState {
  states: Record<string, ConnectorExposure> = {};
  reading: ExposureReading = 'loading';

  private _edits: ExposureEdits = {};
  // A late answer of an earlier read must not overwrite a fresh one.
  private _request = 0;
  private _devices: () => Device[];

  constructor(devices: () => Device[]) {
    this._devices = devices;
    makeAutoObservable(this, {}, { autoBind: true });
  }

  // Edits the connectors do not have yet: the value differs from the effective one read. A device without a
  // did always carries its record. Edits for a connector that did not answer stay and are resent on the next save.
  get pending(): ExposureEdits {
    const pending: ExposureEdits = {};
    Object.entries(this._edits).forEach(([connectorId, edits]) => {
      const read = this.of(connectorId);
      if (read?.state === 'no_api' || read?.state === 'unsupported') {
        return;
      }
      this._devices().forEach((device) => {
        const value = own(edits, device.id);
        const isKnown = read?.state === 'ok' && device.did !== undefined && value === exposureBeforeEdit(read, device);
        if (typeof value !== 'boolean' || isKnown) {
          return;
        }
        pending[connectorId] ??= {};
        pending[connectorId][device.id] = value;
      });
    });
    return pending;
  }

  of(connectorId: string): ConnectorExposure | null {
    const read = own(this.states, connectorId);
    if (read) {
      return read;
    }
    if (this.reading === 'loading') {
      return null;
    }
    return { id: connectorId, state: 'unreachable', isBackendSilent: this.reading === 'failed' };
  }

  // The edit, else the effective state read; off if the connector did not answer.
  switchOf(device: Device, connectorId: string): boolean {
    const read = this.of(connectorId);
    if (read?.state !== 'ok') {
      return false;
    }
    return own(own(this._edits, connectorId) ?? {}, device.id) ?? exposureBeforeEdit(read, device);
  }

  // Reverting to the read value drops the edit; switches of a silent connector do not change.
  edit(device: Device, connectorId: string, value: boolean) {
    const read = this.of(connectorId);
    if (read?.state !== 'ok') {
      return;
    }
    this._edits[connectorId] ??= {};
    if (value === exposureBeforeEdit(read, device)) {
      delete this._edits[connectorId][device.id];
    } else {
      this._edits[connectorId][device.id] = value;
    }
  }

  // Before a save: a created device takes the position it shows to every connector that answered, touched or not -
  // a connector exposes nothing it has no record of. Kept as an edit, so a refusal is resent.
  recordCreated() {
    Object.values(this.states).filter(({ state }) => state === 'ok').forEach((read) => {
      this._devices().filter((device) => device.did === undefined && device.isCreated).forEach((device) => {
        this._edits[read.id] ??= {};
        this._edits[read.id][device.id] ??= exposureBeforeEdit(read, device);
      });
    });
  }

  // Connectors with switches that did not answer: a device created now is not exposed by them until switched on.
  unaskedFor(connectorIds: string[]): RefusedExposure[] {
    const created = this._devices().filter((device) => device.did === undefined && device.isCreated).map(deviceName);
    if (!created.length) {
      return [];
    }
    return connectorIds.map((id) => this.of(id))
      .filter((read) => read && !['ok', 'no_api', 'unsupported'].includes(read.state))
      .map(({ id, state, error }) => ({ id, state, ...(error ? { error } : {}), newOn: created, isUnasked: true }));
  }

  forget(deviceId: string) {
    Object.values(this._edits).forEach((edits) => {
      delete edits[deviceId];
    });
  }

  clearEdits() {
    this._edits = {};
  }

  // Never throws; a silent backend is recorded as such.
  async read(isFresh = false) {
    if (isFresh) {
      this.states = {};
      this.reading = 'loading';
    }
    this._request += 1;
    const request = this._request;
    const list = await fetchExposure();
    runInAction(() => {
      // An initial read overtaken by a save answer still adds the connectors that answer omits.
      const isOvertaken = request !== this._request;
      if (isOvertaken && this.reading !== 'loading') {
        return;
      }
      if (!list) {
        this.reading = 'failed';
        return;
      }
      const answered = Object.fromEntries(list.map((item) => [item.id, item]));
      this.states = isOvertaken ? { ...answered, ...this.states } : answered;
      this.reading = 'read';
      this._dropAccepted();
    });
  }

  // Connectors in the save answer replace what was read about them; earlier reads are older.
  take(outcome: ConnectorExposure[]) {
    this._request += 1;
    this.states = { ...this.states, ...Object.fromEntries(outcome.map((item) => [item.id, item])) };
    this._dropAccepted();
  }

  async refusedAfter(body: SaveBody, written: BuiltConfig['written'], outcome: ConnectorExposure[]) {
    if (!refusedOf(body, written, outcome).length) {
      return [];
    }
    await this.read();
    return refusedOf(body, written, outcome, this);
  }

  private _dropAccepted() {
    Object.entries(this._edits).forEach(([connectorId, edits]) => {
      const read = this.of(connectorId);
      if (read?.state !== 'ok') {
        return;
      }
      this._devices().forEach((device) => {
        if (device.did !== undefined && own(edits, device.id) === exposureBeforeEdit(read, device)) {
          delete edits[device.id];
        }
      });
    });
  }
}
