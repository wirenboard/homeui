/** The answer is lost, not refused: the same request may succeed later. */
export const isConnectionError = (error: any): boolean => (
  error?.data === 'MqttConnectionError' || error?.data === 'MqttTimeoutError'
);
