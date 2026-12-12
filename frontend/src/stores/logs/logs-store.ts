import { makeAutoObservable, runInAction } from 'mobx';
import { logsProxy, mqttClient } from '@/services';
import type { Boot, Cursor, LoadLogsParams, LoadLogsResult, Log } from './types';

const LOAD_LIMIT = 50;
// The service stops a long search by this time, well before the RPC timeout
const LOAD_TIMEOUT_MS = 2000;

export default class LogsStore {
  public logs: Log[] = [];
  public services: string[] = [];
  public boots: Boot[] = [];
  public isLoading = false;
  public searchedUntil: number | null = null;
  #olderCursor: string;
  #newerCursor: string;
  #generation = 0;

  constructor() {
    makeAutoObservable(this);
  }

  async loadServicesAndBoots() {
    return mqttClient.whenReady()
      .then(() => logsProxy.List())
      .then((res) => {
        runInAction(() => {
          this.services = res.services;
          this.boots = res.boots;
        });
      });
  }

  async loadLogs(params: LoadLogsParams, isFilterChanged?: boolean) {
    const generation = ++this.#generation;
    // to avoid multiple loadings on filter change
    if (this.isLoading) {
      // Cancelling is best effort, it fails e.g. before MQTT is connected
      await this.cancelLoadLogs().catch(() => null);
    }
    runInAction(() => {
      this.isLoading = true;
    });
    if (isFilterChanged) {
      this.#resetCursors();
    }
    const direction = params.cursor?.direction ?? 'backward';
    let cursor = params.cursor && { direction, id: params.cursor.id ?? this.#getCursorId(direction) };
    let found = 0;

    try {
      await mqttClient.whenReady();
      while (true) {
        const result = await logsProxy.Load({
          ...params,
          cursor,
          limit: LOAD_LIMIT - found,
          timeout: LOAD_TIMEOUT_MS,
        });
        // A newer load has started and will report hasMore itself
        if (generation !== this.#generation) {
          return true;
        }
        runInAction(() => this.#applyResult(result, direction, isFilterChanged && !found, !cursor?.id));
        found += result.logs.length;
        if (result.complete || !result.end) {
          return found > 0;
        }
        cursor = { direction, id: result.end };
      }
    } catch (err) {
      // The service keeps searching after the RPC timeout and delays the next requests
      if (err?.data === 'MqttTimeoutError') {
        logsProxy.CancelLoad().catch(() => null);
      }
      throw err;
    } finally {
      if (generation === this.#generation) {
        runInAction(() => {
          this.isLoading = false;
          this.searchedUntil = null;
        });
      }
    }
  }

  async cancelLoadLogs() {
    await logsProxy.CancelLoad();
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  clearLogs() {
    this.logs = [];
    this.#resetCursors();
  }

  #applyResult(result: LoadLogsResult, direction: Cursor['direction'], replace: boolean, isFirstPage: boolean) {
    const reversedLogs = result.logs.reverse();
    if (replace) {
      this.logs = reversedLogs;
    } else if (direction === 'forward') {
      this.logs.push(...reversedLogs);
    } else {
      this.logs.unshift(...reversedLogs);
    }

    if (direction === 'forward') {
      this.#newerCursor = result.end ?? this.#newerCursor;
      if (isFirstPage) {
        this.#olderCursor = result.start;
      }
    } else {
      this.#olderCursor = result.end ?? this.#olderCursor;
      if (isFirstPage) {
        this.#newerCursor = result.start;
      }
    }
    this.searchedUntil = result.complete ? null : result.time;
  }

  #getCursorId(direction: Cursor['direction']) {
    return direction === 'forward' ? this.#newerCursor : this.#olderCursor;
  }

  #resetCursors() {
    this.#olderCursor = undefined;
    this.#newerCursor = undefined;
  }
}
