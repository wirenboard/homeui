export interface PortContentProps {
  params: Record<string, any>;
  conflictError: string;
  onDelete?: () => void;
}
