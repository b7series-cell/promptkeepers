// Stands in for react-syntax-highlighter, which adds hundreds of language files. The examples show plain text only.
const Plain = ({ children, customStyle }) => <pre style={{ whiteSpace: "pre-wrap", margin: 0, padding: 16, ...customStyle }}>{children}</pre>;
Plain.registerLanguage = () => {};
export default Plain;
export { Plain as Prism, Plain as PrismAsyncLight, Plain as PrismLight, Plain as PrismAsync, Plain as Light, Plain as LightAsync };
export const oneLight = {};
export const vscDarkPlus = {};
