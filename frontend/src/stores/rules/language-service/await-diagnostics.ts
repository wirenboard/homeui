import ts from 'typescript';
import i18n from '@/i18n/config';

const getCondition = (node: ts.Node) => {
  if (ts.isIfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node)) {
    return node.expression;
  }
  return ts.isForStatement(node) || ts.isConditionalExpression(node) ? node.condition : undefined;
};

const isEndlessLoop = (node: ts.Node) => (ts.isForStatement(node)
  ? !node.condition
  : (ts.isWhileStatement(node) || ts.isDoStatement(node)) && node.expression.kind === ts.SyntaxKind.TrueKeyword);

// (async () => { ... })() starts a parallel job on purpose
const isFunctionCall = ({ expression }: ts.CallExpression) => {
  let callee: ts.Expression = expression;
  while (ts.isParenthesizedExpression(callee)) {
    callee = callee.expression;
  }
  return ts.isFunctionLike(callee);
};

/** The mistakes with promises that the compiler doesn't report. */
export const getAwaitDiagnostics = (program: ts.Program, sourceFile: ts.SourceFile): ts.Diagnostic[] => {
  const checker = program.getTypeChecker();
  const diagnostics: ts.Diagnostic[] = [];

  const isPromise = (type: ts.Type) => !!checker.getPropertyOfType(type, 'then');
  const isPromiseNode = (node: ts.Node) => isPromise(checker.getTypeAtLocation(node));
  const canBePromise = (type: ts.Type): boolean => (type.isUnion()
    ? type.types.some(canBePromise)
    : isPromise(type)
      || !!(type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never | ts.TypeFlags.TypeParameter)));

  // The rule may have its own variable named dev
  const isGlobalDev = (node: ts.Node) => ts.isIdentifier(node) && node.text === 'dev'
    && !checker.getSymbolAtLocation(node)?.declarations?.some((item) => item.getSourceFile() === sourceFile);

  // Every check returns the wrong expression, if there is one
  const checks: { code: number; text: string; find: (node: ts.Node, isInEndlessLoop: boolean) => ts.Node | false }[] = [
    {
      code: 990001,
      text: 'rules.await.condition',
      find: (node) => {
        const condition = getCondition(node);
        return !!condition && isPromiseNode(condition) && condition;
      },
    },
    {
      code: 990002,
      text: 'rules.await.endless-loop',
      find: (node, isInEndlessLoop) => isInEndlessLoop && ts.isExpressionStatement(node)
        && ts.isCallExpression(node.expression) && !isFunctionCall(node.expression)
        && isPromiseNode(node.expression) && node.expression,
    },
    {
      code: 990003,
      text: 'rules.await.useless',
      find: (node) => ts.isAwaitExpression(node)
        && !canBePromise(checker.getTypeAtLocation(node.expression)) && node.expression,
    },
    {
      code: 990004,
      text: 'rules.await.control',
      find: (node) => ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
        && ts.isElementAccessExpression(node.left) && isGlobalDev(node.left.expression)
        && isPromiseNode(node.right) && node.right,
    },
  ];

  const visit = (node: ts.Node, isInEndlessLoop: boolean) => {
    checks.forEach(({ code, text, find }) => {
      try {
        const expression = find(node, isInEndlessLoop);
        if (expression) {
          const start = expression.getStart(sourceFile);
          diagnostics.push({
            code,
            category: ts.DiagnosticCategory.Warning,
            messageText: i18n.t(text),
            file: sourceFile,
            start,
            length: expression.getEnd() - start,
          });
        }
      } catch {
        // An error in one check must not hide the other diagnostics
      }
    });

    const isChildInEndlessLoop = !ts.isFunctionLike(node) && (isInEndlessLoop || isEndlessLoop(node));
    ts.forEachChild(node, (child) => {
      visit(child, isChildInEndlessLoop);
    });
  };
  visit(sourceFile, false);

  return diagnostics;
};
