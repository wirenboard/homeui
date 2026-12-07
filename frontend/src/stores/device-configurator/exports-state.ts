import { makeAutoObservable, runInAction } from 'mobx';
import { fetchExports } from './backend';
import { deviceName, exportedOf } from './model';
import type {
  AdapterExports, BuiltConfig, Device, ExportEdits, ExportsReading, RefusedExports, SaveBody,
} from './types';

// Own field by key; `in` makes MobX track a key that does not exist yet.
const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  (key in record && Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined);

// Adapters that were sent switches and did not take them; a missing answer is a refusal.
// After a re-read, an ok adapter holding the sent value took it; newOn names new devices switched on it did not take.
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
    const newOn = Object.entries(change.new)
      .filter(([index, record]) => record.enabled === true && isLeft(written[Number(index)].device))
      .map(([index]) => deviceName(written[Number(index)].device));
    return [{ id: adapterId, state: answer.state, ...(answer.error ? { error: answer.error } : {}), newOn }];
  });

// Device switches: what adapters hold and what the user changed, kept apart from the device model.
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

  // Edits the adapters do not have yet: the value differs from the effective one read. A device without a
  // did always carries its record. Edits for an adapter that did not answer stay and are resent on the next save.
  get pending(): ExportEdits {
    const pending: ExportEdits = {};
    Object.entries(this._edits).forEach(([adapterId, edits]) => {
      const read = this.of(adapterId);
      if (read?.state === 'no_api' || read?.state === 'unsupported') {
        return;
      }
      this._devices().forEach((device) => {
        const value = own(edits, device.id);
        const isKnown = read?.state === 'ok' && device.did !== undefined && value === exportedOf(read, device);
        if (typeof value !== 'boolean' || isKnown) {
          return;
        }
        pending[adapterId] ??= {};
        pending[adapterId][device.id] = value;
      });
    });
    return pending;
  }

  // null if there is no answer yet.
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

  // The edit, else the effective state read; off if the adapter did not answer.
  switchOf(device: Device, adapterId: string): boolean {
    const read = this.of(adapterId);
    if (read?.state !== 'ok') {
      return false;
    }
    return own(own(this._edits, adapterId) ?? {}, device.id) ?? exportedOf(read, device);
  }

  // Reverting to the read value drops the edit; switches of a silent adapter do not change.
  edit(device: Device, adapterId: string, value: boolean) {
    const read = this.of(adapterId);
    if (read?.state !== 'ok') {
      return;
    }
    this._edits[adapterId] ??= {};
    if (value === exportedOf(read, device)) {
      delete this._edits[adapterId][device.id];
    } else {
      this._edits[adapterId][device.id] = value;
    }
  }

  // Before a save: a created device takes the position it shows to every adapter that answered, touched or not -
  // an adapter gives nothing it has no record of. Kept as an edit, so a refusal is resent.
  fixCreated() {
    Object.values(this.states).filter(({ state }) => state === 'ok').forEach((read) => {
      this._devices().filter((device) => device.did === undefined && device.isCreated).forEach((device) => {
        this._edits[read.id] ??= {};
        this._edits[read.id][device.id] ??= exportedOf(read, device);
      });
    });
  }

  // Adapters with switches that did not answer: a device created now is not given to them until switched on there.
  unaskedFor(adapterIds: string[]): RefusedExports[] {
    const created = this._devices().filter((device) => device.did === undefined && device.isCreated).map(deviceName);
    if (!created.length) {
      return [];
    }
    return adapterIds.map((id) => this.of(id))
      .filter((read) => read && !['ok', 'no_api', 'unsupported'].includes(read.state))
      .map(({ id, state, error }) => ({ id, state, ...(error ? { error } : {}), newOn: created }));
  }

  forget(deviceId: string) {
    Object.values(this._edits).forEach((edits) => {
      delete edits[deviceId];
    });
  }

  clearEdits() {
    this._edits = {};
  }

  // Never throws; a silent converter is recorded as such.
  async read(isFresh = false) {
    if (isFresh) {
      this.states = {};
      this.reading = 'loading';
    }
    this._request += 1;
    const request = this._request;
    const list = await fetchExports();
    runInAction(() => {
      // An initial read overtaken by a save answer still adds the adapters that answer omits.
      const isOvertaken = request !== this._request;
      if (isOvertaken && this.reading !== 'loading') {
        return;
      }
      if (!list) {
        // Keep what was read before: nothing is fresher.
        this.reading = 'failed';
        return;
      }
      const answered = Object.fromEntries(list.map((item) => [item.id, item]));
      this.states = isOvertaken ? { ...answered, ...this.states } : answered;
      this.reading = 'read';
      this._dropAccepted();
    });
  }

  // Adapters in the save answer replace what was read about them; earlier reads are older.
  take(outcome: AdapterExports[]) {
    this._request += 1;
    this.states = { ...this.states, ...Object.fromEntries(outcome.map((item) => [item.id, item])) };
    this._dropAccepted();
  }

  // Adapters that refused their switches on save, judged after re-reading;
  // refused switches stay unsaved.
  async refusedAfter(body: SaveBody, written: BuiltConfig['written'], outcome: AdapterExports[]) {
    if (!refusedOf(body, written, outcome).length) {
      return [];
    }
    await this.read();
    return refusedOf(body, written, outcome, this);
  }

  // Save failed after sending: adapters may have taken the switches regardless of the answer.
  async recover(outcome: AdapterExports[] = []) {
    this.take(outcome);
    await this.read();
  }

  // Drops edits that an answering adapter already has.
  private _dropAccepted() {
    Object.entries(this._edits).forEach(([adapterId, edits]) => {
      const read = this.of(adapterId);
      if (read?.state !== 'ok') {
        return;
      }
      this._devices().forEach((device) => {
        if (device.did !== undefined && own(edits, device.id) === exportedOf(read, device)) {
          delete edits[device.id];
        }
      });
    });
  }
}
