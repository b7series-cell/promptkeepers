import { ThemeProvider } from "@openuidev/react-ui";
import { openuiLibrary } from "@openuidev/react-ui/genui-lib";

export const styles = "dist/ui.css";
export const library = openuiLibrary;
export const Wrap = ({ mode, children }) => <ThemeProvider mode={mode}>{children}</ThemeProvider>;
