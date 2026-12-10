// 取ってきた中身を、ログ（console・process.stdout/stderr）とエラー文に出させない。
// 公開リポジトリなので GitHub Actions のログは誰でも読める。睡眠やチェックインの中身、除外する市区町村が載ると困る。
// 出してよいのは、文字列・数のリテラル、件数（.length）、HTTP のステータス（.status）、API のエラーの種類（.error・.errorType）、
// それと設定の identifiers に並べた変数（引数から決まる日数など、取った中身でないもの）だけ。
const SAFE_PROPERTIES = new Set(["length", "status", "error", "errorType"]);
const SAFE_METHODS = new Set(["trim"]);

/** @type {import("eslint").Rule.RuleModule} */
export default {
  meta: {
    type: "problem",
    schema: [{ type: "object", properties: { identifiers: { type: "array", items: { type: "string" } } }, additionalProperties: false }],
    messages: {
      leak: "取ってきた中身をログやエラー文に出さない（Actions のログは公開される）。出してよいのは件数（.length）・HTTP のステータス・エラーの種類だけ。取った中身でない変数を出すなら、eslint.config.mjs の identifiers に足す",
    },
  },
  create(context) {
    const identifiers = new Set(context.options[0]?.identifiers ?? []);

    function safe(node) {
      switch (node.type) {
        case "Literal": return true;
        case "TemplateLiteral": return node.expressions.every(safe);
        case "BinaryExpression":
        case "LogicalExpression": return safe(node.left) && safe(node.right);
        case "ChainExpression": return safe(node.expression);
        case "Identifier": return identifiers.has(node.name);
        case "MemberExpression": return !node.computed && SAFE_PROPERTIES.has(node.property.name);
        case "CallExpression":
          return node.callee.type === "MemberExpression" && !node.callee.computed
            && SAFE_METHODS.has(node.callee.property.name) && safe(node.callee.object);
        default: return false;
      }
    }

    const name = (n) => (n.type === "Identifier" ? n.name : n.type === "MemberExpression" && !n.computed ? `${name(n.object)}.${n.property.name}` : "");
    const isLog = (callee) => /^console\.\w+$|^process\.(stdout|stderr)\.write$/.test(name(callee));
    const isError = (callee) => callee.type === "Identifier" && /Error$/.test(callee.name);

    function check(node) {
      if (!isLog(node.callee) && !isError(node.callee)) return;
      for (const arg of node.arguments) if (!safe(arg)) context.report({ node: arg, messageId: "leak" });
    }
    return { CallExpression: check, NewExpression: check };
  },
};
