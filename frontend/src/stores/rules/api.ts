import { request } from '@/utils/request';

/** Contents of wb-rules.d.ts installed on the controller, there is no such file before wb-rules 4. */
export const getRuleTypes = (): Promise<string> =>
  request.get<string>('/wb-rules/types/wb-rules.d.ts', { responseType: 'text' }).then(({ data }) => data);
