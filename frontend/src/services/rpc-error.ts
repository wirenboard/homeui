/** The answer is lost, not refused: the same request may succeed later. */
export const isConnectionError = (error: unknown): boolean => (
  ['MqttConnectionError', 'MqttTimeoutError'].includes((error as { data?: string } | null)?.data)
);
