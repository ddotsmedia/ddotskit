import { useSyncExternalStore } from "react";

const never = () => () => undefined;

/** False until the page's code is running. Controls stay disabled until then, so no early click or text is lost. */
export const useStarted = () => useSyncExternalStore(never, () => true, () => false);
