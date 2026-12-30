// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { rulesStore } from '@/stores/rules';
import { editorProxyMock } from '@/test/mocks/services';
import { act, fireEvent, render, screen } from '@/test/render';
import EditRulePage from './edit-rule';
import type { RuleEditor } from './types';
import { useRuleEditor } from './use-rule-editor';

vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('@/stores/auth', () => ({ authStore: { hasRights: () => true }, UserRole: { Admin: 'admin' } }));
vi.mock('@/utils/prevent-page-leave', () => ({ usePreventLeavePage: () => ({ setIsDirty: vi.fn() }) }));
vi.mock('@/components/code-editor', () => ({ CodeEditor: () => null }));
vi.mock('@/layouts/page', () => ({ PageLayout: ({ actions }: { actions: ReactNode }) => actions }));
vi.mock('./use-rule-editor', () => ({ useRuleEditor: vi.fn() }));

describe('EditRulePage with the rule editor', () => {
  const editor: RuleEditor = {
    extensions: [], problemsCount: { errors: 0, total: 0 }, setView: vi.fn(), toggleProblems: vi.fn(),
  };
  const open = async (problemsCount = editor.problemsCount) => {
    vi.mocked(useRuleEditor).mockReturnValue({ ...editor, problemsCount });
    const page = render(
      <Routes><Route path="/rules/*" element={<EditRulePage />} /></Routes>, { initialEntries: ['/rules/b.js'] },
    );
    await act(async () => {});
    return page;
  };
  const getButton = () => screen.queryByRole('button', { name: 'rules.buttons.problems' });

  beforeEach(() => {
    vi.clearAllMocks();
    editorProxyMock.Load.mockResolvedValue({ content: 'text', enabled: true });
  });

  test('has no button without problems', async () => {
    await open();
    expect(getButton()).toBeNull();
  });

  test('the button has the colour of the worst problem and opens the list', async () => {
    const { unmount } = await open({ errors: 0, total: 2 });
    expect(getButton().className).toMatch(/warn/i);
    fireEvent.click(getButton());
    expect(editor.toggleProblems).toHaveBeenCalledTimes(1);
    unmount();

    await open({ errors: 1, total: 2 });
    expect(getButton().className).toMatch(/danger/i);
  });

  test('the editor starts only when the store holds the rule of the page', async () => {
    rulesStore.rule = { name: 'a.js', initName: 'a.js', content: '', enabled: true };
    await open();
    const calls = vi.mocked(useRuleEditor).mock.calls.map(([params]) => params);
    expect(calls[0]).toEqual({ path: 'b.js', fileName: 'a.js', isLoaded: false });
    expect(calls.filter(({ isLoaded }) => isLoaded).map(({ fileName }) => fileName)).not.toContain('a.js');
    expect(calls.at(-1)).toEqual({ path: 'b.js', fileName: 'b.js', isLoaded: true });
  });
});
