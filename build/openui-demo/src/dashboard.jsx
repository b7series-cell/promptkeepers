import { ThemeProvider, library } from "@openuidev/dashboard-library";

export { library };
export const Wrap = ({ mode, children }) => <ThemeProvider mode={mode}>{children}</ThemeProvider>;
