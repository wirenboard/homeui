import { makeAutoObservable, runInAction } from 'mobx';
import { fetchExports } from './backend';
import { deviceName, exportedOf } from './model';
import type {
  AdapterExports, BuiltConfig, Device, ExportEdits, ExportsReading, RefusedExports, SaveBody,
} from './types';

// Own field by a key from data; `in` makes MobX track a key that is not there yet.
const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  (key in record && Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);

// Adapters that were sent switches and did not take them; no answer about an adapter is a refusal too.
// With the switches read again: an adapter that answers ok and holds what it was sent took it after all
// (a timeout may have been written), and only the new devices still not switched off stay in newOff.
const refusedOf = (
  body: SaveBody, written: BuiltConfig['written'], outcome: AdapterExports[], reread?: ExportsState,
) =>
  Object.entries(body.exports).flatMap(([adapterId, change]): RefusedExports[] => {
    const answer = outcome.find(({ id }) => id === adapterId) ?? { id: adapterId, state: 'error' as const };
    if (answer.state === 'ok') {
      return [];
    }
    const isLeft = (device: Device) =>
      !reread || reread.of(adapterId)?.state !== 'ok' || own(reread.pending[adapterId] ?? {}, device.id) !== undefined;
    const sent = [
      ...Object.keys(change.devices).map((did) => written.find(({ device }) => device.did === did)?.device),
      ...Object.keys(change.new).map((index) => written[Number(index)].device),
    ];
    if (reread && !sent.some((device) => device && isLeft(device))) {
      return [];
    }
    const newOff = Object.entries(change.new)
      .filter(([index, record]) => record.enabled === false && isLeft(written[Number(index)].device))
      .map(([index]) => deviceName(written[Number(index)].device));
    return [{ id: adapterId, state: answer.state, ...(answer.error ? { error: answer.error } : {}), newOff }];
  });

// Switches of the devices: what the adapters keep and what the person changed, apart from the device model.
export default class ExportsState {
  // by adapter id
  states: Record<string, AdapterExports> = {};
  reading: ExportsReading = 'loading';

  private _edits: ExportEdits = {};
  // A late answer of an earlier read must not overwrite a fresh one.
  private _request = 0;
  private _devices: () => Device[];

  constructor(devices: () => Device[]) {
    this._devices = devices;
    makeAutoObservable(this, {}, { autoBind: true });
  }

  // Edits the adapters do not have yet: the value differs from the effective one read.
  // An edit for an adapter that did not answer stays: the next saving sends it again.
  get pending(): ExportEdits {
    const pending: ExportEdits = {};
    Object.entries(this._edits).forEach(([adapterId, edits]) => {
      const read = this.of(adapterId);
      if (read?.state === 'no_api' || read?.state === 'unsupported') {
        return;
      }
      this._devices().forEach((device) => {
        const value = own(edits, device.id);
        if (typeof value !== 'boolean' || (read?.state === 'ok' && value === exportedOf(read, device.did))) {
          return;
        }
        pending[adapterId] ??= {};
        pending[adapterId][device.id] = value;
      });
    });
    return pending;
  }

  // null - not answered yet.
  of(adapterId: string): AdapterExports | null {
    const read = own(this.states, adapterId);
    if (read) {
      return read;
    }
    if (this.reading === 'loading') {
      return null;
    }
    return { id: adapterId, state: 'unreachable', isConverterSilent: this.reading === 'failed' };
  }

  // The edit, else the effective state read; off for an adapter that did not answer.
  switchOf(device: Device, adapterId: string): boolean {
    const read = this.of(adapterId);
    if (read?.state !== 'ok') {
      return false;
    }
    return own(own(this._edits, adapterId) ?? {}, device.id) ?? exportedOf(read, device.did);
  }

  // A switch turned back to what was read is no edit; a switch of an adapter that did not answer does not change.
  edit(device: Device, adapterId: string, value: boolean) {
    const read = this.of(adapterId);
    if (read?.state !== 'ok') {
      return;
    }
    this._edits[adapterId] ??= {};
    if (value === exportedOf(read, device.did)) {
      delete this._edits[adapterId][device.id];
    } else {
      this._edits[adapterId][device.id] = value;
    }
  }

  forget(deviceId: string) {
    Object.values(this._edits).forEach((edits) => {
      delete edits[deviceId];
    });
  }

  clearEdits() {
    this._edits = {};
  }

  // Never throws: a converter that did not answer is remembered as such.
  async read(isFresh = false) {
    if (isFresh) {
      this.states = {};
      this.reading = 'loading';
    }
    this._request += 1;
    const request = this._request;
    const list = await fetchExports();
    runInAction(() => {
      // A first reading overtaken by a saving answer still brings the adapters that answer does not name.
      const isOvertaken = request !== this._request;
      if (isOvertaken && this.reading !== 'loading') {
        return;
      }
      if (!list) {
        // What was read before stays: there is nothing fresher.
        this.reading = 'failed';
        return;
      }
      const answered = Object.fromEntries(list.map((item) => [item.id, item]));
      this.states = isOvertaken ? { ...answered, ...this.states } : answered;
      this.reading = 'read';
      this._dropAccepted();
    });
  }

  // Adapters from the answer to saving replace what was read about them; a read sent earlier is older.
  take(outcome: AdapterExports[]) {
    this._request += 1;
    this.states = { ...this.states, ...Object.fromEntries(outcome.map((item) => [item.id, item])) };
    this._dropAccepted();
  }

  // Adapters that did not take their switches on saving, judged after reading the switches again;
  // the switches they did not take stay unsaved.
  async refusedAfter(body: SaveBody, written: BuiltConfig['written'], outcome: AdapterExports[]) {
    if (!refusedOf(body, written, outcome).length) {
      return [];
    }
    await this.read();
    return refusedOf(body, written, outcome, this);
  }

  // Saving failed after the request was sent: the adapters may have taken the switches whatever came back.
  async recover(outcome: AdapterExports[] = []) {
    this.take(outcome);
    await this.read();
  }

  // An edit equal to what an answering adapter has is already there.
  private _dropAccepted() {
    Object.entries(this._edits).forEach(([adapterId, edits]) => {
      const read = this.of(adapterId);
      if (read?.state !== 'ok') {
        return;
      }
      this._devices().forEach((device) => {
        if (own(edits, device.id) === exportedOf(read, device.did)) {
          delete edits[device.id];
        }
      });
    });
  }
}
