import { type Option } from '@wirenboard/ui-kit';

export interface JsonEditorProps {
  schema: any;
  data: any;
  root?: string;
  className?: string;
  cells?: Option<string>[];
  onChange: (_val: any, _errors: any[]) => void;
}
