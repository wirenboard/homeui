import type { DialogErrorProps } from './types';
import './styles.css';

export const DialogError = ({ children }: DialogErrorProps) => (
  <p className="matterBridge-dialogText matterBridge-dialogError">{children}</p>
);
